import {model, voices, speeds, readCut, review, voicePack} from './script.mjs';

const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const sec = n => n.toFixed(3) + '초';
const title = s => s[0].toUpperCase() + s.slice(1);
const audio = new Audio();
const bank = {};
let cut, source, selected = 0, busy = false, db, activeURL, controller, frame;
const current = () => cut.lines[selected];
const takeOf = id => bank[id]?.takes[bank[id].choice];
const missing = () => cut.lines.filter(l => !takeOf(l.id));
const pack = () => voicePack(cut.lines, Object.fromEntries(cut.lines.map(l => [l.id, takeOf(l.id)])));
const configured = () => source === 'env' || source === 'saved';
const onyx = () => $('voice').value === 'onyx';

function notify(message, warning = false) {
  $('note').classList.toggle('warn', warning);
  $('note').textContent = message;
}

async function request(path, body, signal) {
  const options = body ? {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body), signal
  } : {};
  let result;
  try {
    result = await fetch('/api/' + path, options);
  } catch (e) {
    if (e.name === 'AbortError') throw Error('생성을 중지했습니다. 완료된 녹음은 남아 있습니다.');
    throw Error('로컬 음성 제작 서버의 실행 상태를 확인하세요.');
  }
  const data = await result.json();
  if (!result.ok) throw Error(data.error || '음성 제작 서버에 요청을 보낼 수 없습니다.');
  return data;
}

// Store audio and take selections locally, independent of the Windows credential.
function completed(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function restore() {
  const open = indexedDB.open('second-man-opening-voices', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('takes');
  db = await completed(open);
  const store = db.transaction('takes').objectStore('takes');
  await Promise.all(cut.lines.map(async line => {
    const slot = await completed(store.get(line.id));
    if (slot && slot.takes[slot.choice]?.en === line.en) bank[line.id] = slot;
  }));
}

// OpenAI.fm doesn't provide a transcript. Each bundled take was checked by ear.
async function loadOnyx() {
  const bundle = await request('onyx');
  if (bundle.format !== 'second-man.voices.v1') throw Error('Onyx 묶음 형식을 확인하세요.');
  const takes = cut.lines.map(({id, en}) => {
    const clip = bundle.clips.find(c => c.id === id && c.en === en);
    if (!clip) throw Error('Onyx 대본을 확인하세요.');
    const bytes = atob(clip.data);
    const take = {en, transcript: en, data: clip.data, seconds: (bytes.length - 44) / 48000,
      voice:'onyx', speed:1, source:'OpenAI.fm'};
    if (bytes.slice(0, 4) !== 'RIFF' || !review(cut.lines.find(l => l.id === id), take).ready)
      throw Error('Onyx 녹음 길이를 확인하세요.');
    return {id, take};
  });
  for (const {id, take} of takes) {
    const slot = bank[id] ??= {choice:0, takes:[]};
    slot.takes = slot.takes.filter(t => t.source !== 'OpenAI.fm');
    slot.takes.unshift(take);
    slot.choice = 0;
  }
}

async function save(id) {
  if (!db) return;
  try {
    const tx = db.transaction('takes', 'readwrite');
    tx.objectStore('takes').put(bank[id], id);
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = reject;
    });
  } catch { db = null; }
}

function download(blob, name) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.download = name;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function text(parent, value, cls = '') {
  const el = document.createElement('span');
  el.textContent = value;
  el.className = cls;
  parent.append(el);
  return el;
}

function layout() {
  const pct = time => 100 * time / cut.durationSec + '%';
  $('length').textContent = cut.durationSec.toFixed(2) + ' s';
  $('music').style.marginLeft = pct(cut.musicStart);
  $('music').firstElementChild.textContent = '♪　바흐 · Air　' + cut.musicStart.toFixed(2) + '초';
  $('ticks').replaceChildren();
  $('track').replaceChildren();
  $('track').style.setProperty('--second', pct(1));
  const tickSize = Math.max(1, Math.round(cut.durationSec / 10));
  for (let t = 0; t < cut.durationSec - 0.7 * tickSize; t += tickSize) {
    text($('ticks'), pad(t)).style.left = pct(t);
  }
  text($('ticks'), cut.durationSec.toFixed(2)).style.left = '100%';
  $('lines').replaceChildren();
  cut.lines.forEach((line, i) => {
    const marker = document.createElement('button');
    marker.style.left = pct(line.startSec);
    marker.textContent = i + 1;
    marker.title = sec(line.startSec) + ' · ' + line.en;
    marker.setAttribute('aria-label', marker.title);
    $('track').append(marker);
    const row = document.createElement('button');
    row.className = 'line';
    text(row, pad(i + 1), 'index mono');
    text(row, line.en, 'words').lang = 'en';
    text(row, line.startSec.toFixed(3) + ' s', 'mono');
    text(row, line.ko.replaceAll('\n', ' '), 'ko');
    text(row, '', 'result');
    row.onclick = marker.onclick = () => {
      selected = i;
      render();
      if (matchMedia('(max-width:830px)').matches) document.querySelector('.desk').scrollIntoView({block:'nearest'});
    };
    $('lines').append(row);
  });
}

