const css = `
.act1 {
  --signal:#9ee9e2; --mark:#f4be75; --paper:#e5f1f1; --base:#10191d;
  --dim:#adbec0; --rail:#587177; --contact:#7d969a; --face:#0b1418;
  --digits:ui-monospace, Consolas, monospace;
  box-sizing:border-box; height:100%; width:100%; min-height:0;
  /* 반사 방지 유리에 남는 위쪽의 간접광. 테두리와 금속 하우징은 부모가 그린다. */
  background:
    radial-gradient(ellipse 66% 46% at 9% -12%, #99bfc914, transparent),
    linear-gradient(174deg, #03080c52, #01050790 83%, #01050770),
    var(--base);
  box-shadow:inset 0 2px 5px #0006, inset 0 -2px 18px #0005;
  color:var(--paper);
  font:500 16px/1.4 system-ui, "Malgun Gothic", sans-serif;
  font-variant-numeric:tabular-nums; text-align:left; letter-spacing:normal;
  display:grid; grid-template-rows:auto minmax(0,1fr) auto auto;
  padding:8px 2.5%; container-type:inline-size; user-select:none;
}
.act1 .steps {display:flex; gap:10px; font-size:clamp(15px,2.2cqw,18px)}
.act1 .step {flex:1; color:var(--dim); padding:4px 0 9px; border-bottom:1px solid #35484e}
.act1 .step b {display:inline-block; width:2em; font:700 1em var(--digits)}
.act1 .step.current {color:var(--mark); border-bottom:2px solid; font-weight:700}
.act1 .current b {width:1.65em; margin-right:.35em; color:var(--base); background:var(--mark); text-align:center}
.act1 .step.saved b {color:var(--signal)}
.act1 svg {display:block; width:100%; height:100%; min-height:0; fill:none; stroke:currentColor; stroke-width:2}
.act1 svg text {text-anchor:middle; fill:currentColor; stroke:none; font-weight:700}
/* 비교용 1 / .75 / .5. 표식, 중계점, 이동 방향과 현재 경로는 조광 대상에서 뺀다. */
.act1 .standby {opacity:var(--act1-standby, 1)}
.act1 .trace {stroke:var(--signal); stroke-width:4; stroke-linejoin:round}
.act1 .trace.halo {stroke-width:10; stroke-opacity:.065}
.act1 .num {font:700 26px var(--digits)}
.act1 .status {font-size:clamp(16px,2.55cqw,21px); text-align:center; padding:7px 0 12px}
.act1 .status[data-kind="ready"] {color:var(--signal)}
.act1 .status[data-kind="error"] {color:#ff8b76}
.act1 .keys {display:flex; align-items:center; justify-content:space-between; padding:11px 0 3px;
  border-top:1px solid #35484e; color:var(--dim); font-size:clamp(14px,2cqw,17px)}
.act1 kbd {display:inline-block; font:700 1em/1.5 var(--digits); text-align:center;
  color:var(--paper); border:1px solid var(--rail); padding:0 .42em; border-radius:2px}
.act1 .ready kbd {color:var(--base); background:var(--signal); border-color:var(--signal)}
`;

const x = i => 65 + (i % 6) * 118;
const y = i => 47 + Math.floor(i / 6) * 92;
const point = i => `${x(i)},${y(i)}`;

function socket(i, { module, stand, path, step, relay }) {
  const current = i === path.at(-1);
  const visited = path.includes(i);
  const port = i === module || i === stand || step.options.includes(i);
  const number = step.relays.indexOf(i) + 1;
  const marked = number || (i === step.to && !step.options.length);
  const tone = visited ? 'signal' : marked ? 'mark' : port ? 'dim' : 'contact';
  let shape;
  if (port) {
    const plate = '<path d="M-48 -31 H35 L48 -18 V31 H-48Z" fill="var(--face)"/>';
    const antenna = '<path d="M0 -16v15m-8 0H8M-6 -9q-6 -6 0 -12M6 -9q6 -6 0 -12M-11 -5q-10 -10 0 -20M11 -5q10 -10 0 -20"/><circle cy="-15" r="2" fill="currentColor"/>';
    shape = plate + (i === module
      ? antenna + '<text y="22" font-size="20">모듈</text>'
      : `<text y="9" class="num">${i === 17 ? '○ 03' : i === stand ? '△ 03' : '△ 02'}</text>`);
  } else if (number) {
    shape = `<path d="M0 -29L29 0 0 29 -29 0Z" stroke-width="${i === relay ? 4 : 2}" fill="var(--face)"/>
      <text y="9" class="num">${number}</text>
      ${visited ? '<path d="M15 -20l6 6 11 -14" stroke-width="4"/>' : ''}`;
  } else {
    shape = `<circle r="11" fill="var(--face)"/><circle r="${visited ? 6 : 3}" fill="currentColor" stroke="none"/>`;
  }
  const w = port ? 56 : number ? 34 : 23;
  const h = port ? 39 : w;
  const cursor = current ? `<path stroke-width="4" d="M-${w} -${h-12}v-12h12 M${w} -${h-12}v-12h-12 M-${w} ${h-12}v12h12 M${w} ${h-12}v12h-12"/>` : '';
  const standby = tone === 'contact' ? ' class="standby"' : '';
  return `<g${standby} transform="translate(${point(i)})" color="var(--${tone})">${shape}${cursor}</g>`;
}

