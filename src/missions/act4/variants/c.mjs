import { createBoard } from './board.mjs';

const length = 60;
const openAt = [13, 36];
const segments = 6;
const span = length / segments;
const sections = openAt.map(m => Math.floor(m / span));

const css = `
.act4c .face {grid-template-rows:auto 1fr auto auto}
.act4c .diagram {display:grid; grid-template-rows:1fr 1.4fr 1fr; padding:0 2cqw; gap:1cqh; align-items:center}
.act4c .scan {position:relative; display:flex; flex-direction:column; gap:1.3cqh}
.act4c .scan.reverse {flex-direction:column-reverse}
.act4c .distance {font:600 1.1em var(--mono); color:var(--wire)}
.act4c .ruler {display:flex; justify-content:space-between; font:500 1em var(--mono); color:var(--muted); position:relative}
.act4c .ruler span {width:0; display:grid; justify-content:center}
.act4c .track {position:relative; background:#3a5159; height:3px}
.act4c .echo {position:absolute; inset-block:0; background:var(--wire)}
.act4c .echo::after {content:''; position:absolute; height:1em; width:3px; right:0; top:50%; transform:translateY(-50%); background:currentColor; color:var(--wire)}
.act4c .reverse .echo {right:0}
.act4c .reverse .echo::after {left:0}
.act4c .run {display:grid; grid-template-columns:repeat(6,1fr)}
.act4c .segment {text-align:center; padding:3px 0; color:var(--muted)}
.act4c .segment svg {display:block; width:100%; height:7cqh}
.act4c .segment.bypass {color:var(--wire); background:#17302f}
.act4c .segment.focus {outline:2px solid var(--gold); outline-offset:-2px; color:var(--gold); background:#322a20}
.act4c .segment b {font:600 1em var(--mono)}
.act4c .segment b::before {content:'구간 '; font:500 .9em system-ui,sans-serif}
.act4c .bypass b::before {content:'우회 '; font-weight:700}
.act4c .scan.reverse .line {flex-direction:row-reverse}
.act4c .line > span {color:var(--muted)}
@container (width < 470px){
  .act4c .segment b::before {display:block}
  .act4c .instructions {font-size:13px}
}
`;

// Both readings refer to the original test cable, before bypasses are applied.
function survey(side, sampled) {
  const distance = side ? length - openAt[1] : openAt[0];
  const marks = Array.from({length: segments + 1}, (_, n) =>
    `<span>${(side ? segments - n : n) * span}</span>`
  ).join('');
  return `<div class="scan ${side ? 'reverse' : ''}">
    <div class="line">
      <strong>${side ? '<code>S</code> 거주동에서 ←' : '<code>W</code> 발전기에서 →'}</strong>
      ${sampled ? `<b class="distance">${distance} m</b>` : '<span>검사 대기</span>'}
    </div>
    <div class="track">${sampled ? `<div class="echo" style="width:${distance / length * 100}%"></div>` : ''}</div>
    <div class="ruler">${marks}</div>
  </div>`;
}

export function createPuzzle({ round = 1 } = {}) {
  const measured = [false, false];
  const bypass = new Set();
  let cursor = 0, error = '';

  function press(key) {
    error = '';
    if (key === 'W' || key === 'S') measured[Number(key === 'S')] = true;
    if (key === 'A') cursor = Math.max(cursor - 1, 0);
    if (key === 'D') cursor = Math.min(cursor + 1, segments);
    if (key !== 'E') return;
    if (!measured.every(Boolean)) {
      error = '양 끝의 검사 거리를 먼저 읽으세요';
    } else if (cursor === segments) {
      if (bypass.size < 2) error = '두 구간을 모두 우회하세요';
      else if (!sections.every(i => bypass.has(i))) error = '투입 보류 · 반대쪽 눈금도 확인하세요';
      else return true;
    } else if (bypass.has(cursor)) {
      bypass.delete(cursor);
    } else if (bypass.size < 2) {
      bypass.add(cursor);
    } else {
      error = '기존 우회 구간에서 E로 해제하세요';
    }
  }

  function draw(done) {
    const links = Array.from({length: segments}, (_, n) => {
      const on = bypass.has(n);
      return `<div class="segment ${on ? 'bypass' : ''} ${cursor === n ? 'focus' : ''}">
        <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
          <path d="${on ? 'M0 22H15L27 5H73L85 22H100' : 'M0 22H100'}" fill="none" stroke="currentColor" stroke-width="3"/>
          <circle cx="15" cy="22" r="4" fill="currentColor"/>
          <circle cx="85" cy="22" r="4" fill="currentColor"/>
        </svg>
        <b>0${n + 1}</b>
      </div>`;
    }).join('');
    const hint = !measured.some(Boolean) ? 'W와 S로 양쪽에서 검사하세요'
      : !measured[0] ? 'W로 발전기 쪽을 검사하세요'
      : !measured[1] ? 'S로 거주동 쪽을 검사하세요'
      : bypass.size < 2 ? '표시된 거리가 속한 두 구간을 우회하세요'
      : cursor === segments ? 'E로 연결 확인 및 투입' : 'D로 마지막 구간 다음의 투입기 선택';
    return `<div class="line"><strong>거주동 주회선 · 한 구간 10 m</strong><span>예비선 ${bypass.size} / 2</span></div>
      <div class="diagram">
        ${survey(0, measured[0])}
        <div class="run">${links}</div>
        ${survey(1, measured[1])}
      </div>
      <div class="line">
        <strong role="status" class="${error ? 'fault' : 'good'}">${done ? '전원 투입 완료' : error || hint}</strong>
        <strong class="submit ${cursor === segments ? 'active' : ''}">${cursor === segments ? 'E' : '→'} 전원 투입</strong>
      </div>
      <div class="instructions">
        <span><code>W S</code> 양쪽 검사</span><span><code>A D</code> 구간 및 투입기 선택</span><span><code>E</code> 우회 · 해제 · 투입</span>
      </div>`;
  }

  return createBoard('act4c', css, draw, press);
}
