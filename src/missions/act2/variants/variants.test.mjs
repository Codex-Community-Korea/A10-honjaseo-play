import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPuzzle as echo } from './b.mjs';
import { createPuzzle as gap } from './c.mjs';
import { solveB, solveC } from './solution.test-helper.mjs';

function press(p, key, ms, duration = 60) {
  p.input(key, true, ms);
  p.input(key, false, ms + duration);
}

for (const [name, create, solve] of [['B', echo, solveB], ['C', gap, solveC]]) {
  test(name + ' · 두 시험 모두 같은 구절, 성공 한 번으로 종료', () => {
    for (const round of [1, 2]) {
      const p = create({ round });
      const end = solve(p);
      p.cancel();
      p.tick(end + 10000);
      press(p, 'E', end + 10001);
      assert.equal(p.done, true);
    }
  });
  test(name + ' · 도중 폐기 시 입력과 시계 차단', () => {
    const p = create();
    p.tick(1000);
    p.destroy();
    p.destroy();
    p.input('E', true, 1300);
    p.input('E', false, 2300);
    p.cancel();
    assert.equal(p.done, false);
  });
}

test('B · 무입력 대기와 복창 뒤 송신 대기에는 시간 제한 없음', () => {
  const p = echo();
  const start = 60000;
  p.tick(start);
  press(p, 'E', start);
  press(p, 'D', start + 900); // 수신 중
  press(p, 'A', start + 3280);
  press(p, 'D', start + 4720);
  press(p, 'A', start + 5680);
  p.tick(start + 80000);
  p.input('E', true, start + 80001);
  assert.equal(p.done, false);
  p.input('E', false, start + 81001);
  assert.equal(p.done, true);
});

test('B · 오입력, 쉼표 누름, 판정 밖 1ms, 누락 뒤 재수신', () => {
  for (const [first, extra] of [['D', 3600], ['A', 3279], ['A', 3921], ['A', 3600], ['A', 6000]]) {
    const p = echo();
    press(p, 'E', 0);
    press(p, first, extra);
    if (extra < 4700) press(p, 'D', 4400);
    if (first === 'A' && extra === 3600) press(p, 'A', 5200);
    press(p, 'A', 6100);
    press(p, 'E', 6500);
    assert.equal(p.done, false);
    p.cancel();
    press(p, 'E', 8000);
    press(p, 'A', 11600);
    press(p, 'D', 12400);
    press(p, 'A', 14000);
    press(p, 'E', 14500);
    assert.equal(p.done, true);
  }
});

test('B · 포커스 상실로 생긴 E 해제는 송신을 완료하지 않음', () => {
  const p = echo();
  press(p, 'E', 0);
  press(p, 'A', 3600);
  press(p, 'D', 4400);
  press(p, 'A', 6000);
  p.input('E', true, 6300);
  p.cancel();
  p.input('E', false, 6400);
  assert.equal(p.done, false);
});

test('C · 여러 주기 대기, 판정 양 끝, 자동 반복과 중복 해제', () => {
  const p = gap();
  const t = 4400 * 25;
  p.tick(t);
  p.input('E', true, t + 950);
  p.input('E', true, t + 1600);
  p.input('E', false, t + 2650);
  p.input('E', false, t + 2700);
  assert.equal(p.done, false);
  press(p, 'E', t + 2650 + 1650, 1100);
  assert.equal(p.done, true);
});

test('C · 두 번째 송신 취소와 조기 해제는 첫 번째 결과를 유지', () => {
  const p = gap();
  press(p, 'E', 1300, 1000);
  p.input('E', true, 3600);
  p.cancel();
  p.input('E', false, 5400);
  press(p, 'E', 3600 + 4400 + 1300, 1000);
  assert.equal(p.done, false);
  press(p, 'E', 3600 + 4400 + 2300 + 1300, 1800);
  assert.equal(p.done, true);
});

test('C · 누름과 해제가 판정 범위를 1ms라도 벗어나면 다음 구간으로 넘어가지 않음', () => {
  for (const [down, up] of [[949, 2300], [1651, 2300], [1300, 1949], [1300, 2651]]) {
    const p = gap();
    press(p, 'E', down, up - down);
    press(p, 'E', up + 1300, 1800);
    assert.equal(p.done, false);
  }
});
