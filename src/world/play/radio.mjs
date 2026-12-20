// One clock drives the received waveform, subtitles, visor and CC0 samples.
export const groups=[2.28,3.8];
const phrase=[[0,.94,.087],[.133,.69,.087],[.266,1.04,.1],
              [.604,.83,.13],[.932,.94,.087],[1.065,.69,.087],[1.198,1.04,.1]];
export const transmission=[
  [0,'noise',.35,.93],[.56,'noise',.42,1.13],[1.2,'tone',.88,.82],
  ...groups.flatMap(start=>phrase.map(([dt,rate,len])=>[start+dt,'tone',len,rate])),
  [5.35,'noise',.37,1.08],[5.97,'noise',.44,.88]
];
export const signalEnd=6.41;
// Double the call tempo independently of the two visor static bursts.
export const distressPeriod=2.04;
export const distress=[
  ...Array.from({length:6},(_,i)=>.0175+i*.34).flatMap(start=>
    phrase.slice(0,3).map(([dt,rate,len])=>[start+dt/2,'tone',len/2,rate*2**(3/12)])),
  [.43,'noise',.21,.94],[1.775,'noise',.235,1.12]
].sort((a,b)=>a[0]-b[0]);
// One independent draw per static burst, including when frames skip a quiet gap.
const colourBursts=new WeakMap();
export function colourGlitch(g,random=Math.random){
  if(!g.helmet||!g.lost||g.calls!==2||g.interferenceAt==null)return false;
  const clock=g.interferenceClock??g.t-g.interferenceAt;
  const cycle=Math.floor(clock/distressPeriod),t=clock%distressPeriod;
  const burst=distress.find(([at,kind,len])=>kind==='noise'&&t>=at&&t<at+len);
  if(!burst)return false;
  const id=cycle*distressPeriod+burst[0];
  const last=colourBursts.get(g);
  if(last?.id===id&&last.start===g.interferenceAt)return last.enabled;
  const enabled=random()<.33;
  colourBursts.set(g,{id,start:g.interferenceAt,enabled});
  return enabled;
}
export function receiving(g){
  if(g.helmet&&g.interferenceAt!=null){
    const t=(g.interferenceClock??g.t-g.interferenceAt)%distressPeriod;
    if(distress.some(([at,type,len])=>type==='noise'&&t>=at&&t<at+len))return 'noise';
    return distress.find(([at,,len])=>t>=at&&t<at+len)?.[1]??null;
  }
  if(g.phase!=='sample'&&g.phase!=='cut')return null;
  return transmission.find(([at,,len])=>g.age>=at&&g.age<at+len)?.[1]??null;
}
export function radioCaption(t){
  if(t<1.13||t>=5.25&&t<signalEnd)return '치지직… 치지직…';
  if(t<2.25)return '삐————';
  if(t<5.25)return '띠리디　띠　띠리디';
  return '';
}
