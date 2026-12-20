import { createMission, locks, mission02 } from './index.mjs';
import { panels, createPanel } from './catalog.mjs';
import { selectedVariants } from './selection.mjs';
import { drawScene } from './scene.mjs';
import { sound } from './sound.mjs';

const $ = id => document.getElementById(id);
const menu = $('menu');
const panel = $('panel');
const chapters = ['통신 모듈 설정', '통신 시험', '공동 귀환', '거주동 전력 인계', '단독 귀환'];
const units = { 1: '통신 모듈', 2: '송신 시험', 4: '전력 배전반' };
const devices = [1, 2, 4];
const choices = { ...selectedVariants };
let game, demo, demoAct = 1, clock = 0, last, seen, lastPanel, pan = 0, targetPan = 0;
const comparing = () => !game;
const selection = () => devices.map(act => choices[act]).join(' · ');
const keyMap = new Set(['KeyW','KeyA','KeyS','KeyD','KeyE']);
const button = (html, action, pressed) => {
  const b = document.createElement('button');
  b.innerHTML = html;
  if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed));
  b.addEventListener('click', () => { b.blur(); action(); });
  return b;
};

function clear() {
  if (menu.open) menu.close();
  game?.destroy();
  demo?.destroy();
  sound.stop();
  game = demo = lastPanel = seen = null;
  clock = pan = 0;
  last = performance.now();
  panel.replaceChildren();
}
function compare(act, variant = choices[act]) {
  clear();
  choices[act] = variant;
  demoAct = act;
  demo = createPanel(act, variant);
  $('devices').replaceChildren(...devices.map(n =>
    button(`<small>0${n}</small>${units[n]}`, () => compare(n), act === n)));
  $('tabs').replaceChildren(...Object.entries(panels[act]).map(([id, [name]]) =>
    button(`<small>${id}</small>${name}`, () => compare(act, id), id === variant)));
  render();
}
function play(act = 1) {
  clear();
  game = createMission({ reviewAct: act, variants: choices, onCue: sound.play });
  render();
}

function pause() {
  if (menu.open) return;
  (game || demo).cancel();
  sound.stop();
  const current = game?.read().act ?? demoAct;
  $('chapters').replaceChildren(...chapters.map((name, i) =>
    button(`<small>ACT 0${i+1}</small>${name}${i+1 === current ? '<b>현재 구간</b>' : ''}`, () => play(i+1))));
  $('compare').hidden = comparing();
  menu.showModal();
}
function resume() {
  menu.close();
  last = performance.now();
  render();
}
$('pause').onclick = pause;
$('resume').onclick = resume;
$('restart').onclick = () => play();
$('compare').onclick = () => compare(panels[game.read().act] ? game.read().act : demoAct);
menu.addEventListener('cancel', e => { e.preventDefault(); resume(); });
$('sound').onclick = () => {
  const enabled = sound.toggle();
  $('sound').setAttribute('aria-pressed', String(enabled));
  $('sound').setAttribute('aria-label', enabled ? '소리 끄기' : '소리 켜기');
  $('sound').querySelector('span').textContent = enabled ? '소리 켬' : '소리 끔';
  $('sound').blur();
};

