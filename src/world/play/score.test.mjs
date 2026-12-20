import test from 'node:test';
import assert from 'node:assert/strict';
import {checkpoint} from './chapters.mjs';
import {signalEnd} from './radio.mjs';
import {createScore,musicMix} from './score.mjs';

function player(t){
  const tracks=[];
  globalThis.Audio=class {
    constructor(src){this.src=src;this.paused=true;tracks.push(this);}
    async play(){this.paused=false;}
    pause(){this.paused=true;}
  };
  t.after(()=>{delete globalThis.Audio;});
  const score=createScore();
  return {score,tracks};
}

test('landing, touchdown silence and first reception keep the two cues separate',()=>{
  const mix=t=>musicMix({t,firstSignal:60,trip:1});
  assert.deepEqual(mix(0),[0,0]);
  assert.deepEqual(mix(1),[0,0]);
  assert.deepEqual(mix(11.9),[0,0]);
  assert.ok(mix(13.5)[0]>0&&mix(13.5)[0]<.15);
  for(const t of [12,12.5,13])assert.deepEqual(mix(t),[0,0]);
  assert.deepEqual(mix(15),[.15,0]);
  assert.deepEqual(mix(61),[0,0]);
  assert.deepEqual(mix(60+signalEnd),[0,0]);
  assert.ok(mix(61+signalEnd)[1]>.06);
  assert.deepEqual(mix(64+signalEnd),[0,.2]);
});

test('direct entry, mute, pause, clean retry, comparison and restart preserve the right cue',t=>{
  const {score,tracks:[arrival,hive]}=player(t);
  const g=checkpoint(4).g;
  assert.match(arrival.src,/world\/music\/Petrichor\.mp3$/);
  assert.match(hive.src,/world\/music\/TheHive\.mp3$/);
  score.sync(g,false);
  assert.ok(!arrival.paused&&hive.paused);
  arrival.currentTime=43;
  score.mute(true);score.pause();
  assert.ok(arrival.muted&&hive.muted&&arrival.paused);
  score.sync(g,false);
  assert.equal(arrival.currentTime,43);
  assert.ok(!arrival.muted&&!arrival.paused);
  g.firstSignal=g.t;g.t+=2;
  score.sync(g,false);
  assert.ok(arrival.paused&&hive.paused);
  g.t+=5;
  score.sync(g,false);
  assert.ok(arrival.paused&&!hive.paused);
  assert.equal(hive.currentTime,14.5);
  hive.currentTime=21;g.phase='clean';g.t+=7;
  score.sync(g,false);
  assert.equal(hive.currentTime,21);
  assert.equal(hive.volume,.2);
  score.reset(65);
  assert.equal(arrival.currentTime,65);
  score.reset(0);
  assert.ok(arrival.paused&&hive.paused);
  assert.deepEqual([arrival.currentTime,hive.currentTime],[3.5,14.5]);
  score.sync(checkpoint(7).g,false);
  assert.ok(arrival.paused&&!hive.paused);
});

test('both loops skip quiet tails without pausing at zero gain',t=>{
  const {score,tracks}=player(t);
  for(const [i,media] of tracks.entries()){
    const g=checkpoint(i?5:3).g,start=media.currentTime,end=i?244.5:259;
    score.sync(g,false);
    media.currentTime=end-.25;
    score.sync(g,false);
    assert.equal(media.volume,musicMix(g)[i]/2);
    media.currentTime=end+.03;
    score.sync(g,false);
    assert.equal(media.currentTime,start);
    assert.equal(media.volume,0);
    assert.ok(!media.paused);
    media.currentTime+=.6;
    score.sync(g,false);
    assert.equal(media.volume,musicMix(g)[i]);
  }
});

test('second signal has silence from its first burst, then the last breath ends the score',()=>{
  const r=checkpoint(7),{g}=r;
  r.tick(.87);r.tick(.92);
  assert.equal(g.phase,'powered');
  assert.equal(musicMix(g)[1],.2);
  r.tick(4.05);
  assert.equal(musicMix(g)[1],0);
  r.tick(.18);
  assert.equal(g.phase,'cut');
  for(let i=0;i<=signalEnd*60;i++){
    assert.deepEqual(musicMix(g),[0,0]);
    r.tick(1/60);
  }
  r.tick(4);
  assert.deepEqual(musicMix(g),[0,.2]);
  Object.assign(g,{phase:'breathing',age:1.6});
  assert.deepEqual(musicMix(g),[0,.1]);
  r.tick(1.7);
  assert.deepEqual(musicMix(g),[0,0]);
  r.tick(4);
  assert.equal(g.phase,'done');
  assert.deepEqual(musicMix(g),[0,0]);
});

test('title plays Petrichor and resets its cue for the landing',t=>{
  const {score,tracks:[first,second]}=player(t);
  score.title(false);
  assert.equal(first.paused,false);assert.equal(first.volume,.15);assert.ok(second.paused);
  first.currentTime=48;
  score.reset();
  assert.ok(first.paused&&!first.loop);assert.equal(first.currentTime,3.5);
});
