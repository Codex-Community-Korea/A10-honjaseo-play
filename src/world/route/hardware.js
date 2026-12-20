import * as T from 'three';
import {roofRise} from './layout.mjs';
import {box,cyl,frame,group,pipe,pi,paint,panel,mesh,label,ball,random} from '../parts.js';
import {batch,screws} from './surfaces.js';

// Numbers and witness marks printed on the housing. These don't light up.
function plate(root,m,x,y,z,w,code,ink=false){
  const h=w*.36;
  box(root,ink?m.pale:m.charcoal,x,y,z,w,h,.004,.002);
  const map=paint(768,276,c=>{
    c.fillStyle=ink?'#232427':'#b3b3ac';
    c.font='bold 72px Pretendard';c.fillText(code,31,93);
    for(let j=0;j<64;j++)c.fillRect(33+6*j,134,1+(j*7%5),101);
    c.font='41px Pretendard';c.fillText('LUNAR OPS',471,163);c.fillText('REV  04',471,229);
  });
  const sheet=panel(root,map,x,y,z+.0027,w,h);
  sheet.material.color.setScalar(ink?.54:.62);
}
function coupling(root,m,x,y,z,r){
  cyl(root,m.rubber,x,y,z,r,.017,'z',16);
  cyl(root,m.nickel,x,y,z+.014,.86*r,.018,'z',12);
  cyl(root,m.slate,x,y,z+.026,.76*r,.012);
  cyl(root,m.rubber,x,y,z+.035,.57*r,.01);
  for(let j=0;j<6;j++){
    const a=pi*j/3;
    cyl(root,m.brass,x+.32*r*Math.sin(a),y+.32*r*Math.cos(a),z+.042,.069*r,.003,'z',8);
  }
}
function mount(p,m,x,y,z,d){
  box(p,m.rubber,x,y,z,.112,d,.048,.012);
  box(p,m.nickel,x,y,z+.019,.079,d-.026,.036,.007);
  box(p,m.slate,x,y+.007,z+.038,.055,d*.47,.024,.006);
  for(const t of [-1,1])cyl(p,m.charcoal,x,y+t*(d/2-.031),z+.04,.009,.005,'z',6);
}

function lockerDetails(bay,m,cell,fittings){
  const rng=random(112);
  for(const s of [-1,1]){
    for(let i=0;i<(s===1?5:8);i++){
      if(s===-1&&fittings?.[i])continue;
      const u=(2.274+.773*i)*s;
      if((s===1&&i<3)||(s===-1&&(i===3||i===4)))continue;
      const target=Math.abs(u)>5.65?cell:bay;
      const side=group(target,s*1.447,0,0);side.rotation.y=-s*pi/2;
      for(let k=0;k<3;k++){
        const v=.529+.621*k;
        frame(side,m.slate,u,v,.141,.632,.534,.028,.019,.009,.002);
        screws(side,m,u,v,.152,.644,.527,.009);
        if((i+k)%3===1){
          box(side,m.charcoal,u,v-.032,.142,.537,.342,.024,.011);
          for(let j=0;j<9;j++){
            box(side,m.titanium,u,v+.095-.032*j,.164,.479,.012,.032,.004).rotation.x=-.52;
          }
          for(const dx of [-.161,.161])box(side,m.slate,u+dx,v-.037,.183,.013,.29,.01);
        }else{
          plate(side,m,u-.137,v-.127,.146,.226,'STW '+(13+i*3+k),rng()>.6);
          for(const dx of [-.215,.215])cyl(side,m.rubber,u+dx,v+.19,.146,.012,.013,'z',6);
        }
      }
      // Tied-down service bundles occupy the vertical joins between lockers.
      if(i%3===0)for(const dx of [-.025,0,.025]){
        pipe(side,dx===0?m.webbing:m.rubber,.012,[[u+.30+dx,.156,.143],[u+.32+dx,.39,.187],
          [u+.325+dx,1.768,.182],[u+.301+dx,1.941,.166]]);
        for(const y of [.43,1.32,1.885])box(side,m.nickel,u+.324+dx,y,.199,.029,.023,.008,.002);
      }
    }
  }
  // Load-bearing inner frames with separate edge seals and an overhead raceway.
  const aisle=group(bay,0,roofRise,0),vault=group(cell,0,roofRise,0);
  for(let i=0;i<5;i++){
    const z=2.56+i*1.259;
    const bay=z>5.65?vault:aisle;
    for(const s of [-1,1]){
      box(bay,m.nickel,s*.747,2.098,z,.098,.016,.128,.006);
      for(let k=0;k<2;k++)box(bay,m.slate,s*(.587+k*.082),2.07,z+.534,.027,.106,1.162,.007);
      box(bay,m.charcoal,s*.759,2.101,z+.518,.167,.078,.957,.014);
      for(let k=0;k<8;k++)box(bay,m.slate,s*.759,2.059,z+.145+.104*k,.141,.012,.03,.005);
    }
    for(let k=-4;k<=4;k++)box(bay,m.slate,k*.073,2.115,z+.509,.005,.014,.112);
  }
  for(const s of [-1,1]){
    for(let j=0;j<3;j++)pipe(aisle,j===0?m.titanium:m.charcoal,.022,[
      [s*(.15+.064*j),2.113,1.946],[s*(.133+.064*j),2.092,2.215],
      [s*(.158+.064*j),2.113,2.454],[s*(.213+.064*j),2.156,2.568]]);
  }
}

