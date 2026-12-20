import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPuzzle } from './index.mjs'
import { solve } from './solution.test-helper.mjs'

// 08에서 03~05, 15~13을 연결해 13 아래 투입기로 이동한다.
const branches = 'W EE D E D SS E A E A EE S'
const fromTop = 'E S EE D'

function player(puzzle = createPuzzle()) {
  let ms = 0
  return {
    puzzle,
    press(key) { puzzle.input(key, true, ++ms) },
    tap(keys) {
      for (const key of keys.replaceAll(' ', '')) {
        puzzle.input(key, true, ++ms)
        puzzle.tick(ms += 40)
        puzzle.input(key, false, ++ms)
      }
    },
    wait() { puzzle.tick(ms += 500000) },
  }
}

test('DOM 없는 새 인스턴스에서 해법을 실제 입력과 로컬 시계로 재생한다', () => {
  for (const round of [1, 2]) {
    const puzzle = createPuzzle({ round })
    puzzle.input('E', false, 0) // 장치를 연 키를 뗌
    assert.equal(puzzle.done, false)
    assert.ok(solve(puzzle) > 0)
    puzzle.cancel()
    puzzle.destroy()
    assert.equal(puzzle.done, true)
    assert.equal(createPuzzle().done, false)
  }
})

test('두 회선을 연결하고 시계를 진행해도 별도 투입 전에는 완료되지 않는다', () => {
  const { puzzle, tap, press, wait } = player()
  tap(fromTop + 'E' + branches)
  wait()
  assert.equal(puzzle.done, false)
  press('E')
  assert.equal(puzzle.done, true)
  tap('WEE')
  assert.equal(puzzle.done, true)
})

test('08의 네 방향 중 거주동 양쪽만 공급하는 분기만 투입된다', () => {
  for (let turns = 0; turns < 4; turns++) {
    const { puzzle, tap } = player()
    tap(fromTop + 'E'.repeat(turns) + branches + 'E')
    assert.equal(puzzle.done, turns === 1, '08 회전 횟수 ' + turns)
  }
})

test('위·아래 어느 한쪽이라도 끊긴 동안은 차단하고 같은 판에서 복구한다', () => {
  for (const path of ['WWDD', 'DD', 'WAA']) { // 13에서 05, 15, 06까지
    const { puzzle, tap } = player()
    tap(fromTop + 'E' + branches + 'W' + path + 'E SSS E')
    assert.equal(puzzle.done, false)
    const back = path === 'WWDD' ? 'WWW' : path === 'DD' ? 'W' : 'WW'
    tap(back + (path === 'WAA' ? 'EEE' : 'E') + 'SSS E')
    assert.equal(puzzle.done, true)
  }
})

test('11·12를 거치는 아래쪽 우회 배선도 허용한다', () => {
  const { puzzle, tap } = player()
  tap('A S EEE S D E W EEE D E' + branches + 'E')
  assert.equal(puzzle.done, true)
})

test('경계에서 멈추고 키 반복은 무시한다. 포커스 취소 후에도 회전은 남는다', () => {
  const { puzzle, tap, press, wait } = player()
  tap('W A A D')
  press('E')
  wait()
  press('E')
  puzzle.cancel()
  tap('E E E E S EE D E' + branches + 'E')
  assert.equal(puzzle.done, true)
})

// 브라우저 없이 표시 문자열, 중복 부착, 해제를 확인하는 최소 DOM 대역.
function fakeRoot() {
  const parts = new Map()
  const children = new Set()
  function querySelector(selector) {
    if (!parts.has(selector)) parts.set(selector, { classList: { toggle() {} }, setAttribute() {} })
    return parts.get(selector)
  }
  return {
    ownerDocument: {
      createElement() { return { querySelector, remove() { children.delete(this) } } },
    },
    append(el) { children.add(el) },
    children,
    canvas: querySelector('canvas'),
    status() { return querySelector('[role=status]').textContent },
    diagram() { return querySelector('.diagram').innerHTML },
  }
}

test('단선과 정비선 오접속을 표시하고 거부 후 배선을 유지한다', () => {
  const root = fakeRoot()
  const { puzzle, tap } = player()
  puzzle.mount(root)
  puzzle.mount(root)
  assert.equal(root.children.size, 1)
  assert.match(root.status(), /01–02 끊김/)
  assert.match(root.diagram(), /거주동 1/)
  assert.match(root.diagram(), /거주동 2/)
  tap('SSS E')
  assert.match(root.status(), /차단.*끊김/)
  tap('WWW' + fromTop + 'SS E')
  assert.match(root.status(), /차단.*정비선/)
  assert.equal(puzzle.done, false)
  tap('WW E')
  assert.match(root.status(), /08–03, 08–13 끊김/)
  tap(branches)
  assert.match(root.status(), /투입 가능/)
  tap('E')
  assert.equal(puzzle.done, true)
  puzzle.destroy()
  puzzle.destroy()
  assert.equal(root.children.size, 0)
})

test('손잡이 15개의 중심을 배선에 맞추고 회로 조작 중에는 다시 그리지 않는다', () => {
  const root = fakeRoot()
  const centers = []
  root.canvas.getContext = () => ({
    createImageData(width, height) {
      return { width, height, data: new Uint8ClampedArray(width * height * 4) }
    },
    putImageData(image, x, y) {
      const { width, height, data } = image
      assert.equal(data[3], 0)
      assert.equal(data[(height / 2 * width + width / 2) * 4 + 3], 255)
      centers.push([(x + width / 2) / 2, (y + height / 2) / 2 - 12])
    },
  })
  const puzzle = createPuzzle()
  puzzle.mount(root)
  assert.equal(new Set(centers.map(String)).size, 15)
  for (const [x, y] of centers) assert.ok(root.diagram().includes(`translate(${x} ${y})`))
  solve(puzzle)
  assert.equal(centers.length, 15)
  puzzle.destroy()
})