// 접점에서 다음에 이을 수 있는 쪽으로 전파를 그린다. 넓은 단자 쪽은 여백을 더 둔다.
function wave(from, to) {
  const isPort = i => i % 6 === 0 || i % 6 === 5;
  const offset = isPort(from) ? 79 : isPort(to) ? 39 : from % 6 === to % 6 ? 46 : 59;
  const angle = { 1: 0, '-1': 180, 6: 90, '-6': -90 }[to - from];
  return `<g class="wave" transform="translate(${point(from)}) rotate(${angle}) translate(${offset} 0)">
    <path d="M-9 -6Q-3 0 -9 6 M-3 -10Q6 0 -3 10 M3 -14Q16 0 3 14"
      stroke="var(--signal)" stroke-width="3" stroke-linecap="round"/></g>`;
}

function diagram(state) {
  const { links, path } = state;
  const rails = [];
  for (const [i, exits] of links) {
    for (const j of exits) if (i < j) rails.push(`M${point(i)}L${point(j)}`);
  }
  const trace = path.map(point).join(' ');
  return `<path class="standby" d="${rails.join('')}" stroke="var(--rail)" stroke-dasharray="5 6"/>
    <polyline points="${trace}" class="trace halo"/>
    <polyline points="${trace}" class="trace"/>
    ${state.exits.map(i => wave(path.at(-1), i)).join('')}
    ${[...links.keys()].map(i => socket(i, state)).join('')}`;
}

function message({ stage, step, done, error, path, relay }) {
  if (done) return '삼각 03 · 통신 모듈 설정 완료';
  if (error) return error;
  if (path.at(-1) === step.to) return `${step.name} 완료 · E로 확정하세요.`;
  if (step.options.includes(path.at(-1))) return '표식이 다릅니다. A로 한 칸 돌아가세요.';
  if (stage === 0) return '모듈에서 삼각 03 (△ 03)까지 선을 이으세요.';
  if (stage === 1) return relay ? '중계 1을 거쳐 △ 03으로 이으세요.' : '중계 1 통과 · △ 03으로 이으세요.';
  if (relay === step.relays[0]) return '△ 03에서 중계 1, 2를 차례로 거쳐 모듈로 돌아오세요.';
  return relay ? '중계 1 통과 · 중계 2로 이으세요.' : '중계 2 통과 · 모듈로 이으세요.';
}

export function mountPanel(root) {
  const box = root.ownerDocument.createElement('div');
  box.className = 'act1';
  box.innerHTML = `<style>${css}</style><div class="steps"></div>
    <svg viewBox="0 0 720 278" role="img" aria-label="통신 경로. 네 모서리로 표시한 칸이 현재 위치입니다."></svg>
    <div class="status" role="status"></div><div class="keys"></div>`;
  root.append(box);
  const stepsEl = box.querySelector('.steps');
  const svg = box.querySelector('svg');
  const status = box.querySelector('.status');
  const keys = box.querySelector('.keys');
  return {
    draw(state) {
      const { steps, stage, done, error, step, path, undo } = state;
      const ready = path.at(-1) === step.to;
      stepsEl.innerHTML = steps.map(({ name }, i) => {
        const saved = i < stage || done;
        return `<span class="step ${saved ? 'saved' : i === stage ? 'current' : ''}"><b>${saved ? '✓' : '0' + (i+1)}</b>${name}</span>`;
      }).join('');
      svg.innerHTML = diagram(state);
      status.dataset.kind = error || step.options.includes(path.at(-1)) ? 'error' : ready ? 'ready' : '';
      status.textContent = message(state);
      keys.innerHTML = `<span><kbd>W A S D</kbd> 선 잇기</span>
        <span>${undo ? `<kbd>${undo}</kbd>` : '반대 방향'} 한 칸 복구</span>
        <span class="${ready ? 'ready' : ''}"><kbd>E</kbd> 확정</span>`;
    },
    remove() { box.remove(); },
  };
}
