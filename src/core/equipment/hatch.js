import * as T from 'three';
import { group, mesh, box, frame, cyl, pi, pipe } from '../../world/parts.js';
import { batch, bolt, ink, port } from './finish.js';

// Unit is metres. A visual study of the inboard pressure boundary.
// All hardware travels with either the coaming, leaf, lever or sliding dogs.
export function motion(fraction) {
  const s=T.MathUtils.smoothstep;
  return {handle:s(fraction,0,.33), travel:s(fraction,.069,.35),
    swing:s(fraction,.39,1), latched:fraction<.069, seated:fraction<=.39};
}

function slab(leaf,m) {
  const a=.529,b=.802,r=.233;
  const path=new T.Shape();
  path.moveTo(-a+r,-b);
  path.lineTo(a-r,-b); path.absarc(a-r,-b+r,r,-pi/2,0);
  path.lineTo(a,b-r);path.absarc(a-r,b-r,r,0,pi/2);
  path.lineTo(-a+r,b);path.absarc(-a+r,b-r,r,pi/2,pi);
  path.lineTo(-a,-b+r);path.absarc(-a+r,-b+r,r,pi,1.5*pi);
  const aperture=new T.Path();
  aperture.absarc(0,.401,.116,0,pi*2,true);
  path.holes.push(aperture);
  mesh(leaf,new T.ExtrudeGeometry(path,{depth:.068,bevelThickness:.005,bevelSize:.005,bevelSegments:3,curveSegments:40}),m.ivory,0,0,.043);
  frame(leaf,m.chassis,0,0,.105,.99,1.53,.204,.032,.012,.003);
  frame(leaf,m.bright,0,0,.118,.981,1.52,.20,.008,.005,.002);
  frame(leaf,m.paint,0,0,.117,.913,1.452,.168,.03,.007,.003);
  for(const s of [-1,1]){
    for(let k=-4;k<=4;k++) bolt(leaf,m,s*.473,k*.128,.126,.006);
    for(let k=-2;k<=2;k++) bolt(leaf,m,k*.128,s*.743,.127,.006);
    const rail=group(leaf,s*.263,.4,.122);
    box(rail,m.paint,0,0,0,.082,.394,.015,.01);
    for(const v of [-.157,.157]){
      box(rail,m.chassis,0,v,.014,.072,.066,.029,.008);
      bolt(rail,m,.022,v,.03,.006);
      bolt(rail,m,-.022,v,.03,.006);
    }
    pipe(rail,m.alloy,.016,[[0,-.157,.028],[0,-.157,.092],[0,-.141,.111],[0,-.1,.115],
      [0,.095,.115],[0,.141,.111],[0,.157,.092],[0,.157,.028]]);
    cyl(rail,m.rubber,0,0,.115,.018,.201,'y');
    for(const sign of [-1,1]) cyl(rail,m.bright,0,sign*.098,.115,.019,.008,'y');
  }
  for(const y of [.145,-.242]){
    box(leaf,m.paint,0,y,.125,.875,.038,.026,.008);
    box(leaf,m.chassis,0,y-.014,.136,.812,.005,.007,.002);
    for(const x of [-.31,.31])bolt(leaf,m,x,y,.139,.006);
  }
  port(leaf,m,0,.401,.116,.114);
  ink(leaf,'TRANSFER   /   02',0,.642,.118,.379,.036);
  ink(leaf,'PRESSURE   BOUNDARY',0,.594,.118,.25,.017);
  // Recessed lower inspection panel, sacrificial boot strip and quarter-turns.
  box(leaf,m.graphite,0,-.478,.119,.77,.371,.012,.04);
  box(leaf,m.paint,0,-.478,.127,.756,.36,.016,.039);
  box(leaf,m.chassis,0,-.636,.146,.65,.052,.02,.008);
  for(let i=-3;i<=3;i++)box(leaf,m.rubber,0,-.636+i*.005,.157,.566,.0018,.002);
  for(const x of [-.347,.347]) for(const y of [-.325,-.47,-.612])bolt(leaf,m,x,y,.136,.008);
  ink(leaf,'02',-.18,-.442,.137,.254,.178,'#424748');
  ink(leaf,'CREW   LOCK',-.18,-.551,.137,.232,.028,'#282b2c');
  const v=group(leaf,.178,-.443,.139);
  cyl(v,m.rubber,0,0,0,.107,.022);
  cyl(v,m.alloy,0,0,.014,.098,.026);
  cyl(v,m.chassis,0,0,.031,.082,.02);
  cyl(v,m.black,0,0,.041,.069,.022);
  cyl(v,m.bright,0,0,.056,.039,.017,'z',12);
  box(v,m.orange,0,0,.089,.145,.038,.041,.009);
  box(v,m.rubber,0,0,.11,.071,.027,.006,.003);
  ink(v,'EQUALIZE',0,-.132,.003,.156,.022);
  for(let i=0;i<8;i++)bolt(v,m,.09*Math.cos(i*pi/4),.09*Math.sin(i*pi/4),.028,.005);
}

