import { createPanel } from '../catalog.mjs';
import { solve as path } from '../act1/solution.test-helper.mjs';
import { solveB as slide, solveC as match } from '../act1/variants/solution.test-helper.mjs';
import { solve as pulse } from '../act2/solution.test-helper.mjs';
import { solveB as echo, solveC as gap } from '../act2/variants/solution.test-helper.mjs';
import { solve as rotate } from '../act4/solution.test-helper.mjs';
import { solveB as balance, solveC as route } from '../act4/variants/solution.test-helper.mjs';

const solutions = {
  1: { A:path, B:slide, C:match },
  2: { A:pulse, B:echo, C:gap },
  4: { A:rotate, B:balance, C:route },
};

// Reuse the regression inputs. Only untimed panels are slowed for readability.
export function playback(act, variant) {
  const trace = [];
  const puzzle = createPanel(act, variant);
  const scale = Number(act) === 2 ? 1 : 3;
  try {
    solutions[act][variant]({
      get done() { return puzzle.done; },
      tick(ms) { puzzle.tick(ms * scale); },
      input(key, down, ms) {
        trace.push([key, down, ms * scale]);
        puzzle.input(key, down, ms * scale);
      },
    });
    if (!puzzle.done) throw new Error('풀이 검증 실패 ' + act + variant);
    return trace;
  } finally {
    puzzle.destroy();
  }
}
