import prologue from '../../data/prologue.json' with { type: 'json' };
const { landing } = prologue;

export const duration = landing.durationSec;
const when = event => landing.stages.find(s => s.event === event);
export const startDescent = when('descent').atSec;
export const contact = when('touchdown').atSec;
export const quietUntil = contact + when('touchdown').silenceSec;
export const release = when('unbuckle').atSec;
export const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
export function ease(t) {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
}

// An absolute clock also drives scrubbing, so rewinding never accumulates impulses.
export function flightAt(t) {
  const span = contact - startDescent;
  const p = clamp((t - startDescent) / span);
  const altitude = 36 * (1 - ease(p));
  const descentRate = 216 * p * (1 - p) / span;
  const dt = t - contact;
  const impact = dt >= 0 && dt < 0.26 ? Math.sin(Math.PI * dt / 0.26) ** 2 : 0;
  const vibration = dt < 0 ? (0.0007 + 0.001 * p) * Math.sin(t * 47) : 0;
  return {
    altitude, descentRate, impact, vibration, grounded: dt >= 0,
    unbuckled: ease((t - release) / 0.42),
    line: t > release + 0.65 && t < duration - 0.35 ? '드디어 내리네. 다리가 다 굳었어.' : ''
  };
}