function internals(bay,m,cell){
  const p=group(bay,1.405,0,3.35);p.rotation.y=-pi/2;
  for(const s of [-1,1]){
    box(p,m.charcoal,s*.871,1.416,.154,.069,.836,.106,.018);
    for(const y of [1.133,1.642])mount(p,m,s*.866,y,.208,.165);
    box(p,m.rubber,s*.826,.943,.659,.072,.099,.056,.011);
    screws(p,m,s*.463,.496,.441,.772,.604,.011);
    box(p,m.slate,s*.453,.433,.441,.637,.242,.033,.011);
    plate(p,m,s*.45,.433,.463,.301,s===1?'FIELD TX':'OPTICAL',true);
    for(let i=0;i<6;i++){
      box(p,m.nickel,s*.859,1.928,.429,.094,.006,.015,.002).position.y-=i*.009;
    }
    cyl(p,m.slate,s*.743,1.876,.275,.029,.139,'x');
  }
  // Optical patch bay beneath the display. Looms have collars and are
  // clamped to the chassis before disappearing through the deck.
  for(let i=0;i<3;i++){
    const x=-.676+i*.157;
    coupling(p,m,x,1.051,.168,.044);
    pipe(p,i===1?m.webbing:m.rubber,.015,[[x,1.051,.212],[x+.011,1.043,.339],
      [x+.082,1.019,.38],[x+.168,1.006,.231],[x+.182,.986,.181]]);
    cyl(p,m.nickel,x,1.051,.238,.022,.038);
  }
  for(let i=0;i<3;i++)box(p,m.slate,.539,1.106+i*.156,.203,.387,.012,.033);
  plate(p,m,.523,.94,.658,.193,'RADIO 03');
  for(let i=0;i<9;i++){
    box(p,m.rubber,-.713+i*.138,.936,.656,.094,.018,.014,.004);
    cyl(p,m.nickel,-.713+i*.138,.936,.665,.004,.004,'z',6);
  }
  for(const x of [-.344,.126,.431]){
    box(p,m.charcoal,x,1.907,.412,.147,.068,.042,.009);
    screws(p,m,x,1.909,.435,.103,.036,.006);
  }
  const lock=group(cell,1.5,0,6.98);lock.rotation.y=-pi/2;
  for(const s of [-1,1]){
    for(const y of [.485,1.67]){
      box(lock,m.charcoal,s*.726,y,.144,.184,.186,.064,.016);
      box(lock,m.titanium,s*.706,y,.176,.124,.121,.045,.009);
      screws(lock,m,s*.703,y,.199,.086,.082,.009);
      cyl(lock,m.nickel,s*.768,y,.217,.029,.167,'y');
    }
    pipe(lock,m.charcoal,.024,[[s*.729,.545,.17],[s*.756,.641,.239],[s*.756,1.561,.239],[s*.729,1.63,.17]]);
    for(let k=0;k<12;k++)cyl(lock,m.slate,s*.756,.827+.041*k,.239,.027,.019,'y');
  }
  const a=group(cell,0,0,8.25);a.rotation.y=pi;
  for(const s of [-1,1]){
    for(let j=0;j<3;j++)coupling(a,m,s*(.276+.249*j),.579,.2,.082);
    pipe(a,m.webbing,.029,[[s*.276,.579,.24],[s*.274,.31,.353],[s*.616,.172,.282],[s*.774,.579,.241]]);
    plate(a,m,.556*s,.856,.115,.262,'O2  /  SUP');
  }
}
function radioDetails(field,m,x,z,comm,refined){
  const p=group(field,x,0,z);
  const front=group(p,0,1.12,.021);front.rotation.x=-.243;
  for(const s of [-1,1]){
    // Dust shield with folded cheeks, a narrow gasket and keyed attachment.
    box(front,m.slate,s*.639,.113,.374,.032,.341,.194,.01).rotation.x=.14;
    box(front,m.nickel,s*.642,.144,.471,.035,.267,.021,.006).rotation.x=.14;
    box(front,m.slate,0,.308,.356,1.38,.042,.301,.012);
    box(front,m.rubber,0,.289,.498,1.351,.021,.029,.006);
    for(const v of [-.267,.262])cyl(front,m.nickel,s*.646,v,.324,.019,.028,'z',6);
    for(let j=0;j<3;j++)box(p,m.nickel,s*.627,.361+.14*j,.218,.197,.027,.052,.007);
    mount(p,m,s*.532,.694,.264,.154);
    box(p,m.titanium,s*.721,.173,.019,.077,.084,.712,.013);
    for(const h of [-1,1]){
      cyl(p,m.rubber,s*.787,.067,h*.42,.083,.121,'y');
      cyl(p,m.nickel,s*.787,.116,h*.42,.078,.053,'y',6);
      cyl(p,m.slate,s*.787,.155,h*.42,.044,.064,'y',8);
    }
  }
  for(let j=0;j<5;j++){
    const u=-.432+j*.219;
    label(front,comm?['SET','TX','RX','HOLD','TEST'][j]:['BUS A','BUS B','ISOL','CHECK','FEED'][j],u,-.264,.352,.125,.025,'#b8b6ac');
    box(front,m.charcoal,u,-.298,.356,.14,.011,.019,.002);
  }
  plate(p,m,.25,.391,.309,.237,comm?'RX-30':'AUX-12',true);
  const side=group(p,comm?-.693:.693,0,0);side.rotation.y=comm?-pi/2:pi/2;
  box(side,m.slate,0,.494,.031,.481,.54,.134,.044);
  plate(side,m,0,.678,.1,.28,'J5   /  J6');
  for(const dx of [-.119,.119]){
    coupling(side,m,dx,.5,.1,.078);
    const loom=[[dx,.5,.146],[dx*.88,.458,.286],[dx+.035,.145,.348],[dx+.101,.056,.534],[dx+.263,.057,.75]];
    if(refined)loom.push([dx+.442,.06,.893],[dx+.61,.082,.93]);
    pipe(side,m.rubber,.041,loom);
    cyl(side,m.nickel,dx,.499,.166,.054,.056);
  }
  if(refined){
    box(side,m.charcoal,.779,.078,.948,.388,.181,.447,.04);
    box(side,m.titanium,.776,.184,.947,.31,.042,.385,.014);
    for(let j=0;j<4;j++)box(side,m.rubber,.682+.061*j,.204,.951,.026,.012,.269);
    for(const dx of [-.107,.107])cyl(side,m.nickel,.596,.081,.947+dx,.061,.101,'x');
  }
  if(comm){
    const mast=group(p,-.233,0,-.757);
    for(let k=0;k<2;k++){
      const u=.139+k*.049;
      pipe(mast,m.rubber,.019,[[u,1.23,.03],[u+.052,1.642,.018],[u,2.338,.004],[.032,2.818,.03]]);
    }
    for(let j=0;j<5;j++)box(mast,m.nickel,.147,1.472+.287*j,.032,.189,.03,.061,.01);
    box(mast,m.charcoal,0,2.735,0,.463,.346,.372,.02);
    cyl(mast,m.titanium,0,2.816,0,.204,.529,'x');
    for(const s of [-1,1])cyl(mast,m.slate,s*.283,2.816,0,.156,.063,'x',12);
    const dish=group(mast,0,2.97,0);dish.rotation.set(-1.06,.15,-.628,'YXZ');
    for(const r of [.366,.824,1.225]){
      const ring=mesh(dish,new T.TorusGeometry(r,.012,8,80),m.charcoal,0,.20*r*r-.032,0);
      ring.rotation.x=pi/2;
    }
  }
}
function facade(field,m,dark){
  const p=group(field,10,0,-51.5);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const x=s*(2.114+j*1.456);
      if(dark){
        // Alternating closed thermal shutters, instrument access and local
        // shielding stop the pressure hull reading as six identical windows.
        const covered=s===1?j!==1:j===1;
        if(covered){
          box(p,m.charcoal,x,2.601,2.637,1.079,.464,.093,.026);
          for(let k=0;k<4;k++)box(p,m.slate,x,2.441+k*.107,2.689,1.051,.091,.034,.009);
          box(p,m.titanium,x-.403,2.603,2.719,.045,.353,.038);
        }else{
          for(const k of [-1,1])box(p,m.slate,x+k*.325,2.63,2.619,.039,.463,.152);
        }
        box(p,m.slate,x,3.489,2.513,1.111,.067,.418,.021);
        for(const a of [-1,1])box(p,m.charcoal,x+a*.418,3.361,2.514,.054,.204,.269,.011);
        for(const k of [-1,1]){
          const a=x+.567*k;
          box(p,m.charcoal,a,.699,2.607,.082,.659,.37,.023);
          box(p,m.titanium,a,.695,2.797,.089,.539,.043,.015);
          for(let i=0;i<3;i++)cyl(p,m.slate,a,.565+i*.148,2.68,.079,.127,'x',10);
          for(const u of [.48,.906])cyl(p,m.charcoal,a,u,2.825,.027,.039,'z',6);
        }
        if(covered){
          box(p,m.slate,x,1.439,2.567,.789,.966,.164,.056);
          box(p,m.charcoal,x,1.458,2.644,.68,.809,.07,.036);
          plate(p,m,x,1.708,2.682,.458,j===0?'VALVE  /  A':'REG  /  02',true);
          for(const k of [-1,1]){
            coupling(p,m,x+k*.165,1.394,2.697,.106);
            pipe(p,m.rubber,.043,[[x+k*.165,1.394,2.739],[x+k*.162,1.285,2.87],[x+k*.312,.907,2.88],[x+k*.35,.725,2.681]]);
          }
        }
      }
      frame(p,m.nickel,x,2.589,2.473,1.127,.417,.046,.027,.029,.006);
      box(p,m.charcoal,x,2.912,2.575,1.263,.063,.386,.018);
      box(p,m.slate,x,2.307,2.519,1.245,.072,.233,.014);
      for(const y of [2.515,2.66])box(p,m.charcoal,x,y,2.554,1.107,.031,.133,.011).rotation.x=-.31;
      for(const k of [-1,1]){
        box(p,m.titanium,x+.577*k,2.614,2.559,.052,.611,.221,.015);
        mount(p,m,x+k*.479,1.384,2.509,.378);
      }
      for(let n=0;n<7;n++)box(p,m.nickel,x,3.93,2.324+.008*n,1.148,.034,.077,.006).position.y-=.048*n;
      box(p,m.slate,x,.229,2.413,1.227,.262,.774,.044);
      for(let k=-2;k<=2;k++)box(p,m.charcoal,x+.219*k,.226,2.796,.114,.158,.066,.012);
    }
    const x=s*5.892;
    cyl(p,m.slate,x,1.486,2.106,.259,2.338,'y');
    for(let j=0;j<5;j++)cyl(p,m.nickel,x,.467+j*.511,2.106,.275,.065,'y');
    for(let j=0;j<3;j++)pipe(p,m.charcoal,.046,[[s*4.34,4.436,j*.273],[s*5.575,4.439,j*.273],
      [s*6.25,3.962,.492+j*.273],[s*6.485,3.368,1.091+j*.273],[s*6.415,2.567,1.119+j*.273]]);
    // Pressure door fasteners, outer gasket and pair of shoe scrapers.
    for(const y of [.622,1.577,2.625])mount(p,m,s*.828,y,3.062,.289);
    box(p,m.rubber,s*.702,1.682,3.048,.031,2.285,.071,.01);
    box(p,m.charcoal,s*.419,.677,3.056,.418,.322,.038,.009);
    plate(p,m,s*.419,.677,3.082,.341,'H-01');
  }
  if(dark){
    const patch=group(p,-1.249,1.543,3.184);
    box(patch,m.slate,0,0,-.055,.321,.647,.266,.043);
    box(patch,m.rubber,0,.094,.081,.262,.362,.061,.028);
    label(patch,'CABIN',0,.196,.115,.196,.057);
    label(patch,'– –   kPa',0,.083,.115,.212,.078,'#ce9c6d');
    for(const k of [-1,1])coupling(patch,m,.067*k,-.195,.09,.046);
    for(const s of [-1,1]){
      box(p,m.charcoal,.976*s,2.389,3.057,.125,1.187,.154,.021);
      pipe(p,m.nickel,.024,[[s*.717,3.212,2.698],[s*.936,3.153,2.85],[s*.989,2.835,3.17],[s*.989,2.08,3.17],[s*.986,1.878,3.073]]);
      for(let n=0;n<4;n++)box(p,m.slate,s*.984,2.138+n*.18,3.194,.119,.041,.058,.01);
    }
    box(p,m.charcoal,0,3.18,3.369,1.427,.081,.239,.036);
    plate(p,m,.419,2.383,3.029,.358,'SEAL  /  1');
    for(let j=0;j<14;j++)box(p,m.charcoal,-.671+.1*j,3.123,3.355,.011,.046,.19);
  }
  box(p,m.slate,0,3.263,3.058,2.702,.146,1.006,.052);
  box(p,m.nickel,0,3.195,3.566,2.691,.039,.059,.014);
  for(let j=0;j<23;j++)box(p,m.charcoal,-1.039+j*.094,.382,3.083,.036,.022,.338);
  // Equipment service annex on one end breaks the repeating rib silhouette.
  const plant=group(p,5.133,4.461,.192);
  box(plant,m.charcoal,0,0,0,1.76,.866,1.976,.164);
  for(let i=0;i<3;i++){
    const x=-.61+i*.557;
    cyl(plant,m.titanium,x,.342,0,.208,2.357,'z');
    cyl(plant,m.slate,x,.342,1.18,.191,.124,'z',12);
    for(const z of [-.91,-.62,.324,.861])cyl(plant,m.charcoal,x,.342,z,.236,.081);
    pipe(plant,m.nickel,.04,[[x,.31,1.263],[x,.097,1.383],[x,-.082,1.328],[x,-.129,1.019]]);
  }
}

export function machineDetail(deck,field,m,refined,dark,fittings){
  const interior=group(deck),outside=group(field);
  const cell=group(deck);
  lockerDetails(interior,m,cell,fittings);internals(interior,m,cell);batch(cell);
  radioDetails(outside,m,-12,-37.35,true,refined);
  radioDetails(outside,m,10.5,-34,false,refined);
  facade(outside,m,dark);batch(interior);batch(outside);
  return {interior,outside};
}