function hinge(fixed,leaf,m,y){
  const housing=group(fixed,-.574,y,.044);
  box(housing,m.graphite,-.049,0,.021,.124,.214,.048,.013);
  for(const s of [-1,1]){
    bolt(housing,m,-.087,s*.073,.046,.009);
    box(housing,m.alloy,-.018,s*.072,.084,.082,.055,.117,.008);
    cyl(housing,m.chassis,0,s*.072,.139,.041,.056,'y');
    cyl(housing,m.bright,0,s*.109,.139,.026,.018,'y',12);
    cyl(housing,m.brass,0,s*.041,.139,.035,.007,'y');
  }
  cyl(housing,m.bright,0,0,.139,.018,.227,'y');
  cyl(leaf,m.alloy,-.574,y,.183,.039,.075,'y');
  box(leaf,m.alloy,-.506,y,.18,.149,.07,.041,.008);
  box(leaf,m.chassis,-.435,y,.149,.104,.116,.067,.01);
  for(const s of [-1,1])bolt(leaf,m,-.422,y+s*.034,.185,.008);
}

// Open-ended folded shroud. Section is in X/Z, centred on the torque tube.
// Both returns sit on the mounting strip. The fasteners clear the collars.
export function makeGuard(m) {
  const guard=new T.Group();
  const p=new T.Shape();
  p.moveTo(-.05,-.022);
  p.lineTo(-.05,.032);
  p.quadraticCurveTo(-.05,.045,-.037,.045);
  p.lineTo(.037,.045);
  p.quadraticCurveTo(.05,.045,.05,.032);
  p.lineTo(.05,-.022);
  p.lineTo(.047,-.022);
  p.lineTo(.047,.032);
  p.quadraticCurveTo(.047,.042,.037,.042);
  p.lineTo(-.037,.042);
  p.quadraticCurveTo(-.047,.042,-.047,.032);
  p.lineTo(-.047,-.022);
  p.closePath();
  const shell=new T.ExtrudeGeometry(p,{depth:.31,bevelThickness:.0006,bevelSize:.0006,bevelSegments:2,curveSegments:8});
  shell.translate(0,0,-.155).rotateX(pi/2);
  mesh(guard,shell,m.paint);
  for (const sign of [-1,1]){
    box(guard,m.rubber,sign*.042,0,-.022,.019,.315,.005,.002);
    for(const y of [-.128,.128]){
      const x=sign*.034;
      cyl(guard,m.chassis,x,y,.009,.008,.066);
      bolt(guard,m,x,y,.0455,.005);
    }
  }
  for(const x of [-.017,.017])box(guard,m.paint,x,0,.045,.009,.215,.005,.0025);
  batch(guard);
  return guard;
}

