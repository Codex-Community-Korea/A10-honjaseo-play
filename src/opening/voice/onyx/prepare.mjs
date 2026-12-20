// Offline preparation of the reviewed OpenAI.fm recordings. No API calls.
// Run from src/opening/voice after the local decoder install described in README.md.
import {readFile, writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {MPEGDecoder} from '../node_modules/audio-tools/node_modules/mpg123-decoder/index.js';
import {defaultCut, sampleRate, voicePack} from '../script.mjs';
import {wav} from '../realtime.mjs';

const here = path => new URL(path, import.meta.url);
const script = JSON.parse(await readFile(here('../../../../data/prologue.json'), 'utf8'));
const cut = defaultCut(script.opening.narration);
const frames = seconds => Math.round(seconds * sampleRate);
// These are the words verified by listening to each take. The web demo supplies no transcript.
const reviewed = [
  ['Apollo 11. First Man.'],
  ['They crossed the dark for a dream.', .205, 2.795],
  ['We’re heading to the Moon—not for a dream,', .040, 2.480],
  ['but to pull fuel from the dust before Earth’s lights go out.', .470, 4.190],
  ['Half a century later,', .300, 1.940],
  ['the second step.', .360, 1.680]
];

// Match voiced energy to the approved n1, ignoring the long pauses in both comparison takes.
function activeRms(samples) {
  const energies = [];
  const block = frames(.1);
  for (let i = 0; i + block <= samples.length; i += block / 2) {
    let energy = 0;
    for (let j = i; j < i + block; j++) energy += samples[j] ** 2;
    energies.push(energy / block);
  }
  const threshold = Math.max(...energies) * 10 ** (-18 / 10);
  const voiced = energies.filter(e => e > threshold);
  return Math.sqrt(voiced.reduce((sum, e) => sum + e, 0) / voiced.length);
}

const n1 = await readFile(here('../auditions/A-onyx.wav'));
assert.equal(n1.readUInt32LE(24), sampleRate);
const reference = Float32Array.from(new Int16Array(n1.buffer, n1.byteOffset + 44, (n1.length - 44) / 2),
                                    sample => sample / 32768);
const target = activeRms(reference);
const decoder = new MPEGDecoder();
await decoder.ready;

async function prepare(id, from, to) {
  const data = decoder.decode(await readFile(here('source/' + id + '.mp3')));
  assert.equal(data.errors.length, 0);
  assert.equal(data.sampleRate, sampleRate);
  const [mono, right] = data.channelData;
  assert(!right || mono.every((value, i) => value === right[i]));
  assert(mono.length >= frames(to));
  const samples = mono.slice(frames(from), frames(to));
  await decoder.reset();
  const gain = target / activeRms(samples);
  const pcm = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const edge = Math.min(1, i / frames(.008), (samples.length - 1 - i) / frames(.022));
    const v = samples[i] * gain * (.5 - .5 * Math.cos(Math.PI * edge));
    assert(Math.abs(v) < .95, id + ' peak');
    pcm.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  return wav(pcm);
}

const full = Buffer.alloc(frames(cut.durationSec) * 2);
const preview = [];
const selected = {};
for (const [i, line] of cut.lines.entries()) {
  const {id, en, startSec, limit} = line;
  const [transcript, from, to] = reviewed[i];
  assert.equal(en, transcript);
  const bytes = i ? await prepare(id, from, to) : n1;
  const pcm = bytes.subarray(44);
  const seconds = pcm.length / (2 * sampleRate);
  assert(seconds + .375 <= limit, id + ' subtitle tail');
  selected[id] = {en, transcript, seconds, data: bytes.toString('base64')};
  pcm.copy(full, frames(startSec) * 2);
  preview.push(pcm);
  if (i < 5) preview.push(Buffer.alloc(2 * frames(Math.min(1.5, limit - seconds))));
  console.log(id, startSec.toFixed(3), seconds.toFixed(3), (startSec + seconds).toFixed(3),
              (limit - seconds - .375).toFixed(3));
}
decoder.free();
const pack = voicePack(cut.lines, selected);
assert.equal(pack.clips.length, 6);
for (const clip of pack.clips) await writeFile(here(clip.id + '.wav'), Buffer.from(clip.data, 'base64'));
await writeFile(here('SECOND-MAN.voices.json'), JSON.stringify(pack));
await writeFile(here('Onyx-preview.wav'), wav(Buffer.concat(preview)));
await writeFile(here('Onyx-47s.wav'), wav(full));
