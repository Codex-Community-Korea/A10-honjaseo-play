const common = `
:is(.act4b,.act4c) {
  --wire:#9ee9e2; --gold:#f4be75; --warn:#ff8b76; --ink:#e5f1f1;
  --muted:#a9bcc0; --seam:#36494f; --mono:Consolas,monospace;
  box-sizing:border-box; width:100%; height:100%; color:var(--ink); background:#10191d;
  container-type:size; display:grid; grid-template-rows:1fr;
  font:500 15px/1.35 system-ui,"Malgun Gothic",sans-serif; font-variant-numeric:tabular-nums;
}
:is(.act4b,.act4c) * {box-sizing:border-box}
:is(.act4b,.act4c) .face {
  padding:3cqh 3cqw; display:grid; min-height:0; gap:2.4cqh;
  font-size:clamp(15px,min(2.1cqw,4.6cqh),19px); word-break:keep-all;
}
:is(.act4b,.act4c) .instructions {
  display:flex; align-items:center; gap:1.8cqw; justify-content:center;
  color:var(--muted); padding-top:2.2cqh; border-top:1px solid var(--seam)
}
:is(.act4b,.act4c) code {font:700 1em var(--mono); color:var(--gold)}
:is(.act4b,.act4c) .fault {color:var(--warn)}
:is(.act4b,.act4c) .good {color:var(--wire)}
:is(.act4b,.act4c) .line {display:flex; align-items:center; justify-content:space-between; gap:10px}
:is(.act4b,.act4c) .submit {padding:.42em .88em; border:1px solid var(--seam); white-space:nowrap}
:is(.act4b,.act4c) .submit.active {color:var(--gold); border-color:currentColor; background:#30271e}
@container (width < 520px){
  :is(.act4b,.act4c) .instructions {flex-wrap:wrap}
  :is(.act4b,.act4c) .face {font-size:14px}
}
`

// The host owns focus and time. A key-up never commits a second operation.
export function createBoard(name, css, draw, onPress) {
  const held = new Set();
  let face, frame, done = false, destroyed = false;
  function render() {
    if (face) face.innerHTML = draw(done);
  }
  return {
    get done() { return done; },
    mount(root) {
      if (destroyed || frame) return;
      frame = root.ownerDocument.createElement('section');
      frame.className = name;
      frame.innerHTML = `<style>${common}${css}</style><div class="face"></div>`;
      face = frame.querySelector('.face');
      root.append(frame);
      render();
    },
    input(key, down, nowMs) {
      if (destroyed || done || !['W','A','S','D','E'].includes(key)) return;
      if (!down) { held.delete(key); return; }
      if (held.has(key)) return;
      held.add(key);
      done = onPress(key) === true;
      render();
    },
    tick(nowMs) {},
    cancel() { held.clear(); },
    destroy() {
      held.clear();
      destroyed = true;
      frame?.remove();
      face = frame = undefined;
    },
  };
}
