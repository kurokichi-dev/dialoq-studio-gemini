import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseTranscript,
  buildTtsRequestPayload,
  SAMPLE_TRANSCRIPT,
} from './transcriptParser';

test('parses multi-line transcript and strips Speaker labels and ## Transcript header', () => {
  const input = `## Transcript:
Speaker 1: Halo Nek, apa kabar? <short pause>
Speaker 2: <sigh> Baik, Cu. Sini duduk.`;

  const turns = parseTranscript(input);
  assert.equal(turns.length, 2);
  assert.equal(turns[0].speaker, 'Speaker 1');
  assert.equal(turns[0].text, 'Halo Nek, apa kabar? <short pause>');
  assert.equal(turns[1].speaker, 'Speaker 2');
  assert.equal(turns[1].text, '<sigh> Baik, Cu. Sini duduk.');
});

test('parses inline single-paragraph dialogue with multiple speaker switches', () => {
  const input =
    'Speaker 1: Kopi ini mahal banget! <chuckle> Speaker 2: <gasp> Berapa harganya? <long pause> Speaker 1: Empat puluh lima ribu, Nek.';

  const turns = parseTranscript(input);
  assert.equal(turns.length, 3);
  assert.deepEqual(
    turns.map((t) => ({ speaker: t.speaker, text: t.text })),
    [
      { speaker: 'Speaker 1', text: 'Kopi ini mahal banget! <chuckle>' },
      { speaker: 'Speaker 2', text: '<gasp> Berapa harganya? <long pause>' },
      { speaker: 'Speaker 1', text: 'Empat puluh lima ribu, Nek.' },
    ]
  );
});

test('handles SAMPLE_TRANSCRIPT cleanly without leaking labels', () => {
  const turns = parseTranscript(SAMPLE_TRANSCRIPT);
  assert.equal(turns.length, 4);
  for (const turn of turns) {
    assert.equal(/Speaker\s*[12]\s*:/i.test(turn.text), false);
    assert.equal(/##\s*Transcript/i.test(turn.text), false);
  }
  assert.ok(turns[0].text.includes('<short pause>'));
  assert.ok(turns[0].text.includes('<chuckle>'));
  assert.ok(turns[1].text.includes('<sigh>'));
  assert.ok(turns[3].text.includes('<gasp>'));
  assert.ok(turns[3].text.includes('<long pause>'));
});

test('preserves multi-line continuation paragraphs under the active speaker', () => {
  const input = `speaker 1: Baris pertama cerita.
Lanjut ke baris kedua tanpa label.
SPEAKER 2 : Oh begitu ceritanya.`;

  const turns = parseTranscript(input);
  assert.equal(turns.length, 2);
  assert.equal(
    turns[0].text,
    'Baris pertama cerita. Lanjut ke baris kedua tanpa label.'
  );
  assert.equal(turns[1].speaker, 'Speaker 2');
  assert.equal(turns[1].text, 'Oh begitu ceritanya.');
});

test('returns empty array on empty or unlabeled input', () => {
  assert.deepEqual(parseTranscript(''), []);
  assert.deepEqual(parseTranscript('## Transcript:\n   '), []);
  assert.deepEqual(parseTranscript('Kalimat tanpa label speaker sama sekali.'), []);
});

test('buildTtsRequestPayload applies per-turn customStyle override over default speaker style', () => {
  const turns = parseTranscript(
    'Speaker 1: Halo! Speaker 2: Hai. Speaker 1: Serius nih.',
    { '2:Speaker 1': 'whispering, suspenseful' }
  );

  const result = buildTtsRequestPayload({
    turns,
    speaker1Voice: 'Puck',
    speaker2Voice: 'Leda',
    speaker1DefaultStyle: 'casual, witty young Indonesian storyteller',
    speaker2DefaultStyle: 'calm, deadpan elderly grandmother',
  });

  assert.equal(result.error, null);
  assert.ok(result.payload);
  assert.equal(result.payload.turns.length, 3);
  assert.deepEqual(result.payload.turns[0].speechMetadata, {
    speaker: 'Speaker 1',
    style: 'casual, witty young Indonesian storyteller',
  });
  assert.deepEqual(result.payload.turns[1].speechMetadata, {
    speaker: 'Speaker 2',
    style: 'calm, deadpan elderly grandmother',
  });
  assert.deepEqual(result.payload.turns[2].speechMetadata, {
    speaker: 'Speaker 1',
    style: 'whispering, suspenseful',
  });
  assert.deepEqual(result.payload.speakers, [
    { speaker: 'Speaker 1', voiceName: 'Puck' },
    { speaker: 'Speaker 2', voiceName: 'Leda' },
  ]);
});

test('buildTtsRequestPayload returns validation error when turns are empty', () => {
  const result = buildTtsRequestPayload({
    turns: [],
    speaker1Voice: 'Puck',
    speaker2Voice: 'Kore',
    speaker1DefaultStyle: 'casual',
    speaker2DefaultStyle: 'calm',
  });
  assert.equal(result.payload, null);
  assert.ok(result.error);
});
