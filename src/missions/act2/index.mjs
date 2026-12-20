// 첫 A가 송신 시험의 기준 시각이다. 두 라운드 모두 같은 파형을 쓴다.
const PERIOD = 1000;
const WINDOW = 360;
const PULSES = [
  { key: 'A', label: '←', action: '시작' },
  { key: 'W', label: '↑', action: '누르기' },
  { key: 'D', label: '→', action: '누르기' },
  { key: 'E', label: '송신', action: '누르기' },
  { key: 'E', label: '해제', action: '떼기', release: true },
];

export function createPuzzle({ round = 1 } = {}) {
  const held = new Set();
  let step = 0;
  let origin = 0;
  let elapsed = 0;
  let retry = '';
  let view;
  let destroyed = false;

  function draw() {
    view?.render(step, elapsed / PERIOD, retry);
  }

  function reset(message) {
    step = 0;
    elapsed = 0;
    retry = message;
  }

  function advance(nowMs) {
    if (step === 0) return;
    elapsed = Math.max(elapsed, nowMs - origin);
    if (elapsed > step * PERIOD + WINDOW) {
      reset(PULSES[step].release ? 'E를 뗄 박자를 놓쳤습니다' : '박자를 놓쳤습니다');
    }
  }

  function judge(key, down, nowMs) {
    if (held.has(key) === down) return;
    if (down) held.add(key);
    else held.delete(key);

    if (step === 0) {
      if (!down || key !== PULSES[0].key) return;
      origin = nowMs;
      retry = '';
      step++;
      return;
    }

    const target = PULSES[step];
    if (!down && !(key === target.key && target.release)) return;
    if (key !== target.key) {
      reset(`키가 다릅니다 · ${target.key} 차례`);
    } else if (elapsed < step * PERIOD - WINDOW) {
      reset(target.release ? 'E를 일찍 뗐습니다' : '박자보다 빨랐습니다');
    } else {
      step++;
    }
  }

  return {
    get done() { return step === PULSES.length; },

    mount(root) {
      if (destroyed || view) return;
      view = createView(root, round);
      draw();
    },

    input(key, down, nowMs) {
      if (destroyed || step === PULSES.length || !Number.isFinite(nowMs)) return;
      if (!['A', 'W', 'S', 'D', 'E'].includes(key) || typeof down !== 'boolean') return;
      advance(nowMs);
      judge(key, down, nowMs);
      draw();
    },

    tick(nowMs) {
      if (destroyed || !step || step === PULSES.length || !Number.isFinite(nowMs)) return;
      advance(nowMs);
      draw();
    },

    cancel() {
      held.clear();
      if (destroyed || !step || step === PULSES.length) return;
      reset('송신 시험을 중단했습니다');
      draw();
    },

    destroy() {
      held.clear();
      view?.remove();
      view = undefined;
      destroyed = true;
    },
  };
}

// 방향 펄스의 중심과 E 송신 구간 양 끝을 각각 박자선에 정렬한다.
const burst = `h20 q2 -2 4 0 t4 0 c2 -5 3 -5 5 0 s3 14 5 0
  s4 -34 6 0 s4 42 6 0 s4 -42 6 0 s4 34 6 0
  s3 -14 5 0 s3 5 5 0 q2 -2 4 0 t4 0 h20`;

