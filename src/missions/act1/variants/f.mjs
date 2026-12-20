import { instrument } from './instrument.mjs';

// Each row repeats after a frame. The first row stays on the station clock.
export const frames = [
  {size:8, rows:[[0,1],[4,6,7],[0,1,5]]},
  {size:10, rows:[[3,7],[5,7,8],[1,3,6],[8,9]]},
  {size:12, rows:[[4,5],[3,7,8],[2,5,7],[8,10],[4,11]]},
];
const labels = ['기준','송신','수신','중계','예비'];
export function shift(row, amount, size) {
  return row.map(i => (i + amount + size) % size);
}
export function occupancy(rows, size) {
  const counts = Array(size).fill(0);
  for (const row of rows) for (const i of row) counts[i]++;
  return counts;
}

const css = `
.act1f .timetable {min-height:0;display:grid;align-content:stretch;gap:5px;margin:14px 0 8px;font:600 clamp(12px,2cqw,17px)/1.2 system-ui}
.act1f .timetable span,.act1f .timetable b {display:flex;align-items:center;justify-content:center;min-width:0;border-radius:3px}
.act1f .timetable span {background:#15262c;border:1px solid #28424b}
.act1f .timetable b {color:var(--dim);font-family:Consolas,monospace}
.act1f .timetable .row {justify-content:flex-start;border:0;color:var(--dim);background:none}
.act1f .timetable .selected {border-color:var(--ice);color:var(--ice);background:#1b3b42}
.act1f .timetable .pulse {background:#90caca;color:#102226;font-size:1.1em}
.act1f .timetable .base {background:repeating-linear-gradient(135deg,#9a815f 0 4px,#e6b679 4px 8px)}
.act1f .timetable .collision {background:#722f2c;color:#ffb29f}
.act1f .timetable b.collision {background:none;color:#ff9884}
.act1f .timetable .single {color:var(--ice)}
@container (max-width:550px) {
 .act1f .timetable {gap:2px;margin:12px 0}
}`;

function display({rows, size, current}) {
  const counts = occupancy(rows, size);
  const headings = counts.map((v,i) => `<b class="${v > 1 ? 'collision' : ''}">${i + 1}</b>`).join('');
  const lines = rows.map((row, j) => {
    const selected = current === j ? 'selected' : '';
    const cells = counts.map((v, i) => {
      const live = row.includes(i);
      const conflict = live && v > 1;
      const cls = !live ? '' : conflict ? 'collision' : j === 0 ? 'base' : 'pulse';
      return `<span class="${selected} ${cls}">${conflict ? '×' : live ? '•' : ''}</span>`;
    }).join('');
    return `<span class="row ${selected}">${selected ? '▶ ' : ''}${labels[j]}</span>${cells}`;
  }).join('');
  const result = counts.map(v => v > 1 ? '<b class="collision">×</b>' : v ? '<b class="single">✓</b>' : '<b>–</b>').join('');
  return `<div class="timetable" style="grid-template-columns:clamp(48px,10cqw,88px) repeat(${size},1fr);grid-template-rows:auto repeat(${rows.length},1fr) auto">
    <span class="row">시간</span>${headings}${lines}<span class="row">점검</span>${result}
  </div>`;
}

export function createPuzzle() {
  return instrument({
    name:'act1f', css, display, restartable:true,
    stages:['송수신 분리','중계 추가','예비 회선 추가'],
    init(stage) { return {rows:frames[stage].rows.slice(), size:frames[stage].size, current:1}; },
    adjust(state, key) {
      const {current, rows, size} = state;
      if (key === 'W' || key === 'S') {
        const count = rows.length - 1;
        state.current = 1 + (current - 1 + (key === 'S' ? 1 : -1) + count) % count;
      } else {
        rows[current] = shift(rows[current], key === 'A' ? -1 : 1, size);
      }
    },
    ready: ({rows, size}) => occupancy(rows, size).every(v => v === 1),
    reject: ({rows, size}) => `시간대 ${occupancy(rows, size).filter(v => v > 1).length}곳에서 신호가 겹칩니다.`,
    hint:[
      '각 열에 신호를 하나씩 넣으세요. ×는 겹친 곳, –는 빈 곳입니다.',
      '끝을 넘은 신호는 반대편으로 이어집니다. 겹친 열(×)을 없애세요.',
      '예비 회선을 포함해 모든 열에 신호를 하나씩 배치하세요.',
    ],
    keys:'<span><kbd>W</kbd> <kbd>S</kbd> 줄 선택</span><span><kbd>A</kbd> <kbd>D</kbd> 순환 이동</span>',
  });
}
