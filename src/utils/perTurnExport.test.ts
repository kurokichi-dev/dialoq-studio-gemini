import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import {
  buildPerTurnZip,
  buildSingleTurnPayload,
  extensionFromMimeType,
  getPerTurnFileName,
  PER_TURN_ZIP_FILENAME,
} from './perTurnExport';
import type { ParsedTurn, SpeakerConfig } from './transcriptParser';

const SPEAKERS: SpeakerConfig[] = [
  { speaker: 'Speaker 1', voiceName: 'Puck', defaultStyle: 'style one' },
  { speaker: 'Speaker 2', voiceName: 'Leda', defaultStyle: '' },
  { speaker: 'Speaker 3', voiceName: 'Charon', defaultStyle: 'style three' },
];

const TURN_1: ParsedTurn = {
  id: 't1',
  index: 0,
  speaker: 'Speaker 1',
  text: 'Halo Nek!',
  customStyle: '',
};

test('nama file turn bernomor urut 2 digit sesuai urutan dialog', () => {
  assert.equal(getPerTurnFileName(0, 8, 'wav'), '01.wav');
  assert.equal(getPerTurnFileName(1, 8, 'wav'), '02.wav');
  assert.equal(getPerTurnFileName(9, 10, 'wav'), '10.wav');
  assert.equal(getPerTurnFileName(7, 8, 'mp3'), '08.mp3');
});

test('total turn >= 100 memakai 3 digit', () => {
  assert.equal(getPerTurnFileName(0, 100, 'wav'), '001.wav');
  assert.equal(getPerTurnFileName(99, 100, 'wav'), '100.wav');
});

test('ekstensi file mengikuti mime type audio', () => {
  assert.equal(extensionFromMimeType('audio/wav'), 'wav');
  assert.equal(extensionFromMimeType('audio/x-wav'), 'wav');
  assert.equal(extensionFromMimeType('audio/mp3'), 'mp3');
  assert.equal(extensionFromMimeType('audio/mpeg'), 'mp3');
  assert.equal(extensionFromMimeType('audio/ogg'), 'ogg');
  assert.equal(extensionFromMimeType(''), 'wav');
  assert.equal(extensionFromMimeType('tidak-dikenal'), 'wav');
});

test('payload satu turn: satu turn + satu konfigurasi speaker pemiliknya', () => {
  const { payload, error } = buildSingleTurnPayload({
    turn: TURN_1,
    speakers: SPEAKERS,
  });
  assert.equal(error, null);
  assert.ok(payload);
  assert.equal(payload.turns.length, 1);
  assert.equal(payload.turns[0].text, 'Halo Nek!');
  assert.equal(payload.turns[0].speechMetadata.speaker, 'Speaker 1');
  assert.equal(payload.speakers.length, 1);
  assert.deepEqual(payload.speakers[0], {
    speaker: 'Speaker 1',
    voiceName: 'Puck',
  });
  // Style default speaker ikut karena turn tidak punya style custom.
  assert.equal(payload.turns[0].speechMetadata.style, 'style one');
});

test('payload satu turn: style custom turn menang atas style default', () => {
  const { payload } = buildSingleTurnPayload({
    turn: { ...TURN_1, customStyle: '  marah besar ' },
    speakers: SPEAKERS,
  });
  assert.equal(payload?.turns[0].speechMetadata.style, 'marah besar');
});

test('payload satu turn: speaker tanpa voice ditolak dengan pesan jelas', () => {
  const noVoice: SpeakerConfig[] = [
    { speaker: 'Speaker 1', voiceName: '   ', defaultStyle: '' },
    { speaker: 'Speaker 2', voiceName: 'Leda', defaultStyle: '' },
    { speaker: 'Speaker 3', voiceName: 'Charon', defaultStyle: '' },
  ];
  const { payload, error } = buildSingleTurnPayload({
    turn: TURN_1,
    speakers: noVoice,
  });
  assert.equal(payload, null);
  assert.ok(error?.includes('Speaker 1'), `pesan tanpa nama speaker: ${error}`);
});

test('payload satu turn memakai speaker ke-3 — export per turn tidak kena batas 2 speaker', () => {
  const turn3: ParsedTurn = {
    id: 't3',
    index: 2,
    speaker: 'Speaker 3',
    text: 'Bapak ikut.',
    customStyle: '',
  };
  const { payload, error } = buildSingleTurnPayload({
    turn: turn3,
    speakers: SPEAKERS,
  });
  assert.equal(error, null);
  assert.equal(payload?.speakers[0].speaker, 'Speaker 3');
  assert.equal(payload?.turns[0].speechMetadata.style, 'style three');
});

test('nama file ZIP export per turn jelas', () => {
  assert.equal(PER_TURN_ZIP_FILENAME, 'dialoq-export-per-turn.zip');
});

test('buildPerTurnZip: ZIP berisi file bernomor dengan isi audio utuh (round-trip)', async () => {
  const helloBase64 = Buffer.from('hello-audio-1').toString('base64');
  const worldBase64 = Buffer.from('world-audio-2').toString('base64');
  const blob = buildPerTurnZip([
    { fileName: '01.wav', audioBase64: helloBase64 },
    { fileName: '02.wav', audioBase64: worldBase64 },
  ]);
  assert.equal(blob.type, 'application/zip');
  assert.ok(blob.size > 0);

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const entries = unzipSync(bytes);
  assert.deepEqual(Object.keys(entries).sort(), ['01.wav', '02.wav']);
  assert.equal(Buffer.from(entries['01.wav']).toString(), 'hello-audio-1');
  assert.equal(Buffer.from(entries['02.wav']).toString(), 'world-audio-2');
});
