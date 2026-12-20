import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { lunarRelief } from './lunarRelief.js';
import { makeSheet } from './sheet.js';

test('the lunar comparison preserves the original terrain and reuses its bake', () => {
  const scene=new T.Scene();
  const base=new T.PlaneGeometry(400,400,240,210);
  base.rotateX(-Math.PI/2).translate(0,0,-200);
  const count=base.attributes.position.count;
  base.setAttribute('color',new T.BufferAttribute(new Float32Array(count*3).fill(1),3));
  const mesh=new T.Mesh(base,new T.MeshBasicMaterial({vertexColors:true}));
  scene.add(mesh);
  const initial=base.attributes.position.array.slice();
  const swap=lunarRelief(scene);
  swap(true);
  const baked=mesh.geometry;
  assert.notEqual(baked,base);
  assert.notDeepEqual(baked.attributes.position.array,initial);
  assert.ok(baked.attributes.color.array.every(x=>Number.isFinite(x) && x>=0));
  swap(false);
  assert.equal(mesh.geometry,base);
  assert.deepEqual(base.attributes.position.array,initial);
  assert.ok(base.attributes.color.array.every(x=>x===1));
  swap(true);
  assert.equal(mesh.geometry,baked);
  const originalMaterial=mesh.material;
  swap('survey');
  const survey=mesh.geometry;
  assert.notEqual(survey,baked);
  assert.notEqual(mesh.material,originalMaterial);
  assert.ok(survey.attributes.position.array.every(Number.isFinite));
  const debris=mesh.children.find(o=>o.isMesh);
  assert.ok(debris.geometry.attributes.position.count>0);
  assert.ok(debris.visible);
  swap(false);
  assert.equal(mesh.geometry,base);
  assert.equal(mesh.material,originalMaterial);
  assert.equal(debris.visible,false);
  swap('survey');
  assert.equal(mesh.geometry,survey);
  assert.ok(debris.visible);
});

test('all three comparison pairs use the same camera, time, bounce and framing', () => {
  const frames=[];
  const ctx={ fillText(){}, fillRect(){}, drawImage(){} };
  const canvas={getContext:()=>ctx,toDataURL:()=>''};
  const front=[-.092,-.183], seat=[-.66,-.117];
  globalThis.document={createElement:()=>canvas};
  try {
    makeSheet({},(...args)=>frames.push(args),front,seat);
  } finally {
    delete globalThis.document;
  }
  assert.equal(frames.length,6);
  for(const [i,mode] of ['landing','together','solo'].entries()) {
    const shot=[mode,8,i===0 ? front : seat,true,16/9];
    assert.deepEqual(frames[i*2],['control',...shot]);
    assert.deepEqual(frames[i*2+1],['survey',...shot]);
  }
});
