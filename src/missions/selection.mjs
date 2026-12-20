import { createPuzzle as aim } from './act1/variants/d.mjs';
import { createPuzzle as echo } from './act2/variants/b.mjs';
import { createPuzzle as rotor } from './act4/index.mjs';

// The standalone review and the mission use the same factories and difficulty.
export const selectedPanels = {
  1: { D: ['이중 조준', aim] },
  2: { B: ['교대 교신', echo] },
  4: { A: ['회전 접점', rotor] },
};
export const selectedVariants = Object.freeze(Object.fromEntries(
  Object.entries(selectedPanels).map(([act, options]) => [act, Object.keys(options)[0]])
));