function createView(root, round) {
  const panel = root.ownerDocument.createElement('section');
  panel.className = 'act2';
  panel.setAttribute('aria-label', '송신 박자');
  panel.innerHTML = `
    <style>${STYLE}</style>
    <div class="a2-meta">
      <span><svg width="30" height="24" viewBox="0 0 30 24" aria-hidden="true">
        <path d="M15 10v12M10 22h10M10 5q-5 5 0 10M20 5q5 5 0 10M6 2q-8 8 0 16M24 2q8 8 0 16" />
        <circle cx="15" cy="10" r="2" fill="currentColor"/>
      </svg>${round === 2 ? '재시험' : '첫 시험'}</span>
      <span>박자 간격 <b>${(PERIOD / 1000).toFixed(1)} 초</b></span>
    </div>
    <div class="a2-scope">
      <div class="a2-plot" aria-hidden="true">
        <svg viewBox="0 0 500 100" preserveAspectRatio="none">
          <path class="a2-trace" d="M0 53 ${burst} ${burst} ${burst}
            H349 L350 23 Q351 19 353 25 H449 L450 55 Q451 57 453 53 H500" />
        </svg>
        <div class="a2-band"></div>
        <div class="a2-cursor"></div>
      </div>
      <div class="a2-keys">
        ${PULSES.map(({ key, label, action }) => `
          <div class="a2-key">
            <span>${label}</span><kbd>${key}</kbd><small>${action}</small>
          </div>`).join('')}
      </div>
    </div>
    <div class="a2-prompt" role="status" aria-atomic="true">
      <strong></strong><span></span>
    </div>`;
  root.append(panel);

  const keys = [...panel.querySelectorAll('.a2-key')];
  const cursor = panel.querySelector('.a2-cursor');
  const band = panel.querySelector('.a2-band');
  const prompt = panel.querySelector('.a2-prompt strong');
  const hint = panel.querySelector('.a2-prompt span');
  const position = beat => `${(beat + 0.5) * 100 / PULSES.length}%`;
  band.style.width = `${200 * WINDOW / PERIOD / PULSES.length}%`;
  let previous;

  function render(step, beat, retry) {
    const target = PULSES[step];
    const open = step > 0 && beat >= (step * PERIOD - WINDOW) / PERIOD;
    cursor.style.left = position(target ? beat : PULSES.length - 1);
    const state = `${step}-${open}-${retry}`;
    if (state === previous) return;
    previous = state;

    band.hidden = !target;
    band.style.left = position(step);
    panel.dataset.mode = !target ? 'done' : retry ? 'retry' : open ? 'now' : 'ready';
    keys.forEach((node, i) => {
      node.dataset.state = i < step ? 'hit' : i === step ? 'next' : 'wait';
      node.querySelector('small').textContent = i < step ? '✓ 완료' : PULSES[i].action;
    });

    if (!target) {
      prompt.textContent = '수신 대기';
      hint.textContent = '송신 완료';
    } else if (!step) {
      prompt.textContent = retry ? 'A로 다시 시작' : 'A로 시작';
      hint.textContent = retry || '세로선이 점선 사이에 오면 키를 누르세요. E는 한 박자 뒤에 떼세요.';
    } else if (target.release) {
      prompt.textContent = open ? '지금 E 떼기' : 'E 누른 채 유지';
      hint.textContent = '송신 중 · 해제 구간에서 손을 떼세요.';
    } else {
      prompt.textContent = open ? `지금 ${target.key} 누르기` : `다음 ${target.key}`;
      hint.textContent = target.key === 'E' ? 'E를 누르고 다음 박자까지 유지하세요.' : '세로선이 점선 사이에 오면 누르세요.';
    }
  }
  return { render, remove: () => panel.remove() };
}

