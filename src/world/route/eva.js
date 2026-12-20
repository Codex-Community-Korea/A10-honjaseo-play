import * as T from 'three';
import {ball,box,group,pipe,cyl,mesh,pi,label} from '../parts.js';
import {batch} from './surfaces.js';

// Ring profiles in metres. A short wavelength crease at a compressed joint
// blends into the much softer tension lines on the outside of the limb.
function drape(parent,m,profile,fold,seed){
  const n=36,k=(profile.length-1)*7;
  const g=new T.PlaneGeometry(1,1,n,k);
  const points=g.attributes.position;
  for(let j=0;j<=k;j++){
    const q=j/7,t=Math.min(profile.length-2,Math.floor(q)),u=q-t;
    const [y,w,d,z,stress]=profile[t].map((v,i)=>v+(profile[t+1][i]-v)*u);
    for(let i=0;i<=n;i++){
      const a=2*pi*i/n;
      const phase=seed+9*y+.86*Math.sin(3*a+seed+y*19);
      const wrinkle=fold*stress*(.58*Math.sin(y*115+phase*2)+.34*Math.cos(y*171+3*a+phase)+.3*Math.cos(7*a+y*14));
      const r=1+wrinkle;
      points.setXYZ(j*(n+1)+i,Math.sin(a)*w*r,y,z+Math.cos(a)*d*r);
    }
  }
  g.computeVertexNormals();
  return mesh(parent,g,m);
}
export function fieldSuit(root,m,animated=false){
  const joints=[];
  const a=group(root);
  const shell=m.pale.clone();shell.color.set(0xcbc8c0);shell.roughness=.39;
  const visor=m.window.clone();visor.color.set(0x232321);visor.metalness=.92;visor.roughness=.125;
  const tape=m.webbing.clone();tape.color.set(0x515052);
  const boot=m.rubber.clone();boot.color.set(0x393933);
  const torso=group(a,0,.913,0);torso.rotation.set(.057,-.133,-.029);
  drape(torso,m.white,[[.61,.112,.11,0,.13],[.55,.23,.164,0,.55],[.464,.252,.187,0,.88],
    [.256,.212,.177,.002,.6],[.156,.218,.164,-.015,.95],[.059,.24,.164,0,.83],[-.071,.169,.129,0,.37],[-.085,.002,.002,0,0]],.062,1);
  for(const s of [-1,1]){
    const leg=group(a,.118*s,.94,-s*.088);leg.rotation.z=s*.062;
    drape(leg,m.white,[[.048,.103,.109,0,.42],[-.103,.122,.139,.011,.65],
      [-.285,.113,.132,.036,.69],[-.401,.103,.113,.046,1.22],[-.465,.096,.103,.037,1.65],
      [-.527,.103,.112,.008,.84],[-.686,.098,.111,0,.75],[-.798,.088,.084,0,.96]],.089,s);
    for(const y of [-.69,-.625])cyl(leg,y===-.69?tape:m.pale,0,y,.005,.112,.019,'y');
    box(leg,tape,0,-.434,.142,.153,.17,.038,.019);
    box(leg,m.slate,0,-.43,.161,.119,.113,.034,.016);
    box(leg,tape,.111*s,-.223,.018,.043,.177,.154,.02);
    box(leg,m.pale,.13*s,-.183,.018,.018,.068,.141,.008);
    const shoe=group(a,s*.169,0,-s*.088);shoe.rotation.y=.12*s;
    box(shoe,boot,0,.114,.052,.215,.164,.34,.053);
    box(shoe,m.charcoal,0,.058,.042,.213,.067,.359,.026);
    box(shoe,tape,0,.178,.044,.212,.084,.176,.026);
    for(let k=0;k<8;k++)box(shoe,m.rubber,0,.028,-.103+.043*k,.208,.044,.024,.008);
    for(const y of [.184,.2])box(shoe,m.slate,0,y,.081,.197,.015,.036,.006);
    // Bent elbow, pressure cuff and separately articulated fingers.
    const upper=group(torso,s*.236,.473,.006);
    upper.rotation.set(s===1?-.24:.113,.15*s,s*.243);
    drape(upper,m.white,[[.096,.018,.047,0,.26],[.04,.103,.128,0,.64],[-.062,.116,.124,.004,.93],
      [-.198,.089,.094,0,.75],[-.304,.088,.094,.019,1.19],[-.353,.082,.083,.016,1.13]],.084,s*3);
    cyl(upper,tape,0,-.145,0,.106,.045,'y');
    cyl(upper,m.brass,0,-.151,0,.107,.007,'y');
    const id=group(upper,s*.101,-.045,.04);id.rotation.y=1.024*s;
    box(id,m.slate,0,0,0,.093,.049,.014,.006);label(id,'02',0,0,.008,.062,.034,'#c4c1b9');
    const wrist=group(upper,0,-.321,.016);wrist.rotation.set(s===1?-1.135:-.47,-s*.363,-s*.251);
    drape(wrist,m.white,[[.043,.081,.077,0,.95],[-.049,.094,.094,0,1.1],
      [-.184,.079,.081,0,.75],[-.247,.077,.074,0,.82]],.08,s*6);
    for(let i=0;i<4;i++)cyl(wrist,[m.slate,m.nickel,m.charcoal,shell][i],0,-.217-.015*i,0,.085,.016,'y');
    const glove=group(wrist,0,-.307,.01);glove.rotation.x=-.21;
    ball(glove,m.white,0,-.019,0,.057,.088,.071);
    ball(glove,boot,-s*.034,-.031,0,.032,.074,.064);
    ball(glove,m.pale,-s*.043,.004,.056,.028,.065,.025).rotation.x=.62;
    for(let j=0;j<4;j++){
      ball(glove,m.white,-s*.017,-.104,-.041+.028*j,.024,.048,.017).rotation.z=-s*.54;
      ball(glove,boot,-s*.035,-.125,-.041+.028*j,.018,.021,.016);
    }
    if(animated){
      for(const part of [leg,shoe,upper])batch(part);
      joints.push({s,leg,shoe,upper,wrist});
    }
    pipe(torso,tape,.023,[[s*.17,.103,.107],[s*.134,.316,.151],[s*.167,.523,.129],
      [s*.161,.55,.016],[s*.151,.506,-.154]]);
    box(torso,m.nickel,s*.171,.433,.151,.057,.076,.021,.006);
    box(torso,m.rubber,s*.171,.433,.164,.042,.047,.011,.004);
    box(torso,m.slate,s*.18,.174,.116,.079,.124,.075,.016);
    pipe(torso,m.rubber,.02,[[s*.115,.264,.189],[s*.164,.181,.231],[s*.242,.143,.15],[s*.228,.214,-.163],[s*.166,.261,-.27]]);
  }
  box(torso,m.slate,0,.368,.177,.269,.194,.076,.02);
  box(torso,shell,0,.383,.221,.232,.148,.038,.013);
  box(torso,m.window,0,.397,.242,.176,.058,.01,.005);
  label(torso,'02     /    EVA',0,.396,.25,.147,.023,'#b2b8b7');
  for(let j=-1;j<=1;j++)cyl(torso,m.slate,.067*j,.341,.248,.014,.011,'z',8);
  box(torso,m.slate,0,.314,-.211,.416,.636,.204,.044);
  box(torso,shell,0,.312,-.322,.372,.581,.046,.021);
  for(let j=0;j<7;j++)box(torso,m.slate,0,.114+.029*j,-.35,.296,.016,.026,.004);
  box(torso,m.charcoal,0,.461,-.358,.272,.139,.027,.011);
  label(torso,'02',0,.459,-.374,.149,.085).rotation.y=pi;
  for(let i=0;i<5;i++)cyl(torso,[tape,m.nickel,m.rubber,shell,m.charcoal][i],0,.521+i*.018,0,.184-i*.004,.019,'y',48);
  const head=group(torso,0,.744,.014);
  head.rotation.set(.193,.178,.047);
  ball(head,shell,0,0,0,.18,.196,.194);
  for(const [s,mat,w,d] of [[1.026,m.nickel,1.275,.036],[1.031,m.rubber,1.224,.039],[1.038,visor,1.153,.045]]){
    const geo=new T.SphereGeometry(1,40,26,pi/2-w,2*w,.833,1.36);
    mesh(head,geo,mat,0,-.003,d).scale.set(s*.183,s*.187,s*.192);
  }
  for(const s of [-1,1]){
    cyl(head,m.rubber,s*.172,0,.037,.048,.016,'x');
    cyl(head,m.titanium,s*.182,0,.037,.036,.011,'x');
    cyl(head,m.slate,s*.189,0,.037,.018,.009,'x');
    box(head,m.slate,s*.144,-.103,.068,.041,.034,.097,.009);
  }
  a.name='field-suit';
  if(animated){
    for(const j of joints)torso.remove(j.upper);
    torso.remove(head);
    batch(torso);batch(head);
    torso.add(head,...joints.map(j=>j.upper));
    a.userData.rig={joints,torso,head};
  }else batch(a);
  return a;
}
