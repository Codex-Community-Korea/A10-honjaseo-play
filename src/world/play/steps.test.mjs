import test from 'node:test';
import assert from 'node:assert/strict';
import {ground,startX,endX} from '../route/layout.mjs';
import {advanceSteps,walkPose,guidePoints,activeDoors,shakeScale,guidePlane,guideCapacity} from './walk.mjs';
import {createRun,motion} from './sequence.mjs';

const at=area=>({p:{area},steps:0,distance:0,stride:0});
test('all five gaze levels keep the same path, independent of the large-motion reference',()=>{
  const g=at('inside');g.stride=1;
  for(let frame=0;frame<240;frame++){
    const t=frame/120;g.steps=t*1.58/.76;
    const base=motion(t),foot=walkPose(g);
    for(let mode=0;mode<5;mode++){
      const m=motion(t,false,mode),step=walkPose({...g,take:{walk:mode}});
      for(const key of ['x','y','helmet'])assert.equal(m[key],base[key]);
      assert.equal(step.y,foot.y);assert.equal(step.side,foot.side);
      assert.equal(Math.abs(motion(t,true,mode).yaw),0);
      assert.equal(Math.abs(walkPose({...g,take:{walk:mode}},0).yaw),0);
      if(mode===0){assert.equal(Math.abs(m.yaw),0);assert.equal(Math.abs(step.yaw),0);}
      if(t===0&&mode>0)assert.ok(Math.abs(step.yaw)>.002);
    }
  }
  assert.ok(Math.abs(motion(.04,false,4).yaw)>.02);
  assert.ok(Math.abs(motion(0,false,4,true).y)>3.99*Math.abs(motion(0).y));
});
test('one compression per footfall, alternate shoulders and preserve headroom',()=>{
  const g=at('inside');g.stride=1;
  const start=walkPose(g);
  g.steps=.5;
  const mid=walkPose(g);
  g.steps=1;
  const next=walkPose(g);
  assert.ok(start.y<-.02&&mid.y>.016);
  assert.ok(Math.abs(start.y-next.y)<1e-9);
  assert.ok(start.side*next.side<0);
  assert.ok(Math.abs(next.roll)<.022);
  assert.ok(walkPose(g,0).side===0&&walkPose(g,0).y===0);
});
test('steps are distance driven, with longer surface strides and a stable stop',()=>{
  for(const fps of [24,60,120]){
    const g=at('inside'),q=at('surface');
    let a=0,b=0;
    for(let i=0;i<fps*4;i++){
      if(advanceSteps(g,1.58/fps,1/fps))a++;
      if(advanceSteps(q,2.36/fps,1/fps))b++;
    }
    assert.equal(a,8);assert.equal(b,8);
    assert.ok(Math.abs(walkPose(q).y)>.021);
    for(let i=0;i<fps;i++)advanceSteps(g,0,1/fps);
    assert.equal(g.stride,0);
  }
});
test('guide and F wait for the visible leaf and the opposite seal on both axes',()=>{
  const keys=new Set(['KeyF']);
  for(const inner of [true,false]){
    const {g,tick}=createRun();
    Object.assign(g,{phase:inner?'seal':'walk',t:32,helmet:true,packed:true,
      doors:{inner,outer:!inner},pressure:+inner});
    Object.assign(g.p,{x:0,z:inner?4.2:6.98,seated:false,yaw:inner?Math.PI:-Math.PI/2});
    const before=structuredClone(g);
    const blocked=p=>inner?p.z<5.65:p.x<1.5;
    for(const target of [.5,.87,.999,1]){
      const opposite=target===1?.01:0;
      const state=inner?{inner:target,outer:opposite}:{inner:opposite,outer:target};
      const points=guidePoints(g,state);
      assert.ok(points.length&&points.every(blocked));
      assert.deepEqual(g,before);
      assert.deepEqual(activeDoors(g,state),{inner:false,outer:false});
    }
    assert.ok(guidePoints(g,g.doors).some(p=>!blocked(p)));
    const partial=inner?{inner:.999,outer:0}:{inner:0,outer:.999};
    for(let i=0;i<120;i++)tick(1/60,keys,partial);
    assert.ok(blocked(g.p));
    for(let i=0;i<60;i++)tick(1/60,keys,g.doors);
    assert.ok(!blocked(g.p));
  }
});
test('fixed routes are independent of movement, camera, time and detours on both trips',()=>{
  for(const trip of [1,2]){
    const {g}=createRun();
    Object.assign(g,{trip,t:80,departure:20});
    for(const phase of trip===1?['pack','suit','seal','walk','home','seat']:['suit','seal','walk','search','home','seat']){
      g.phase=phase;
      const inner=phase==='seal'||phase==='seat';
      g.doors={inner,outer:!inner};
      const points=guidePoints(g,g.doors),snapshot=structuredClone(points);
      assert.ok(points.length>0&&points.length<=guideCapacity);
      for(const dir of [1,-1,1]){
        g.distance+=.61;g.t+=.3;g.path=[[14,8]];
        g.p={x:g.p.x+.35*dir,z:g.p.z-dir,yaw:g.p.yaw+.5,area:'surface'};
        assert.equal(guidePoints(g,g.doors),points);
        assert.deepEqual(points,snapshot);
      }
    }
    g.doors={inner:false,outer:true};
    const sample=phase=>guidePoints({...g,phase},g.doors);
    const out=[...sample('walk'),...(trip===2?sample('search'):[])];
    assert.ok(out.length>40);
    assert.deepEqual(sample('home'),out.reverse().map(p=>({...p,yaw:p.yaw+Math.PI})));
  }
});
test('guide clears every tread lip, both landings and the cable clamps across its whole width',()=>{
  const step=(endX-startX)/20;
  for(let x=startX-.4;x<endX+.38;x+=.004){
    const {y,slope}=guidePlane({area:'ramp',x});
    for(let offset=-.25;offset<=.25;offset+=.005){
      const i=Math.floor((x+offset-startX-.006)/step);
      const top=i<0?0:i>=20?ground:ground*(i+.42)/20+.012;
      assert.ok(y-offset*Math.tan(slope)>top+.035,'x='+x+' offset='+offset);
    }
  }
  assert.ok(guidePlane({area:'surface',x:12.85}).y>ground+.196+.04);
  assert.ok(guidePlane({area:'inside',x:0}).y>.019+.04);
});
test('normal motion scales travel and impact to eighty percent without changing cues',()=>{
  assert.equal(shakeScale,.8);
  const g=at('inside');g.stride=1;
  assert.ok(Math.abs(walkPose(g).side-.031*Math.sin(.46)*.8)<1e-9);
  assert.equal(motion(.43).red,1);
  assert.ok(Math.abs(motion(.1).y-motion(.1,false,0,true).y*.4)<1e-9);
});
test('no phantom footsteps when waiting for the crew member at the inner door',()=>{
  const sounds=[],r=createRun(id=>sounds.push(id));
  Object.assign(r.g,{phase:'seal',t:25,helmet:true,packed:true});
  Object.assign(r.g.p,{z:5.23,x:0,pitch:0,yaw:Math.PI,seated:false});
  for(let i=0;i<65;i++)r.tick(1/60,new Set(['KeyW']));
  assert.equal(r.g.stride,0);assert.ok(r.g.distance<1e-10);
  assert.ok(!sounds.includes('step'));
});
