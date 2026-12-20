function replay(puzzle, keys) {
  let ms = 0;
  for (const key of keys) {
    puzzle.input(key, true, ms);
    puzzle.tick(ms += 65);
    puzzle.input(key, false, ms);
    puzzle.tick(ms += 65);
  }
  if (!puzzle.done) throw new Error('전원 투입이 끝나지 않았습니다.');
  return ms;
}

export const solveB = puzzle => replay(puzzle, 'DSSAE');
export const solveC = puzzle => replay(puzzle, 'WSDEDDEDDDE');
