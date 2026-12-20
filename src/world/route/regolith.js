import * as T from 'three';
import {random,paint} from '../parts.js';

// Seamless height field in five spatial bands. Small raised lips around
// irregular pits catch sunlight; shadows are evaluated by the material.
export function regolith(){
  const n=1024,rand=random(7436),h=new Float32Array(n*n);
  const ease=x=>x*x*(3-2*x),mix=(a,b,u)=>a+u*(b-a);
  for(const [period,weight] of [[8,35],[32,25],[64,19],[128,17],[512,13]]){
    const grid=Float32Array.from({length:period*period},()=>rand()-.5);
    for(let y=0;y<n;y++){
      const v=y*period/n,Y=v|0,t=ease(v-Y),row=Y*period,next=(Y+1)%period*period;
      for(let x=0;x<n;x++){
        const u=x*period/n,X=u|0,s=ease(u-X),j=(X+1)%period;
        h[y*n+x]+=weight*mix(mix(grid[row+X],grid[row+j],s),mix(grid[next+X],grid[next+j],s),t);
      }
    }
  }
  for(let i=0;i<8700;i++){
    const x=n*rand(),y=n*rand(),r=.79+12*rand()**6,amplitude=19+32*rand(),aspect=rand()*.72+.81;
    for(let v=Math.floor(y-1.6*r);v<y+1.6*r;v++)for(let u=Math.floor(x-1.4*r);u<x+1.4*r;u++){
      const j=((v+n)%n)*n+(u+n)%n;
      const d=Math.sqrt((x-u)**2+(y-v)**2*aspect)/r+.002*h[j];
      if(d<1.28)h[j]+=amplitude*(d<.76?d*d-.54:.074*(1.28-d));
    }
  }
  const map=paint(n,n,c=>{
    const a=c.createImageData(n,n);
    for(let i=0;i<h.length;i++){
      const f=145+h[i]+(rand()-.5)*46;
      a.data.set([f,f,f,255],4*i);
    }
    c.putImageData(a,0,0);
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;
  return map;
}

export function breccia(){
  const geo=new T.IcosahedronGeometry(1,2),a=geo.attributes.position;
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
    const f=1+.18*Math.sin(3*x+4*z)+.104*Math.cos(7*y-2*z)+.065*Math.cos(x*23+z*8);
    a.setXYZ(i,f*x+.11*z,Math.min(.65+.19*x,y*f),z*f+.17*y);
  }
  geo.computeVertexNormals();
  return geo;
}
