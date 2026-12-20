// 스위치 한 개를 2배 해상도로 한 번만 계산해 15곳에 공용으로 쓴다.
// 광원은 판의 좌측 위에 고정한다. 핀을 돌려도 금속의 반사 방향은 유지된다.
const size = 180
let pixels

function shadeRotor() {
  const rgba = new Uint8ClampedArray(size * size * 4)
  let seed = 745
  for (let p = 0; p < size * size; p++) {
    const x = (p % size - size / 2 + 0.5) / 2
    const y = (Math.floor(p / size) - size / 2 + 0.5) / 2
    const r = Math.hypot(x, y)
    const offset = 4 * p
    if (r > 36) {
      // 밑판과 닿는 그림자는 짧고, 손잡이 윗면이 드리우는 그림자는 더 길다.
      const distance = Math.max(0, Math.hypot(x - 2, y - 4) - 34)
      rgba[offset + 3] = 190 * Math.exp(-distance * 0.38) + 48 * Math.exp(36 - r)
      continue
    }
    const light = -(0.48 * x + 0.877 * y) / r
    const facing = Math.max(0, light)
    const angle = Math.atan2(y, x)
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const grain = seed / 4294967296 - 0.5
    let value
    if (r > 35) {
      value = 14 + 42 * Math.max(0, -light)
    } else if (r > 33) {
      value = 4 + 5 * facing
    } else if (r > 28) {
      // 손잡이의 빗살무늬 홈에서 한쪽 벽만 광원을 향한다.
      const tooth = 40 * angle
      const side = Math.sin(tooth) * Math.sin(angle + 0.5)
      const ridge = (1 + Math.cos(tooth)) / 2
      value = 8 + (17 + 50 * facing) * ridge + 28 * Math.max(0, side)
      if (r < 29 || r > 32) value *= 0.56
    } else if (r > 26) {
      value = 13 + 56 * facing + 52 * facing ** 16 + 7 * (28 - r)
    } else {
      // 무광 검정 면과 가장자리의 좁은 선반 가공 흔적.
      value = 28 + light * r * 0.48 + grain * 12
      if (r > 23) value += 7 * Math.sin(5 * r)
    }
    rgba[offset] = value * 0.9
    rgba[offset + 1] = value
    rgba[offset + 2] = value * 1.06
    rgba[offset + 3] = 255
  }
  return rgba
}

export function drawRotors(canvas, positions) {
  const context = canvas?.getContext?.('2d')
  if (!context) return
  pixels ??= shadeRotor()
  const rotor = context.createImageData(size, size)
  rotor.data.set(pixels)
  for (const [x, y] of positions) {
    context.putImageData(rotor, x * 2 - size / 2, y * 2 - size / 2)
  }
}
