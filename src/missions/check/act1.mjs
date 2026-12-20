import { startReview } from './check.mjs';
import { createPuzzle as aim } from '../act1/variants/d.mjs';
import { createPuzzle as locate } from '../act1/variants/e.mjs';
import { createPuzzle as arrange } from '../act1/variants/f.mjs';
import { createPuzzle as echo } from '../act2/variants/b.mjs';
import { createPuzzle as rotor } from '../act4/index.mjs';

// Preserve the second comparison's original difficulty for repeatable feedback.
const original = [
  { left:['....','.#..','....','....'], right:['....','..#.','..#.','....'], start:[12,15], goals:[11,7] },
  { left:['.....','.#.#.','...#.','.#...','...#.'], right:['..#..','....#','.##..','....#','..#..'], start:[20,24], goals:[2,15] },
  { left:['.#...','...#.','##...','...#.','.#...'], right:['...#.','.#...','.#.##','...#.','#....'], start:[15,4], goals:[14,24] },
];
startReview({
  title:'통신 모듈 · 2차 비교',
  panels:{
    1:{ D:['이중 조준', () => aim({levels: original})], E:['발신지 추적', locate], F:['교신 시간표', arrange] },
    2:{ B:['교대 교신', echo] },
    4:{ A:['회전 접점', rotor] },
  },
});