const STYLE = `
.act2 {
  --signal: #9ee9e2; --amber: #f4be75; --dim: #acbcbd; --grid: #25383a;
  box-sizing: border-box; width: 100%; height: 100%; min-height: 0;
  display: grid; grid-template-rows: auto 1fr auto; gap: 14px;
  padding: 16px 3% 18px; color: #e5f1f1;
  background: linear-gradient(157deg, #10191d 0%, #0b1012 40%, #090d0f 90%);
  box-shadow: inset 0 6px 16px #0007;
  font: 500 16px/1.4 system-ui, sans-serif; letter-spacing: 0; word-break: keep-all;
  container-type: inline-size;
}
.act2 *, .act2 *::before, .act2 *::after { box-sizing: border-box }
.act2 .a2-meta, .act2 .a2-meta span {
  display: flex; align-items: center; gap: 10px; color: var(--signal);
}
.act2 .a2-meta { justify-content: space-between }
.act2 .a2-meta span + span { color: var(--dim); font-size: 14px }
.act2 .a2-meta b { color: #e5f1f1; font: 600 16px ui-monospace, Consolas, monospace }
.act2 svg { fill: none; stroke: currentColor; stroke-width: 1.7 }
.act2 .a2-scope {
  display: grid; grid-template-rows: 1fr auto; min-height: 0;
  isolation: isolate; position: relative; overflow: hidden;
  background: #030708; border: 2px solid #040607; border-radius: 4px;
  box-shadow: 0 -1px 2px #000, 0 1px 1px #66727488, 0 3px 6px #0006;
}
.act2 .a2-scope::after {
  content: ''; pointer-events: none; position: absolute; inset: 0;
  background: linear-gradient(115deg, #b1cad210, transparent 32%, transparent 76%, #c1d9db06);
  box-shadow: inset 0 6px 14px #0006, inset 0 1px 1px #b1cad21c;
}
.act2 .a2-plot {
  position: relative;
  background:
    linear-gradient(to right, #263d3d 1px, transparent 1px) 0 0/10% 100%,
    linear-gradient(to bottom, #172828 1px, transparent 1px) 0 0/100% 20%,
    radial-gradient(ellipse at 50% 55%, #0a1919, #04090a 80%);
}
.act2 .a2-plot::before {
  content: ''; position: absolute; inset: 0;
  background:
    linear-gradient(to right, #829996 1px, transparent 1px) 0 bottom/10% 10px repeat-x,
    linear-gradient(to right, #546767 1px, transparent 1px) 0 bottom/2% 5px repeat-x,
    linear-gradient(to right, #415150 1px, transparent 1px) 0 53%/2% 7px repeat-x;
}
.act2 .a2-plot svg {
  position: absolute; width: 100%; height: 100%; inset: 0; color: var(--signal);
}
.act2 .a2-trace {
  vector-effect: non-scaling-stroke; stroke-width: 1.8; stroke-linejoin: round;
  filter: drop-shadow(0 0 1.6px #84e7d866);
}
.act2 .a2-band {
  position: absolute; top: 0; bottom: 0; transform: translateX(-50%);
  background: #f4be7512; border-inline: 1px dashed var(--amber);
}
.act2 .a2-cursor {
  position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px;
  background: #e5f1f1; box-shadow: 0 0 4px #e5f1f15c;
}
.act2 .a2-cursor::before, .act2 .a2-cursor::after {
  content: ''; position: absolute; left: -7px;
  border: 8px solid transparent; border-top: 10px solid white;
}
.act2 .a2-cursor::after { bottom: 0; transform: rotate(180deg) }
.act2 .a2-keys { display: grid; grid-template-columns: repeat(5, 1fr); border-top: 1px solid var(--grid) }
.act2 .a2-key {
  display: grid; justify-items: center; align-content: center; gap: 4px;
  padding: 10px 0; color: var(--dim);
  background: linear-gradient(#0e1719, #070c0e 85%);
}
.act2 .a2-key + .a2-key { border-left: 1px solid var(--grid) }
.act2 .a2-key span { font-size: 16px; line-height: 22px; font-weight: 700 }
.act2 .a2-key:nth-child(-n+3) span { font: 23px/22px system-ui, sans-serif }
.act2 .a2-key kbd {
  font: 700 clamp(30px, 5cqw, 42px)/1.1 ui-monospace, Consolas, monospace;
  background: transparent; color: #cedbdc; padding: 0; border: 0; box-shadow: none;
  min-width: 1.3em; text-align: center; border-radius: 2px;
}
.act2 .a2-key small { font-size: 14px }
.act2 [data-state="hit"], .act2 [data-state="hit"] kbd { color: var(--signal) }
.act2 [data-state="next"], .act2 [data-state="next"] kbd { color: var(--amber) }
.act2 [data-state="next"] {
  box-shadow: inset 0 2px var(--amber), inset 0 0 0 1px #aa865b;
  background: linear-gradient(#271f15, #130f0a 85%);
}
.act2[data-mode="now"] [data-state="next"] kbd {
  background: var(--amber); color: #10191d; box-shadow: 0 0 10px #f4be7533;
}
.act2 .a2-prompt {
  display: grid; grid-template-columns: 35% 1fr; align-items: center;
  gap: 15px; min-height: 56px; color: var(--dim);
}
.act2 .a2-prompt strong {
  font-size: clamp(19px, 3.5cqw, 28px); color: var(--amber); line-height: 1.25;
}
.act2[data-mode="retry"] .a2-prompt span { color: #ff8b76 }
.act2[data-mode="done"] .a2-prompt strong { color: var(--signal) }
`;
