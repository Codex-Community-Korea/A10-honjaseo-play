import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPuzzle as aim, scopes, movePair } from './d.mjs';
import { createPuzzle as locate, surveys, countMatches } from './e.mjs';
import { createPuzzle as arrange, frames, shift, occupancy } from './f.mjs';

// Search the test data, never bake solutions or a solver into the playable file.
function verifyAim(level) {
  const queue = [level.start];
  const paths = new Map([[String(level.start), '']]);
  const reverse = new Map();
  for (const pos of queue) {
    for (const k of 'WASD') {
      const next = movePair(level, pos, k);
      const id = String(next);
      if (!reverse.has(id)) reverse.set(id, []);
      reverse.get(id).push(String(pos));
      if (!paths.has(id)) {
        paths.set(id, paths.get(String(pos)) + k);
        queue.push(next);
      }
    }
  }
  const target = String(level.goals);
  assert.ok(paths.has(target));
  const distance = new Map([[target, 0]]);
  for (const [id, moves] of distance) {
    for (const prev of reverse.get(id) || []) {
      if (!distance.has(prev)) distance.set(prev, moves + 1);
    }
  }
  assert.equal(distance.size, paths.size, '복구 불가능한 위치가 있음');
  assert.ok(Math.max(...distance.values()) <= [8,10,12][scopes.indexOf(level)], '실수 뒤 복구 경로가 너무 길어짐');
  return paths.get(target);
}

function verifyLocation(survey) {
  const n = survey.size;
  const free = Array.from({length:n*n}, (_,i)=>i).filter(i => !survey.stations.some(([p]) => p === i));
  const candidates = free.filter(i => countMatches(survey, i) >= 3);
  assert.equal(candidates.length, 1);
  const [p] = candidates;
  assert.equal(countMatches(survey,p), 3);
  const dx = p % n - Math.floor(n/2), dy = Math.floor(p/n) - Math.floor(n/2);
  return (dx < 0 ? 'A' : 'D').repeat(Math.abs(dx)) + (dy < 0 ? 'W' : 'S').repeat(Math.abs(dy));
}

function verifyFrame({rows, size}) {
  const solutions = [];
  function testRow(layout, keys) {
    if (occupancy(layout, size).some(v => v > 1)) return;
    if (layout.length === rows.length) {
      assert.ok(occupancy(layout, size).every(v => v === 1));
      solutions.push(keys);
      return;
    }
    for (let d = 0; d < size; d++) {
      const moves = d > size/2 ? 'A'.repeat(size-d) : 'D'.repeat(d);
      testRow([...layout,shift(rows[layout.length],d,size)],keys + (layout.length > 1 ? 'S' : '') + moves);
    }
  }
  testRow([rows[0]], '');
  assert.equal(solutions.length, 1);
  return solutions[0];
}

for (const [name, create, stages, verify] of [
  ['이중 조준',aim,scopes,verifyAim], ['발신지 추적',locate,surveys,verifyLocation], ['교신 시간표',arrange,frames,verifyFrame],
]) {
  test(name + ' · 세 단계의 해와 재시작, 취소, 완료 잠금', () => {
    const instance = create();
    let view, ms = 0;
    instance.mount({ownerDocument:{createElement(){ return {remove(){}}; }},append(el){view = el;}});
    function send(keys) {
      for (const k of keys) {
        instance.input(k,true,++ms);
        instance.input(k,true,++ms);
        instance.input(k,false,++ms);
      }
    }
    for (const [i,stage] of stages.entries()) {
      assert.equal(instance.done,false);
      assert.ok(view.innerHTML.includes('0' + (i+1) + ' / 03'));
      const original = view.innerHTML;
      send('EEAD');
      instance.input('W',true,++ms);
      instance.cancel();
      instance.restartStage();
      assert.equal(view.innerHTML,original);
      const keys = verify(stage);
      if (create === aim) assert.equal(keys.length,[4,7,10][i]);
      send(keys);
      assert.equal(instance.done,false);
      if (create === locate) assert.doesNotMatch(view.innerHTML,/일치합니다/);
      send('E');
    }
    assert.equal(instance.done,true);
    instance.restartStage();
    send('DAE');
    assert.equal(instance.done,true);
    instance.destroy();
    assert.equal(create().done,false);
  });
}
test('이중 조준 · 한쪽만 멈춘 상태를 표시하고 재시작 때 해제한다', () => {
  const instance = aim();
  let view;
  instance.mount({ownerDocument:{createElement(){return {}; }},append(el){view=el;}});
  for (const k of 'WD') { instance.input(k,true,0); instance.input(k,false,1); }
  assert.match(view.innerHTML,/송신　벽에 멈춤/);
  instance.restartStage();
  assert.doesNotMatch(view.innerHTML,/벽에 멈춤/);
  assert.equal(instance.done,false);
});
test('발신지 추적 · 수신기 거리 표시를 켰다 꺼도 단계가 진행되지 않는다', () => {
  const instance = locate();
  let view;
  instance.mount({ownerDocument:{createElement(){return {}; }},append(el){view=el;}});
  for (const k of 'WWAAE') {instance.input(k,true,0); instance.input(k,false,1);}
  assert.match(view.innerHTML,/◇ 표시 중/);
  instance.input('E',true,2);
  assert.doesNotMatch(view.innerHTML,/◇ 표시 중/);
  assert.match(view.innerHTML,/01 \/ 03/);
});
