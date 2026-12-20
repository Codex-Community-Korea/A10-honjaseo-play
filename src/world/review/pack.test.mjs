import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import pack from './pack.cjs';
import budget from './budget.cjs';
import {unpackAtlas} from '../route/unpack.mjs';

const path=name=>fileURLToPath(new URL(name,import.meta.url));
for(const name of ['cabin','moon']){
  test(name+' probe reproduces every original RGB byte',async()=>{
    const rgb=readFileSync(path('../../../assets/world/lighting/'+name+'.rgb'));
    const packed=pack.packAtlas(rgb);
    assert(packed.length<rgb.length,'embedded atlas grew larger than the raw file');
    assert.deepEqual(Buffer.from(await unpackAtlas(packed)),rgb);
  });
}

test('signed red and blue differences wrap without loss',async()=>{
  const a=new Uint8Array(419328);
  a.set([255,0,255,0,255,0,255,128,0,0,128,255]);
  assert.deepEqual(await unpackAtlas(pack.packAtlas(a)),a);
  assert.throws(()=>pack.packAtlas(a.subarray(3)));
  await assert.rejects(unpackAtlas('aW52YWxpZA=='));
});

test('submission mode counts each path only once, with decimal MB',()=>{
  const a=path('./pack.cjs'),b=path('../route/unpack.mjs');
  const out=budget.measure([a,b,a]);
  assert.equal(out.files,2);
  assert.equal(out.bytes,statSync(a).size+statSync(b).size);
  assert.equal(out.remaining,500000000-out.bytes);
});
