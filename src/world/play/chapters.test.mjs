import test from 'node:test';
import assert from 'node:assert/strict';
import {chapterHold,checkpoint,holdMs,afterBreaker} from './chapters.mjs';
import {passable} from '../route/layout.mjs';

test('number keys require a hold, release or loss of focus cancels it',()=>{
  let timer=0;
  const calls=[],visible=[],pending=new Map();
  const h=chapterHold(id=>visible.push(id),id=>calls.push(id),{
    setTimeout(fn,ms){assert.equal(ms,holdMs);pending.set(++timer,fn);return timer;},
    clearTimeout(id){pending.delete(id);}
  });
  assert.equal(h.press({code:'Digit1',ctrlKey:true}),false);
  assert.equal(h.press({code:'Digit8'}),false);
  h.press({code:'Digit3'});h.cancel('Digit3');
  h.press({code:'Digit1'});h.cancel();
  assert.equal(pending.size,0);
  h.press({code:'Digit2'});h.press({code:'Numpad4'});
  h.cancel('Digit2');h.press({code:'Numpad4',repeat:true});
  assert.equal(pending.size,1);
  assert.deepEqual(calls,[]);
  pending.get(timer)();
  assert.deepEqual(calls,[4]);
  assert.equal(pending.size,0);
  assert.deepEqual(visible.slice(-2),[4,0]);
});

test('fresh landing from an active EVA clears transmissions, pressure and walk state',()=>{
  const r=checkpoint(4);
  assert.ok(r.ready());
  assert.equal(r.g.pressure,0);
  assert.ok(r.g.helmet&&r.g.packed&&!r.g.installed);
  assert.deepEqual(r.g.doors,{inner:false,outer:true});
  r.interact(true);r.interact(false);
  r.interact(true);r.tick(.72);
  assert.equal(r.g.phase,'test');
  const sounds=[],l=checkpoint(2,id=>sounds.push(id));
  assert.equal(l.g.t,0);assert.equal(l.g.phase,'landing');
  assert.equal(l.g.pressure,1);
  assert.ok(l.g.p.seated&&!l.g.helmet&&!l.g.packed);
  assert.deepEqual(l.g.doors,{inner:false,outer:false});
  l.tick(.07);assert.deepEqual(sounds,[]);
  l.tick(1.1);assert.deepEqual(sounds,['alert','alert']);
});

test('direct post-breaker review shows both lights before the radio drops',()=>{
  const r=checkpoint(7),{g}=r;
  const review=checkpoint(6);afterBreaker(review);
  assert.deepEqual(g,review.g);
  assert.equal(g.phase,'wire');assert.equal(g.power,1);
  assert.ok(!g.panel&&!g.lost&&g.helmet&&g.installed);
  r.tick(.87);assert.equal(g.power,2);
  r.tick(.92);assert.equal(g.power,3);
  r.tick(4.21);assert.equal(g.phase,'cut');assert.equal(g.lost,false);
  for(let i=0;i<350;i++)r.tick(1/60);
  assert.ok(!g.lost&&g.p.pitch<-1.1);
  g.partnerInView=false;r.tick(2.1);
  assert.ok(g.lost&&g.phase==='search'&&g.power===3);
});
test('both walking shortcuts spawn in bounds and can continue the mission',()=>{
  const keys=new Set(['KeyF']);
  for(const [id,next] of [[3,'configure'],[4,'test'],[6,'circuit']]){
    const sounds=[],r=checkpoint(id,s=>sounds.push(s));
    const {p,doors}=r.g;
    assert.ok(passable(p.x,p.z,p.area,doors));
    assert.equal(p.seated,false);
    for(let i=0;i<240&&!r.ready();i++)r.tick(1/60,keys);
    assert.ok(r.ready());
    r.interact(true);r.interact(false);
    assert.equal(r.g.phase,next);
    assert.ok(!sounds.includes('alert'));
  }
})
