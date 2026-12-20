export function startReview({ panels, playback, title, singleLabel = '우선안' }) {
  const $ = id => document.getElementById(id);
  const names = { 1:'통신 모듈', 2:'송신 시험', 4:'전력 인계' };
  const cleared = new Set();
  const held = new Map();
  const keys = new Map();
  const choices = new Map();
  let current, puzzle, example, index, start, first, count, finished, paused;

  function select(id, show = false) {
    puzzle?.destroy();
    held.clear();
    for (const btn of keys.values()) {
      btn.classList.remove('down');
      btn.disabled = show;
    }
    current = id;
    for (const [code, btn] of choices) {
      btn.setAttribute('aria-current', String(code === current));
    }
    const [act, variant] = id;
    $('name').innerHTML = '<b>' + id + '</b>' + panels[act][variant][0];
    $('board').replaceChildren();
    example = show ? playback(act, variant) : null;
    index = count = 0;
    first = paused = null;
    finished = false;
    puzzle = panels[act][variant][1]({round:1});
    puzzle.mount($('board'));
    $('demo').hidden = !playback;
    $('stage').hidden = !puzzle.restartStage;
    $('reset').innerHTML = puzzle.restartStage ? '처음부터' : '다시 풀기 <kbd>R</kbd>';
    $('demo').setAttribute('aria-pressed', String(show));
    $('demo').textContent = show ? '■ 재생 중지' : '▷ 풀이 재생';
    $('status').classList.toggle('example', show);
    $('status').textContent = show ? '풀이 재생 중' : '입력 대기';
    $('time').textContent = '0.0초';
    $('count').textContent = '0회';
    start = performance.now();
  }

  function send(key, down, ms) {
    if (finished) return;
    keys.get(key).classList.toggle('down', down);
    if (down) {
      first ??= ms;
      $('count').textContent = ++count + '회';
      if (!example) $('status').textContent = '진행 중';
    }
    puzzle.input(key, down, ms);
    if (puzzle.done) finish(ms);
  }

  function finish(ms) {
    finished = true;
    updateTime(ms);
    $('stage').hidden = true;
    $('reset').innerHTML = '다시 풀기 <kbd>R</kbd>';
    for (const btn of keys.values()) btn.classList.remove('down');
    if (example) {
      $('status').textContent = '예시 완료';
      $('demo').textContent = '직접 풀기';
    } else {
      $('status').textContent = '통과 ✓';
      cleared.add(current);
      choices.get(current).classList.add('cleared');
      $('score').textContent = cleared.size + ' / ' + choices.size;
    }
  }

  function updateTime(ms) {
    const text = ((ms - (first ?? ms)) / 1000).toFixed(1) + '초';
    if ($('time').textContent !== text) $('time').textContent = text;
  }

  function frame() {
    if (!finished && paused === null) {
      const ms = performance.now() - start;
      // A slow frame can cross both edges of a pulse. Apply them in time order.
      while (example && !finished && index < example.length && example[index][2] <= ms) {
        const [key, down, at] = example[index++];
        puzzle.tick(at);
        send(key, down, at);
      }
      if (!finished) {
        puzzle.tick(ms);
        if (puzzle.done) finish(ms);
        else updateTime(ms);
      }
    }
    requestAnimationFrame(frame);
  }

  function input(key, down, source) {
    if (finished || example || paused !== null || !keys.has(key)) return;
    if (down) {
      if (held.has(key)) return;
      held.set(key, source);
    } else {
      if (held.get(key) !== source) return;
      held.delete(key);
    }
    send(key, down, performance.now() - start);
  }
  function cancel() {
    held.clear();
    if (example || finished) return;
    puzzle.cancel();
    for (const btn of keys.values()) btn.classList.remove('down');
  }
  function pause() {
    paused ??= performance.now();
    cancel();
  }
  function resume() {
    if (paused === null || document.hidden) return;
    start += performance.now() - paused;
    paused = null;
  }

  if (title) document.title = 'SECOND MAN · ' + (document.querySelector('h1').textContent = title);
  for (const act of Object.keys(panels)) {
    const group = document.createElement('div');
    group.innerHTML = '<h3><span>ACT 0' + act + '</span>' + names[act] + '</h3>';
    if (singleLabel && Object.keys(panels[act]).length === 1) group.querySelector('h3').innerHTML += '<small>' + singleLabel + '</small>';
    for (const [variant, [name]] of Object.entries(panels[act])) {
      const id = act + variant;
      const btn = document.createElement('button');
      btn.innerHTML = '<b>' + variant + '</b>' + name;
      btn.onclick = () => { if (id !== current) select(id); };
      choices.set(id, btn);
      group.append(btn);
    }
    $('list').append(group);
  }

  for (const key of 'WASDE') {
    const btn = document.createElement('button');
    btn.textContent = key;
    btn.onpointerdown = e => {
      if (e.button !== 0) return;
      btn.setPointerCapture(e.pointerId);
      input(key, true, e.pointerId);
    };
    btn.onpointerup = e => input(key, false, e.pointerId);
    btn.onlostpointercapture = btn.onpointercancel = e => {
      if (held.get(key) === e.pointerId) cancel();
    };
    btn.onclick = e => {
      if (e.detail !== 0) return;
      input(key, true, 'click');
      input(key, false, 'click');
    };
    keys.set(key, btn);
    $('keys').append(btn);
  }

  function retry() {
    if (!puzzle.restartStage || finished || example) return select(current);
    cancel();
    puzzle.restartStage();
    $('status').textContent = '단계 재시작';
  }
  $('stage').onclick = retry;
  $('reset').onclick = () => select(current);
  $('demo').onclick = () => select(current, !example);
  window.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.repeat) return;
    const key = event.code.slice(3);
    if (event.code === 'KeyR') retry();
    else if (event.code.startsWith('Key')) input(key, true, 'keyboard');
  });
  window.addEventListener('keyup', event => {
    if (event.code.startsWith('Key')) input(event.code.slice(3), false, 'keyboard');
  });
  window.addEventListener('blur', pause);
  window.addEventListener('focus', resume);
  document.addEventListener('visibilitychange', () => document.hidden ? pause() : resume());
  $('score').textContent = '0 / ' + choices.size;
  select(choices.keys().next().value);
  requestAnimationFrame(frame);
}