function controls() {
  const available = configured();
  $('lamp').classList.toggle('on', available);
  $('keyText').textContent = available ? 'API 키 설정됨' : 'API 키 설정';
  $('source').textContent = ({
    env: '서버의 OPENAI_API_KEY 설정을 사용합니다. 만료 시 같은 위치에서 키를 갱신하세요.',
    saved: 'Windows 계정에 키가 저장돼 있습니다.',
    missing: '이 PC에 저장된 키가 없습니다.',
    unavailable: 'Windows 키 저장소를 확인할 수 없습니다.'
  })[source];
  $('next').hidden = available || onyx();
  $('check').disabled = !available;
  $('saveKey').disabled = source === 'env';
  $('record').disabled = busy || (!available && !onyx());
  $('batch').hidden = onyx();
  $('fm').hidden = !onyx();
  $('batch').disabled = busy || !available || !missing().length;
  for (const id of ['keyButton','setup','load','speed','voice']) $(id).disabled = busy;
  $('speed').disabled ||= onyx();
  $('pack').disabled = busy || !pack().clips.length;
  $('stop').hidden = !controller;
  $('verb').textContent = onyx() ? 'A안 듣기' : controller ? '생성 중…' : takeOf(current().id) ? '다시 생성' : '음성 생성';
  $('format').textContent = (onyx() ? 'OpenAI.fm · Onyx' : model) + '　/　PCM 24 kHz · 16 bit · Mono';
}

function waveform(bytes) {
  const canvas = $('wave');
  const ctx = canvas.getContext('2d');
  const samples = new Int16Array(bytes.buffer, 44);
  canvas.width = 900;
  canvas.height = 140;
  ctx.fillStyle = '#a6deea';
  for (let x = 0; x < canvas.width; x += 4) {
    let peak = 0;
    const end = (x + 4) * samples.length / canvas.width;
    for (let j = Math.floor(x * samples.length / canvas.width); j < end; j++) {
      peak = Math.max(peak, Math.abs(samples[j]));
    }
    const h = Math.max(1, peak * 69 / 32768);
    ctx.fillRect(x, 70 - h, 2.6, h * 2);
  }
}

function playbackClock() {
  cancelAnimationFrame(frame);
  const take = takeOf(current().id);
  if (!take) return;
  const ratio = Math.min(1, (audio.currentTime || 0) / take.seconds);
  $('seek').value = Math.round(ratio * 1000);
  $('cursor').style.left = ratio * 100 + '%';
  $('time').textContent = (audio.currentTime || 0).toFixed(2) + ' / ' + take.seconds.toFixed(2) + ' s';
  $('play').textContent = audio.paused ? '▶' : 'Ⅱ';
  $('play').setAttribute('aria-label', audio.paused ? '미리 듣기' : '일시 정지');
  if (!audio.paused) frame = requestAnimationFrame(playbackClock);
}

