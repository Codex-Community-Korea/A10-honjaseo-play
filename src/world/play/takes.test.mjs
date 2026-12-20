import test from 'node:test';
import assert from 'node:assert/strict';
import {audition} from './audition.mjs';
import {takes,defaults,encode,decode,launchTakes} from './takes.mjs';
import {musicMix} from './score.mjs';
import {cabinAir} from './sound.js';
import {transmission,signalEnd} from './radio.mjs';
import {checkpoint} from './chapters.mjs';
import {location,airZ,move} from '../route/layout.mjs';

test('ventilation falls away in vacuum and returns only after the last breath',()=>{
  const air=(phase,age=0,lost=true)=>cabinAir({t:300,phase,age,lost});
  assert.equal(air('seat',0,false),.031);
  for(const phase of ['home','pressure','seat','sit'])assert.equal(air(phase),0);
  assert.equal(air('breathing',5.35),0);
  assert.ok(air('breathing',6.2)>0&&air('breathing',6.2)<.031);
  assert.equal(air('done'),air('breathing',6.9));
  assert.equal(cabinAir({t:70,helmet:true,pressure:0,phase:'walk'}),0);
});
test('a fresh launch always selects original gaze at 80%, retaining saved non-motion choices',()=>{
  assert.deepEqual(launchTakes(null),defaults());
  for(const code of ['5352142132','53521421324']){
    const saved=decode(code);assert.equal(saved.walk,4);assert.equal(saved.shake,4);
    const selected=launchTakes(code);
    assert.deepEqual(selected,{...saved,shake:0,walk:0});
    assert.ok(!selected.large);
  }
});
test('the 55 takes are playable on the same chapter fixtures',()=>{
  for(const [k,,,variants] of takes){
    assert.equal(variants.length,5);
    for(let i=0;i<5;i++){
      const choice={...defaults(),[k]:i};
      assert.deepEqual(decode(encode(choice)),choice);
      const s=audition(k,choice,()=>{});
      const g=s.run.g;
      for(let n=0;n<60*Math.min(s.length,3);n++){
        s.advance(1/60,g.doors);
        assert.ok(!g.doors.inner||!g.doors.outer);
        assert.ok(musicMix(g).every(v=>v>=0&&v<=.2));
      }
      if(k==='panel'||k==='echo')assert.ok(g.panel);
      if(k==='lock')assert.equal(g.phase,'vacuum');
      if(k==='walk')assert.equal(g.p.area,'surface');
      assert.ok(s.tag());
      s.run.destroy();
    }
  }
  assert.deepEqual(decode('0000000000'),defaults());
  assert.equal(encode(decode('5352142132')),'53521421321');
  for(const [i,name] of ['configure','test','circuit'].entries()){
    const s=audition('panel',defaults(),()=>{},i);
    assert.equal(s.run.g.phase,name);s.run.destroy();
  }
});
test('missions wait for explicit confirmation even through pause and never consume the first E as an action',()=>{
  for(const [i,phase] of ['configure','test','circuit'].entries()){
    const sounds=[];
    const s=audition('panel',{...defaults(),echo:3},id=>sounds.push(id),i);
    const {run:r}=s;
    const before=r.g.t,brief=r.g.panel;
    assert.equal(r.g.phase,phase);assert.ok(brief.briefing);
    for(const key of 'WASD'){r.input(key,true);r.input(key,false);}
    r.input('E',false);r.cancel();s.advance(60,r.g.doors);
    assert.equal(r.g.panel,brief);assert.equal(r.g.age,0);assert.equal(r.g.t,before);
    assert.ok(!sounds.includes('tx'));assert.equal(r.g.power,0);
    r.input('E',true);r.input('E',false);assert.ok(!r.g.panel.briefing);
    assert.equal(r.g.age,0);assert.equal(r.g.power,0);assert.equal(r.g.radioStart,undefined);
    if(i===1){
      r.tick(.54);assert.equal(r.g.radioStart,undefined);
      r.tick(.02);assert.equal(sounds.filter(s=>s==='tx').length,1);
    }
    r.destroy();
  }
});
test('the circuit comparison continues through the two calls and the last breath',()=>{
  const s=audition('panel',defaults(),()=>{},2),{run:r}=s,{g}=r;
  for(const key of 'EESEEDEWEEDEDSSEAEAEE'){
    r.input(key,true);r.input(key,false);
  }
  r.tick(.999);assert.equal(g.phase,'circuit');
  r.input('E',true);r.input('E',false);
  r.tick(.001);
  assert.equal(g.phase,'wire');assert.ok(!s.finished&&s.afterPower);
  s.control('KeyF',true);
  const events=new Set();
  for(let i=0;i<120*60&&!s.finished;i++){
    s.advance(1/60,g.doors);events.add(g.phase);
    if(r.ready()){s.control('KeyE',true);s.control('KeyE',false);}
  }
  for(const event of ['powered','cut','search','waiting','home','breathing','done'])assert.ok(events.has(event),event);
  assert.equal(g.power,3);assert.equal(g.calls,2);assert.ok(s.finished&&g.lost);
});
test('both music tracks stay out of the long tone, two phrases and closing static',()=>{
  const end=transmission.at(-1);
  assert.ok(Math.abs(end[0]+end[2]-signalEnd)<1e-8);
  for(let i=0;i<5;i++){
    const g={take:{music:i},firstSignal:50,trip:1};
    const mix=dt=>musicMix({...g,t:50+dt});
    assert.deepEqual(mix(-1),[.15,0]);
    assert.ok(mix(.17)[0]<.15);
    for(let t=1.2;t<=signalEnd;t+=.02)assert.deepEqual(mix(t),[0,0]);
    assert.ok(mix(signalEnd+.2)[1]>0);
    assert.deepEqual(mix(14),[0,.2]);
    assert.deepEqual(musicMix({...g,t:12.8}),[0,0]);
    assert.deepEqual(musicMix({...g,t:99,linkFailure:97,trip:2}),[0,0]);
    assert.deepEqual(musicMix({...g,t:115,linkFailure:97,trip:2}),[0,.2]);
    assert.deepEqual(musicMix({...g,t:200,phase:'done'}),[0,0]);
  }
  for(const id of [3,4,5,6])assert.deepEqual(musicMix(checkpoint(id).g),id<5?[.15,0]:[0,.2]);
});
test('all five input schemes leave beat validation to the real puzzle',()=>{
  for(let echo=0;echo<5;echo++){
    const s=audition('echo',{echo},()=>{});
    const {run:r}=s;
    const dt=t=>s.advance(t,r.g.doors);
    const press=k=>{r.input(k,true);r.input(k,false);};
    dt(30);assert.equal(r.g.age,0);
    press('E');dt(.6);if(![1,3].includes(echo))press('E');
    const rate=echo===4?1.5:1;
    dt(3.6*rate);press('A');dt(.8*rate);press('D');
    assert.equal(r.g.phase,'test');assert.equal(r.g.trials.length,0);
    dt(1.6*rate);press('A');
    if(echo!==2&&echo!==3){assert.equal(r.g.phase,'test');press('E');}
    assert.equal(r.g.phase,'sample');
    assert.equal(r.g.firstSignal,r.g.t);
    dt(10.6);assert.equal(r.g.phase,'retry');press('E');dt(2.16);
    assert.equal(r.g.phase,'clean');assert.deepEqual(musicMix(r.g),[0,.2]);
  }
});
test('closed, partially open and interlocked leaves stop diagonal travel on both sides',()=>{
  for(const opening of [0,.4,.87,.99,1]){
    const d={inner:opening,outer:opening===1?1:0};
    const a={...location(2),x:0,z:4.9};move(a,.35,6,d);assert.ok(a.z<=5.23);
    const b={...location(3),x:0,z:6.8};move(b,-.4,-5,d);assert.ok(b.z>=6.07);
    const e={outer:opening,inner:opening===1?1:0};
    const c={...location(3),x:0,z:airZ};move(c,6,.6,e);assert.ok(c.x<=1.07);
    const f={...location(4),x:3,z:airZ};move(f,-7,-.22,e);assert.ok(f.x>=1.93);
  }
  const r=checkpoint(3);
  r.g.p.z=4.9;
  for(let i=0;i<90;i++)r.tick(1/60,new Set(['KeyW']),{inner:1,outer:0});
  assert.ok(r.g.p.z<=5.23);
});