const scenes = {
  tracks: ['월면  /  착륙선 하부', '먼저 내린 사람', '“발자국을 따라와. 삼각 03이야.”', '발자국 따라가기'],
  install: ['설치대  /  △ 03', '통신 모듈 결합', '선내에서 맞춘 표식과 설치대 번호가 일치한다.', '모듈 장착'],
  sample: ['수신 대기', '▁▁▂▇▃▁▁', '가느다란 잡음이 한 번 섞였다.'],
  retry: ['수신 기록  /  01', '“…방금 뭐였지?”', '“응? 한 번 더 보내 봐.”', '같은 신호 재시험'],
  clean: ['수신  /  02', '신호 정상', '두 번째에는 잡음이 없다.'],
  inbound: ['착륙선 하부', '“됐어. 같이 돌아가자.”', '', '에어록 진입'],
  hatch: ['에어록  /  외문 닫힘', '두 사람의 숨소리', '', '외문 잠금 · 선내 복귀'],
  together: ['선내', '“시험할 때, 너도 들었어?”', '', '대답 듣기'],
  joke: ['동료', '“뭘? …이 무전기 봐라.”', '“우주국 연구비가 다 어디로 가는지.”', '시험 기록 확인'],
  brief: ['임무 02', '거주동 전력 공급', mission02, '두 번째 외출'],
  outside: ['월면  /  배전반', '“나는 거주동 쪽에 있을게.”', '“전원 들어오면 여기서 확인할게.”', '배전반 열기'],
  wire: ['주전원 투입', '전력 인계 중', '배선 통전'],
  guides: ['주전원 투입', '전력 인계 중', '배선 통전　→　유도등 점등'],
  powered: ['임무 02 완료', '전력 공급 완료', '배선 통전　→　유도등 점등　→　거주동 점등<br><b>가압 미확인</b>', '동료에게 가압 확인 요청'],
  cut: ['전력 공급 완료  /  가압 미확인', '“여기도 불 들어왔다. 이제 압력만 확…”', '▁▁▂▇▃▁▁　[통신 끊김]'],
  search: ['전력 공급 완료  /  가압 미확인', '“……들려?”', '', '거주동 앞 살피기'],
  call: ['근거리 무전', '거주동 앞에 아무도 없다.', '', '동료 호출'],
  transmit: ['근거리 무전', '송신 중', 'E에서 손을 떼면 수신 대기로 전환합니다.'],
  wait: ['근거리 무전', '수신 대기', '▁▁▁▁▁▁▁'],
  home: ['착륙선 하부', '같은 발자국', '', '에어록 진입'],
  hatchSolo: ['에어록  /  외문 닫힘', '헬멧 안에서 숨이 울린다.', '', '외문 잠금 · 선내 복귀'],
};

function record(row) {
  const shape = row.interference ? 'M0 29H120l4 -6 4 22 5 -39 5 28 4 -9 4 4H250' : 'M0 29H250';
  return `<div class="record"><small>0${row.round}</small>${row.round === 1 ? '첫 시험' : '재시험'}
    <svg viewBox="0 0 250 52" aria-hidden="true"><path d="M10 45V10H69V45" stroke="#558b8a" fill="none" stroke-width="2"/>
    <path d="${shape}" stroke="${row.interference ? '#f4be75' : '#9ee9e2'}" stroke-width="2.5" fill="none"/></svg>
    <b>${row.interference ? '수신 변동' : '정상 수신'}</b></div>`;
}
function displayLock(state) {
  panel.innerHTML = `<section class="lock-page">
    <div class="page-label">EVA　/　월면 진입 절차</div><div class="lock-grid"></div>
    <p class="${state.error ? 'wrong' : ''}">${state.error || (state.phase === 'vent' ? '감압 중…' : '외문은 감압을 마친 뒤에 열 수 있습니다.')}</p></section>`;
  const grid = panel.querySelector('.lock-grid');
  locks.forEach((label, i) => {
    const checked = i < state.checked;
    const b = button(`<small>0${i+1}</small>${label}<b>${checked ? '✓' : i === state.cursor ? 'E' : ''}</b>`,
      () => { game.operateLock(i); render(); });
    b.className = checked ? 'ready' : i === state.cursor ? 'selected' : '';
    b.disabled = checked || state.phase === 'vent';
    grid.append(b);
  });
}

