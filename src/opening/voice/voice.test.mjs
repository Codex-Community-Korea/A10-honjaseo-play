import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {studio} from './server.mjs';
import {synthesize, wav} from './realtime.mjs';
import {defaultCut, model, readCut, review, voicePack} from './script.mjs';

const source = JSON.parse(await readFile(new URL('../../../data/prologue.json', import.meta.url)));
const cut = defaultCut(source.opening.narration);
const line = cut.lines[0];
const selection = {line, voice:'cedar', speed:1};
const pcm = Buffer.alloc(48000);
for (let i = 0; i < pcm.length / 2; i++) pcm.writeInt16LE(Math.round(4000 * Math.sin(i / 12)), 2 * i);

test('D 시간표와 V23 원문을 구분하고 대본 변경을 거절한다', () => {
  assert.deepEqual(cut.lines.map(l => l.startSec), [1.288,13.637,24.905,28.311,33.474,36.5]);
  assert.deepEqual(cut.lines.map(l => l.target.toFixed(3)), ['2.520','1.680','1.836','3.164','1.220','0.920']);
  const opening = {durationSec:47.05, music:{startSec:5}, narration:structuredClone(cut.lines)};
  opening.narration.reverse();
  opening.narration[0].startSec = 37.1;
  assert.equal(readCut({opening}, cut.lines).lines[5].startSec, 37.1);
  opening.narration[0].en = 'Different line';
  assert.throws(() => readCut({opening}, cut.lines));
  assert.throws(() => readCut(source, cut.lines));
});

test('WAV 원본 24 kHz PCM16 mono와 길이를 보존하고 무음 또는 불완전한 음성을 제외한다', () => {
  const data = wav(pcm);
  assert.equal(data.subarray(0,4).toString(), 'RIFF');
  assert.equal(data.readUInt32LE(4), data.length - 8);
  assert.equal(data.subarray(8,16).toString(), 'WAVEfmt ');
  assert.equal(data.readUInt16LE(20), 1);
  assert.equal(data.readUInt16LE(22), 1);
  assert.equal(data.readUInt32LE(24), 24000);
  assert.equal(data.readUInt32LE(28), 48000);
  assert.equal(data.readUInt16LE(34), 16);
  assert.equal(data.readUInt32LE(40), 48000);
  assert.deepEqual(data.subarray(44), pcm);
  assert.throws(() => wav(Buffer.alloc(5000)));
  assert.throws(() => wav(pcm.subarray(0, 6001)));
  assert.throws(() => wav(pcm.subarray(0, 1000)));
});

function fake({status = 'completed', transcript = 'Apollo eleven. First man.', failure, silent = false} = {}) {
  const messages = [];
  class Socket {
    constructor(url, config) {
      assert.equal(url, 'wss://api.openai.com/v1/realtime?model=' + model);
      assert.equal(config.headers.Authorization, 'Bearer offline');
      if (!silent) this.emit('session.created');
    }
    emit(type, detail = {}) {
      queueMicrotask(() => this.onmessage({data:JSON.stringify({type,...detail})}));
    }
    send(raw) {
      const msg = JSON.parse(raw);
      messages.push(msg);
      if (msg.type === 'session.update') this.emit('session.updated');
      if (msg.type !== 'response.create') return;
      if (failure) return this.emit('error', {error:{message:'must never be forwarded', code:failure}});
      for (const part of [pcm.subarray(0,4796), pcm.subarray(4796)]) {
        this.emit('response.output_audio.delta', {delta:part.toString('base64')});
      }
      this.emit('response.output_audio.done');
      this.emit('response.output_audio_transcript.done', {transcript});
      this.emit('response.done', {response:{status}});
    }
    close() { queueMicrotask(() => this.onclose()); }
  }
  return {messages, Socket};
}

const run = (client, signal = new AbortController().signal) => synthesize('offline', selection, signal, client.Socket);

test('모의 Realtime 이벤트에서 원문 한 줄만 보내고 오디오 조각을 차례대로 이어 붙인다', async () => {
  const client = fake();
  const take = await run(client);
  const [update, utterance, create] = client.messages;
  assert.equal(update.session.audio.output.voice, 'cedar');
  assert.equal(update.session.audio.output.format.rate, 24000);
  assert.equal(utterance.item.content[0].text, line.en);
  assert.equal(create.type,'response.create');
  assert.equal(take.seconds, 1);
  assert.equal(review(line, take).ready, true);
  assert.deepEqual(Buffer.from(take.data,'base64'), wav(pcm));
});

