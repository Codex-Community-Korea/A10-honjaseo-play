import { mountPanel } from './panel.mjs'

// 한 접점의 모든 핀은 서로 연결된다. 상·우·하·좌 순으로 한 비트씩 쓴다.
const N = 1, E = 2, S = 4, W = 8
const initial = [
  E | S, E | S, W | N, N | S, E | W,
  W | N, S | W, E | S | W, E | W, E | W,
  N | E, S | W, S | W, N | S, N | S,
]
const source = 5
const directions = [
  [N, S, -5, '위'],
  [E, W,  1, '오른쪽'],
  [S, N,  5, '아래'],
  [W, E, -1, '왼쪽'],
]

// 전원에서 출발해 서로 마주 보는 두 핀을 모두 확인한 뒤 다음 접점으로 간다.
function trace(pins) {
  const live = new Set()
  const outputs = [false, false, false]
  const gaps = []
  if (pins[source] & W) live.add(source)
  else gaps.push({ i: source, side: W, label: '왼쪽', inlet: true })

  for (const i of live) {
    for (const [side, opposite, delta, label] of directions) {
      if (!(pins[i] & side) || (i === source && side === W)) continue
      if (i % 5 === 4 && side === E) {
        outputs[Math.floor(i / 5)] = true
        continue
      }
      const next = i + delta
      const outside = next < 0 || next >= pins.length || (side === W && i % 5 === 0)
      if (!outside && (pins[next] & opposite)) live.add(next)
      else gaps.push({ i, side, label, next: outside ? null : next })
    }
  }
  const [first, service, second] = outputs
  return { live, outputs, gaps, ready: first && second && !service && gaps.length === 0 }
}

export function createPuzzle({ round = 1, onConnected } = {}) {
  // 한 장치의 고정 배선. 재진입하거나 round가 달라져도 같은 도면을 쓴다.
  const pins = initial.slice()
  const held = new Set()
  let circuit = trace(pins)
  let cursor = 1
  let breaker = false
  let rejected = false
  let done = false
  let connectedAt = null
  let destroyed = false
  let panel

  function render() {
    panel?.update({ pins, circuit, cursor, breaker, rejected, done: done || connectedAt !== null, automatic: !!onConnected })
  }

  function input(key, down, nowMs) {
    if (destroyed || done || connectedAt !== null) return
    if (!down) {
      held.delete(key)
      return
    }
    if (held.has(key) || !['W', 'A', 'S', 'D', 'E'].includes(key)) return
    held.add(key)

    if (breaker) {
      if (key === 'W') {
        breaker = false
        rejected = false
      } else if (key === 'E') {
        done = circuit.ready
        rejected = !done
      } else return
    } else if (key === 'E') {
      const mask = pins[cursor]
      pins[cursor] = ((mask << 1) & 15) | (mask >> 3)
      circuit = trace(pins)
      if (onConnected && circuit.ready) {
        connectedAt = nowMs
        onConnected()
      }
    } else if (key === 'W' && cursor >= 5) cursor -= 5
    else if (key === 'A' && cursor % 5 > 0) cursor--
    else if (key === 'D' && cursor % 5 < 4) cursor++
    else if (key === 'S' && cursor < 10) cursor += 5
    else if (key === 'S' && !onConnected) breaker = true
    else return
    render()
  }

  return {
    get done() { return done },
    mount(root) {
      if (destroyed || panel) return
      panel = mountPanel(root)
      render()
    },
    input,
    tick(nowMs) {
      if (!destroyed && connectedAt !== null && nowMs - connectedAt >= 1000 - 1e-6) done = true
    },
    cancel() { held.clear() },
    destroy() {
      destroyed = true
      held.clear()
      panel?.remove()
      panel = undefined
    },
  }
}
