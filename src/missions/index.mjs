import { createPanel } from './catalog.mjs';
import { selectedVariants } from './selection.mjs';

export const returnTogether = Object.freeze({ companionVisible: true, workLightOn: true });
export const returnSolo = Object.freeze({ companionVisible: false, workLightOn: false });
export const mission02 = '무인 탐사 로봇이 미리 건설한 거주동은 현재 대기 상태입니다.';
export const locks = ['헬멧 체결', '내문 잠금', '감압', '외문 개방'];
const trials = [
  { round: 1, interference: true },
  { round: 2, interference: false },
];
const feedback = {
  vent: [1450, 'lock'], sample: [1300, 'retry'], clean: [1050, 'inbound'],
  wire: [650, 'guides'], guides: [650, 'powered'],
  cut: [1700, 'search'], wait: [1150, 'silence'],
  breathing: [3400, 'rest'],
};
const cues = {
  vent: 'vent', sample: 'interference', together: 'air', outside: 'vent',
  wire: 'relay', guides: 'relay', powered: 'power', cut: 'interference',
  transmit: 'radioOn', wait: 'radioOff', breathing: 'breath', rest: 'air',
};
const checkpoints = ['configure', 'tracks', 'inbound', 'brief', 'home'];
const acts = {
  configure: 1, lock: 1, vent: 1,
  tracks: 2, install: 2, test: 2, sample: 2, retry: 2, retest: 2, clean: 2,
  inbound: 3, hatch: 3, together: 3, joke: 3, log: 3,
  brief: 4, outside: 4, circuit: 4, wire: 4, guides: 4, powered: 4,
  cut: 4, search: 4, call: 4, transmit: 4, wait: 4, silence: 4,
  home: 5, hatchSolo: 5, breathing: 5, rest: 5,
};
const next = {
  tracks: 'install', install: 'test', retry: 'retest', inbound: 'hatch',
  hatch: 'together', together: 'joke', joke: 'log', log: 'brief',
  brief: 'outside', outside: 'circuit', powered: 'cut', search: 'call',
  call: 'transmit', home: 'hatchSolo', hatchSolo: 'breathing',
};
const success = { configure: 'lock', test: 'sample', retest: 'clean', circuit: 'wire' };

// Game clock in milliseconds. The host stops it while paused. Only the real
// puzzle's completion can unlock its successor. Review entries are opt-in.
export function createMission({ onCue = () => {}, reviewAct = 1, variants = {} } = {}) {
  const choices = { ...selectedVariants, ...variants };
  let phase, puzzle, entered, now, cursor, checked, error, calls, log, saved;
  const held = new Set();

  function enter(id) {
    puzzle?.destroy();
    puzzle = null;
    phase = id;
    entered = now;
    if (success[id]) puzzle = createPanel(acts[id], choices[acts[id]], id === 'retest' ? 2 : 1);
    if (id === 'sample') log.push(trials[0]);
    if (id === 'clean') log.push(trials[1]);
    if (id === 'brief') saved = true;
    if (cues[id]) onCue(cues[id]);
  }
  function reset(act = 1) {
    if (!Number.isInteger(act) || !checkpoints[act - 1]) throw new RangeError('Unknown ACT');
    held.clear();
    now = cursor = checked = calls = 0;
    error = '';
    log = act >= 3 ? [...trials] : [];
    saved = act >= 4;
    if (act === 5) calls = 2;
    enter(checkpoints[act - 1]);
  }
  function read() {
    const act = acts[phase];
    const solo = phase === 'breathing' || phase === 'rest';
    const together = ['together', 'joke', 'log', 'brief'].includes(phase);
    const power = phase === 'wire' ? 1 : phase === 'guides' ? 2 :
      (act === 5 || ['powered','cut','search','call','transmit','wait','silence'].includes(phase)) ? 3 : 0;
    return {
      phase, act, cursor, checked, error, calls, saved, log: log.map(row => ({ ...row })),
      cockpit: solo ? returnSolo : together ? returnTogether : null,
      power, powerComplete: power === 3, pressureConfirmed: false,
      contactLost: (power === 3 && phase !== 'powered'),
      atRest: phase === 'rest', movementLocked: !!puzzle || ['lock', 'log'].includes(phase),
    };
  }
  function complete() {
    if (puzzle?.done) enter(success[phase]);
  }
  function tick(ms) {
    if (!Number.isFinite(ms) || ms < now) return;
    now = ms;
    if (puzzle) {
      puzzle.tick(now - entered);
      complete();
      return;
    }
    // One transition per frame so a slow frame cannot swallow a feedback cue.
    const transition = feedback[phase];
    if (transition && now - entered >= transition[0]) {
      if (phase === 'wait') calls++;
      enter(transition[1]);
    }
  }
  function operateLock(index) {
    if (phase !== 'lock' || !Number.isInteger(index) || index < 0 || index >= locks.length) return;
    cursor = index;
    if (cursor !== checked) {
      error = locks[checked] + ' 단계가 먼저입니다.';
      return;
    }
    error = '';
    checked++;
    cursor = checked;
    if (checked === 3) enter('vent');
    else {
      onCue('latch');
      if (checked === 4) enter('tracks');
    }
  }
  function input(key, down, ms = now) {
    const original = phase;
    tick(ms);
    if (down === held.has(key)) return;
    if (down) held.add(key);
    else held.delete(key);
    if (phase !== original) return;
    if (puzzle) {
      puzzle.input(key, down, now - entered);
      complete();
      return;
    }
    if (!down) {
      if (phase === 'transmit' && key === 'E') enter('wait');
      return;
    }
    if (phase === 'lock') {
      if (key === 'E') operateLock(cursor);
      else if (['W','A','S','D'].includes(key)) {
        cursor = (cursor + (key === 'A' || key === 'W' ? 3 : 1)) % 4;
        error = '';
      }
    } else if (key === 'E') {
      if (phase === 'silence') enter(calls === 1 ? 'transmit' : 'home');
      else if (next[phase]) {
        if (phase === 'log') onCue('save');
        enter(next[phase]);
      }
    }
  }
  function cancel() {
    held.clear();
    puzzle?.cancel();
    if (phase === 'transmit') enter(calls === 1 ? 'silence' : 'call');
  }
  reset(reviewAct);
  return {
    get puzzle() { return puzzle; },
    get elapsed() { return now - entered; },
    read, tick, input, cancel, operateLock, reset,
    destroy() { held.clear(); puzzle?.destroy(); puzzle = null; },
  };
}
