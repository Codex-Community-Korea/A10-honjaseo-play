// 처음 선택된 02 → 07 → 08 → 03 → 04 → 15 → 14 → 13 → 투입기.
export function solve(puzzle) {
  let nowMs = 0
  for (const key of 'E S EE D E W EE D E D SS E A E A EE S E'.replaceAll(' ', '')) {
    puzzle.input(key, true, nowMs)
    puzzle.tick(nowMs += 60)
    puzzle.input(key, false, nowMs)
    puzzle.tick(nowMs += 60)
  }
  if (!puzzle.done) throw new Error('ACT 4 배선 인계 실패')
  return nowMs
}
