import {ease,flightAt} from '../flight.mjs';

// Optional review trajectories. Each returns to the original landed camera.
export function studyAt(t,version){
  const curve=(a,b)=>ease((t-a)/(b-a));
  const during=(a,b,c,d)=>curve(a,b)*(1-curve(c,d));
  const bank=version===2||version===3;
  const arc=version===4?1-curve(3,11.9):0;
  const recovery=during(4.3,8.1,8.35,11.95);
  const brake=during(6.7,9.45,9.54,11.88);
  const load=during(1.5,4.5,11.04,11.94)*(.22+.78*curve(6.5,9.4));
  const knock=flightAt(t).impact;
  const sway=load*(.015*Math.sin(12.7*t)+.006*Math.sin(27*t))-.017*knock;
  return {
    // Pitch is in radians, translations in deck metres. Nearby objects cross
    // the lower sill much sooner than a mountain a kilometre away.
    pitch:-.013*(1-curve(0,4))+.028*during(2.3,5.8,6.1,9.46)+.048*brake-.019*during(10,10.8,11,12),
    z:version===4?-26*arc:-43*(1-curve(0,11.9)),
    x:bank?16*recovery-1.65*during(9.5,10.87,11,12):-21*arc,
    yaw:bank?-.084*recovery+.038*during(8.9,10.6,10.63,12):.205*arc,
    roll:bank?.047*recovery-.053*during(8.9,10.47,10.6,12):version===4?-.052*recovery:0,
    tilt:sway,
    heave:load*(.011*Math.cos(34*t)+.007*Math.sin(19*t))-.012*knock,
    shoulder:load*.008*Math.sin(15.3*t),
    dust:version===3?during(9.1,11.29,12,15.2):0
  };
}
