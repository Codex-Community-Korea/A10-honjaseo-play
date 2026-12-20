import { instrument } from './instrument.mjs';
import { grid, step } from './grid.mjs';

export const scopes = [
  { left:['....','....','.#..','....'], right:['....','..#.','....','....'], start:[12,15], goals:[1,3] },
  { left:['....','.#..','..#.','....'], right:['..#.','....','.#..','....'], start:[12,15], goals:[11,6] },
  { left:['.....','.#...','...#.','.#...','.....'], right:['.....','..#..','.#...','...#.','.....'], start:[20,24], goals:[4,2] },
];

export function movePair(level, pair, key) {
  return [level.left, level.right].map((board, i) => {
    const to = step(pair[i], key, board.length, i === 1);
    return board[Math.floor(to / board.length)][to % board.length] === '#' ? pair[i] : to;
  });
}

const css = `
.act1d .sights {display:grid;grid-template-columns:1fr auto 1fr;grid-template-rows:minmax(0,1fr);align-items:stretch;gap:2cqw;min-height:0;margin:10px 0 4px}
.act1d .site {display:grid;grid-template-rows:auto minmax(0,1fr);min-width:0;min-height:0;text-align:center;gap:6px}
.act1d .site svg {display:block;min-height:0;min-width:0}
.act1d .site b {font:600 clamp(14px,2cqw,18px) system-ui;color:var(--dim)}
.act1d .guide {display:grid;align-content:center;gap:14px;text-align:center;color:var(--dim);font-size:clamp(13px,2cqw,17px)}
.act1d .guide b {display:block;font-size:1.25em;color:var(--gold);font-family:Consolas,monospace}
.act1d .site .fixed {color:var(--ice)}
.act1d .site .stopped {color:var(--gold)}
@container (max-width:550px) {
  .act1d .sights {grid-template-columns:1fr 1fr;grid-template-rows:minmax(0,1fr) auto}
  .act1d .guide {grid-area:2/1/3/3;display:flex;justify-content:center}
  .act1d .guide b {display:inline;margin-right:4px}
}`;

function display({level, pair, stopped}) {
  function sight(side) {
    const mask = (side ? level.right : level.left).join('');
    const name = side ? '수신' : '송신';
    const target = level.goals[side], hit = target === pair[side];
    const svg = grid(level.left.length, pair[side], name + ' 조준판', i => {
      if (mask[i] === '#') return `<rect x="3" y="3" width="44" height="44" rx="2" fill="#45555b"/>
        <path d="M5 21L21 5M5 41L41 5M19 47L47 19M39 47L47 39" stroke="#75848a" stroke-width="3"/>`;
      let mark = i === target ? `<circle cx="25" cy="25" r="15" fill="none" stroke="${hit ? 'var(--ice)' : 'var(--gold)'}" stroke-width="3"/>` : '';
      if (i === pair[side]) mark += '<circle cx="25" cy="25" r="7" fill="var(--ice)"/>';
      return mark;
    });
    const blocked = stopped === side;
    const status = hit ? '정렬 ✓' : blocked ? '벽에 멈춤' : '탐색';
    return `<div class="site"><b class="${hit ? 'fixed' : blocked ? 'stopped' : ''}">${name}　${status}</b>${svg}</div>`;
  }
  return `<div class="sights">${sight(0)}
    <div class="guide"><span><b>↑ ↑</b>상하 동일</span><span><b>← →</b>좌우 반전</span></div>
    ${sight(1)}</div>`;
}

export function createPuzzle({ levels = scopes } = {}) {
  return instrument({
    name:'act1d', css, display, restartable:true,
    stages:['조준점 동기화','차폐 구간','양방향 고정'],
    init: stage => ({level:levels[stage], pair:levels[stage].start.slice(), stopped:-1}),
    ready: ({level, pair}) => pair.every((p, i) => p === level.goals[i]),
    adjust(state, key) {
      const moved = movePair(state.level, state.pair, key);
      state.stopped = -1;
      if (moved.every((p,i) => p === state.pair[i])) return '양쪽 모두 막혀 있습니다.';
      state.stopped = moved.findIndex((p,i) => p === state.pair[i]);
      state.pair = moved;
    },
    reject: () => '두 점이 동시에 원 안에 있어야 고정됩니다.',
    hint: [
      '두 점을 각자의 원 안에 넣으세요. 벽에 닿은 쪽만 멈춥니다.',
      '한쪽이 먼저 맞아도 움직입니다. 벽으로 두 점의 간격을 조절하세요.',
      '두 점을 동시에 원 안에 맞추세요.',
    ],
    keys:'<span><kbd>WASD</kbd> 두 점 이동</span><span>빗금 칸 · 통과 불가</span>',
  });
}
