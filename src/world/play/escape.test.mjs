import test from 'node:test';
import assert from 'node:assert/strict';
import {checkpoint} from './chapters.mjs';
import {audition} from './audition.mjs';
import {defaults} from './takes.mjs';
import {companion,walkPose,walk} from './walk.mjs';
import {receiving,distressPeriod,distress,colourGlitch} from './radio.mjs';
import {suitBreath,cabinAir} from './sound.js';

const follow=new Set(['KeyF']);
const tap=r=>{r.interact(true);r.interact(false);};
test('two separate unanswered calls unlock the sprint, which stops when F is released',()=>{
  const r=checkpoint(7),{g}=r;
  const advance=(s,keys)=>{for(let i=0;i<Math.round(60*s);i++)r.tick(1/60,keys);};
  advance(9);assert.ok(companion(g));assert.equal(g.power,3);
  g.partnerInView=false;
  advance(14,follow);assert.ok(g.lost&&r.ready());
  r.interact(true);advance(5,follow);r.interact(true);
  assert.equal(g.calls,1);assert.equal(suitBreath(g),0);assert.equal(g.interferenceAt,undefined);
  assert.equal(g.escapeAt,null);assert.equal(g.phase,'silence');
  r.interact(false);tap(r);advance(4.1);
  assert.equal(g.phase,'silence');assert.ok(suitBreath(g)>.3);assert.ok(g.interferenceAt>0);
  advance(1);
  assert.equal(g.phase,'home');assert.equal(g.distance,g.escapeAt);
  const still={...g.p};advance(2);
  assert.deepEqual(g.p,still);
  for(const key of ['KeyF','KeyW','KeyA']){
    const positions=[null,'ShiftLeft','ShiftRight'].map(shift=>{
      const copy=structuredClone(g);
      walk(copy,new Set([key,shift]),1/60,g.doors);
      return copy.p;
    });
    assert.deepEqual(positions[0],positions[1]);
    assert.deepEqual(positions[0],positions[2]);
  }
  advance(6,follow);
  assert.ok(g.sweepAt==null);
  const d=g.distance;advance(1,follow);assert.ok(Math.abs(g.distance-d-2.36*1.5)<.01);
  assert.ok(suitBreath(g)>.6);assert.equal(Math.abs(walkPose(g,0).pitch),0);
  for(let i=0;i<180&&g.sweepAt==null;i++)r.tick(1/60,follow);
  const sweep=g.sweepAt;assert.ok(sweep>g.interferenceAt);
  const stop=g.distance;advance(2);assert.equal(g.sweepAt,sweep);assert.equal(g.distance,stop);assert.equal(g.stride,0);
  assert.ok(suitBreath(g)>0&&suitBreath(g)<.5);
  const forward=new Set(['KeyW']);
  advance(1,forward);assert.ok(Math.abs(g.distance-stop-2.36*1.5)<.01);
  assert.equal(g.power,3);assert.equal(g.pressure,0);
});

test('five sprint takes traverse the same locked airlock and end breathing in the same seat',()=>{
  for(const fps of [24,60,120]){
    const times=[];
    for(let rush=0;rush<5;rush++){
      const calls=[],shot=audition('rush',{...defaults(),rush},id=>calls.push(id)),{g}=shot.run;
      const events=new Set();
      while(!shot.finished&&shot.time<50){
        shot.advance(1/fps,g.doors);events.add(g.phase+'/'+g.p.area);
        if(g.doors.outer)assert.equal(g.pressure,0);
        if(g.doors.inner)assert.equal(g.pressure,1);
        if(['home','closing','pressure','enter','seat'].includes(g.phase)){
          assert.ok(suitBreath(g)>0);
          assert.equal(cabinAir(g),0);
        }
        if(g.phase==='breathing')assert.equal(suitBreath(g),0);
        if(['home','closing','pressure','enter'].includes(g.phase))assert.ok(g.interferenceAt>0);
        if(!g.helmet){assert.equal(receiving(g),null);assert.ok(g.sweepAt==null);}
        if(g.phase==='pressure')assert.ok(g.sweepAt>g.interferenceAt);
        assert.equal(g.power,3);assert.equal(companion(g),null);
      }
      assert.equal(g.phase,'done');assert.ok(g.p.seated&&g.seatedAgain);
      assert.equal(g.calls,2);assert.equal(calls.filter(v=>v==='breath').length,1);
      assert.equal(g.p.x,0);assert.equal(g.p.z,0);assert.equal(g.p.yaw,0);
      assert.equal(suitBreath(g),0);assert.ok(cabinAir(g)>0);
      for(const id of ['home/surface','home/ramp','home/inside','closing/inside','pressure/inside',
        'enter/inside','seat/inside','sit/inside','breathing/inside'])assert.ok(events.has(id),id);
      times.push(shot.time);
    }
    assert.equal(new Set(times).size,5);
    assert.ok(times[4]<times[0]&&times[0]<times[2]);
  }
});

test('six faster triplets and both static bursts recur across movement and pressurization',()=>{
  const tones=distress.filter(e=>e[1]==='tone');
  assert.equal(tones.length,18);
  assert.ok(Math.abs(tones[3][0]-tones[0][0]-.34)<1e-8);
  assert.equal(tones[0][2],.087/2);
  assert.equal(tones[0][3],.94*2**(3/12));
  assert.equal(distress.filter(e=>e[1]==='noise').length,2);
  for(const [i,phase] of ['silence','home','closing','pressure','enter'].entries()){
    const g={phase,interferenceAt:62,helmet:true};
    for(const [offset,type,len] of distress){
      g.t=62+i*distressPeriod+offset+len/2;
      const overlap=distress.some(([at,kind,d])=>kind==='noise'&&offset+len/2>=at&&offset+len/2<at+d);
      assert.equal(receiving(g),overlap?'noise':type);
      assert.equal(receiving({...g,helmet:false}),null);
    }
  }
});
test('the loss viewer waits for real calls even if the operator stays at the station',()=>{
  const shot=audition('loss',defaults(),()=>{}),{g}=shot.run;
  g.partnerInView=false;
  for(let i=0;i<60*45;i++)shot.advance(1/60,g.doors);
  assert.ok(shot.afterPower&&!shot.finished);
  assert.equal(g.calls,0);assert.equal(g.phase,'search');assert.equal(g.distance,0);
  shot.control('KeyF',true);
  for(let i=0;i<60*50&&!shot.finished;i++){
    shot.advance(1/60,g.doors);
    if(shot.run.ready()){shot.control('KeyE',true);shot.control('KeyE',false);}
  }
  assert.equal(g.calls,2);assert.ok(shot.finished);assert.equal(g.phase,'done');
});

test('RGB choice is 33 percent per final static burst and stable over frames',()=>{
  for(const fps of [24,60,120]){
    const g={helmet:true,lost:true,calls:2,interferenceAt:10};
    let draws=0,coloured=0;
    const random=()=>draws++/100;
    for(let i=0;i<100;i++){
      const at=distressPeriod*Math.floor(i/2)+(i%2?1.775:.43);
      for(let frame=0;frame<fps*.19;frame++){
        g.interferenceClock=at+.002+frame/fps;
        const enabled=colourGlitch(g,random);
        assert.equal(enabled,i<33);
        if(frame===0&&enabled)coloured++;
      }
    }
    assert.equal(draws,100);assert.equal(coloured,33);
    for(const override of [{calls:1},{helmet:false},{lost:false},{interferenceAt:null},{interferenceClock:.2}])
      assert.equal(colourGlitch({...g,...override},()=>0),false);
  }
});
