// SECOND MAN 03. Metres in the opening's local frame: nose +X, exhaust −X.
// Keep this file independent of DOM and Three.js for the opening renderer.
const TAU = Math.PI * 2;
const {sin, cos} = Math;
const thrustFace = -13.708;
const ringOffset = 2.18 / Math.SQRT2;
export const nozzles = [
  [0, 0, 1.26, 2.292],
  ...[[1,1], [-1,1], [-1,-1], [1,-1]].map(([y,z]) => [y*ringOffset,z*ringOffset,.725,1.59])
].map(([y,z,radius,reach],i) => ({
  name: i ? 'aux'+i : 'main',
  position: [thrustFace-reach, y, z], radius, reach
}));

function polar(x,r,a,y=0,z=0) {
  return [x,y+r*sin(a),z+r*cos(a)];
}
function panel(x,a,r,height,width) {
  return {position:polar(x,r,a), normal:polar(0,1,a), angle:a, radius:r, height, arcWidth:width};
}
export const shipSpec = {
  nose: [15.805,0,0],
  barrelRadius: 3.2,
  window: panel(10.83,.10,3.226,.92,3.24),
  hatch: panel(4.24,.12,3.239,1.95,1.4),
  exhaust: [-1,0,0],
  nozzles
};

const vadd = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const scale3 = ([x,y,z],s) => [x*s,y*s,z*s];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const unit = v => scale3(v,1/(Math.hypot(...v)||1));

