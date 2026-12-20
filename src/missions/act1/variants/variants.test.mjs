import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPuzzle as optical } from './b.mjs';
import { createPuzzle as signal } from './c.mjs';
import { solveB, solveC } from './solution.test-helper.mjs';

function fixture(factory) {
  const puzzle = factory();
  let view, count = 0, time = 0;
  const host = {
    ownerDocument: { createElement() { return { remove() { count--; } }; } },
    append(element) { view = element; count++; },
  };
  puzzle.mount(host);
  function keys(sequence) {
    for (const k of sequence) {
      puzzle.input(k, true, time += 128);
      puzzle.input(k, false, time += 45);
    }
  }
  return { puzzle, keys, host, count: () => count, html: () => view.innerHTML };
}

for (const [name, create, solve] of [['광축', optical, solveB], ['파형', signal, solveC]]) {
  test(name + ' · DOM 없이 완주하고 완료 후 추가 입력을 무시한다', () => {
    const puzzle = create({ round: 2 });
    puzzle.tick(900000);
    assert.equal(puzzle.done, false);
    assert.ok(solve(puzzle) > 0);
    assert.equal(puzzle.done, true);
    assert.equal(solve(puzzle), 0);
    puzzle.input('W', true, 990000);
    puzzle.cancel();
    assert.equal(puzzle.done, true);
  });

  test(name + ' · 초반 오답, 해제, 중복 생성과 중복 제거', () => {
    const { puzzle, keys, host, count, html } = fixture(create);
    puzzle.mount(host);
    assert.equal(count(), 1);
    keys('EEE');
    assert.match(html(), /01 \/ 03/);
    assert.match(html(), /아직 일치하지/);
    assert.ok(!puzzle.done);
    puzzle.cancel();
    solve(puzzle);
    assert.match(html(), /설정 완료/);
    puzzle.destroy();
    puzzle.destroy();
    puzzle.mount(host);
    assert.equal(count(), 0);
  });
}

test('광축 · 레일 한계에서 복구하며 잘못된 간격과 위치를 따로 판정한다', () => {
  const { puzzle, keys, html } = fixture(optical);
  keys('S');
  assert.match(html(), /최소 간격/);
  keys('AAA');
  assert.match(html(), /레일 끝/);
  keys('DDDDE');
  assert.match(html(), /02 \/ 03/);
  keys('WWE');
  assert.match(html(), /03 \/ 03/);
  keys('AAE');
  assert.equal(puzzle.done, false);
  keys('SE');
  assert.equal(puzzle.done, true);
});

test('광축 · 같은 키를 계속 눌러도 한 번만 이동하고 포커스 복귀 뒤 다시 움직인다', () => {
  const { puzzle, keys, html } = fixture(optical);
  puzzle.input('D', true, 0);
  puzzle.input('D', true, 1);
  keys('E');
  assert.match(html(), /01 \/ 03/);
  puzzle.cancel();
  keys('DE');
  assert.match(html(), /02 \/ 03/);
});

test('파형 · 통과와 반전, 역순을 구별하고 어느 접점부터 고쳐도 해결된다', () => {
  const { puzzle, keys, html } = fixture(signal);
  keys('SE');
  assert.match(html(), /01 \/ 03/);
  keys('SE');
  assert.match(html(), /02 \/ 03/);
  keys('AWDSE');
  assert.match(html(), /03 \/ 03/);
  keys('ASAASE');
  assert.equal(puzzle.done, false);
  keys('AWE');
  assert.equal(puzzle.done, true);
});

test('파형 · 키 반복, 누른 상태 취소와 재입력', () => {
  const { puzzle, keys, html } = fixture(signal);
  puzzle.input('W', true, 0);
  puzzle.input('W', true, 1);
  keys('E');
  assert.match(html(), /02 \/ 03/);
  puzzle.cancel();
  keys('WWDDWE');
  assert.match(html(), /03 \/ 03/);
});
