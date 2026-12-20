import { selectedPanels } from '../selection.mjs';
import { startReview } from './check.mjs';

startReview({ panels: selectedPanels, title: '임무 퍼즐 · 난이도 조정판', singleLabel: '' });
