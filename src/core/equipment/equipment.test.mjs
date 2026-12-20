import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { makeGuard, motion } from './hatch.js';
import { serviceRack } from './service.js';
import { stowage } from './stowage.js';

test('the leaf only swings after all three pins have withdrawn',()=>{
  assert.deepEqual(motion(0),{handle:0,travel:0,swing:0,latched:true,seated:true});
  for(let i=0;i<=1000;i++){
    const state=motion(i/1000);
    if(state.swing>0) {
      assert.equal(state.travel,1);
      assert.equal(state.handle,1);
      assert.equal(state.seated,false);
    }
    if(state.latched) assert.equal(state.seated,true);
    if(state.travel>0) assert.ok(state.handle>0);
  }
  assert.deepEqual(motion(.37),{handle:1,travel:1,swing:0,latched:false,seated:true});
  assert.equal(motion(1).swing,1);
});

test('the A shroud leaves the shaft and bearing collars clear at both ends',()=>{
  const finishes=Object.fromEntries(['paint','rubber','chassis','bright','black'].map(k=>[k,new T.MeshStandardMaterial()]));
  const cover=makeGuard(finishes);
  const bounds=new T.Box3().setFromObject(cover,true);
  assert.ok(bounds.min.y>-.16 && bounds.max.y<.16);
  cover.updateMatrixWorld();
  // Sweep across the full length at the collar radius, including both pairs of studs.
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,1,0),0,.34);
  for(let i=0;i<64;i++){
    const angle=i*Math.PI/32;
    ray.ray.origin.set(.025*Math.cos(angle),-.17,.025*Math.sin(angle));
    assert.equal(ray.intersectObject(cover,true).length,0);
  }
  ray.ray.origin.set(0,-.17,.0435);
  assert.ok(ray.intersectObject(cover,true).length>0);
});

for(const [name,create] of [['soft stowage',stowage],['communications',serviceRack]]){
  test(name+' stays on the equipment rails and clear of the hatch',()=>{
    const root=create();
    const bounds=new T.Box3().setFromObject(root,true);
    assert.ok(bounds.min.z>=-.0001 && bounds.max.z<.23);
    assert.ok(bounds.min.x>=-.31 && bounds.max.x<=.31);
    assert.ok(bounds.min.y>=-.69 && bounds.max.y<=.69);
    root.traverse(o=>{
      if(o.isMesh)for(const attr of ['position','normal','uv']){
        assert.ok(o.geometry.attributes[attr].array.every(Number.isFinite));
      }
    });
  });
}
