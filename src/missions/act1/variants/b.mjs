import { instrument } from './instrument.mjs';

// 중심과 반간격. 앞 단계에서 고정한 단자 위치를 다음 단계의 출발점으로 쓴다.
const targets = [[5, 1], [5, 3], [3, 2]];
const movement = { A:[-1, 0], D:[1, 0], W:[0, 1], S:[0, -1] };
const x = i => 64 + 64 * i;
const css = `
.act1b svg {width:100%; height:100%; display:block; min-height:0; fill:none}
.act1b svg text {fill:currentColor; text-anchor:middle; font:600 21px system-ui,"Malgun Gothic",sans-serif}
`;

function ready({ center, spread }, stage) {
  const [aim, width] = targets[stage];
  return center === aim && spread === width;
}

function adjust(state, key) {
  const [move, widen] = movement[key];
  const center = state.center + move;
  const spread = state.spread + widen;
  if (spread < 1) return '최소 간격입니다. A와 D로 위치를 옮기세요.';
  if (center - spread < 0 || center + spread > 8) {
    return '레일 끝입니다. 중심으로 옮기거나 간격을 좁히세요.';
  }
  Object.assign(state, { center, spread });
}

function beam(port, pin, sending) {
  const a = x(port), b = x(pin);
  const hit = a === b;
  const light = hit ? 'var(--ice)' : 'var(--gold)';
  return `<g style="color:${light}">
    <text x="${a}" y="30">${sending ? '송신' : '수신'}</text>
    <path d="M${a-20} 42h40v9l-10 10h-20l-10-10z" fill="#182e34" stroke="currentColor" stroke-width="2"/>
    <path d="M${a} 61V165" stroke="currentColor" stroke-width="${hit ? 4 : 2}" stroke-dasharray="${hit ? 'none' : '5 5'}"/>
    <path d="M${a-7} 108l7 ${sending ? -9 : 9}l7 ${sending ? 9 : -9}" stroke="currentColor" stroke-width="3"/>
    <rect x="${b-20}" y="155" width="40" height="36" rx="4" fill="#152b31" stroke="var(--ice)" stroke-width="2"/>
    <circle cx="${b}" cy="173" r="7" stroke="var(--ice)" stroke-width="2" fill="${hit ? 'var(--ice)' : 'none'}"/>
    <text x="${b}" y="220" style="color:var(--ice)">${sending ? '송신' : '수신'} ${hit ? '✓' : sending ? '↑' : '↓'}</text>
  </g>`;
}

function display({ center, spread }, stage) {
  const [aim, width] = targets[stage];
  const ticks = Array.from({ length:9 }, (_, i) => `
    <path d="M${x(i)} 65V147" stroke="#253a41"/>
    <path d="M${x(i)-4} 143h8" stroke="#728f96" stroke-width="2"/>`).join('');
  return `<svg viewBox="0 0 640 230" role="img" aria-label="목표 단자 ${aim-width+1}, ${aim+width+1}. 현재 단자 ${center-spread+1}, ${center+spread+1}">
    ${ticks}
    <path d="M26 165H614M26 181H614" stroke="#4d666e" stroke-width="2"/>
    <path d="M${x(center-spread)} 173H${x(center+spread)}" stroke="var(--ice)" stroke-width="3"/>
    <path d="M${x(center)} 158l-8 -12h16z" fill="var(--ice)"/>
    ${beam(aim-width, center-spread, true)}
    ${beam(aim+width, center+spread, false)}
  </svg>`;
}

export function createPuzzle({ round = 1 } = {}) {
  return instrument({
    name: 'act1b', css, ready, adjust, display,
    stages: ['광축 이동', '단자 간격', '양방향 정렬'],
    init: (stage, previous) => previous ?? { center:3, spread:1 },
    hint: [
      '아래 단자 두 개를 점선 바로 밑으로 옮기세요.',
      'W로 간격을 넓혀 송신과 수신을 함께 맞추세요.',
      '위치와 간격을 조절해 두 광축을 모두 이으세요.',
    ],
    keys: '<span><kbd>A</kbd> <kbd>D</kbd> 좌우 이동</span><span><kbd>W</kbd> 넓히기　<kbd>S</kbd> 좁히기</span>',
  });
}