test('취소, 응답 중단, 발화 기록 누락과 API 오류는 녹음으로 인정하지 않는다', async () => {
  await assert.rejects(run(fake({status:'incomplete'})), /incomplete/);
  await assert.rejects(run(fake({status:'cancelled'})), /incomplete/);
  await assert.rejects(run(fake({transcript:''})), /transcript/);
  await assert.rejects(run(fake({failure:'insufficient_quota'})), /^Error: quota$/);
  await assert.rejects(run(fake({failure:'credit_balance_exhausted'})), /^Error: balance$/);
  await assert.rejects(run(fake({failure:'rate_limit_exceeded'})), /^Error: rate$/);
  const ac = new AbortController();
  const pending = run(fake({silent:true}), ac.signal);
  ac.abort();
  await assert.rejects(pending, /cancel/);
});

test('부분 묶음에는 완료된 원문과 접두어 없는 base64 WAV만 넣는다', async () => {
  const demo = await run(fake());
  const takes = Object.fromEntries(cut.lines.map(l => [l.id, {...demo, en:l.en, transcript:l.en}]));
  takes.n1.transcript = 'Apollo ELEVEN — first man';
  takes.n3.transcript = "We're heading to the Moon, not for a dream";
  takes.n3.seconds = 3;
  assert.equal(review(cut.lines[2], takes.n3).ready, true);
  assert.equal(review(cut.lines[2], takes.n3).label, '+1.164초');
  assert.equal(voicePack(cut.lines, takes).clips.length, 6);
  delete takes.n2;
  takes.n3.seconds = 3.407;
  takes.n4.transcript += ' More.';
  takes.n5.en = 'Rewritten';
  const data = voicePack(cut.lines, takes);
  assert.deepEqual(data, {format:'second-man.voices.v1', clips:[line, cut.lines[5]].map(l => ({
    id:l.id, en:l.en, data:demo.data
  }))});
  assert.ok(data.clips.every(c => c.data.startsWith('UklGR')));
  assert.deepEqual(voicePack(cut.lines, {}).clips, []);
  assert.deepEqual(voicePack(cut.lines, {n1:{...demo, data:''}}).clips, []);
  assert.deepEqual(voicePack(cut.lines, {n1:{...demo, transcript:undefined}}).clips, []);
});

test('로컬 HTTP에서 지정한 설정과 대사만 사용하고 내부 오류를 그대로 노출하지 않는다', async t => {
  let calls = 0;
  const server = studio({
    sourceOfKey: async () => 'saved', getKey: async () => 'offline',
    saveKey: async () => 'saved', check: async () => { throw Error('private-api-detail'); },
    record: async (key, options, signal) => {
      calls++;
      return synthesize(key, options, signal, fake().Socket);
    }
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (path, body, origin = base) => fetch(base + '/api/' + path, {method:'POST', body:JSON.stringify(body),
    headers:{'Content-Type':'application/json', Origin:origin}});
  const status = await (await fetch(base + '/api/studio')).json();
  assert.deepEqual(status.cut, cut);
  assert.equal(status.source, 'saved');
  const choice = {id:'n1', voice:'cedar', speed:1};
  assert.equal((await post('record', choice, 'http://localhost:3000')).status,403);
  assert.equal((await post('record', {...choice, id:'n7'})).status,400);
  assert.equal((await post('record', {...choice, speed:2})).status,400);
  assert.equal((await post('record', {...choice, en:'Replacement'})).status,400);
  assert.equal(calls,0);
  assert.equal((await fetch(base + '/key.mjs')).status,404);
  assert.equal((await fetch(base + '/.env.local')).status,404);
  assert.equal((await fetch(base + '/setup.ps1')).status,404);
  const check = await post('check', {});
  assert.equal(check.status, 502);
  assert.doesNotMatch(await check.text(), /private-api-detail/);
  const result = await (await post('record', choice)).json();
  assert.equal(calls,1);
  assert.equal(result.data, wav(pcm).toString('base64'));
  assert.equal(review(line, result).ready,true);
});
