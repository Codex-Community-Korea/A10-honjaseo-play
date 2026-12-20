import * as T from 'three';
import {roofRise} from './layout.mjs';
import {fitDrive} from './drive.js';
import {add,box,cyl,group,ball,pipe,frame,pi,label} from '../parts.js';
import {batch,screws,screen,lettering,line,bars} from './surfaces.js';
import {insideZ,lipX,airZ} from './layout.mjs';

function moduleFace(c,w,h){
  lettering(c,'COMMS    /    UPLINK',44,65,33);
  lettering(c,'03',857,66,44,'#e4c29a');
  line(c,44,93,980,93,'#53585a');
  for(let i=0;i<3;i++){
    const y=164+i*78;
    lettering(c,['TX','RX','REF'][i],49,y+9,29);
    for(let j=0;j<12;j++){
      const x=170+j*54;
      line(c,x,y-12,x,y+12,'#484e53',2);
    }
    line(c,139,y,806,y,'#63696c');
    const X=300+i*138;
    c.strokeStyle='#cccac5';c.lineWidth=3;c.strokeRect(X-12,y-12,24,24);
    lettering(c,['02.16','04.12','01.00'][i],844,y+9,29,'#b4b6b4');
  }
  bars(c,48,h-65,915,26,13);
}
function bench(parent,m){
  const p=group(parent,1.405,0,3.35);p.rotation.y=-pi/2;
  box(p,m.rubber,0,1.28,0,1.87,1.59,.13,.055);
  box(p,m.titanium,0,1.29,.06,1.825,1.524,.1,.043);
  frame(p,m.nickel,0,1.39,.104,1.705,1.14,.057,.018,.012,.005);
  box(p,m.charcoal,0,1.39,.12,1.687,1.126,.055,.027);
  box(p,m.slate,0,1.92,.229,1.79,.082,.37,.026);
  box(p,m.lamp,0,1.875,.296,1.38,.009,.08,.004);
  const fill=add(p,new T.RectAreaLight(0xffe7ce,5.8,1.32,.099),0,1.846,.301);
  fill.lookAt(p.localToWorld(new T.Vector3(0,1,.115)));
  label(p,'01    /    COMMUNICATIONS',-.28,1.753,.15,1.004,.055,'#c4c5c0');
  label(p,'△  03',.602,1.743,.15,.328,.081,'#e5c59a');
  screen(p,m,-.249,1.368,.171,.973,.5,moduleFace);
  // Rigid socket with three blind-mate contacts and one removable cartridge.
  box(p,m.rubber,.541,1.334,.175,.443,.621,.096,.023);
  box(p,m.slate,.541,1.334,.225,.397,.558,.018,.009);
  for(let i=-1;i<=1;i++)cyl(p,m.brass,.541+i*.081,1.337,.243,.032,.025);
  const module=group(parent,1.135,1.332,3.891);module.rotation.y=-pi/2;
  box(module,m.pale,0,0,0,.339,.511,.099,.023);
  box(module,m.slate,0,.052,.056,.268,.312,.019,.009);
  label(module,'△ 03',0,.065,.068,.228,.084,'#e3e2d7');
  for(let i=-2;i<=2;i++)box(module,m.charcoal,.047*i,-.179,.058,.022,.055,.019,.006);
  screws(module,m,0,0,.05,.294,.45);
  box(p,m.titanium,0,.939,.306,1.86,.102,.693,.029);
  box(p,m.rubber,0,.993,.397,1.7,.015,.411,.006);
  for(let i=0;i<9;i++){
    box(p,m.slate,-.713+i*.138,1.002,.44,.108,.018,.126,.009);
    box(p,i===0?m.amber:m.mute,-.713+i*.138,1.012,.44,.041,.002,.004);
  }
  for(const s of [-1,1]){
    box(p,m.charcoal,.463*s,.47,.196,.884,.784,.42,.035);
    box(p,m.slate,.463*s,.49,.414,.844,.714,.051,.021);
    box(p,m.rubber,.463*s,.692,.441,.298,.071,.025,.012);
    box(p,m.nickel,.463*s,.689,.46,.214,.024,.024,.008);
  }
  screws(p,m,0,1.374,.149,1.631,.983,.009);
  return module;
}
function suitRack(root,m){
  const r=group(root,-1.367,0,4.65);r.rotation.y=pi/2;
  box(r,m.slate,0,1.083,.02,1.241,1.892,.195,.048);
  box(r,m.rubber,0,1.339,.112,1.093,1.129,.102,.048);
  for(const s of [-1,1]){
    box(r,m.titanium,s*.314,1.333,.17,.52,1.175,.065,.03);
    box(r,m.webbing,s*.314,1.395,.214,.448,.808,.064,.031);
    cyl(r,m.nickel,s*.314,1.214,.367,.215,.042,'y');
    cyl(r,m.rubber,s*.314,1.235,.367,.173,.035,'y');
    box(r,m.charcoal,s*.314,.432,.19,.589,.604,.281,.045);
    label(r,s<0?'02':'01',s*.314,1.84,.211,.17,.089);
    label(r,'E V A',s*.314,.616,.332,.265,.072,'#ababab');
    for(let i=0;i<5;i++)box(r,m.rubber,s*.314,.3+.038*i,.334,.403,.018,.02);
    pipe(r,m.rubber,.024,[[s*.48,1.69,.239],[s*.528,1.474,.271],[s*.506,1.041,.266],[s*.35,.901,.24]]);
  }
  const helmet=group(root,-1.008,1.462,4.336);helmet.rotation.y=pi/2;
  ball(helmet,m.pale,0,.009,0,.204,.234,.204);
  ball(helmet,m.window,0,.006,.075,.201,.177,.162);
  cyl(helmet,m.charcoal,0,-.165,.007,.174,.057,'y');
  cyl(helmet,m.nickel,0,-.193,.007,.176,.02,'y');
  for(const s of [-1,1])cyl(helmet,m.slate,s*.192,0,.051,.05,.029,'x');
  return helmet;
}
function portal(root,m,x,z,angle,number){
  const p=group(root,x,0,z);p.rotation.y=angle;
  frame(p,m.charcoal,0,1.05,-.1,1.22,2.09,.169,.225,.144,.005);
  for(const s of [-1,1])box(p,m.slate,s*1.134,1.115,-.043,.62,2.241,.172,.024);
  for(const s of [-1,1]){
    const side=group(p);if(s<0)side.rotation.y=pi;
    frame(side,m.titanium,0,1.05,.06,1.245,2.08,.159,.167,.039,.011);
    frame(side,m.nickel,0,1.05,.098,1.279,2.117,.17,.023,.009,.005);
    frame(side,m.rubber,0,1.05,.109,1.218,2.054,.15,.036,.014,.005);
    for(const t of [-1,1]){
      box(side,m.nickel,.746*t,1.139,.135,.032,.631,.045,.012);
      for(const y of [.297,.753,1.527,1.905]){
        cyl(side,m.slate,.717*t,y,.108,.026,.017);
        cyl(side,m.nickel,.717*t,y,.119,.013,.01,'z',6);
      }
    }
  }
  // Pocket door slides behind the side bulkhead.
  const leaf=group(root,x,0,z);leaf.rotation.y=angle;
  const sliding=group(leaf);
  box(sliding,m.pale,0,1.04,.002,1.242,2.084,.113,.054);
  for(const s of [-1,1]){
    const side=group(sliding);if(s<0)side.rotation.y=pi;
    box(side,m.slate,0,1.148,.054,1.08,1.555,.035,.017);
    box(side,m.titanium,0,1.156,.077,1.039,1.504,.024,.012);
    frame(side,m.charcoal,0,1.427,.095,.707,.259,.043,.044,.022,.008);
    box(side,m.window,0,1.427,.101,.719,.266,.026,.012);
    label(side,number,0,1.425,.118,.5,.125,'#d7d5ce');
    for(let i=0;i<3;i++)box(side,m.charcoal,-.325+i*.325,.655,.093,.271,.35,.026,.012);
    screws(side,m,0,1.15,.092,.968,1.42,.016);
  }
  fitDrive(p,sliding,m);
  return sliding;
}
// Journal stays beside the pilot, outside the E01 forward aperture.
export function journal(root,m){
  const p=group(root,-1.185,1.013,-.198);
  p.rotation.y=1.404;
  box(p,m.charcoal,0,0,-.097,1.13,.772,.213,.046);
  box(p,m.titanium,0,0,.029,1.084,.713,.062,.029);
  screws(p,m,0,0,.06,1.016,.649,.012);
  label(p,'FLIGHT LOG      /      01',-.142,.277,.061,.597,.045);
  const page=screen(p,m,0,.01,.081,.923,.403,(c,w,h)=>{
    lettering(c,'△ 03     /     RADIO TEST',48,67,32);
    line(c,47,96,w-46,96,'#6b7273');
    for(const [i,y] of [181,315].entries()){
      lettering(c,'0'+(i+1),49,y+12,42,'#d6b889');
      for(let j=0;j<211;j++){
        const t=j*.055,a=3+Math.abs(Math.sin(t*23)*Math.cos(t*12))*(Math.sin(t*2.9)>.25?32:4);
        const pulse=!i&&j>154&&j<167?47*Math.cos(t*21):0;
        line(c,168+3.6*j,y-a-pulse,168+3.6*j,y+a+pulse,'#c0c6c5',2);
      }
      line(c,49,y+65,w-51,y+65,'#41494b');
    }
    bars(c,53,398,913,21,14);
  });
  const saved=box(p,m.amber,.389,-.27,.064,.135,.011,.008);
  label(p,'ARCHIVE',.158,-.268,.065,.231,.041);
  return (show,logged)=>{page.visible=show;saved.visible=logged;};
}

