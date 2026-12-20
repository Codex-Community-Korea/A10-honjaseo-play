import { instrument } from './instrument.mjs';

const samples = [
  { local: ['10010', '11010'], remote: ['01101', '11010'] },
  { local: ['11000', '01001', '10110'], remote: ['00011', '01001', '01001'] },
  { local: ['10100', '10110', '01011', '00101'], remote: ['01011', '01101', '01011', '10100'] },
];
const modes = ['통과', '반전', '역순'];
const css = `
.act1c .scope {
  display:grid; gap:clamp(4px,1.25cqw,13px); padding:10px 0 0;
  min-height:0; grid-template-rows:1fr 1fr auto;
  align-items:stretch; text-align:center; font-size:clamp(15px,2.4cqw,19px)
}
.act1c .scope strong {align-self:center; text-align:left; font-weight:600}
.act1c .trace {min-width:0; min-height:0; width:100%; height:100%; background:#132227}
.act1c .scope .on {background:#183037}
.act1c .dial {padding:6px 0; border:1px solid var(--rail); color:var(--dim); border-radius:4px}
.act1c .dial.on {color:var(--ice); border-color:currentColor; font-weight:700}
.act1c .dial i {font-style:normal; font-family:Consolas,monospace}
.act1c .ref {color:var(--gold)}
.act1c .out {color:var(--ice)}
`;

function output({ local, settings }, i) {
  const bits = local[i];
  if (settings[i] === 1) return bits.replace(/[01]/g, value => value === '0' ? '1' : '0');
  if (settings[i] === 2) return [...bits].reverse().join('');
  return bits;
}

function ready(state) {
  return state.remote.every((wave, i) => wave === output(state, i));
}

function adjust(state, key) {
  const { settings, current } = state;
  if (key === 'A' || key === 'D') {
    state.current = (current + settings.length + (key === 'D' ? 1 : -1)) % settings.length;
  } else {
    settings[current] = (settings[current] + (key === 'W' ? 1 : 2)) % 3;
  }
}

function path(bits) {
  return [...bits].map((bit, i) => (i === 0 ? 'M5 ' : 'V') + (bit === '1' ? 12 : 45) + 'h20').join('');
}

function trace(bits, active, reference = '') {
  const matched = reference === bits;
  const ghost = reference && !matched ? `<path d="${path(reference)}" stroke="var(--gold)" stroke-dasharray="3 4" opacity=".7"/>` : '';
  return `<svg viewBox="0 0 110 57" preserveAspectRatio="none" class="trace ${active ? 'on' : ''}" role="img" aria-label="${bits}">
    <path d="M5 28.5H105M25 6V51M45 6V51M65 6V51M85 6V51" stroke="#365058"/>
    <g stroke-width="2" fill="none">${ghost}
      <path d="${path(bits)}" stroke="${reference ? 'var(--ice)' : 'var(--gold)'}" stroke-width="3"/>
    </g>
  </svg>`;
}

function display(state) {
  const { current, remote, settings } = state;
  const outputs = remote.map((_, i) => output(state, i));
  return `<div class="scope" style="grid-template-columns:auto repeat(${remote.length},minmax(0,1fr))">
    <strong class="ref">동료 기준</strong>
    ${remote.map((wave, i) => trace(wave, i === current)).join('')}
    <strong class="out">내 출력</strong>
    ${outputs.map((wave, i) => trace(wave, i === current, remote[i])).join('')}
    <strong>접점 설정</strong>
    ${settings.map((mode, i) => `<div class="dial ${i === current ? 'on' : ''}"><i>${i === current ? '▶' : i+1}</i> ${modes[mode]} ${outputs[i] === remote[i] ? '✓' : '·'}</div>`).join('')}
  </div>`;
}

export function createPuzzle({ round = 1 } = {}) {
  return instrument({
    name: 'act1c', css, ready, adjust, display,
    stages: ['극성 대조', '순서 대조', '전체 접점 확인'],
    init: stage => ({ ...samples[stage], settings: samples[stage].local.map(() => 0), current:0 }),
    hint: [
      '첫 접점을 반전해 아래 파형을 동료의 신호와 맞추세요.',
      '반전은 위아래를, 역순은 좌우를 바꿉니다.',
      '네 접점의 출력 파형을 동료의 기준과 맞추세요.',
    ],
    keys: '<span><kbd>A</kbd> <kbd>D</kbd> 접점 선택</span><span><kbd>W</kbd> <kbd>S</kbd> 통과 · 반전 · 역순</span>',
  });
}
