import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPuzzle as createB } from './b.mjs';
import { createPuzzle as createC } from './c.mjs';
import { solveB, solveC } from './solution.test-helper.mjs';

function tap(puzzle, keys) {
  for (const key of keys) {
    puzzle.input(key, true, 0);
    puzzle.input(key, false, 0);
  }
}

test('B · test all 32 allocations, including balanced lines with both pumps together', () => {
  const valid = [];
  for (let n = 0; n < 32; n++) {
    const puzzle = createB();
    const sides = n.toString(2).padStart(5, '0').replaceAll('0', 'A').replaceAll('1', 'D');
    tap(puzzle, [...sides].join('S'));
    assert.equal(puzzle.done, false);
    tap(puzzle, 'E');
    if (puzzle.done) valid.push(sides);
  }
  // Left: 5 + 2 + 1 or 3 + 4 + 1. The balanced 5 + 3 pairing is invalid.
  assert.deepEqual(valid, ['ADDAA', 'DAADA']);
});

test('B · recover from overload and from balanced but redundant pump assignment', () => {
  const puzzle = createB();
  tap(puzzle, 'E');
  assert.equal(puzzle.done, false);
  tap(puzzle, 'SSSSDE');
  assert.equal(puzzle.done, false);
  tap(puzzle, 'AWWWW');
  solveB(puzzle);
  assert.equal(puzzle.done, true);
});

test('C · only segments 02 and 04 bridge both open points, in either order', () => {
  const valid = [];
  for (let i = 0; i < 6; i++) {
    for (let j = i + 1; j < 6; j++) {
      const puzzle = createC();
      tap(puzzle, 'WS' + 'D'.repeat(i) + 'E' + 'D'.repeat(j-i) + 'E' + 'D'.repeat(6-j));
      assert.equal(puzzle.done, false);
      tap(puzzle, 'E');
      if (puzzle.done) valid.push([i + 1, j + 1]);
    }
  }
  assert.deepEqual(valid, [[2, 4]]);
  const reverse = createC();
  tap(reverse, 'SWDDDEAAEDDDDDE');
  assert.equal(reverse.done, true);
});

test('C · require both readings, keep the existing bypasses when a third is requested, allow correction', () => {
  const puzzle = createC();
  tap(puzzle, 'WDEDDEDDDE'); // reading from generator only
  assert.equal(puzzle.done, false);
  tap(puzzle, 'SE'); // no bypass yet
  assert.equal(puzzle.done, false);
  tap(puzzle, 'AAAAAAEDEDDEDDDE'); // 01 + 02, attempt a third bridge at 04
  assert.equal(puzzle.done, false);
  tap(puzzle, 'AAAAAAEDDDEDDDE'); // release 01 and bridge 04
  assert.equal(puzzle.done, true);
});

for (const [id, make, solve] of [['B', createB, solveB], ['C', createC, solveC]]) {
  test(id + ' · keyboard replay, no timeout, sticky completion, isolated new instance and teardown', () => {
    const puzzle = make();
    puzzle.tick(1000000);
    assert.equal(puzzle.done, false);
    const ms = solve(puzzle);
    assert.ok(ms > 0 && puzzle.done);
    puzzle.cancel();
    tap(puzzle, 'WASDE');
    assert.equal(puzzle.done, true);
    const again = make();
    assert.equal(again.done, false);
    again.destroy();
    assert.throws(() => solve(again));
    assert.equal(again.done, false);
  });
}

test('C · held keys move once, cancel releases a key and preserves the two probes', () => {
  const puzzle = createC();
  tap(puzzle, 'WS');
  puzzle.input('D', true, 10);
  puzzle.input('D', true, 20);
  puzzle.cancel();
  tap(puzzle, 'EDDEDDDE');
  assert.equal(puzzle.done, true);
});

test('B and C · the mounted panel shows the readings, updates on input and detaches', () => {
  for (const [make, solve, initial] of [[createB, solveB, /좌측 1 kW 초과/], [createC, solveC, /검사 대기/]]) {
    const face = {};
    let count = 0;
    const root = {
      ownerDocument: { createElement: () => ({ querySelector: () => face, remove: () => count-- }) },
      append: () => count++,
    };
    const puzzle = make();
    puzzle.mount(root);
    puzzle.mount(root);
    assert.equal(count, 1);
    assert.match(face.innerHTML, initial);
    solve(puzzle);
    assert.match(face.innerHTML, /전원 투입 완료/);
    if (make === createC) {
      assert.match(face.innerHTML, /13 m/);
      assert.match(face.innerHTML, /24 m/);
    }
    puzzle.destroy();
    puzzle.destroy();
    assert.equal(count, 0);
  }
});
