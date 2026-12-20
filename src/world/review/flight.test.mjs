import test from 'node:test';
import assert from 'node:assert/strict';
import {duration, flightAt, startDescent, contact, quietUntil, release} from '../flight.mjs';

test('review clock and ground reference',()=>{
  assert.deepEqual([startDescent,contact,quietUntil,release,duration],[4,12,13,14,18.44]);
  assert.equal(flightAt(0).altitude,36);
  assert.equal(flightAt(8).altitude,18);
  assert.equal(flightAt(8).descentRate,6.75);
  for (let i=1;i<=1844;i++){
    const a=flightAt((i-1)/100), b=flightAt(i/100);
    assert.ok(b.altitude<=a.altitude && b.altitude>=0);
    assert.equal(b.grounded,i>=1200);
    if(i>=1200) assert.equal(b.altitude+b.descentRate+b.vibration,0);
  }
});
test('one contact pulse and deterministic seeking',()=>{
  for (const fps of [15,24,30,60,120]){
    let pulses=0, active=false;
    for (let i=0;i<duration*fps;i++){
      const {impact}=flightAt(i/fps);
      if (!active && impact>0) pulses++;
      active=impact>0;
    }
    assert.equal(pulses,1);
  }
  const end=flightAt(duration);
  assert.equal(end.unbuckled,1);
  assert.equal(end.line,'');
  assert.equal(flightAt(13).unbuckled,0);
  assert.deepEqual(flightAt(duration),end);
});