// Same vertex layout as D: xyz, unit normal, material. Suppress collapsed
// triangles at the axis of revolution and orient pipes for back-face culling.
export function buildHull() {
  const data = [];
  function tri(a,b,c,m,A,B,C) {
    const u = vadd(b,scale3(a,-1)), v = vadd(c,scale3(a,-1));
    const [x,y,z] = cross(u,v);
    const dot = x*A[0]+y*A[1]+z*A[2];
    if (Math.abs(dot)<1e-12) return;
    if (dot>0) data.push(...a,...A,m,...b,...B,m,...c,...C,m);
    else data.push(...a,...A,m,...c,...C,m,...b,...B,m);
  }
  function quad(a,b,c,d,m,A,B=A,C=A,D=A) {
    tri(a,b,c,m,A,B,C);
    tri(a,c,d,m,A,C,D);
  }
  const axial=[1,0,0],radial=a=>[0,sin(a),cos(a)],tang=a=>[0,cos(a),-sin(a)];
  function shell(profile,m=1,n=72,y=0,z=0){
    for(let i=0;i<profile.length-1;i++){
      const [x,r]=profile[i],[X,R]=profile[i+1];
      for(let j=0;j<n;j++){
        const a=j*TAU/n,b=(j+1)*TAU/n;
        const normal=t=>unit([r-R,(X-x)*sin(t),(X-x)*cos(t)]);
        quad(polar(x,r,a,y,z),polar(X,R,a,y,z),polar(X,R,b,y,z),polar(x,r,b,y,z),m,normal(a),normal(a),normal(b),normal(b))
      }
    }
  }
  function ring(x,width,r,m=2,n=64,y=0,z=0){
    const h=width/2,b=Math.min(h*.42,r*.045,.038);
    shell([[x-h,r*.90],[x-h,r-b],[x-h+b,r],[x+h-b,r],[x+h,r-b],[x+h,r*.90]],m,n,y,z)
  }
  function box(center,vectors,m){
    const [i,j,k]=vectors;
    for(const [x,y,z] of [[i,j,k],[j,k,i],[k,i,j]])for(const d of [-1,1]){
      const o=vadd(center,scale3(z,d)),a=vadd(o,x),b=vadd(o,scale3(x,-1));
      quad(vadd(a,y),vadd(b,y),vadd(b,scale3(y,-1)),vadd(a,scale3(y,-1)),m,unit(scale3(z,d)))
    }
  }
  function plate(x,a,r,len,width,h,m=1){
    box(polar(x,r,a),[scale3(axial,len/2),scale3(tang(a),width/2),scale3(radial(a),h/2)],m)
  }
  function pipe(p,q,r,m,n=8){
    const axis=unit(vadd(q,scale3(p,-1))),v=unit(cross(axis,Math.abs(axis[0])>.9?[0,1,0]:axial)),w=cross(axis,v);
    for(let i=0;i<n;i++){
      const normal=a=>vadd(scale3(v,cos(a*TAU/n)),scale3(w,sin(a*TAU/n))),a=normal(i),b=normal(i+1);
      const add=(point,dir)=>vadd(point,scale3(dir,r));
      quad(add(p,a),add(q,a),add(q,b),add(p,b),m,a,a,b,b)
    }
  }
  // Pressure shell, black equipment bays, service rings, antenna collar and nose.
  shell([[-13.55,0],[-13.55,2.63],[-13,3.12],[-12.6,3.28],[-11.32,3.28],[-11.25,3.20],[7.3,3.2],[7.4,3.08],[9.92,3.08],[10,3.17],[11.63,3.17],[12.2,3.03],[14.8,1.73],[15.2,1.42],[15.5,1.05],[15.5,0]],1,96);

  shell([[7.31,3.105], [9.92,3.105]],3,96);
  shell([[-12.76,3.3], [-11.16,3.3]],3,96);
  shell([[-13.71,0], [-13.71,2.87], [-13.66,2.98], [-13.52,3.17], [-12.70,3.35]],2,96);
  for(const [x,w,r,m] of [[-13.53,.10,3.19,4], [-12.71,.15,3.39,2], [-11.2,.23,3.35,4], [-10.97,.05,3.28,3], [-3.4,.045,3.211,2], [7.22,.24,3.25,4], [7.50,.09,3.17,2], [9.8,.09,3.15,2], [10,.12,3.22,4], [11.63,.052,3.192,2], [14.85,.082,1.77,2], [15.52,.13,1.13,3], [15.67,.15,1.01,2]])ring(x,w,r,m,96);
  shell([[15.53,1.01], [15.69,.94], [15.76,.85], [15.80,.3], [15.805,0]],4,96);
  // Rounded curved cover or reveal. Units are metres along the cylinder.
  function patch(x,a,r,l,w,b,m){
    function p(v,f){
      const edge=Math.max(0,Math.abs(v)+b-w/2);
      const bevel=b-Math.sqrt(Math.max(0,b*b-edge*edge));
      return polar(x+f*(l/2-bevel),r,a+v/r);
    }
    const n=Math.ceil(w*12)+12;
    for(let i=0;i<n;i++){
      const v=-.5*w*cos(i*Math.PI/n),t=-.5*w*cos((i+1)*Math.PI/n);
      const u=radial(a+v/r),q=radial(a+t/r);
      quad(p(v,-1),p(v,1),p(t,1),p(t,-1),m,u,u,q,q);
    }
  }
  for(let i=0;i<16;i++){
    const a=i*TAU/16;
    patch(-11.93,a,3.315,1.19,1.14,.09,2);
    patch(8.65,a,3.121,1.98,1.15,.08,2);
    if(i%4!==0){patch(8.65,a,3.137,1.83,1.03,.08,4);patch(8.65,a,3.142,1.76,.95,.07,2)}
    else {
      patch(8.65,a,3.16,1.48,1.08,.17,3);
      for(const x of [8.3,9.0]){
        pipe(polar(x,3.12,a),polar(x,3.31,a),.205,2,24);
        pipe(polar(x,3.295,a),polar(x,3.325,a),.199,4,24);
        pipe(polar(x,3.16,a),polar(x,3.326,a),.174,3,24);
      }
    }
  }
  for(let i=0;i<4;i++){
    const a=i*TAU/4-.68;
    patch(-1.96,a,3.207,17.65,.12,.05,3);
    patch(-1.96,a,3.213,17.58,.062,.03,2);
    patch(-7.19,a-.14,3.204,7.46,.65,.19,3);
    patch(-7.19,a-.14,3.217,7.36,.58,.17,1);
    for(const x of [-10.54,-3.85])plate(x,a-.14,3.231,.12,.38,.04,2);
  }

  // One horizontal pane when upright. Width follows the surface, not the chord.
  const {window:glass,hatch}=shipSpec;
  for(const [r,l,w,b,m] of [[3.181,1.46,3.92,.29,2], [3.198,1.37,3.81,.27,4], [3.21,1.30,3.73,.26,3], [3.216,1.09,3.46,.20,2], [3.221,1.04,3.39,.18,3], [glass.radius,glass.height,glass.arcWidth,.15,5]]){
    patch(glass.position[0],glass.angle,r,l,w,b,m);
  }
  for(const [r,l,w,b,m] of [[3.207,2.26,1.72,.35,3], [3.215,2.19,1.65,.32,4], [3.229,2.04,1.49,.28,2], [hatch.radius,hatch.height,hatch.arcWidth,.25,1]]){
    patch(hatch.position[0],hatch.angle,r,l,w,b,m);
  }
  for(const x of [3.6,4.88])plate(x,.355,3.255,.25,.13,.071,2);
  patch(4.24,-.02,3.253,.45,.19,.06,3);
  pipe(polar(4.06,3.29,-.02),polar(4.42,3.29,-.02),.03,4);
  for(const x of [3.61,4.86])pipe(polar(x,3.225,-.21),polar(x,3.35,-.21),.04,2);
  pipe(polar(3.61,3.35,-.21),polar(4.86,3.35,-.21),.04,4);
  // Recessed heat shield and fasteners at the edge of the thrust frame.
  shell([[-13.772,2.818], [-13.772,2.963], [-13.695,2.97]],2,128);
  shell([[-13.779,2.928], [-13.779,2.958], [-13.76,2.96]],4,128);
  for(let i=0;i<32;i++){
    const a=TAU*(i+.25)/32;
    const [,y,z]=polar(0,2.885,a);
    shell([[-13.793,0], [-13.793,.032], [-13.77,.043], [-13.7,.047]],4,8,y,z)
  }

  // Centre bell and four recessed auxiliaries.
  for(const {position:[,y,z],radius:R,reach} of nozzles){
    const X=t=>thrustFace-t*reach, bell=(p,m)=>shell(p.map(([t,r])=>[X(t),R*r]),m,64,y,z);
    function band(t,w,r,m){ring(X(t),w*reach,R*r,m,64,y,z)}
    bell([[.115,0], [.115,.54], [.065,.67], [0,.725]],3);
    band(.025,.038,.824,4);band(.045,.068,.73,2);band(.121,.046,.56,4);
    bell([[1,1], [.93,.986], [.8,.939], [.68,.87], [.54,.76], [.44,.64], [.365,.5], [.32,.41], [.28,.356], [.21,.33], [.09,.4]],8);
    bell([[.11,0], [.12,.31], [.25,.297], [.31,.36], [.36,.45], [.44,.59], [.54,.715], [.68,.83], [.80,.90], [.93,.946], [1,.965], [1,1]],6);
    for(const [t,r] of [[.99,1.014], [.934,1.001], [.786,.946], [.54,.77], [.325,.43], [.228,.359]]){
        const rim=t===.99;
        band(t,rim ? .020 : .017,r,rim ? 9 : 4);
    }
    band(.221,.012,.305,2);band(.34,.011,.399,8);
    for(let j=0;j<8;j++){
      const a=j*TAU/8;
      pipe(polar(X(.09),.65*R,a,y,z),polar(X(.36),.47*R,a,y,z),.035*R,2);
    }
  }
  return new Float32Array(data);
}
