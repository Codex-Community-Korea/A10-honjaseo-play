import test from 'node:test';
import assert from 'node:assert/strict';
import {location,move,visualState,ground,passable,deckHeight,places,heightAt,airZ} from './layout.mjs';
import {createMission} from '../../missions/index.mjs';

const air={inner:false,outer:true},bay={inner:true,outer:false};
const at=(p,x,z,doors=air)=>{
  move(p,x-p.x,z-p.z,doors);
  assert(Math.hypot(x-p.x,z-p.z)<.001,JSON.stringify({p,x,z}));
};
test('all ten review views are reachable walk positions',()=>{
  for(let i=0;i<10;i++){
    const {x,z,area}=location(i);
    assert(passable(x,z,area,i<3?bay:air),'view '+(i+1));
  }
});
test('module, airlock, stairs, both field stations and two returns share one walkable route',()=>{
  const p=location(0);
  for(const station of ['comm','power']){
    at(p,0,2.67,bay);at(p,.39,3.35,bay);at(p,-.29,4.61,bay);at(p,0,5.05,bay);
    at(p,0,airZ,bay);at(p,2.43,airZ);
    assert.equal(p.area,'ramp');
    at(p,10.15,airZ);assert.equal(heightAt(p),ground);
    at(p,10.15,4.8);
    const [x,z]=places[station];
    at(p,x,z+2.21);
    at(p,10.15,4.8);at(p,10.15,airZ);at(p,2.43,airZ);
    assert.equal(heightAt(p),0);at(p,0,airZ);
    assert.equal(p.area,'inside');at(p,0,0,bay);
  }
});
test('doors and landing edges block a single long movement and prevent stepping onto the platform from below',()=>{
  const p=location(0);move(p,0,9,air);assert(p.z<5.65);
  const q=location(3);move(q,3,0,bay);assert(q.x<1.5);
  const r=location(4);move(r,0,8,air);assert(r.z<airZ+.65);
  const t=location(8);at(t,5,4.85);move(t,0,4,air);assert(t.z<airZ-1&&t.area==='surface');
  assert.equal(deckHeight(2),0);assert.equal(deckHeight(10),ground);
});
test('the ground path keeps the landing feet clear and leaves a route around the stairs',()=>{
  for(const s of [-1,1])for(const t of [-1,1]){
    assert.equal(passable(-4.948+s*4.494,6.915+t*4.494,'surface',air),false);
  }
  assert.equal(passable(0,0,'surface',air),true);
  assert.equal(passable(0,airZ,'surface',air),false);
  const p=location(9);
  at(p,14,6.98);
  at(p,10.21,6.98);
  at(p,9.17,6.98);
  assert.equal(p.area,'ramp');
});
test('the radio post and habitat never both show the same partner',()=>{
  const m=createMission({reviewAct:2});
  let v=visualState(m.read());
  assert(v.radioBuddy&&!v.buddy&&!v.installed);
  m.input('E',true,0);m.input('E',false,2);m.input('E',true,4);
  v=visualState(m.read());
  assert(v.radioBuddy&&!v.buddy&&v.installed);
  m.reset(3);v=visualState(m.read());assert(!v.radioBuddy&&!v.buddy);
  m.destroy();
});
test('C power success remains visible after the companion is gone',()=>{
  const m=createMission({reviewAct:4});
  const phase=m.read();assert(!visualState(phase).habitat);
  for(let i=0;i<4;i++){
    const state=visualState({...phase,phase:['circuit','wire','guides','powered'][i],power:i});
    assert.deepEqual([state.feed,state.guides,state.habitat,state.buddy],[i>=1,i>=2,i===3,true]);
  }
  m.reset(5);
  const returning=visualState(m.read());
  assert(returning.feed&&returning.guides&&returning.habitat&&!returning.buddy);
  m.input('E',true,1);m.input('E',false,2);m.input('E',true,3);
  assert.equal(m.read().phase,'breathing');
  assert.equal(visualState(m.read()).lamp,false);
  m.destroy();
});