function loadTrain(body,m){
  // Linked torque tube on the leading edge. The two guards are removable
  // for the exposed-service variant, never part of the moving actuator.
  box(body,m.graphite,.391,-.043,.143,.089,1.171,.035,.01);
  const shaft=group(body,.391,-.04,.184);
  cyl(shaft,m.alloy,0,0,0,.014,1.188,'y');
  for(const y of [-.25,.25])box(shaft,m.graphite,0,y,.014,.004,.29,.001);
  const guards=group(body);
  const moving=[];
  for(const y of [-.54,-.04,.46]){
    const drive=group(body,.391,y,.177);
    box(drive,m.graphite,0,0,0,.127,.125,.069,.014);
    box(drive,m.chassis,.072,0,.004,.113,.072,.058,.007);
    cyl(drive,m.bright,.119,0,.004,.03,.029,'x',12);
    cyl(drive,m.alloy,0,0,.038,.048,.025,'z',16);
    cyl(drive,m.black,0,0,.053,.032,.012);
    const cam=group(drive,0,0,.059);
    box(cam,m.brass,.009,0,0,.058,.021,.013,.003);
    bolt(cam,m,.029,0,.008,.006);
    bolt(cam,m,0,0,.008,.009);
    for(const s of [-1,1])for(const u of [-1,1])bolt(drive,m,.048*s,.048*u,.035,.005);
    const dog=cyl(drive,m.bright,.144,0,.004,.019,.137,'x');
    moving.push({cam,dog});
    for(const s of [-1,1]){
      const a=s*.097;
      cyl(drive,m.bright,0,a,.007,.024,.035,'y',8);
      cyl(drive,m.rubber,0,a,.007,.025,.012,'y');
    }
  }
  for (const y of [-.29,.21]) {
    const cover=makeGuard(m);
    cover.position.set(.391,y,.184);
    guards.add(cover);
  }
  return {guards,moving,shaft};
}

