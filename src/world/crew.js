import * as T from 'three';
import {group,add,box,ball,mat,flat,mesh,cyl,pi,pipe,label,paint} from './parts.js';

// Uneven, compressed folds at elbow and shoulder. Displace in object space
// so seams and the textile normal stay anchored when the suit moves.
function wrinkle(part,amount) {
  const geo=part.geometry, p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    const a=Math.atan2(z,x);
    const k=1+amount*(.5+.5*Math.cos(4*a+7*y))*
      (Math.sin(23*y+2.7*Math.sin(a*3))+.51*Math.sin(43*y+7*a));
    p.setXYZ(i,x*k,y,z*k);
  }
  geo.computeVertexNormals();
}

function helmet(head,m,compact) {
  const enamel=mat(compact?0xadada9:0x978f7c,.346,.37,{map:m.shell.map,bumpMap:m.shell.map,bumpScale:.00027});
  ball(head,enamel,0,.009,.008,.202,.216,.224);
  // A continuous curved faceplate with a metal surround and two rubber seals.
  function plate(material,width,depth,start,end,r) {
    const geo=new T.SphereGeometry(1,56,36,1.5*pi-width,2*width,start,end-start);
    const face=mesh(head,geo,material,0,.002,-depth);
    face.scale.set(.207*r,.226*r,.244*r);
    return face;
  }
  plate(m.rubber,1.30,.008,.64,2.28,1.026);
  plate(m.steel,1.26,.012,.689,2.23,1.034);
  plate(m.rubber,1.235,.014,.73,2.2,1.041);
  const glass=mat(compact?0x484949:0x625444,.093,.92,{envMapIntensity:compact?3.4:1.82});
  plate(glass,1.186,.019,.777,2.15,1.044);
  plate(enamel,1.29,.01,.55,.771,1.071);
  plate(compact?m.steel:m.amber,1.14,.011,.696,.729,1.074);
  plate(m.dark,1.22,.017,2.144,2.26,1.068);
  for(const s of [-1,1]){
    if(compact){
      const hinge=group(head,.202*s,-.016,-.039);
      hinge.scale.set(.75,.75,.65);
      hinge.rotation.y=s*pi/2;
      for(const [index,surface] of [m.dark,m.steel,m.rubber,m.frame,m.steel,m.black].entries()){
        cyl(hinge,surface,0,0,index*.004,.048-.007*index,.008);
      }
      for(const side of [-1,1]) cyl(hinge,m.black,side*.035,0,.009,.0028,.004,'z',6);
      const seam=[];
      for(let k=0;k<=36;k++){
        const angle=(k-4)*.039;
        seam.push([s*.203*Math.cos(angle),.009+.217*Math.sin(angle),.008]);
      }
      pipe(head,m.reveal,.0015,seam);
      pipe(head,m.black,.004,[[s*.195,-.04,-.065],[s*.159,-.129,-.064],[s*.101,-.168,-.088]]);
      continue;
    }
    const pod=group(head,.19*s,0,.018);
    pod.rotation.y=s*pi/2;
    cyl(pod,m.rubber,0,0,0,.099,.052);
    cyl(pod,m.steel,0,0,.025,.091,.018);
    cyl(pod,m.dark,0,0,.035,.084,.012);
    cyl(pod,enamel,0,0,.044,.071,.018);
    cyl(pod,m.frame,0,0,.054,.042,.006);
    cyl(pod,m.black,0,0,.059,.036,.01);
    for(let i=0;i<8;i++) {
      const a=i*pi/4;
      cyl(pod,m.dark,.059*Math.cos(a),.059*Math.sin(a),.054,.0045,.006,'z',6);
    }
    box(pod,m.rubber,0,.109,.023,.044,.073,.016,.009);
    box(pod,m.amber,0,.123,.033,.026,.037,.006,.003);
    // Recessed acoustic grille, keyed retaining screws and a recessed status LED.
    for (let i=-3;i<=3;i++) {
      box(pod,m.frame,0,.005*i,.065,.045-.002*i*i,.0015,.002);
    }
    cyl(pod,m.mint,.044,-.018,.056,.0024,.004,'z',8);
    label(pod,'PTT',0,.047,.057,.025,.009,'#9a9786');
    for(let i=0;i<4;i++) {
      const angle=i*pi/2+.44;
      const clip=group(pod,.085*Math.cos(angle),.085*Math.sin(angle),.039);
      clip.rotation.z=angle;
      box(clip,m.frame,0,0,0,.031,.024,.019,.003);
      cyl(clip,m.black,0,0,.01,.005,.003,'z',6);
    }
    pipe(head,m.rubber,.013,[[s*.18,-.042,.074],[s*.21,-.14,.13],[s*.125,-.23,.08]]);
  }
  for(const s of [-1,1]) {
    const connector=group(head,s*.176,-.104,.071);
    connector.rotation.set(0,s*1.26,-.16);
    if(compact) connector.scale.set(.77,.7,.69);
    box(connector,compact?m.frame:m.black,0,0,0,.107,.049,.033,.009);
    for (let i=-1;i<2;i++) cyl(connector,m.steel,.026*i,0,.019,.009,.008,'z',8);
    for (let i=-1;i<2;i++) cyl(connector,m.black,.026*i,0,.025,.005,.006,'z',8);
    pipe(head,m.black,.006,[[s*.148,-.132,.035],[s*.145,-.145,.11],[s*.061,-.225,.113]]);
  }
  box(head,m.dark,0,.026,.212,.213,.1,.05,.02);
  box(head,m.shell,0,.03,.234,.19,.076,.02,.009);
  label(head,'EVA  02',0,.033,.247,.134,.032,'#303636');
  for(let i=0;i<5;i++) box(head,m.rubber,-.064+.032*i,-.044,.225,.02,.009,.005);
  return glass;
}

