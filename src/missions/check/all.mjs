import { originalPanels as panels } from '../catalog.mjs';
import { playback } from './playback.mjs';
import { startReview } from './check.mjs';

startReview({ panels, playback });
