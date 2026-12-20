import {makeGuard} from '../../core/equipment/hatch.js';
import {bolt} from '../../core/equipment/finish.js';
import {group,box,cyl,pi,label} from '../parts.js';
import {batch} from './surfaces.js';

// B's pocket door keeps its own coaming, clear width and travel. The sockets
// stay on the frame. The guards, manual drive and pins ride on the leaf.
export function fitDrive(frame,leaf,m){
  const finish={paint:m.titanium,bright:m.nickel,rubber:m.rubber,black:m.charcoal,chassis:m.slate};
  const drives=[];
  for(const sign of [-1,1]){
    const fixed=group(frame),panel=group(leaf);
    if(sign<0)fixed.rotation.y=panel.rotation.y=pi;
    const y=1.123,x=.468,spacing=.446;
    box(panel,m.charcoal,x,y,.108,.103,1.045,.039,.011);
    cyl(panel,m.nickel,x,y,.154,.015,1.031,'y',12);
    for(const dy of [-spacing/2,spacing/2]){
      const cover=makeGuard(finish);
      cover.position.set(x,y+dy,.154);
      panel.add(cover);
    }
    const pins=group(leaf);
    pins.rotation.y=panel.rotation.y;
    for(const dy of [-spacing,0,spacing]){
      const v=y+dy;
      box(fixed,m.charcoal,.687,v,.138,.114,.151,.05,.009);
      box(fixed,m.titanium,.686,v,.171,.086,.126,.066,.01);
      cyl(fixed,m.slate,.655,v,.166,.037,.072,'x',12);
      for(const a of [-1,1])bolt(fixed,finish,.704,v+.04*a,.205,.007);
      box(panel,m.slate,x,v,.144,.133,.124,.103,.011);
      box(panel,m.titanium,x+.081,v,.159,.111,.069,.065,.008);
      cyl(panel,m.nickel,x+.124,v,.166,.031,.025,'x',12);
      cyl(panel,m.nickel,x,v,.205,.048,.018,'z',16);
      cyl(panel,m.charcoal,x,v,.216,.033,.012,'z',12);
      box(panel,m.brass,x+.009,v,.227,.054,.021,.011,.003);
      bolt(panel,finish,x,v,.234,.01);
      cyl(pins,m.nickel,x+.151,v,.166,.019,.132,'x',14);
      if(dy)cyl(panel,m.titanium,x,v+Math.sign(dy)*.068,.154,.024,.019,'y',10);
    }
    box(panel,m.rubber,0,y,.099,.63,.23,.025,.012);
    box(panel,m.slate,0,y,.124,.606,.213,.039,.018);
    cyl(panel,m.nickel,.356,y,.157,.03,.108,'x',14);
    cyl(panel,m.charcoal,.066,y,.149,.089,.037);
    cyl(panel,m.titanium,.066,y,.177,.071,.035);
    label(panel,'PRESSURE    /    SEAL',-.141,y+.071,.146,.226,.024,'#c1c1ba');
    for(const a of [-1,1])for(const b of [-1,1])bolt(panel,finish,a*.274,y+.079*b,.146,.007);
    const handle=group(leaf,.066*sign,y,.207*sign);
    handle.rotation.y=panel.rotation.y;
    cyl(handle,m.nickel,0,0,0,.049,.027);
    box(handle,m.titanium,-.135,0,.022,.309,.05,.04,.009);
    box(handle,m.brass,-.234,0,.026,.161,.064,.046,.012);
    box(handle,m.rubber,-.234,0,.051,.116,.036,.009,.004);
    for(let j=-4;j<=4;j++)box(handle,m.slate,-.234+.011*j,0,.057,.004,.032,.004);
    bolt(handle,finish,0,0,.042,.015);
    batch(pins);batch(handle);
    // Keep animated groups out of the static merge until both faces are ready.
    pins.removeFromParent();handle.removeFromParent();
    drives.push({pins,handle,sign});
  }
  batch(leaf);
  for(const {pins,handle} of drives)leaf.add(pins,handle);
  leaf.userData.release=fraction=>{
    for(const {handle,pins,sign} of drives){
      handle.rotation.z=-fraction*1.21;
      pins.position.x=-sign*.085*fraction;
    }
  };
}