export function createCrew(root,m,compact=false) {
  const station=group(root,.706,-.012,-.953);
  station.rotation.y=.58;
  if(compact) station.position.add(new T.Vector3(.025,.058,0));
  const seat=group(station,compact?-.039:0,-.35,compact?.295:.326);
  const guard=group(seat,-.306,-.093,-.063);
  guard.rotation.y=-pi/2;
  box(guard,m.dark,0,0,0,.18,.224,.037,.013);
  box(guard,m.frame,0,.033,.022,.129,.093,.011,.007);
  label(guard,'EVA 02',0,.039,.03,.096,.03,'#7a847d');
  for (let i=-1;i<=1;i++) box(guard,m.black,0,-.049+i*.014,.02,.108,.006,.004);
  box(seat,m.frame,0,-.021,.036,.647,1.21,.164,.079);
  box(seat,m.black,0,0,0,.58,1.16,.18,.075);
  for(let i=0;i<8;i++) {
    box(seat,m.padding,0,-.464+i*.103,-.11,.446,.114,.085,.038);
  }
  box(seat,m.belt,0,.389,-.101,.418,.307,.157,.068);
  box(seat,m.padding,0,.397,-.146,.38,.247,.111,.045);
  for(const s of [-1,1]){
    box(seat,m.dark,s*.277,-.195,-.065,.103,.688,.207,.043);
    box(seat,m.padding,s*.248,-.193,-.15,.093,.655,.097,.038);
    box(seat,m.steel,s*.29,.095,-.184,.081,.14,.036,.009);
    box(seat,m.belt,s*.29,.098,-.207,.054,.094,.023,.008);
    box(seat,m.amber,s*.29,.12,-.221,.043,.011,.004);
    box(seat,m.frame,s*.332,-.321,-.266,.083,.133,.596,.036);
    box(seat,m.rubber,s*.332,-.252,-.281,.079,.066,.532,.026);
  }
  box(seat,m.padding,0,-.56,-.265,.571,.18,.64,.069);
  // Permanent buckle hardware lives on the seat. Only the moving latch opens.
  const clasp=group(station,-.325,-.478,-.06);
  box(clasp,m.steel,0,0,0,.079,.112,.053,.01);
  box(clasp,m.rubber,0,0,.028,.062,.094,.025,.008);
  const lever=group(clasp,0,-.033,.043);
  box(lever,m.amber,0,.032,0,.056,.067,.014,.004);
  label(lever,'LIFT',0,.035,.01,.047,.016,'#401b0a');

  const body=group(station);body.name='crew-seated';
  // Recessed anchor plate, webbing and two stitched hems stay with the seat.
  const side=group(seat,-.327,-.218,-.101);
  side.rotation.y=-pi/2;
  box(side,m.belt,0,.006,.008,.104,.688,.027,.005);
  for (const s of [-1,1]) box(side,m.padding,s*.044,0,.023,.003,.678,.006);
  box(side,m.steel,0,.243,.024,.113,.072,.023,.009);
  box(side,m.black,0,.243,.037,.087,.045,.017,.004);
  for(let i=0;i<4;i++) box(side,m.frame,0,.228+i*.009,.05,.064,.004,.014);
  for(const s of [-1,1]) pipe(seat,m.frame,.009,[[s*.27,.495,-.01],[s*.3,.448,-.061],[s*.291,.162,-.087]]);
  const head=group(body);head.name='crew-head';
  const visor=helmet(head,m,compact);
  ball(body,m.fabric,0,-.497,0,.251,.34,.185);
  box(body,m.fabric,0,-.482,.009,.49,.484,.342,.117);
  for(let i=0;i<6;i++){
    cyl(body,[m.rubber,m.steel,m.rubber,m.shell,m.dark,m.steel][i],0,-.248+i*.016,0,
        .193-Math.sin(i*.69)*.012,.017,'y',60);
  }
  for(const s of [-1,1]) {
    const arm=group(body,s*.252,-.319,0);
    arm.rotation.x=.22;
    arm.rotation.z=.18*s;
    const shoulder=ball(arm,m.fabric,0,-.059,0,.107,.153,.136);
    wrinkle(shoulder,.023);
    if(compact){
      shoulder.scale.set(.124,.175,.144);
      wrinkle(shoulder,.046);
    }else{
      cyl(arm,m.dark,0,-.128,0,.114,.063,'y');
      cyl(arm,m.amber,0,-.124,0,.115,.029,'y');
    }
    if(compact){
      const sleeve=ball(arm,m.fabric,0,-.231,0,.106,.194,.121);
      wrinkle(sleeve,.075);
      pipe(arm,m.padding,.002,[[s*.091,-.072,-.082],[s*.104,-.164,-.048],[s*.108,-.203,-.047],[s*.091,-.297,-.038]]);
    }else for(let j=0;j<8;j++){
      const fold=ball(arm,m.fabric,0,-.169-.022*j,0,.11-j*.002,.04,.119-j*.002);
      fold.rotation.set(.08*Math.sin(j*3.4),0,.12*Math.cos(j*3));
      wrinkle(fold,.04);
    }
    const forearm=group(arm,0,-.341,-.037);
    forearm.rotation.x=1.5;
    const sleeve=ball(forearm,m.fabric,0,-.121,0,.093,.229,.104);
    wrinkle(sleeve,.066);
    pipe(forearm,m.belt,.004,[[-.065,-.313,.011],[-.092,-.153,.021],[-.085,-.008,.018]]);
    for(const i of [-1,1]) pipe(arm,m.belt,.004,[[i*.062,.04,.075],[i*.087,-.09,.064],[i*.078,-.181,.069]]);
    cyl(forearm,m.frame,0,-.25,0,.094,.064,'y');
    cyl(forearm,m.steel,0,-.278,0,.095,.017,'y');
    ball(forearm,m.ivory,0,-.354,0,.073,.111,.065);
    for(let k=0;k<4;k++) ball(forearm,m.dark,-.048+.031*k,-.435,0,.015,.056,.032);
    const badge=group(arm,s*.108,-.061,.002);
    const strap=group(arm,s*.068,-.038,compact?.123:.094);
    strap.rotation.y=s*.71;
    box(strap,m.belt,0,.002,.008,.043,.174,.018,.006);
    box(strap,m.steel,0,.03,.019,.051,.046,.012,.005);
    box(strap,m.rubber,0,.03,.025,.04,.027,.006);
    box(strap,m.belt,0,.03,.03,.034,.01,.005);
    badge.rotation.y=pi/2*s;
    if(compact){
      badge.position.set(s*.125,-.096,.005);
      box(badge,m.belt,0,0,0,.076,.044,.008,.004);
      label(badge,'02',0,0,.005,.048,.03,'#96958e');
    }else{
      cyl(badge,m.dark,0,0,0,.057,.008);
      cyl(badge,m.steel,0,0,.006,.051,.005);
      cyl(badge,m.dark,0,0,.01,.046,.005);
      label(badge,'02',0,.006,.016,.05,.031,'#b4b7b4');
      label(badge,'FLIGHT',0,-.029,.016,.041,.009,'#939899');
      box(badge,m.led,0,-.02,.016,.043,.004,.003);
    }
    pipe(body,m.belt,.028,[[s*.207,-.68,-.128],[s*.163,-.37,-.167],
      [s*.194,-.255,.003],[s*.19,-.288,.146]]);
  }
  pipe(body,m.rubber,.022,[[-.142,-.242,.034],[-.237,-.261,.125],[-.228,-.507,.19],[-.11,-.6,.192]]);
  const mount=group(station,.015,.542,-.012);
  box(mount,m.dark,0,.141,0,.23,.065,.177,.009);
  box(mount,m.frame,0,.024,0,.063,.251,.084,.01);
  cyl(mount,m.rubber,0,-.094,0,.058,.125,'x');
  cyl(mount,m.steel,0,-.094,0,.038,.133,'x');
  pipe(mount,m.rubber,.011,[[.015,.099,.04],[-.071,.046,.038],[-.087,-.06,.053],[-.091,-.159,.037]]);
  const lightCase=group(station,.015,.385,-.012);
  lightCase.rotation.x=1.14;
  box(lightCase,m.dark,0,0,0,.42,.084,.083,.018);
  box(lightCase,m.steel,0,0,.04,.37,.063,.017,.006);
  box(lightCase,m.rubber,0,0,.049,.359,.05,.013,.007);
  const lightGroup=group(station);
  const light=add(lightGroup,new T.RectAreaLight(0xffb474,15.5,.318,.052),-.094,.317,.013);
  light.lookAt(station.localToWorld(new T.Vector3(-.215,-.03,.006)));
  const strip=box(lightCase,flat(new T.Color(3.2,2.14,1.19)),0,0,.059,.338,.035,.012,.005);
  const halo=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(255,183,85,.58)');g.addColorStop(.32,'rgba(255,147,43,.16)');
    g.addColorStop(1,'rgba(255,130,30,0)');c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const glow=add(lightGroup,new T.Sprite(new T.SpriteMaterial({
    map:halo,depthWrite:false,blending:T.AdditiveBlending
  })),0,.318,.036);
  glow.scale.set(.67,.29,1);
  if(compact){
    glow.material.opacity=.14;
    light.color.set(0xffd5b6);
  }
  function animate(t,flight,companionVisible,workLightOn){
    body.visible=companionVisible;
    strip.visible=glow.visible=workLightOn;
    light.intensity=workLightOn?(compact?11.35:15.5):0;
    lever.rotation.x=flight.unbuckled*1.12;
    const nod=Math.max(0,1-Math.abs(t-14.42)/.68);
    head.rotation.set(-.08-.22*nod,(compact?.451:.34)+.175*flight.unbuckled+.024*Math.sin(t*.9),.025,'YXZ');
    head.position.set(0,-.012+.003*Math.sin(t*2.5)-nod*.012,-.026);
  }
  // A cockpit probe for the polished faceplate. Only the cabin is captured.
  // The probe remains on the removable helmet and never lights an empty seat.
  const probe=new T.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  animate.reflect=(renderer,scene)=>{
    const cubecam=new T.CubeCamera(.042,1850,probe);
    head.getWorldPosition(cubecam.position);
    const restore=body.visible;
    body.visible=false;
    cubecam.update(renderer,scene);
    body.visible=restore;
    visor.envMap=probe.texture;
    visor.needsUpdate=true;
  };
  animate.dispose=()=>probe.dispose();
  return animate;
}
