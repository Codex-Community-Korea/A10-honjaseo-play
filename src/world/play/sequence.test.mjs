import {alignmentLevels} from './calibration.mjs';
import {movePair,scopes} from '../../missions/act1/variants/d.mjs';
function aim(panel){
  let time=0;
  for(const key of 'WWDWEWWDDWE'){
    panel.input(key,true,time+=95);panel.input(key,false,time+=60);
  }
}
import {solveB as echo} from '../../missions/act2/variants/solution.test-helper.mjs';
function connect(panel){
  for(const key of 'ESEEDEWEEDEDSSEAEAEE'){
    panel.input(key,true,0);panel.input(key,false,0);
  }
  panel.tick(1000);
  assert.ok(panel.done);
}
import {transmission,receiving} from './radio.mjs';
import {checkpoint,openWorkbench} from './chapters.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {alarms,createRun,motion,subtitle} from './sequence.mjs';
import {duration,contact} from '../flight.mjs';
import {companion,walk} from './walk.mjs';
import {location,airZ} from '../route/layout.mjs';

const follow=new Set(['KeyF']);
const tap=r=>{r.interact(true);r.interact(false);};
test('B • four red alarms, growing shake, one touchdown and quiet before HVAC',()=>{
  const cues=[],r=createRun(n=>cues.push(n));
  const amplitude=t=>Math.abs(motion(t).y)+Math.abs(motion(t).roll);
  assert.equal(motion(0).red,0);
  for(const t of [.37,1.45,2.37,3.45]){assert.equal(motion(t).red,1);assert.ok(amplitude(t)>0);}
  assert.equal(motion(1.02).red,0);
  const energy=t=>Array.from({length:100},(_,i)=>amplitude(t+i*.01)).reduce((a,b)=>a+b);
  assert.ok(energy(9)>energy(3)*2);
  assert.ok(motion(10,true).roll===0&&motion(10,true).y===0);
  assert.ok(motion(contact+.13).y<-.043);
  assert.equal(energy(12.27),0);assert.equal(motion(15).dust,0);
  r.tick(12.96);assert.deepEqual(cues,['alert','alert','alert','alert','touch']);
  r.tick(2.04);assert.match(subtitle(r.g)[1],/다리가/);
  tap(r);assert.equal(r.g.phase,'landing');
  r.tick(duration-15);assert.equal(r.g.phase,'release');
  assert.deepEqual(cues.slice(5),['settle','buckle']);
});
test('the original board and a five-move board are the only two calibrations',()=>{
  assert.equal(alignmentLevels.length,2);assert.deepEqual(alignmentLevels[0],scopes[0]);
  function shortest(level){
    const queue=[[level.start,0]],seen=new Set();
    for(const [pair,n] of queue){
      if(seen.has(pair.join()))continue;
      seen.add(pair.join());
      if(pair.join()===level.goals.join())return n;
      for(const key of 'WASD')queue.push([movePair(level,pair,key),n+1]);
    }
  }
  assert.deepEqual(alignmentLevels.map(shortest),[4,5]);
  const r=checkpoint(3);
  openWorkbench(r);
  assert.ok(r.g.panel.briefing);tap(r);
  const keys=sequence=>{for(const k of sequence){r.input(k,true);r.input(k,false);}};
  keys('EWWDWEE');assert.equal(r.g.phase,'configure');assert.ok(!r.g.packed);
  r.cancel();keys('WWDDW');assert.equal(r.g.phase,'configure');
  keys('E');assert.ok(r.g.packed);assert.equal(r.g.phase,'suit');
  assert.match(subtitle(r.g)[1],/헬멧/);
});
test('one detent per actual move on both calibration boards, none on a blocked or held input',()=>{
  const cues=[],r=checkpoint(3,id=>cues.push(id));
  const moves=()=>cues.filter(c=>c==='alignStep').length;
  const press=k=>{r.input(k,true);r.input(k,false);};
  openWorkbench(r);press('W');tap(r);press('S');press('A');
  assert.equal(moves(),0);
  r.input('W',true);r.input('W',true);r.input('W',false);
  assert.equal(moves(),1);
  for(const key of 'WDWE')press(key);
  assert.equal(moves(),4);
  for(const key of 'WWDDWE')press(key);
  assert.equal(moves(),9);assert.equal(r.g.phase,'suit');
  press('D');assert.equal(moves(),9);
});
test('movement is manual, including unbuckling and the exit',()=>{
  const r=createRun();
  r.tick(35,follow);assert.deepEqual(r.g.p,location(0));
  tap(r);r.tick(1.5);assert.equal(r.g.phase,'pack');
  tap(r);assert.equal(r.g.packed,false);
  for(let i=0;i<180;i++)r.tick(1/45,new Set(['KeyW']));
  assert.ok(r.g.p.z<5.46);assert.equal(r.g.doors.outer,false);
});
test('radio and retrial require a real response before progress',()=>{
  const r=checkpoint(4);
  tap(r);tap(r);r.tick(.85);
  assert.equal(r.g.phase,'test');
  r.input('E',true);r.input('E',false);r.tick(4.9);r.cancel();
  assert.equal(r.g.trials.length,0);assert.ok(r.g.panel);
  assert.equal(companion(r.g),null);
  assert.equal(transmission.filter(x=>x[1]==='tone').length,15);
  assert.equal(transmission.filter(x=>x[1]==='noise').length,4);
  assert.equal(receiving({phase:'sample',age:5.48}),'noise');
  assert.equal(receiving({phase:'clean',age:5.48}),null);
});
test('each of the four warning lights matches a one-second horn cycle',()=>{
  assert.deepEqual(alarms,[.08,1.08,2.08,3.08]);
  for(const at of alarms){
    assert.equal(motion(at+.49).red,1);
    assert.equal(motion(at+.90).red,0);
  }
  for(const fps of [24,30,60,120]){
    let t=0;
    const hits=[],run=createRun(id=>{if(id==='alert')hits.push(t);});
    for(let i=1;i<=fps*6;i++){t=i/fps;run.tick(1/fps);}
    assert.equal(hits.length,4);
    hits.forEach((hit,i)=>assert.ok(Math.abs(hit-alarms[i])<1/fps+.00001));
  }
});
test('the seat rattles between alarms and never moves when disabled',()=>{
  for(const fps of [24,30,60,120]){
    const samples=Array.from({length:fps*2},(_,i)=>motion(i/fps).y);
    const changes=samples.filter((v,i)=>i&&v*samples[i-1]<0).length;
    assert.ok(changes>=33&&changes<=42);
    assert.ok(Math.abs(samples[0])>.005);
    assert.ok(samples.some((v,i)=>i/fps>.93&&i/fps<1.11&&Math.abs(v)>.008));
    for(let i=0;i<samples.length;i++){
      const m=motion(i/fps,true);
      for(const id of ['x','y','roll','pitch','helmet'])assert.equal(Math.abs(m[id]),0);
    }
  }
});
for(const fps of [24,60,120]){
  test('walk, solve and return twice with a sealed pressure boundary at '+fps+' fps',()=>{
    const sounds=[],r=createRun(n=>sounds.push(n)),{g}=r;
    const events=[],seen=new Set();
    let last='',elapsed=0;
    for(let i=0;i<fps*290;i++){
      r.tick(1/fps,follow);
      if(last!==g.phase){last=g.phase;events.push(last);}
      seen.add(g.p.area);
      assert.ok(!(g.doors.inner&&g.doors.outer));
      if(g.doors.outer)assert.equal(g.pressure,0);
      if(g.doors.inner)assert.equal(g.pressure,1);
      if(g.trip===1)assert.equal(companion(g),null);
      if(g.panel?.briefing){tap(r);continue;}
      if(g.panel){
        const puzzle=g.panel,start=g.age*1000;
        elapsed=0;
        function advance(ms){if(ms>elapsed)r.tick((ms-elapsed)/1000);elapsed=ms;}
        const replay={configure:aim,test:echo,circuit:connect}[g.phase];
        replay({tick:advance,input(k,down,ms){advance(ms);r.input(k,down);},get done(){return puzzle!==g.panel;}});
        assert.ok(g.age*1000>=0&&start>=0);
      }else if(r.ready()&&g.age>.9)tap(r);
      if(g.phase==='done')break;
    }
    assert.equal(g.phase,'done',JSON.stringify([g.phase,g.p,events]));
    assert.deepEqual([...seen],['inside','ramp','surface']);
    for(const phase of ['vacuum','test','retry','home','pressure','seat','talk','log','brief',
      'circuit','wire','guides','powered','cut','search','breathing'])assert.ok(events.includes(phase),phase);
    assert.equal(sounds.filter(s=>s==='signal').length,2);
    assert.deepEqual(g.trials,[{round:1,interference:true},{round:2,interference:false}]);
    assert.equal(g.power,3);assert.equal(g.calls,2);assert.ok(g.lost&&g.saved);
    assert.ok(g.distance>220);assert.ok(g.p.seated&&Math.abs(g.p.yaw)<.01);
  });
}
test('path guidance can recover from behind the parked vehicle',()=>{
  const g={p:{area:'surface',x:-14,z:airZ,yaw:0,pitch:0},path:[],phase:'home',distance:0,stride:0};
  for(let i=0;i<2000&&g.p.area!=='inside';i++)walk(g,follow,.025,{inner:false,outer:true});
  assert.equal(g.p.area,'inside');
});
