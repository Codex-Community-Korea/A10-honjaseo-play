// 새 인스턴스가 받는 일반 입력만 재생한다. 장치를 열었던 E는 부모가 이미 놓았다.
export function solve(puzzle) {
  let nowMs = 0;
  for (const keys of ['DDDDDE', 'DDWDDSDE', 'AASAWWASAE']) {
    for (const key of keys) {
      puzzle.tick(nowMs += 100);
      puzzle.input(key, true, nowMs);
      puzzle.tick(nowMs += 60);
      puzzle.input(key, false, nowMs);
    }
  }
  if (!puzzle.done) throw new Error('삼각 03 통신 모듈 설정 미완료');
  return nowMs;
}
