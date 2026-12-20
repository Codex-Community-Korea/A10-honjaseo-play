import { createBoard } from './board.mjs';

const loads = [
  ['순환 펌프 1', 5], ['순환 펌프 2', 3], ['열 교환기', 4], ['조명', 2], ['제어 장치', 1],
];
const capacity = [8, 7];

const css = `
.act4b .face {grid-template-rows:auto 1fr auto auto}
.act4b .gauges {display:grid; grid-template-columns:1fr 1fr; gap:5cqw}
.act4b .gauge {display:grid; gap:1.5cqh}
.act4b .gauge strong {font:700 1.25em var(--mono)}
.act4b .meter {display:flex; gap:3px; height:2.8cqh}
.act4b .meter i {flex:1; background:#33474e}
.act4b .meter .lit {background:var(--wire)}
.act4b .meter .excess {background:repeating-linear-gradient(120deg,#4f302b 0 3px,var(--warn) 3px 6px)}
.act4b .switches {position:relative; display:grid; grid-template-rows:repeat(5,1fr)}
.act4b .switches::before {content:""; position:absolute; inset:0 1.1em; border-inline:3px solid #456367}
.act4b .branch {display:grid; grid-template-columns:1fr 1.5fr 1fr; align-items:center; position:relative; padding:0 1.1em}
.act4b .branch.chosen {background:#f4be7510; outline:1px solid var(--gold); outline-offset:-1px}
.act4b .device {display:flex; justify-content:space-between; gap:6px; padding:0 1.2cqw; white-space:nowrap}
.act4b .chosen .device {color:var(--gold)}
.act4b .device b {font-family:var(--mono)}
.act4b .lead {display:flex; align-items:center; color:#496065}
.act4b .lead:last-child {flex-direction:row-reverse}
.act4b .lead::before {content:""; width:.7em; height:.7em; border-radius:50%; background:currentColor; margin:0 -.25em}
.act4b .lead::after {content:""; flex:1; height:2px; background:currentColor}
.act4b .lead.on {color:var(--wire)}
.act4b .lead b {order:3; padding:0 .45em; font-family:var(--mono)}
.act4b .lead:not(.on) b {opacity:0}
@container (width < 520px){
  .act4b .branch {grid-template-columns:1fr 2.8fr 1fr; padding:0 .6em}
  .act4b .switches::before {inset:0 .6em}
  .act4b .gauge .line {flex-direction:column;gap:1px}
}
`;

function gauge(side, total) {
  const cap = capacity[side];
  const bars = Array.from({length: Math.max(cap, total)}, (_, i) =>
    `<i class="${i >= cap ? 'excess' : i < total ? 'lit' : ''}"></i>`
  ).join('');
  return `<div class="gauge ${total > cap ? 'fault' : 'good'}">
    <div class="line">${side ? '우측 전원' : '좌측 전원'}<strong>${total} / ${cap} kW</strong></div>
    <div class="meter" aria-hidden="true">${bars}</div>
  </div>`;
}

export function createPuzzle({ round = 1 } = {}) {
  const sides = [0, 0, 1, 1, 0];
  let cursor = 0, rejected = false;

  function inspect() {
    const totals = [0, 0];
    loads.forEach(([, demand], i) => { totals[sides[i]] += demand; });
    const over = totals.findIndex((demand, side) => demand > capacity[side]);
    const warnings = [];
    if (over >= 0) warnings.push(`${over ? '우측' : '좌측'} ${totals[over] - capacity[over]} kW 초과`);
    if (sides[0] === sides[1]) warnings.push('두 펌프를 분리하세요');
    return { totals, warnings };
  }

  function press(key) {
    rejected = false;
    if (key === 'W') cursor = Math.max(0, cursor - 1);
    if (key === 'S') cursor = Math.min(loads.length - 1, cursor + 1);
    if (key === 'A' || key === 'D') sides[cursor] = Number(key === 'D');
    if (key === 'E') {
      rejected = inspect().warnings.length > 0;
      return !rejected;
    }
  }

  function draw(done) {
    const { totals, warnings } = inspect();
    const branches = loads.map(([name, demand], i) => `
      <div class="branch ${i === cursor ? 'chosen' : ''}">
        <div class="lead ${sides[i] === 0 ? 'on' : ''}"><b>◀</b></div>
        <div class="device"><span>${name}</span><b>${demand} kW</b></div>
        <div class="lead ${sides[i] === 1 ? 'on' : ''}"><b>▶</b></div>
      </div>`).join('');
    return `<div class="gauges">${gauge(0, totals[0])}${gauge(1, totals[1])}</div>
      <div class="switches">${branches}</div>
      <div class="line">
        <strong role="status" class="${warnings.length ? 'fault' : 'good'}">
          ${done ? '전원 투입 완료' : warnings.join(' · ') || '두 회선 정상 · 펌프 분리됨'}
        </strong>
        <strong class="submit ${warnings.length ? '' : 'active'}">${rejected ? '투입 보류' : 'E 전원 투입'}</strong>
      </div>
      <div class="instructions">
        <span><code>W S</code> 장치 선택</span><span><code>A D</code> 좌우 배정</span><span>펌프는 서로 다른 전원에 연결</span>
      </div>`;
  }

  return createBoard('act4b', css, draw, press);
}
