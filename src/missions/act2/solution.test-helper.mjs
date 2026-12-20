// C의 통합 테스트용. 장치를 연 E를 뗀 뒤의 로컬 시각부터 재생한다.
export function solve(puzzle, startMs = 0) {
  for (const [offset, key, down] of [
    [0, 'A', true], [100, 'A', false],
    [1000, 'W', true], [1100, 'W', false],
    [2000, 'D', true], [2100, 'D', false],
    [3000, 'E', true], [4000, 'E', false],
  ]) {
    const now = startMs + offset;
    puzzle.tick(now);
    puzzle.input(key, down, now);
  }
  return startMs + 4000;
}
