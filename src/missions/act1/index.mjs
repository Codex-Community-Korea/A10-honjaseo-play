import { mountPanel } from './panel.mjs';

// 6열 3행. 양 끝은 모듈과 설치대, 가운데 네 열은 신호를 잇는 접점이다.
const MODULE = 6;
const STAND = 11;
const otherStands = [5, 17];
const deltas = { W: -6, A: -1, S: 6, D: 1 };
const steps = [
  { name: '설치대 대조', from: MODULE, to: STAND, relays: [], options: otherStands },
  { name: '송신 경로', from: MODULE, to: STAND, relays: [2], options: [] },
  { name: '수신 경로', from: STAND, to: MODULE, relays: [15, 2], options: [] },
];

function contacts(step) {
  const nodes = [MODULE, STAND, ...step.options];
  for (let i = 0; i < 18; i++) {
    if (i % 6 > 0 && i % 6 < 5) nodes.push(i);
  }
  // 설치대끼리 세로로 건너뛰거나 행 끝에서 다음 줄로 넘어갈 수 없다.
  return new Map(nodes.map(i => [i, nodes.filter(j =>
    (Math.abs(i - j) === 1 && Math.floor(i / 6) === Math.floor(j / 6)) ||
    (Math.abs(i - j) === 6 && i % 6 !== 5)
  )]));
}

function nextRelay(step, path) {
  return step.relays.find(i => !path.includes(i));
}

// 현재 선을 가로지르지 않고 남은 중계점과 목적지까지 이어갈 수 있는지 확인한다.
function canFinish(step, links, path) {
  const here = path.at(-1);
  // 표식 대조 단계에서는 다른 설치대도 직접 골라 보고 되돌릴 수 있다.
  if (step.options.includes(here)) return true;
  const relay = nextRelay(step, path);
  if (here === step.to) return relay === undefined;
  return links.get(here).some(i =>
    !path.includes(i) && (!step.relays.includes(i) || i === relay) &&
    canFinish(step, links, [...path, i])
  );
}

export function createPuzzle({ round = 1 } = {}) {
  // round는 부모의 시험 횟수다. 모듈 설정은 매번 첫 단계부터 진행한다.
  let stage = 0;
  let step = steps[stage];
  let links = contacts(step);
  let path = [step.from];
  let done = false;
  let panel;
  let error = '';
  const held = new Set();

  function draw() {
    if (!panel) return;
    const here = path.at(-1);
    const undo = Object.keys(deltas).find(k => here + deltas[k] === path.at(-2));
    const exits = links.get(here).filter(i => !blocked(i));
    panel.draw({ steps, stage, step, links, path, undo, exits, error, done,
      relay: nextRelay(step, path), module: MODULE, stand: STAND });
  }

  function confirm() {
    if (step.options.includes(path.at(-1))) return '표식 불일치 · 한 칸 되돌려 △ 03을 찾으세요.';
    if (path.at(-1) !== step.to) return '경로가 이어져야 확정할 수 있습니다.';
    if (stage === steps.length - 1) {
      done = true;
    } else {
      step = steps[++stage];
      links = contacts(step);
      path = [step.from];
    }
  }

  function blocked(next) {
    const here = path.at(-1);
    if (here === step.to) return '경로 연결됨 · E로 확정하세요.';
    if (!links.get(here).includes(next)) return '이 방향에는 연결할 접점이 없습니다.';
    if (path.includes(next)) return '이미 지난 접점입니다. 직전 칸으로 돌아가세요.';
    const relay = nextRelay(step, path);
    if (step.relays.includes(next) && next !== relay) return '중계 1을 먼저 지나세요.';
    if (next === step.to && relay !== undefined) {
      return step.relays.indexOf(relay) === 0 ? '중계 1을 먼저 지나세요.' : '중계 2를 먼저 지나세요.';
    }
    if (!canFinish(step, links, [...path, next])) {
      return '그쪽은 경로가 막힙니다. 다른 방향으로 이으세요.';
    }
  }

  function move(key) {
    const next = path.at(-1) + deltas[key];
    if (next === path.at(-2)) {
      path.pop();
      return;
    }
    const reason = blocked(next);
    if (reason) return reason;
    path.push(next);
  }

  return {
    get done() { return done; },
    mount(root) {
      if (panel) return;
      panel = mountPanel(root);
      draw();
    },
    input(key, down, nowMs) {
      if (!down) {
        held.delete(key);
        return;
      }
      if (done || held.has(key) || (key !== 'E' && !Object.hasOwn(deltas, key))) return;
      held.add(key);
      error = (key === 'E' ? confirm() : move(key)) ?? '';
      draw();
    },
    tick(nowMs) {}, // 설정에는 시간 제한이나 자동 진행이 없다.
    cancel() { held.clear(); },
    destroy() {
      held.clear();
      panel?.remove();
      panel = undefined;
    },
  };
}