function showChoices() {
  const wrap = $('legend');
  wrap.innerHTML = `<div class="choose"><span>선택한 조합</span><code>${selection()}</code></div>`;
  const group = wrap.firstChild;
  const again = button('다시 풀기', () => compare(demoAct));
  again.className = 'again';
  group.append(again, button('이 조합으로 시작　→', () => play()));
}
function action(label) {
  const b = document.createElement('button');
  b.className = 'action';
  b.innerHTML = `<kbd>E</kbd> ${label}`;
  b.addEventListener('click', () => {
    input('E', true);
    input('E', false);
  });
  $('legend').replaceChildren(b);
}
function render() {
  const state = game?.read();
  const act = state?.act ?? demoAct;
  const puzzle = game?.puzzle ?? demo;
  const phase = state?.phase ?? 'compare';
  const lock = phase === 'lock' || phase === 'vent';
  const key = [phase, state?.cursor, state?.error, state?.checked, state?.calls, demo?.done].join('/');
  if (key === seen && puzzle === lastPanel) return;
  seen = key;
  targetPan = pan = 0;
  drawScene($('scene'), state, pan);
  $('devices').hidden = $('tabs').hidden = !comparing();
  $('serial').hidden = comparing();
  $('serial').textContent = 'ACT 0' + act + (puzzle ? '  /  ' + choices[act] : '');
  const unit = lock ? '에어록 제어' : phase === 'log' ? '통신 일지' : units[act];
  $('unit').textContent = unit + (phase === 'retest' ? ' · 재시험' : '');
  if (puzzle !== lastPanel) {
    panel.replaceChildren();
    puzzle?.mount(panel);
    lastPanel = puzzle;
  }
  const show = !!puzzle || lock || phase === 'log';
  $('console').hidden = !show;
  $('toast').hidden = show || !state || ['breathing','rest'].includes(phase);
  $('legend').replaceChildren();
  if (comparing()) {
    if (demo.done) {
      sound.play('save');
      panel.innerHTML = `<section class="log-page"><div class="page-label">ACT 0${act}　/　${choices[act]}</div>
        <div class="pass">${['', '모듈 설정 완료', '송신 시험 완료', '', '전력 인계 완료'][act]}</div>
        <p>위에서 다른 안을 골라 비교하거나, 지금 고른 조합으로 처음부터 플레이하세요.</p></section>`;
    }
    showChoices();
  } else if (lock) {
    displayLock(state);
    $('legend').innerHTML = '<kbd>WASD</kbd> 선택　　 <kbd>E</kbd> 실행';
  } else if (phase === 'log') {
    panel.innerHTML = `<section class="log-page"><div class="page-label">△ 03　/　송신 · 수신 비교</div>
      ${state.log.map(record).join('')}<p>같은 신호를 보냈다. 처음에만 수신 눈금이 튀었다.</p></section>`;
    action('두 기록 저장');
  } else if (puzzle) {
    const caption = { configure: '“설치대는 삼각 03이야. 설정 끝나면 내려와.”',
      test: '“준비됐어. 시험 신호 보내 줘.”', retest: '“아까랑 똑같이 해 봐.”',
      circuit: '“여기서 기다릴게. 전원을 넣어 줘.”' };
    $('legend').innerHTML = '<strong>동료</strong>' + caption[phase];
  } else if (!$('toast').hidden) {
    const [label, title, line, prompt] = phase === 'silence'
      ? ['전력 공급 완료  /  가압 미확인', '무응답　' + state.calls + ' / 2', '',
         state.calls === 1 ? '다시 눌러 호출' : '착륙선으로 돌아가기']
      : scenes[phase];
    $('toast').innerHTML = `<small>${label}</small><h1>${title}</h1>${line ? '<p>'+line+'</p>' : ''}`;
    if (prompt) action(prompt);
  }
}

function advance() {
  const stamp = performance.now();
  clock += stamp - last;
  last = stamp;
}
function input(key, down) {
  advance();
  if (game) game.input(key, down, clock);
  else demo.input(key, down, clock);
  if (down && (demo || game?.puzzle)) sound.play('key');
  render();
}
for (const type of ['keydown','keyup']) {
  window.addEventListener(type, e => {
    if (menu.open || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'Escape' && type === 'keydown' && !e.repeat) {
      e.preventDefault(); pause(); return;
    }
    if (!keyMap.has(e.code)) return;
    e.preventDefault();
    if (!e.repeat) input(e.code[3], type === 'keydown');
  });
}
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('resize', () => drawScene($('scene'), game?.read(), pan));
$('view').addEventListener('pointermove', e => {
  if (menu.open || !$('console').hidden || !game) return;
  targetPan = 2 * e.clientX / innerWidth - 1;
});
function frame() {
  if (!menu.open) {
    advance();
    (game || demo).tick(clock);
    render();
    if (game && Math.abs(targetPan - pan) > .02) {
      pan = targetPan;
      drawScene($('scene'), game.read(), pan);
    }
  }
  requestAnimationFrame(frame);
}
compare(1);
requestAnimationFrame(frame);
