import { instrument } from './instrument.mjs';
import { grid, step } from './grid.mjs';

// One valid position per survey. A station is never a valid beacon position.
export const surveys = [
  {size:5, stations:[[0,2],[4,4],[21,3]]},
  {size:6, stations:[[1,3],[17,7],[30,3],[34,5]]},
  {size:7, stations:[[1,5],[12,4],[23,5],[34,6],[45,7]]},
];

function distance(a,b,n) {
  return Math.abs(a % n - b % n) + Math.abs(Math.floor(a / n) - Math.floor(b / n));
}
function stationAt({survey, cursor}) {
  return survey.stations.find(([pos]) => pos === cursor);
}
export function countMatches(survey, cursor) {
  return survey.stations.filter(([p, d]) => distance(p, cursor, survey.size) === d).length;
}

const css = `
.act1e .survey {min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 41%;align-items:center;gap:3cqw;padding:12px 5% 2px}
.act1e .survey svg {min-height:0;height:100%}
.act1e .legend {display:grid;align-content:center;gap:12px;font-size:clamp(14px,2cqw,18px);color:var(--dim);word-break:keep-all}
.act1e .legend strong {font-size:1.18em;color:var(--gold)}
.act1e .legend p {margin:0}
.act1e .legend em {font-style:normal;color:var(--ice)}
.act1e .legend .scan {border-top:1px solid var(--rail);padding-top:9px;color:var(--ice)}
@container (max-width:550px) {
 .act1e .survey {grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) auto;padding:6px 0 0}
 .act1e .legend {font-size:13px;gap:2px;text-align:center}
 .act1e .legend .scan {padding:0;border:0}
 .act1e .legend strong {font-size:1em}
}`;

function display({survey, cursor, scan, misses}) {
  const {size, stations} = survey;
  const errors = stations.length - 3;
  const svg = grid(size, cursor, '수신기 거리 지도', i => {
    const s = stations.find(([p]) => i === p);
    if (s) return `<rect x="8" y="8" width="34" height="34" rx="6" fill="${s === scan ? 'var(--ice)' : 'var(--gold)'}"/>
      <text x="25" y="34" text-anchor="middle" font-family="Consolas,monospace" font-size="27" font-weight="700" fill="#0a1518">${s[1]}</text>`;
    if (misses.has(i)) return '<path d="M16 16L34 34M16 34L34 16" stroke="#ee8777" stroke-width="3"/>';
    if (scan && distance(scan[0], i, size) === scan[1]) return '<path d="M25 14L36 25L25 36L14 25Z" fill="none" stroke="var(--ice)" stroke-width="3"/>';
    return '<circle cx="25" cy="25" r="2.5" fill="#749399"/>';
  });
  return `<div class="survey">${svg}<div class="legend">
    <strong>수신기 ${stations.length}대　·　오차 ${errors}대</strong>
    <p>숫자는 각 수신기에서 발신지까지의 거리입니다. <em>상하좌우로만</em> 칸을 셉니다.</p>
    <p>거리 <em>3개</em>가 맞는 빈칸을 찾으세요.</p>
    <div class="scan">${scan ? '◇ 표시 중　·　다른 숫자로 전환 가능' : '숫자 위에서 E로 거리 표시'}</div>
  </div></div>`;
}

export function createPuzzle() {
  return instrument({
    name:'act1e', css, display, showMatch:false, restartable:true,
    stages:['기준 신호','예비 신호','동료의 시험 신호'],
    init(stage) {
      const survey = surveys[stage];
      const mid = Math.floor(survey.size / 2);
      return {survey, cursor:mid * survey.size + mid, scan:null, misses:new Set()};
    },
    adjust(state, key) { state.cursor = step(state.cursor, key, state.survey.size); },
    ready: state => !stationAt(state) && countMatches(state.survey, state.cursor) === 3,
    reject(state) {
      const station = stationAt(state);
      if (station) {
        state.scan = station === state.scan ? null : station;
        return;
      }
      state.misses.add(state.cursor);
      return `거리 ${countMatches(state.survey,state.cursor)}개 일치　·　다른 칸을 확인하세요.`;
    },
    hint:[
      '수신기 세 곳의 거리가 모두 맞아야 합니다.',
      '반사파 때문에 거리 하나가 잘못 측정됐습니다.',
      '부정확한 두 곳을 걸러 동료가 켠 발신기를 찾으세요.',
    ],
    keys:'<span><kbd>WASD</kbd> 이동</span><span><kbd>E</kbd> 숫자 · 거리 켜기 / 끄기</span>',
  });
}
