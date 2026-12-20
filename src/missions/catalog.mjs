import { createPuzzle as path } from './act1/index.mjs';
import { createPuzzle as slide } from './act1/variants/b.mjs';
import { createPuzzle as match } from './act1/variants/c.mjs';
import { createPuzzle as pulse } from './act2/index.mjs';
import { selectedPanels } from './selection.mjs';
import { createPuzzle as gap } from './act2/variants/c.mjs';
import { createPuzzle as balance } from './act4/variants/b.mjs';
import { createPuzzle as route } from './act4/variants/c.mjs';

export const originalPanels = {
  1: {
    A: ['왕복 경로', path],
    B: ['광축 정렬', slide],
    C: ['파형 대조', match],
  },
  2: {
    A: ['송신 박자', pulse],
    ...selectedPanels[2],
    C: ['채널 틈새', gap],
  },
  4: {
    ...selectedPanels[4],
    B: ['전력 분배', balance],
    C: ['양방향 검선', route],
  },
};

export const panels = { ...originalPanels, 1: { ...originalPanels[1], ...selectedPanels[1] } };

export function createPanel(act, variant, round = 1) {
  const entry = panels[act]?.[variant];
  if (!Array.isArray(entry)) throw new RangeError('Unknown puzzle: ' + act + variant);
  return entry[1]({ round });
}
