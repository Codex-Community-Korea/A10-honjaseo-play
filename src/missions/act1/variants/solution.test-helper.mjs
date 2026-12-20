function play(puzzle, sequences) {
  let now = 0;
  for (const key of sequences.join('')) {
    if (puzzle.done) return now;
    puzzle.tick(now += 95);
    puzzle.input(key, true, now);
    puzzle.tick(now += 60);
    puzzle.input(key, false, now);
  }
  if (!puzzle.done) throw new Error('△ 03 설정 미완료');
  return now;
}

export function solveB(puzzle) {
  return play(puzzle, ['DDE', 'WWE', 'SAAE']);
}

export function solveC(puzzle) {
  return play(puzzle, ['WE', 'SDDWE', 'WDSDDSE']);
}

export function solveD(puzzle) {
  return play(puzzle, ["WWDWE","WDWSDDWE","WWWWDSDDWDE"]);
}
