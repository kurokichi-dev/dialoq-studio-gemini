import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseTranscript,
  buildTtsRequestPayload,
  PREBUILT_VOICES,
  SAMPLE_TRANSCRIPT,
  type SpeakerConfig,
} from './transcriptParser';

const TWO_SPEAKER_CONFIGS: SpeakerConfig[] = [
  { speaker: 'Speaker 1', voiceName: 'Puck', defaultStyle: 'casual, witty young Indonesian storyteller' },
  { speaker: 'Speaker 2', voiceName: 'Leda', defaultStyle: 'calm, deadpan elderly grandmother' },
];

const THREE_SPEAKER_CONFIGS: SpeakerConfig[] = [
  ...TWO_SPEAKER_CONFIGS,
  { speaker: 'Speaker 3', voiceName: 'Charon', defaultStyle: 'calm, firm middle-aged father figure' },
];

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

test('parses Speaker 3 labels inline and on new lines', () => {
  const input = `Speaker 1: Nek, ini kopi apa? Speaker 3: <chuckle> Itu kopi gula aren, Cu.
Speaker 2: <sigh> Sudah Nenek bilang jangan sok barista.
Speaker 3: Tenang, Nek. Bapak yang bayar kopinya.`;

  const turns = parseTranscript(input);
  assert.equal(turns.length, 4);
  assert.deepEqual(
    turns.map((t) => t.speaker),
    ['Speaker 1', 'Speaker 3', 'Speaker 2', 'Speaker 3']
  );
  assert.equal(turns[1].text, '<chuckle> Itu kopi gula aren, Cu.');
  assert.equal(turns[3].text, 'Tenang, Nek. Bapak yang bayar kopinya.');
});

test('voice catalog has all 30 prebuilt voices, 14 female and 16 male', () => {
  assert.equal(PREBUILT_VOICES.length, 30);
  const names = new Set(PREBUILT_VOICES.map((v) => v.name));
  assert.equal(names.size, 30);
  // Voice lama tetap ada dengan nama value yang sama
  for (const legacy of ['Puck', 'Kore', 'Charon', 'Aoede', 'Leda', 'Sadaltager', 'Fenrir', 'Zephyr', 'Orus', 'Sulafat']) {
    assert.ok(names.has(legacy), `missing legacy voice ${legacy}`);
  }
  // Voice baru dari katalog resmi Gemini
  for (const added of ['Callirrhoe', 'Autonoe', 'Enceladus', 'Iapetus', 'Umbriel', 'Algieba', 'Despina', 'Erinome', 'Algenib', 'Rasalgethi', 'Laomedeia', 'Achernar', 'Alnilam', 'Schedar', 'Gacrux', 'Pulcherrima', 'Achird', 'Zubenelgenubi', 'Vindemiatrix', 'Sadachbia']) {
    assert.ok(names.has(added), `missing voice ${added}`);
  }
  const female = PREBUILT_VOICES.filter((v) => v.gender === 'female');
  const male = PREBUILT_VOICES.filter((v) => v.gender === 'male');
  assert.equal(female.length, 14);
  assert.equal(male.length, 16);
  assert.ok(female.some((v) => v.name === 'Leda' && v.tone === 'Youthful'));
  assert.ok(male.some((v) => v.name === 'Puck' && v.tone === 'Upbeat'));
  assert.ok(male.some((v) => v.name === 'Charon' && v.tone === 'Informative'));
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
    speakers: TWO_SPEAKER_CONFIGS,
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

test('buildTtsRequestPayload sends all three speaker voice configs', () => {
  const turns = parseTranscript(
    'Speaker 1: Halo Nek! Speaker 2: Hai Cu. Speaker 3: Bapak ikut nimbrung ya.'
  );

  const result = buildTtsRequestPayload({ turns, speakers: THREE_SPEAKER_CONFIGS });

  assert.equal(result.error, null);
  assert.ok(result.payload);
  assert.equal(result.payload.turns.length, 3);
  assert.deepEqual(result.payload.turns[2].speechMetadata, {
    speaker: 'Speaker 3',
    style: 'calm, firm middle-aged father figure',
  });
  assert.deepEqual(result.payload.speakers, [
    { speaker: 'Speaker 1', voiceName: 'Puck' },
    { speaker: 'Speaker 2', voiceName: 'Leda' },
    { speaker: 'Speaker 3', voiceName: 'Charon' },
  ]);
});

test('buildTtsRequestPayload returns validation error when turns are empty', () => {
  const result = buildTtsRequestPayload({
    turns: [],
    speakers: TWO_SPEAKER_CONFIGS,
  });
  assert.equal(result.payload, null);
  assert.ok(result.error);
});
