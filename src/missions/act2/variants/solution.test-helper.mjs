function replay(puzzle, actions) {
  for (const [ms, key, down] of actions) {
    puzzle.tick(ms);
    puzzle.input(key, down, ms);
  }
  if (!puzzle.done) throw new Error('시험 송신 미완료');
  return actions.at(-1)[0];
}

export function solveB(puzzle) {
  return replay(puzzle, [
    [0, 'E', true], [100, 'E', false],
    [3600, 'A', true], [3700, 'A', false], [4400, 'D', true], [4500, 'D', false],
    [6000, 'A', true], [6100, 'A', false], [6400, 'E', true], [6600, 'E', false],
  ]);
}

export function solveC(puzzle) {
  return replay(puzzle, [
    [1300, 'E', true], [2300, 'E', false], [3600, 'E', true], [5400, 'E', false],
  ]);
}