function showTake(line) {
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  cancelAnimationFrame(frame);
  if (activeURL) URL.revokeObjectURL(activeURL);
  const slot = bank[line.id];
  const take = takeOf(line.id);
  $('takes').replaceChildren(new Option('녹음 없음'));
  $('time').textContent = '';
  $('play').textContent = '▶';
  $('play').setAttribute('aria-label', '미리 듣기');
  $('target').textContent = '목표 ' + sec(line.target) + '　·　' +
    (line.startSec + line.limit < cut.durationSec - .0001 ? '다음 대사까지 ' : '영상 끝까지 ') + sec(line.limit);
  $('delta').textContent = '';
  for (const id of ['takes','play','seek','wav']) $(id).disabled = !take;
  for (const id of ['wave','comparison','cursor']) $(id).hidden = !take;
  $('empty').hidden = !!take;
  if (!take) return;
  $('takes').replaceChildren(...slot.takes.map((v, i) =>
    new Option('T' + pad(i + 1) + ' · ' + title(v.voice) + ' · ' + v.speed.toFixed(2) + '×', i)));
  $('takes').value = slot.choice;
  const bytes = Uint8Array.from(atob(take.data), c => c.charCodeAt(0));
  activeURL = URL.createObjectURL(new Blob([bytes], {type: 'audio/wav'}));
  audio.src = activeURL;
  waveform(bytes);
  playbackClock();
  const result = review(line, take);
  $('match').textContent = take.source === 'OpenAI.fm' ? '청취 확인' :
    result.exact ? '발화 기록 일치' : '발화 기록 불일치';
  $('match').classList.toggle('warn', !result.exact);
  $('said').textContent = take.transcript;
  $('delta').textContent = '실제 ' + sec(take.seconds) + ' (' + (result.diff >= 0 ? '+' : '') + sec(result.diff) + ')';
  $('delta').classList.toggle('warn', result.diff > .0005 || result.overlap);
  const warnings = [];
  if (!result.exact) warnings.push('대본과 달라 묶음에서 제외합니다.');
  if (result.overlap) warnings.push('다음 대사 또는 영상 끝을 넘어 묶음에서 제외합니다.');
  else if (result.diff > .0005) warnings.push('목표보다 깁니다. 편집기에서 자막 끝을 확인하세요.');
  $('warning').textContent = warnings.join(' ');
  $('wav').onclick = () => download(new Blob([bytes], {type:'audio/wav'}), line.id + '.wav');
}

function render() {
  const line = current();
  $('count').textContent = pack().clips.length + ' / 6 완료';
  $('quote').textContent = line.en;
  $('translation').textContent = line.ko;
  $('number').textContent = pad(selected + 1);
  cut.lines.forEach((l, i) => {
    const mark = $('track').children[i], row = $('lines').children[i];
    const take = takeOf(l.id), result = review(l, take);
    for (const el of [row, mark]) el.setAttribute('aria-pressed', i === selected);
    mark.style.width = 100 * Math.min(take?.seconds ?? l.target, cut.durationSec - l.startSec) / cut.durationSec + '%';
    mark.classList.toggle('ready', result.ready);
    const label = row.querySelector('.result');
    label.textContent = result.label;
    label.className = 'result ' + (!take ? '' : result.ready && result.diff <= .0005 ? 'ok' : 'warn');
  });
  controls();
  showTake(line);
}

async function run(fn) {
  if (busy) return;
  busy = true;
  controls();
  try { await fn(); }
  catch (e) { notify(e.message, true); }
  finally { busy = false; controller = null; controls(); }
}

function generate(lines) {
  run(async () => {
    controller = new AbortController();
    controls();
    const voice = $('voice').value, speed = Number($('speed').value);
    let recorded = 0;
    for (const line of lines) {
      if (controller.signal.aborted) break;
      selected = cut.lines.indexOf(line);
      render();
      notify(pad(selected + 1) + '번 대사를 생성하고 있습니다.　' + (recorded + 1) + ' / ' + lines.length);
      const take = await request('record', {id:line.id, voice, speed}, controller.signal);
      const slot = bank[line.id] ??= {choice:0, takes:[]};
      slot.takes.push(take);
      slot.choice = slot.takes.length - 1;
      recorded++;
      await save(line.id);
      render();
    }
    const excluded = cut.lines.filter(l => takeOf(l.id) && !review(l, takeOf(l.id)).ready);
    const result = excluded.length
      ? excluded.map(l => l.id).join(', ') + '은 묶음에서 제외했습니다. 대본과 길이를 확인하세요.'
      : '발화 기록과 실제 발음을 함께 확인하세요.';
    notify(recorded + '개 녹음을 추가했습니다. ' + (db ? result
      : '브라우저에 저장할 수 없습니다. 창을 닫기 전에 내보내세요.'), !db || !!excluded.length);
  });
}

function setup() {
  $('options').close();
  run(async () => {
    notify('별도 Windows 창에서 키를 입력하세요. 5분 뒤에 창이 닫힙니다.');
    source = (await request('setup', {})).source;
    notify('이 Windows 계정에 저장했습니다. 첫 대사로 목소리를 확인하세요.');
  });
}

