import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMission, returnSolo, returnTogether } from './index.mjs';
import { solve as configure } from './act1/solution.test-helper.mjs';
import { solve as transmit } from './act2/solution.test-helper.mjs';
import { solve as connect } from './act4/solution.test-helper.mjs';
import { solveB as slide, solveC as match, solveD as aim } from './act1/variants/solution.test-helper.mjs';
import { solveB as echo, solveC as gap } from './act2/variants/solution.test-helper.mjs';
import { solveB as balance, solveC as route } from './act4/variants/solution.test-helper.mjs';

function run(reviewAct = 1, variants) {
  let t = 0;
  const cues = [];
  const game = createMission({ reviewAct, variants, onCue: name => cues.push(name) });
  const key = (button, down) => game.input(button, down, t += 24);
  const tap = (button = 'E') => { key(button, true); key(button, false); };
  const wait = ms => game.tick(t += ms);
  const at = id => assert.equal(game.read().phase, id);
  function solve(replay) {
    const start = t, initial = game.puzzle;
    assert.ok(initial);
    replay({
      tick(ms) { game.tick(t = start + ms); },
      input(k, down, ms) { game.input(k, down, t = start + ms); },
      get done() { return game.puzzle !== initial; },
    });
  }
  return { game, cues, key, tap, wait, at, solve };
}

test('ACT 1–5 defaults · 이중 조준 → 교대 교신 → 회전 접점 → 단독 귀환', () => {
  const { game, cues, key, tap, wait, at, solve } = run();
  at('configure');
  tap(); at('configure');
  solve(aim);
  at('lock');
  tap('D'); tap(); assert.match(game.read().error, /헬멧/);
  tap('A'); tap(); tap(); tap(); at('vent');
  tap(); at('vent'); wait(1500); at('lock');
  tap(); at('tracks'); tap(); tap(); at('test');
  solve(echo);
  at('sample'); wait(1400); at('retry'); tap();
  solve(echo);
  at('clean'); wait(1150);
  at('inbound'); tap(); at('hatch'); tap();
  at('together'); assert.equal(game.read().cockpit, returnTogether);
  tap(); at('joke'); tap(); at('log');
  assert.deepEqual(game.read().log.map(x => x.interference), [true, false]);
  assert.equal(game.read().saved, false);
  tap(); at('brief'); assert.equal(game.read().saved, true);
  tap(); tap(); at('circuit');
  tap('S'); tap('S'); tap('S'); tap(); at('circuit');
  assert.equal(game.read().power, 0);
  tap('W'); tap('W'); tap('W');
  solve(connect);
  at('wire'); assert.equal(game.read().power, 1);
  wait(690); at('guides'); assert.equal(game.read().power, 2);
  wait(690); at('powered');
  wait(60000);
  assert.equal(game.read().powerComplete, true);
  assert.equal(game.read().pressureConfirmed, false);
  assert.equal(game.read().contactLost, false);
  assert.equal(cues.filter(x => x === 'interference').length, 1);
  tap(); at('cut'); assert.equal(game.read().contactLost, true);
  assert.equal(cues.filter(x => x === 'interference').length, 2);
  wait(1800); tap(); at('call');
  key('E', true); game.cancel(); key('E', false); at('call');
  for (let count = 1; count <= 2; count++) {
    key('E', true); key('E', true); at('transmit');
    key('E', false); at('wait'); tap(); at('wait');
    wait(1200); at('silence'); assert.equal(game.read().calls, count);
    if (count === 1) {
      key('E', true); game.cancel(); key('E', false);
      assert.equal(game.read().calls, 1);
    }
  }
  tap(); at('home'); tap(); at('hatchSolo'); tap(); at('breathing');
  assert.equal(game.read().cockpit, returnSolo);
  wait(3500); at('rest'); const end = game.read();
  assert.equal(end.powerComplete, true);
  assert.equal(end.atRest, true);
  tap(); wait(120000); tap('W'); assert.deepEqual(game.read(), end);
  assert.deepEqual(cues.slice(-2), ['breath', 'air']);
  game.reset(); at('configure');
  assert.deepEqual(game.read(), createMission().read());
});

test('one press opens the test, blur or a late note cannot create a trial', () => {
  const { game, at, key, tap, wait, solve, cues } = run(2, {2:'A'});
  tap(); key('E', true); key('E', true); at('test'); key('E', false);
  tap('A'); wait(4000); at('test');
  tap('A'); game.cancel(); wait(2000);
  assert.deepEqual(game.read().log, []);
  assert.deepEqual(cues, []);
  solve(transmit); at('sample');
  assert.deepEqual(cues, ['interference']);
});

test('review entries maintain the same cockpit pair and reset pending events', () => {
  const { game, at, tap, wait } = run(3);
  tap(); tap(); assert.equal(game.read().cockpit, returnTogether);
  game.reset(5); tap(); tap(); assert.equal(game.read().cockpit, returnSolo);
  game.reset(3); wait(9000); at('inbound');
  tap(); tap(); assert.equal(game.read().cockpit, returnTogether);
});

for (const [a, module] of Object.entries({ A: configure, B: slide, C: match, D: aim })) {
  for (const [b, signal] of Object.entries({ A: transmit, B: echo, C: gap })) {
    for (const [c, power] of Object.entries({ A: connect, B: balance, C: route })) {
      test('full route ' + a + b + c, () => {
        const { game, cues, tap, wait, solve, at } = run(1, { 1: a, 2: b, 4: c });
        solve(module); at('lock');
        tap(); tap(); tap(); wait(1500); tap();
        at('tracks'); tap(); tap(); solve(signal); wait(1400);
        at('retry'); tap(); solve(signal); wait(1100);
        at('inbound'); tap(); tap(); at('together');
        tap(); tap(); at('log'); tap();
        assert.deepEqual(game.read().log.map(row => row.interference), [true, false]);
        tap(); tap(); at('circuit'); solve(power);
        at('wire'); wait(700); at('guides'); wait(700); at('powered');
        assert.equal(cues.filter(cue => cue === 'interference').length, 1);
        tap(); wait(2000); tap(); tap(); wait(1300); tap(); wait(1300);
        assert.equal(game.read().calls, 2);
        tap(); tap(); tap(); wait(4000); at('rest');
        assert.equal(cues.filter(cue => cue === 'interference').length, 2);
      });
    }
  }
}
