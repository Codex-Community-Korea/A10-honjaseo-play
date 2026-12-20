import test from 'node:test';
import assert from 'node:assert/strict';
import { createPuzzle } from './index.mjs';
import { solve } from './solution.test-helper.mjs';

function tap(p, key, at) {
  p.input(key, true, at);
  p.input(key, false, at + 50);
}

// tick 사이에 들어온 키도 그 키의 실제 시각으로 판정해야 한다.
function transmit(p, w = 1000, d = 2000, press = 3000, release = 4000) {
  tap(p, 'A', 0);
  tap(p, 'W', w);
  tap(p, 'D', d);
  p.input('E', true, press);
  assert.equal(p.done, false);
  p.input('E', false, release);
}

test('첫 시험과 재시험은 같은 입력으로 각각 한 번 완주한다', () => {
  for (const round of [1, 2]) {
    const p = createPuzzle({ round });
    p.input('E', false, 10);
    p.tick(60000);
    assert.equal(p.done, false);
    assert.equal(solve(p, 62000), 66000);
    assert.equal(p.done, true);
    p.cancel();
    p.input('E', false, 67000);
    p.tick(70000);
    assert.equal(p.done, true);
  }
});

test('첫 A 기준 ±360ms 양 끝 포함, 앞 키의 오차를 다음 박자에 더하지 않는다', () => {
  for (const offset of [-360, 360]) {
    const p = createPuzzle();
    transmit(p, 1000 + offset, 2000 - offset, 3000 + offset, 4000 - offset);
    assert.equal(p.done, true);
  }
});

test('각 박자에서 1ms라도 범위를 벗어나면 처음부터 다시 입력한다', () => {
  for (const offset of [-361, 361]) {
    for (let i = 0; i < 4; i++) {
      const p = createPuzzle();
      const times = [1000, 2000, 3000, 4000];
      times[i] += offset;
      transmit(p, ...times);
      assert.equal(p.done, false, `판정 시각 ${times}`);
      solve(p, 5000);
      assert.equal(p.done, true);
    }
  }
});

test('오입력, 누락, 연타 후 남은 입력만으로는 송신할 수 없다', () => {
  for (const interrupt of [
    p => { tap(p, 'S', 900); tap(p, 'W', 1000); },
    p => { tap(p, 'A', 150); tap(p, 'W', 1000); },
    p => p.tick(1361),
  ]) {
    const p = createPuzzle();
    tap(p, 'A', 0);
    interrupt(p);
    tap(p, 'D', 2000);
    p.input('E', true, 3000);
    p.input('E', false, 4000);
    assert.equal(p.done, false);
    solve(p, 5000);
    assert.equal(p.done, true);
  }
});

test('누르고 있는 키의 자동 반복과 중복 해제를 무시한다', () => {
  const p = createPuzzle();
  for (const [i, key] of ['A', 'W', 'D', 'E'].entries()) {
    const t = i * 1000;
    p.input(key, true, t);
    p.input(key, true, t + 100);
    p.input(key, true, t + 500);
    if (key !== 'E') {
      p.input(key, false, t + 550);
      p.input(key, false, t + 560);
    }
  }
  p.tick(4000);
  p.input('E', true, 4000);
  assert.equal(p.done, false);
  p.input('E', false, 4000);
  assert.equal(p.done, true);
});

test('시험 도중 취소하면 눌림과 박자가 풀리고 뒤늦은 E 해제는 무효다', () => {
  const p = createPuzzle();
  p.input('A', true, 0);
  p.cancel();
  tap(p, 'A', 100);
  tap(p, 'W', 1100);
  tap(p, 'D', 2100);
  p.input('E', true, 3100);
  p.cancel();
  p.cancel();
  p.input('E', false, 4100);
  assert.equal(p.done, false);
  solve(p, 4200);
  assert.equal(p.done, true);
});

test('누른 채로 게임 시계가 멈춰도 박자가 밀리지 않는다', () => {
  const p = createPuzzle();
  tap(p, 'A', 0);
  tap(p, 'W', 1000);
  tap(p, 'D', 2000);
  p.input('E', true, 3000);
  for (let i = 0; i < 1000; ++i) p.tick(3500);
  p.input('E', false, 4000);
  assert.equal(p.done, true);
});

test('destroy 뒤에는 지연된 입력과 시간이 시험을 완료시키지 않는다', () => {
  const p = createPuzzle();
  p.destroy();
  p.destroy();
  solve(p);
  assert.equal(p.done, false);
});