function bind() {
  $('keyButton').onclick = () => $('options').showModal();
  $('setup').onclick = $('saveKey').onclick = setup;
  $('check').onclick = () => {
    $('options').close();
    run(async () => {
      notify('OpenAI에서 모델을 조회하고 있습니다.');
      await request('check', {});
      notify('모델 조회에 성공했습니다. 실제 발음과 합성 권한은 첫 생성에서 확인하세요.');
    });
  };
  $('load').onclick = () => $('file').click();
  $('file').onchange = () => run(async () => {
    const file = $('file').files[0];
    $('file').value = '';
    if (!file) return;
    if (file.size > 2_000_000) throw Error('녹음을 제외한 시간표 JSON을 선택하세요.');
    let data;
    try { data = JSON.parse((await file.text()).replace(/^\uFEFF/, '')); }
    catch { throw Error('시간표 JSON을 읽을 수 없습니다.'); }
    cut = readCut(data, cut.lines);
    layout();
    render();
    notify(file.name + ' 시간표를 이 화면에 적용했습니다. 새로고침하면 기본 시간표로 돌아갑니다.');
  });
  $('voice').onchange = () => {
    if (onyx()) $('speed').value = '1';
    controls();
    notify(onyx() ? 'A안 듣기에서 Onyx 여섯 줄을 두 가지 길이로 재생할 수 있습니다.' :
      '새 녹음은 Realtime API로 생성됩니다. 저장된 Onyx 녹음은 테이크 목록에 남습니다.');
  };
  $('record').onclick = () => {
    if (!onyx()) return generate([current()]);
    audio.pause();
    $('listen').showModal();
    $('short').currentTime = 0;
    $('short').play().catch(() => notify('재생 버튼을 눌러 주세요.'));
  };
  $('short').onplay = () => $('timed').pause();
  $('timed').onplay = () => $('short').pause();
  $('listen').onclose = () => { $('short').pause(); $('timed').pause(); };
  $('batch').onclick = () => {
    const n = missing().length;
    $('batchInfo').textContent = '녹음이 없는 ' + n + '줄을 ' + title($('voice').value) + ' ' +
      Number($('speed').value).toFixed(2) + '×로 한 번씩 생성합니다. OpenAI API 사용료가 발생할 수 있습니다.';
    $('confirmBatch').returnValue = '';
    $('confirmBatch').showModal();
  };
  $('confirmBatch').onclose = () => {
    if ($('confirmBatch').returnValue === 'start') generate(missing());
  };
  $('stop').onclick = () => controller?.abort();
  $('takes').onchange = async () => {
    const id = current().id;
    bank[id].choice = Number($('takes').value);
    render();
    await save(id);
    if (!db) notify('테이크 선택을 저장할 수 없습니다. 창을 닫기 전에 내보내세요.', true);
  };
  $('play').onclick = () => {
    if (audio.paused) audio.play().catch(() => notify('이 브라우저에서 음성을 재생하지 못했습니다.', true));
    else audio.pause();
  };
  $('seek').oninput = () => {
    audio.currentTime = Number($('seek').value) * takeOf(current().id).seconds / 1000;
    playbackClock();
  };
  audio.onplay = audio.onpause = audio.onended = playbackClock;
  $('pack').onclick = () => {
    const data = pack();
    if (!data.clips.length) return;
    download(new Blob([JSON.stringify(data)], {type:'application/json'}), 'SECOND-MAN.voices.json');
    notify(data.clips.length + '줄을 내보냈습니다. 편집기에서 음성 묶음 JSON을 불러오세요.');
  };
}

async function start() {
  const data = await request('studio');
  cut = data.cut;
  source = data.source;
  $('license').hidden = !data.font;
  try { await restore(); } catch { db = null; }
  let warning;
  try {
    await loadOnyx();
    $('voice').add(new Option('Onyx · A', 'onyx'));
  } catch { warning = '기본 Onyx 묶음을 읽지 못했습니다. 서버와 대본을 확인하세요.'; }
  for (const v of voices) $('voice').add(new Option(title(v), v));
  for (const speed of speeds) $('speed').add(new Option(speed.toFixed(2) + '×', speed));
  $('speed').value = '1';
  bind();
  layout();
  render();
  if (warning) notify(warning, true);
  else if (onyx()) notify('Onyx 여섯 줄을 불러왔습니다. 녹음의 길이에 맞춰 편집기에서 독백 끝이 조정됩니다.');
  else if (!db) notify('브라우저에 녹음을 저장할 수 없습니다. 창을 닫기 전에 내보내세요.', true);
  else if (source === 'unavailable') notify('Windows 설정을 확인할 수 없습니다. 서버를 다시 시작하세요.', true);
  else if (!configured()) notify('Windows에 API 키를 한 번 설정하면 대사별로 음성을 생성할 수 있습니다.');
  else notify('발화 기록이 대본과 일치하고 다음 대사와 겹치지 않는 녹음만 묶음으로 내보냅니다.');
}

start().catch(e => notify(e.message, true));
