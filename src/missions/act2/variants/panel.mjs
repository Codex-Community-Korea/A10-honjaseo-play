// 공통 입력 경계만 공유한다. 실제 판정과 계기는 각 장치에서 유지한다.
export function instrument({ advance, press, cancel, mount, done }) {
  const held = new Set();
  let view, closed = false, now = 0;
  function update(ms) {
    if (closed || done() || !Number.isFinite(ms) || ms < now) return false;
    now = ms;
    advance(now);
    return true;
  }
  return {
    get done() { return done(); },
    mount(root) {
      if (closed || view) return;
      view = mount(root);
      view.draw(now);
    },
    tick(ms) {
      if (update(ms)) view?.draw(now);
    },
    input(key, down, ms) {
      if (!['A', 'S', 'D', 'W', 'E'].includes(key) || typeof down !== 'boolean' || !update(ms)) return;
      if (held.has(key) !== down) {
        if (down) held.add(key);
        else held.delete(key);
        press(key, down, now);
      }
      view?.draw(now);
    },
    cancel() {
      held.clear();
      if (closed || done()) return;
      cancel(now);
      view?.draw(now);
    },
    destroy() {
      closed = true;
      held.clear();
      view?.remove();
      view = undefined;
    },
  };
}

export function panel(root, name, round, title, subtitle, body, style) {
  const el = root.ownerDocument.createElement('section');
  el.className = name;
  el.setAttribute('aria-label', title);
  el.innerHTML = `<style>
  .${name} {
    --rx:#9ee9e2; --tx:#f4be75; --muted:#abc0c4; --line:#33494e;
    background:#10191d; color:#e5f1f1; width:100%; height:100%;
    font:500 16px/1.4 system-ui,sans-serif; letter-spacing:0;
    display:grid; grid-template-rows:auto 1fr auto; gap:14px; padding:16px 4% 18px;
    container-type:inline-size; word-break:keep-all; box-sizing:border-box;
  }
  .${name} * {box-sizing:border-box}
  .${name} .station {display:flex; align-items:center; gap:12px; font-size:17px}
  .${name} .station b {color:var(--rx)}
  .${name} .station span {margin-left:auto; color:var(--muted); font-size:15px}
  .${name} .readout {display:grid;grid-template-columns:38% 1fr; gap:10px;align-items:center;min-height:52px}
  .${name} .readout strong {font-size:clamp(18px,3.6cqw,26px);color:var(--tx)}
  .${name} .readout span {color:var(--muted);font-size:16px}
  .${name} .readout.error span {color:#ff8b76}
  .${name} .readout.done strong {color:var(--rx)}
  @container (max-width:450px) {
    .${name} .station span {display:none}
    .${name} .readout {grid-template-columns:1fr}
  }
  ${style}
  </style>
  <div class="station"><b>${round === 2 ? '재시험' : '첫 시험'}</b>${title}<span>${subtitle}</span></div>
  ${body}
  <div class="readout" role="status" aria-atomic="true"><strong></strong><span></span></div>`;
  root.append(el);
  const line = el.querySelector('.readout');
  function report(action, hint, mode = '') {
    if (line.firstElementChild.textContent !== action) line.firstElementChild.textContent = action;
    if (line.lastElementChild.textContent !== hint) line.lastElementChild.textContent = hint;
    line.className = 'readout ' + mode;
  }
  return { el, report, remove: () => el.remove() };
}