export function makeHatch(m) {
  const root=new T.Group(), fixed=group(root);
  const axis=group(root,-.574,0,.183);
  const body=group(axis,.574,0,-.183);
  frame(fixed,m.graphite,0,0,-.137,1,1.54,.235,.198,.145,.007);
  frame(fixed,m.paint,0,0,.003,1.035,1.571,.242,.129,.023,.006);
  frame(fixed,m.rubber,0,0,.025,1.006,1.555,.222,.04,.015,.003);
  frame(fixed,m.bright,0,0,.029,1.10,1.662,.244,.019,.017,.003);
  frame(fixed,m.graphite,0,0,.024,1.154,1.716,.262,.018,.014,.002);
  for(const s of [-1,1]){
    hinge(fixed,body,m,s*.428);
    for(let k=-5;k<=5;k++)bolt(fixed,m,s*.621,k*.107,.032,.008);
    for(let k=-3;k<=3;k++)bolt(fixed,m,k*.107,s*.906,.032,.008);
    for(const y of [-.66,-.32,.32,.66])box(fixed,m.chassis,s*.647,y,.037,.03,.099,.019,.005);
  }
  slab(body,m);
  for(const y of [-.54,-.04,.46]){
    const receiver=group(fixed,.601,y,.027);
    box(receiver,m.graphite,.009,0,.044,.102,.159,.104,.01);
    box(receiver,m.alloy,.007,0,.116,.079,.127,.104,.012);
    cyl(receiver,m.chassis,0,0,.154,.042,.088,'x',12);
    cyl(receiver,m.black,-.05,0,.154,.029,.018,'x');
    for(const s of [-1,1])bolt(receiver,m,.026,s*.047,.17,.007);
  }
  const {guards,moving,shaft}=loadTrain(body,m);
  const base=group(body,.013,-.04,.122);
  // The gearbox nose and keyed coupling meet the middle output bearing.
  cyl(body,m.chassis,.315,-.04,.177,.033,.077,'x');
  cyl(body,m.bright,.316,-.04,.177,.037,.017,'x',12);
  box(base,m.rubber,0,0,.012,.603,.25,.031,.026);
  box(base,m.graphite,0,0,.03,.59,.24,.03,.021);
  box(base,m.chassis,-.088,0,.05,.36,.211,.022,.017);
  cyl(base,m.rubber,.053,0,.068,.095,.024);
  cyl(base,m.alloy,.053,0,.084,.083,.027);
  cyl(base,m.black,.053,0,.102,.065,.013);
  for(let i=-1;i<=1;i++)for(const s of [-1,1])bolt(base,m,.272*i,s*.096,.061,.007);
  const lever=group(base,.053,0,.109);
  cyl(lever,m.bright,0,0,.013,.049,.03,'z',24);
  box(lever,m.alloy,-.114,0,.039,.285,.052,.036,.01);
  box(lever,m.orange,-.207,0,.041,.16,.062,.044,.012);
  box(lever,m.rubber,-.213,0,.066,.117,.032,.008,.004);
  for(let i=-4;i<=4;i++)box(lever,m.graphite,-.213+i*.011,0,.071,.004,.031,.003);
  bolt(lever,m,0,0,.06,.016);
  for(const x of [-.278,-.143])bolt(lever,m,x,0,.065,.004);
  ink(base,'LIFT    TO    RELEASE',-.145,.075,.063,.193,.019,'#c2c2be');
  ink(base,'MANUAL    DRIVE',-.144,-.078,.063,.19,.016,'#c2c2be');
  // Flush-back release housing and stiffeners are visible during the swing.
  const rear=group(body,0,0,.043);
  rear.rotation.y=pi;
  frame(rear,m.chassis,0,0,0,.881,1.381,.176,.033,.015);
  port(rear,m,0,.401,0,.114);
  for(const sign of [-1,1]) {
    box(rear,m.paint,sign*.344,-.139,.013,.056,.888,.034,.011);
    for(const y of [-.49,-.09,.236]) bolt(rear,m,sign*.344,y,.031,.007);
  }
  box(rear,m.chassis,0,-.04,.027,.572,.157,.052,.016);
  cyl(rear,m.bright,-.066,-.04,.061,.052,.03);
  box(rear,m.alloy,.037,-.04,.086,.269,.047,.021,.007);
  box(rear,m.orange,.119,-.04,.09,.136,.051,.038,.01);
  ink(rear,'INBOARD',0,-.354,.003,.349,.062);
  batch(rear);
  const flags=[];
  for(const [i,on,off] of [[0,'CLOSED','OPEN'],[1,'LATCHED','FREE']]){
    const y=.036-i*.071;
    box(base,m.black,.21,y,.055,.125,.049,.021,.005);
    const yes=group(base,.21,y,.068), no=group(base,.21,y,.068);
    ink(yes,on,.011,0,.001,.084,.02,'#d3e4cd');
    ink(no,off,.011,0,.001,.077,.02,'#ffd3a4');
    box(yes,m.olive,-.046,0,0,.015,.029,.002);
    box(no,m.orange,-.046,0,0,.015,.029,.002);
    flags.push([yes,no]);
  }
  batch(fixed);
  const setPose=(fraction,covered=true)=>{
    const pose=motion(fraction);
    axis.rotation.y=-pose.swing*1.38;
    lever.rotation.z=-1.38*pose.handle;
    guards.visible=covered;
    shaft.rotation.y=pose.travel*1.96;
    for(const {cam,dog} of moving) {
      cam.rotation.z=pose.travel*1.96;
      dog.position.x=.144-.085*pose.travel;
    }
    for(const [i,status] of [pose.seated,pose.latched].entries()){
      flags[i][0].visible=status; flags[i][1].visible=!status;
    }
    return pose;
  };
  setPose(0,true);
  return {root,setPose};
}
