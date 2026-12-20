import {mkdir, readFile, writeFile, rename} from 'node:fs/promises';
import {cut, messages} from './server.mjs';
import {apiKey} from './key.mjs';
import {synthesize} from './realtime.mjs';
import {voicePack, review, speeds, voices, model} from './script.mjs';

const folder = new URL('./takes/', import.meta.url);
const path = name => new URL(name, folder);
const entries = {};

async function save(name, data) {
  await writeFile(path(name + '.tmp'), data);
  await rename(path(name + '.tmp'), path(name));
}

async function exportTakes() {
  const report = [];
  for (const line of cut.lines) {
    const take = entries[line.id];
    if (!take) continue;
    const {id, startSec, target, limit} = line;
    const {voice, speed, seconds, transcript, en} = take;
    const result = review(line, take);
    report.push({id, startSec, target, limit, seconds, en, transcript, voice, speed, ...result});
    console.log(id, seconds.toFixed(3) + '초', result.label);
  }
  const pack = voicePack(cut.lines, entries);
  await save('review.json', JSON.stringify({aiGenerated:true, model, report}, null, 2));
  await save('SECOND-MAN.voices.json', JSON.stringify(pack));
  console.log('묶음에 포함한 대사', pack.clips.length, '/ 6');
}

async function main() {
  const args = process.argv.slice(2);
  const voice = args.find(a => voices.includes(a)) ?? 'cedar';
  const speed = Number(args.find(a => speeds.includes(Number(a))) ?? 1);
  const ids = args.filter(a => a !== voice && Number(a) !== speed);
  if (!ids.length || !ids.every(id => cut.lines.some(line => line.id === id))) throw Error('input');
  await mkdir(folder, {recursive:true});
  for (const {id} of cut.lines) {
    try {
      entries[id] = JSON.parse(await readFile(path(id + '.json'), 'utf8'));
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
  }
  const key = await apiKey();
  for (const line of cut.lines.filter(l => ids.includes(l.id))) {
    const {id} = line;
    const prior = entries[id];
    if (review(line, prior).ready) continue;
    const take = await synthesize(key, {line, voice, speed}, new AbortController().signal);
    if (prior) await save(id + '-' + Date.now() + '.json', JSON.stringify(prior));
    await save(id + '.json', JSON.stringify(take));
    await save(id + '.wav', Buffer.from(take.data, 'base64'));
    entries[id] = take;
    await exportTakes();
  }
}

main().catch(e => {
  console.error(Object.hasOwn(messages, e.message) ? messages[e.message] : '파일 또는 연결 상태를 확인하세요.');
  process.exitCode = 1;
});
