import test from 'node:test';
import assert from 'node:assert/strict';
import { createPuzzle } from './index.mjs';
import { solve } from './solution.test-helper.mjs';

const match = 'DDDDDE';
const send = 'DDWDDSDE';
const receive = 'AASAWWASAE';

function player(puzzle) {
  let now = 0;
  return keys => {
    for (const key of keys) {
      puzzle.input(key, true, now += 125);
      puzzle.tick(now += 25);
      puzzle.input(key, false, now += 25);
    }
  };
}

// 브라우저 없이 판의 표시 문구와 수명만 확인한다.
function panelFor(puzzle) {
  const parts = { '.steps': {}, svg: {}, '.status': { dataset: {} }, '.keys': {} };
  const children = new Set();
  const root = {
    ownerDocument: {
      createElement: () => ({
        querySelector: selector => parts[selector],
        remove() { children.delete(this); },
      }),
    },
    append: box => children.add(box),
  };
  puzzle.mount(root);
  return { root, children, status: parts['.status'], svg: parts.svg, keys: parts['.keys'] };
}

test('화면 없이 세 단계를 실제 키로 완주하고 마지막 게임 시각을 돌려준다', () => {
  const puzzle = createPuzzle();
  assert.equal(puzzle.done, false);
  assert.equal(solve(puzzle), 3840);
  assert.equal(puzzle.done, true);
  puzzle.cancel();
  player(puzzle)('WASDE');
  assert.equal(puzzle.done, true);
  assert.equal(createPuzzle({ round: 3 }).done, false);
});

test('시각과 E 연타만으로는 진행하지 않고 세 번째 확정 키를 누르는 순간 완료한다', () => {
  const puzzle = createPuzzle();
  const tap = player(puzzle);
  tap('EEEE' + match + 'EE' + send + 'E' + receive.slice(0, -1));
  puzzle.tick(86_400_000);
  assert.equal(puzzle.done, false);
  puzzle.input('E', true, 86_400_001);
  assert.equal(puzzle.done, true);
});

test('다른 합법 경로도 허용한다', () => {
  const puzzle = createPuzzle();
  player(puzzle)('DSDDDWDE' + 'DWDSDDDE' + 'ASAAWWASAE');
  assert.equal(puzzle.done, true);
});

test('두 오답 설치대에서 표식 불일치를 알리고 직전 칸을 복원한다', () => {
  for (const [out, back] of [['W', 'S'], ['S', 'W']]) {
    const puzzle = createPuzzle();
    const tap = player(puzzle);
    const { status, keys } = panelFor(puzzle);
    tap('DDDD' + out + 'DE');
    assert.match(status.textContent, /표식 불일치/);
    assert.match(keys.innerHTML, /<kbd>A<\/kbd>/);
    tap('A' + back + 'DE' + send + receive);
    assert.equal(puzzle.done, true);
  }
});

test('이미 지난 접점, 막히는 길, 중계 건너뛰기는 선을 바꾸지 않는다', () => {
  const puzzle = createPuzzle();
  const tap = player(puzzle);
  const { status, svg } = panelFor(puzzle);
  function blocked(key) {
    const before = svg.innerHTML;
    tap(key);
    assert.equal(status.dataset.kind, 'error');
    assert.equal(svg.innerHTML, before);
  }
  blocked('W');
  tap('DWDS');
  blocked('A');
  tap('DDDE');
  tap('DD');
  blocked('D');
  tap('W');
  assert.match(status.textContent, /중계 1 통과/);
  tap('S');
  assert.match(status.textContent, /중계 1을 거쳐/);
  tap('WDDSDE');
  tap('AWA');
  blocked('A');
  assert.match(status.textContent, /중계 1을 먼저/);
  tap('DSD' + receive);
  assert.equal(puzzle.done, true);
});

test('키 자동 반복을 무시하고 포커스를 잃어도 이미 이은 선을 유지한다', () => {
  const puzzle = createPuzzle();
  puzzle.input('E', false, 0);
  puzzle.input('D', true, 5);
  puzzle.input('D', true, 10);
  puzzle.tick(50);
  puzzle.cancel();
  const tap = player(puzzle);
  tap('DDD' + 'E');
  const { status } = panelFor(puzzle);
  assert.match(status.textContent, /경로가 이어져야/);
  tap('DE' + send + receive);
  assert.equal(puzzle.done, true);
});

test('하나의 판만 붙이고 해제하면 부모의 다른 요소를 건드리지 않는다', () => {
  const puzzle = createPuzzle();
  const { root, children, status, svg } = panelFor(puzzle);
  puzzle.mount(root);
  assert.equal(children.size, 1);
  assert.match(status.textContent, /삼각 03/);
  assert.match(svg.innerHTML, /△ 03/);
  solve(puzzle);
  assert.match(status.textContent, /설정 완료/);
  const other = {};
  root.append(other);
  puzzle.destroy();
  puzzle.destroy();
  assert.deepEqual([...children], [other]);
});

test('모든 갈림길에서 전파 개수만큼 이동할 수 있고 되돌리면 원래 판이 복원된다', () => {
  const puzzle = createPuzzle();
  const tap = player(puzzle);
  const { svg, status } = panelFor(puzzle);
  const reverse = { W: 'S', S: 'W', A: 'D', D: 'A' };

  function explore(undo) {
    const before = svg.innerHTML;
    const kind = status.dataset.kind;
    const hint = status.textContent;
    let exits = 0;
    for (const key of Object.keys(reverse)) {
      if (key === undo) continue;
      tap(key);
      if (before === svg.innerHTML) continue;
      exits++;
      explore(reverse[key]);
      tap(reverse[key]);
      assert.equal(svg.innerHTML, before);
    }
    assert.equal(exits, (before.match(/class="wave"/g) ?? []).length);
    if (!exits && kind !== 'ready') assert.match(hint, /표식이 다릅니다/);
  }

  for (const keys of [match, send, receive]) {
    explore();
    tap(keys);
  }
  assert.equal(puzzle.done, true);
});