export function serviceBay(root,m,split=false,fittings=null){
  const shell=group(root);
  // Aft collar to the E01 forward cabin.
  frame(shell,m.slate,0,1.085,1.781,1.52,2.188,.173,.978,.14,.01);
  frame(shell,m.nickel,0,1.085,1.929,1.558,2.203,.191,.025,.013,.005);
  box(shell,m.charcoal,0,-.069,5.095,3.066,.132,6.98);
  box(shell,m.slate,0,2.343+roofRise,5.14,3.16,.171,6.71);
  box(shell,m.slate,0,1.128+roofRise/2,8.335,3.057,2.4+roofRise,.116);
  // Keep both pressure leaves and the outside landing at their original size.
  box(shell,m.slate,0,2.345,insideZ,2.99,.28,.17,.015);
  box(shell,m.slate,lipX,2.345,airZ,.17,.28,2.8,.015);
  const aft=group(shell,0,1.154,8.25);aft.rotation.y=pi;
  box(aft,m.charcoal,0,0,0,2.59,1.996,.098,.041);
  frame(aft,m.titanium,0,0,.059,2.31,1.842,.122,.081,.028,.01);
  for(const s of [-1,1]){
    box(aft,m.slate,s*.536,.2,.06,.997,1.087,.115,.035);
    box(aft,m.titanium,s*.536,.224,.119,.953,.992,.031,.014);
    box(aft,m.rubber,s*.536,.177,.146,.831,.517,.026,.012);
    for(let j=0;j<9;j++)box(aft,m.slate,s*.536,.381-.052*j,.165,.761,.032,.04,.007);
    label(aft,s<0?'OXYGEN    /    01':'RETURN    /    02',s*.536,.562,.137,.666,.06,'#232526');
    box(aft,m.charcoal,s*.55,-.587,.102,.937,.376,.092,.029);
    for(let j=0;j<3;j++)cyl(aft,j===0?m.brass:m.nickel,s*(.276+.249*j),-.575,.168,.081,.054);
    screws(aft,m,s*.536,.224,.135,.897,.918,.012);
    pipe(aft,m.nickel,.023,[[s*1.088,-.626,.082],[s*1.088,-.495,.214],[s*1.088,.318,.217],[s*1.088,.495,.08]]);
  }
  for(let j=0;j<11;j++){
    const z=2.139+j*.58;
    box(shell,m.slate,0,.002,z,1.786,.025,.567,.009);
    for(let i=-3;i<=3;i++)box(shell,m.charcoal,i*.117,.016,z,.012,.006,.43);
    for(const s of [-1,1]){
      box(shell,m.titanium,s*.799,.017,z,.034,.01,.541);
      box(shell,m.charcoal,s*1.157,.012,z,.467,.037,.566,.01);
      if(j%2===0)box(shell,m.ivory,s*.754,.016,z,.012,.008,.132);
    }
  }
  for(const s of [-1,1]){
    const end=s<0?8.37:5.71;
    box(shell,m.slate,s*1.502,1.08+roofRise/2,(1.79+end)/2,.122,2.373+roofRise,end-1.79);
    for(let i=0;i<(s<0?8:5);i++){
      const z=2.274+i*.773;
      const rack=group(shell,s*1.447,0,z);rack.rotation.y=-s*pi/2;
      box(rack,m.charcoal,0,1.1,.031,.747,2.113,.118,.036);
      if(s===-1&&fittings?.[i]){
        // Review-only inserts use the same recess and the same wall lighting.
        const insert=fittings[i]();
        insert.position.set(0,1.28,.092);
        rack.add(insert);
        for(const y of [.431,2.009])box(rack,m.slate,0,y,.111,.693,y<1?.312:.087,.061,.016);
      }else for(let j=0;j<3;j++){
        box(rack,j===1?m.titanium:m.slate,0,.529+.621*j,.109,.693,.591,.06,.021);
        box(rack,m.rubber,0,.723+.621*j,.14,.284,.059,.019,.008);
        box(rack,m.nickel,0,.731+.621*j,.147,.194,.025,.017,.006);
      }
      box(rack,m.rubber,0,.139,.121,.697,.175,.023,.009);
      for(let j=0;j<8;j++)box(rack,m.slate,-.268+j*.076,.139,.14,.038,.11,.019);
    }
    for(let j=0;j<4;j++)cyl(shell,j===0?m.nickel:m.rubber,s*(1.29-.081*j),2.053+roofRise+.046*j,5.03,.041,6.34);
    box(shell,m.webbing,s*.83,2.198+roofRise,5.03,.371,.134,6.51,.05);
  }
  for(let j=0;j<5;j++){
    const z=2.56+j*1.259;
    box(shell,m.charcoal,0,2.187+roofRise,z,2.566,.178,.108,.026);
    box(shell,m.charcoal,0,2.196+roofRise,z+.509,1.028,.13,.233,.037);
    box(shell,m.lamp,0,2.124+roofRise,z+.509,.726,.012,.106,.005);
  }
  const module=bench(shell,m),helmet=suitRack(shell,m);
  // Keep removable objects out of the static mesh batch.
  root.attach(module);root.attach(helmet);
  const inner=portal(shell,m,0,insideZ,0,'IN  /  01');
  const outer=portal(shell,m,lipX,airZ,-pi/2,'OUT  /  02');
  root.attach(inner.parent);root.attach(outer.parent);
  const gauge=group(shell,1.237,1.31,6.027);gauge.rotation.y=-pi/2;
  box(gauge,m.charcoal,0,0,0,.352,.633,.121,.026);
  const gaugeScreen=screen(gauge,m,0,0,.073,.243,.446,(c,w,h)=>{
    lettering(c,'EVA',100,270,184);line(c,96,362,932,362,'#c7cace',13);
    for(const [i,T] of ['SUIT','SEAL','VENT','EXIT'].entries()){
      lettering(c,T,119,684+i*268,139,i===2?'#e4c89b':'#dbdedc');
      line(c,789,624+i*268,907,624+i*268,'#cdcec8',25);
    }
  });
  gaugeScreen.children.at(-1).name='pressure-glass';
  for(let k=0;k<4;k++){
    const pos=[2.45,4.73,6.29,7.74][k];
    const lamp=add(shell,new T.PointLight(k===1?0xffead4:0xe1e5e9,1.86,3.1,1.82),.08,2.01+roofRise,pos);
    lamp.name='bay-light';
  }
  // Once the inner leaf closes, the lift stop no longer shares a volume
  // with the equipment aisle. Split the long deck panels at that seal.
  const inboard=group(root);
  if(split){
    for(const o of [...shell.children]){
      if(o.isLight)continue;
      if(o.isMesh&&o.position.z>3.3&&o.position.z<5.6){
        o.geometry.computeBoundingBox();
        const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrix.clone().compose(o.position,o.quaternion,o.scale));
        if(b.min.z<insideZ&&b.max.z>insideZ){
          const far=o.clone(),d=b.max.z-b.min.z;
          const axis=Math.abs(o.rotation.x)>1?'y':'z';
          far.scale[axis]*=(b.max.z-insideZ)/d;
          far.position.z=(b.max.z+insideZ)/2;
          o.scale[axis]*=(insideZ-b.min.z)/d;
          o.position.z=(b.min.z+insideZ)/2;
          shell.add(far);
        }
      }
      if(o.position.z<insideZ-.005)inboard.add(o);
    }
    batch(inboard);
    for(const part of [module,helmet])inboard.add(part);
  }
  batch(shell);
  return {shell,inboard,inner,outer,module,helmet};
}
