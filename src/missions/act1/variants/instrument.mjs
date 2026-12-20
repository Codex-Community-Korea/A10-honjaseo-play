const style = `
.module-instrument {
  --ice:#9ee9e2; --gold:#f4be75; --dim:#adc1c6; --rail:#39515a;
  width:100%; height:100%; min-height:0; display:grid; container-type:inline-size;
  grid-template-rows:auto minmax(0,1fr) auto auto; box-sizing:border-box;
  color:#e5f1f1; background:#10191d; font:500 16px/1.35 system-ui,"Malgun Gothic",sans-serif;
  padding:10px 3%; user-select:none;
}
.module-instrument .stage-line {
  display:flex; gap:14px; align-items:center; font-size:clamp(15px,2.3cqw,19px);
  border-bottom:1px solid var(--rail); padding-bottom:9px;
}
.module-instrument .stage-line b {font:700 1em Consolas,monospace; color:var(--gold)}
.module-instrument .stage-line span {color:var(--dim); margin-left:auto}
.module-instrument .stage-note {
  text-align:center; margin:0; padding:8px 0 12px; font-size:clamp(15px,2.45cqw,20px);
}
.module-instrument .stage-keys {
  display:flex; align-items:center; justify-content:space-between; border-top:1px solid var(--rail);
  padding-top:10px; color:var(--dim); font-size:clamp(15px,2cqw,17px)
}
.module-instrument kbd {
  display:inline-block; font:700 1em/1.5 Consolas,monospace; text-align:center;
  border:1px solid #59767d; border-radius:3px; padding:0 .4em; color:#e5f1f1
}
.module-instrument .stage-ready, .module-instrument .stage-ready kbd {color:var(--ice); border-color:currentColor}
.module-instrument .stage-error {color:#ff8b76}
@container (max-width:460px) {
  .module-instrument .stage-keys {flex-wrap:wrap; gap:6px}
  .module-instrument .stage-line {gap:6px}
}
`;

// 세 단계의 확인 동작과 포커스 처리를 공유한다. 위치 추론은 확정 전까지 일치 여부를 숨긴다.
export function instrument({ name, stages, keys, css, init, ready, adjust, display, hint,
  showMatch = true, restartable = false, reject = () => '아직 일치하지 않습니다. 표시를 다시 확인하세요.' }) {
  let stage = 0;
  let state = init(stage);
  let done = false, destroyed = false, error = '', panel;
  const held = new Set();

  function paint() {
    if (!panel) return;
    const ok = done || (showMatch && ready(state, stage));
    const note = done ? '△ 03  ·  모듈 설정 완료' : error || (ok ? '일치합니다. E로 확정하세요.' : hint[stage]);
    panel.innerHTML = `<style>${style}${css}</style>
      <div class="stage-line"><b>0${stage + 1} / 03</b><strong>${stages[stage]}</strong><span>설치대　△ 03</span></div>
      ${display(state, stage)}
      <p role="status" class="stage-note ${error ? 'stage-error' : ok ? 'stage-ready' : ''}">${note}</p>
      <div class="stage-keys">${keys}<span class="${ok ? 'stage-ready' : ''}"><kbd>E</kbd> 확정</span></div>`;
  }

  const api = {
    get done() { return done; },
    mount(root) {
      if (destroyed || panel) return;
      panel = root.ownerDocument.createElement('section');
      panel.className = 'module-instrument ' + name;
      root.append(panel);
      paint();
    },
    input(key, down, nowMs) {
      if (destroyed || done || !['W','A','S','D','E'].includes(key)) return;
      if (!down) { held.delete(key); return; }
      if (held.has(key)) return;
      held.add(key);
      error = '';
      if (key !== 'E') error = adjust(state, key) || '';
      else if (!ready(state, stage)) error = reject(state, stage) || '';
      else if (stage + 1 === stages.length) done = true;
      else state = init(++stage, state);
      paint();
    },
    tick(nowMs) {},
    cancel() { held.clear(); },
    destroy() {
      destroyed = true;
      held.clear();
      panel?.remove();
      panel = undefined;
    },
  };
  if (restartable) {
    api.restartStage = () => {
      if (destroyed || done) return;
      held.clear();
      state = init(stage);
      error = '';
      paint();
    };
  }
  return api;
}
