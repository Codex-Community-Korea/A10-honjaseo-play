import { test } from 'node:test';
import assert from 'node:assert/strict';
import { originalPanels as panels, createPanel } from '../catalog.mjs';
import { playback } from './playback.mjs';

for (const act of Object.keys(panels)) {
  for (const variant of Object.keys(panels[act])) {
    test('풀이 재생과 새 판 분리 ' + act + variant, () => {
      const trace = playback(act, variant);
      const panel = createPanel(act, variant);
      let previous = 0;
      for (const [key, down, ms] of trace) {
        assert.ok(ms >= previous);
        for (let t = previous + 16; t < ms; t += 16) panel.tick(t);
        panel.tick(ms);
        panel.input(key, down, ms);
        previous = ms;
      }
      assert.equal(panel.done, true);
      panel.destroy();
      assert.equal(createPanel(act, variant).done, false);
    });
  }
}
