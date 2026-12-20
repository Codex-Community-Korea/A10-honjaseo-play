// Preview-only cues. No audio runs before a user gesture. Cache the same
// interference burst for both incidents rather than sampling fresh noise.
let ctx, master, noise, enabled = false;
const sources = new Set();
function stop() {
  for (const src of sources) src.stop();
  sources.clear();
}
function pulse(frequency, seconds, level, offset = 0, loop = false) {
  const src = frequency > 0 ? ctx.createOscillator() : ctx.createBufferSource();
  if (frequency > 0) src.frequency.value = frequency;
  else { src.buffer = noise; src.loop = loop; }
  const t = ctx.currentTime + offset;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(level, t + Math.min(.25,seconds/6));
  if (!loop) gain.gain.exponentialRampToValueAtTime(.00001, t + seconds);
  const filter = ctx.createBiquadFilter();
  filter.frequency.value = frequency || (loop ? 330 : seconds > .5 ? 650 : 4000);
  src.connect(filter).connect(gain).connect(master);
  src.onended = () => sources.delete(src);
  sources.add(src);
  src.start(t);
  if (!loop) src.stop(t + seconds);
}
function play(cue) {
  if (!enabled) return;
  if (cue === 'interference') {
    pulse(0, .27, .21);
    pulse(0, .18, .26, .15);
    pulse(1030, .16, .03, .15);
  } else if (cue === 'breath') {
    stop();
    pulse(0, 1.3, .39); pulse(0, 1.95, .28, 1.25);
  } else if (cue === 'air') {
    stop(); pulse(0, 1, .064, 0, true);
  } else if (cue === 'vent') {
    stop(); pulse(0, 1.4, .23);
  } else {
    const pitch = {key:740, relay:146, save:1100, latch:200, radioOn:560, radioOff:420, power:880};
    pulse(pitch[cue] ?? 600, cue === 'key' ? .06 : .21, .055);
  }
}
function toggle() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = .55;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i=0; i<data.length; i++) data[i] = 2*Math.random()-1;
  }
  enabled = !enabled;
  if (enabled) { ctx.resume(); play('radioOn'); }
  else stop();
  return enabled;
}
export const sound = { play, toggle, stop };
