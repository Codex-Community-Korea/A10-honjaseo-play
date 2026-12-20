import * as T from 'three';

// Reuse the world's ground and regolith. The comparison mesh has a quieter
// horizon and a few closer crater lips, photographed under one low sun.
export function lunarRelief(scene) {
  let surface;
  scene.traverse(o => {
    const g=o.geometry;
    if (g?.type==='PlaneGeometry' && g.attributes.color && g.attributes.position.count>50000 &&
        o.material?.vertexColors) surface=o;
  });
  if (!surface) return () => {};
  const original=surface.geometry;
  const {widthSegments:nx, heightSegments:nz}=original.parameters;
  if ((nx+1)*(nz+1)!==original.attributes.position.count) return () => {};
  const geo=original.clone();
  const {position:p,color}=geo.attributes;
  const lobes=[[-27,-153,17],[52,-183,26],[9,-114,5],[-3,-187,9],[-66,-100,9],[15,-78,4]];
  const smooth=T.MathUtils.smoothstep;
  const raw=original.attributes.position, stride=nx+1;
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i);
    // The rows spread farther apart towards the horizon. Filter sub-grid
    // bumps there before calculating normals to avoid glints on single facets.
    let y=raw.getY(i);
    if(i>stride && i<p.count-stride && i%stride!==0 && i%stride!==nx) {
      const mean=(raw.getY(i-stride)+raw.getY(i+stride)+raw.getY(i-1)+raw.getY(i+1))*.25;
      y+=(mean-y)*smooth(-z,49,172)*.74;
    }
    y*=1-.78*smooth(-z,330,900);
    for(const [cx,cz,r] of lobes) {
      const u=(x-cx)/r,v=(z-cz)/r;
      const d=u*u+v*v;
      if (d>2.65) continue;
      const radial=Math.sqrt(d);
      const rim=.047*(1+.13*Math.sin(.48*x)*Math.sin(.31*z));
      y+=r*(rim*(1-smooth(Math.abs(1-radial),0,.57))-.125*(1-smooth(radial,.14,1.11)));
    }
    p.setY(i,y);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const n=geo.attributes.normal;
  // Parallel sweeps from the sun. One shadow horizon per strip, computed
  // once, not per animation frame. The small slope bias prevents self-shadow.
  for (let j=0;j<=nz;j++) {
    let horizon=-Infinity;
    for (let i=nx;i>=0;i--) {
      const k=j*(nx+1)+i, x=p.getX(k), y=p.getY(k), z=p.getZ(k);
      const h=y-.155*x;
      const light=smooth(h-horizon,-.32,.01);
      horizon=Math.max(horizon,h);
      const sun=Math.max(0,n.getX(k)+.155*n.getY(k));
      const incidence=.011+light*(.013+1.8*sun);
      const mottling=.92+.08*Math.sin(8.9*x+5.2*z)*Math.sin(14.7*z)+.025*Math.cos(.07*x+.43*z);
      const shade=incidence*mottling;
      color.setXYZ(k,shade,shade*.989,shade*.966);
    }
  }
  const material=surface.material;
  // Hide only the original paired batches of stones and their flat shadows.
  const oldStones=surface.parent.children.filter(o=>o.isInstancedMesh &&
    ['DodecahedronGeometry','CircleGeometry'].includes(o.geometry.type) && o.visible);
  let survey;
  return enabled=>{
    const detailed=enabled==='survey';
    if(detailed && !survey) survey=surveyGround(surface);
    surface.geometry=detailed ? survey.geometry : enabled ? geo : original;
    surface.material=detailed ? survey.material : material;
    if(survey) {
      survey.stones.visible=detailed;
      for(const obj of oldStones) obj.visible=!detailed;
    }
  };
}

// A low sun and a shallow foreground bowl, as in the Apollo 11 window
// panorama (https://apod.nasa.gov/apod/ap141220.html). Broken rims and
// clustered fragments follow https://science.nasa.gov/moon/lunar-craters/.
// The survey is a separate bake. No photographs or repeating decal tiles.
const smooth=T.MathUtils.smoothstep;
const gradient=.155;
function hash(i,j) {
  let h=Math.imul(i,1580030173)^Math.imul(j,1971536491);
  h=Math.imul(h^(h>>>16),2246822519);
  return ((h^(h>>>13))>>>0)/4294967296;
}
function relief(x,z) {
  const i=Math.floor(x),j=Math.floor(z);
  const u=smooth(x-i,0,1),v=smooth(z-j,0,1);
  const a=hash(i,j)*(1-u)+hash(i+1,j)*u;
  const b=hash(i,j+1)*(1-u)+hash(i+1,j+1)*u;
  return a+(b-a)*v-.5;
}

// Metres. Worn, overlapping basins with individual rim heights and ages.
const basins=[
  [-8,-26,5.8,.11],[15,-33,3,.19],[-24,-57,9,.12],[1,-73,3.6,.22],
  [33,-86,17,.14],[-6,-118,23,.19],[-27,-108,4.8,.21],
  [-78,-158,34,.13],[36,-174,12,.12],[65,-245,48,.15],
  [-20,-317,56,.17],[-80,-286,21,.08],[-163,-476,95,.12],[122,-604,136,.125]
];

function shape(x,z) {
  const distance=-z;
  // Keep the established contact plane at the antenna and the habitat.
  const pad=Math.max(1-smooth(Math.hypot(x+12,z+38),2,8),
    1-smooth(Math.hypot(x-10,z+51),6,12),1-smooth(Math.hypot(x-25,z+61),7,14));
  const far=smooth(distance,50,290);
  let h=(.16+far)*(.65*relief(.078*x,.095*z)+3.9*relief(.018*x,.023*z));
  const warp=relief(.033*x,.034*z)+.45*relief(.085*x,.065*z);
  for(let i=0;i<basins.length;i++) {
    const [cx,cz,r,depth]=basins[i];
    const v=(z-cz)/r;
    if(Math.abs(v)>1.55 || Math.abs(x-cx)>1.55*r) continue;
    const u=(x-cx)/r;
    const d=Math.sqrt(u*u+v*v)*(1+.14*warp+.058*relief(7*u,7*v));
    const lip=1-smooth(Math.abs(d-1),0,.44+.22*warp);
    h+=r*depth*(lip*(.26+.28*warp+.12*relief(12*u,12*v))-(1-smooth(d,.17,1.13)));
  }
  // Keep a single jagged skyline, avoiding a ring of identical peaks.
  h+=smooth(distance,360,890)*(9+37*relief(x/205,z/149)+18*relief((x-z)/97,z/73)
    +7*relief(x/34,z/52)+3.5*relief(x/18,z/17));
  return .09+h*(1-pad);
}

function surveyGround(surface) {
  const geometry=surface.geometry.clone();
  const {position:p,uv}=geometry.attributes;
  const {widthSegments:nx,heightSegments:nz}=geometry.parameters;
  const step=3, w=nx*step+1,h=nz*step+1,stride=nx+1;
  const heights=new Float32Array(w*h),albedo=new Float32Array(w*h);
  const pixels=new Uint8Array(w*h*4);
  const rowWidth=new Float32Array(h);
  // Bake in the expanding strip coordinates of the mesh. A texel subtends
  // roughly the same horizontal angle at the foothills and at the horizon.
  for(let k=0;k<p.count;k++) {
    p.setY(k,shape(p.getX(k),p.getZ(k)));
    uv.setXY(k,((k%stride)*step+.5)/w,(Math.floor(k/stride)*step+.5)/h);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  for(let j=0;j<h;j++) {
    const row=Math.min(nz-1,Math.floor(j/step)),v=j/step-row;
    const a=row*stride,b=a+stride;
    const dx=rowWidth[j]=((p.getX(a+nx)-p.getX(a))*(1-v)+(p.getX(b+nx)-p.getX(b))*v)/(w-1);
    for(let i=0;i<w;i++) {
      const k=j*w+i;
      const col=Math.min(nx-1,Math.floor(i/step)),u=i/step-col;
      const y=(p.getY(a+col)*(1-u)+p.getY(a+col+1)*u)*(1-v)+
              (p.getY(b+col)*(1-u)+p.getY(b+col+1)*u)*v;
      // World-anchored clumps and fractured ejecta on three scales. The
      // sample footprint follows the grid spacing to suppress aliasing.
      const fine=relief((i+.42*j)/2.7,(1.44*j-.31*i)/2.7);
      const clast=relief((i-.63*j)/9,(1.84*j+.31*i)/9);
      const drift=relief(i/47,j/22);
      const grains=hash(i,j);
      const rough=.8+drift;
      heights[k]=y+dx*(.24*fine+.51*clast+.18*grains*grains)*rough;
      albedo[k]=.93+.23*drift+.13*clast+.14*(grains-.5);
    }
  }
  // A taller fragment occludes the same light field as a ridge. Bake
  // their silhouettes into the sun sweep so shadows follow the ground.
  const blockers=heights.slice();
  const stones=rockField(p,stride,nz,heights,blockers,w,step,rowWidth);
  surface.add(stones);
  for(let j=0;j<h;j++) {
    let horizon=-Infinity;
    const dx=rowWidth[j];
    for(let i=w-1;i>=0;i--) {
      const k=j*w+i;
      horizon-=dx*gradient;
      const light=smooth((heights[k]-horizon)/dx,-.067,.067);
      horizon=Math.max(horizon,blockers[k]);
      const slope=(heights[k+(i<w-1?1:0)]-heights[k-(i?1:0)])/(2*dx);
      const incidence=Math.max(0,gradient-slope)/Math.sqrt(1+slope*slope);
      const lum=(.006+light*(.009+incidence*1.12))*albedo[k];
      const value=Math.min(255,Math.round(lum*255));
      pixels[k*4]=value;
      pixels[k*4+1]=value;
      pixels[k*4+2]=Math.round(value*.978);
      pixels[k*4+3]=255;
    }
  }
  const map=new T.DataTexture(pixels,w,h);
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.anisotropy=8;
  map.needsUpdate=true;
  return {geometry,material:new T.MeshBasicMaterial({map}),stones};
}

function rockField(p,stride,nz,heights,blockers,w,step,widths) {
  let seed=271914;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const vertices=[],colors=[],normal=new T.Vector3(),edge=new T.Vector3();
  function face(a,b,c,albedo) {
    normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize();
    // Each shard has a broken, sun-facing plane and a buried foot.
    const shade=.008+albedo*Math.max(0,normal.x+normal.y*gradient);
    for(const v of [a,b,c]) {
      vertices.push(v.x,v.y,v.z);
      colors.push(shade,shade*.99,shade*.96);
    }
  }
  for(let group=0;group<780;group++) {
    const row=Math.floor((.29+random()*.61)*nz);
    const col=.09+random()*.82;
    const size=.4+random()**3*3.9;
    const count=1+Math.floor(random()**3*9);
    for(let n=0;n<count;n++) {
      const j=Math.min(nz-1,Math.max(0,row+Math.round(n*(random()-.5))));
      const i=Math.round(col*(w-1)+n*9*(random()-.5));
      if(i<2 || i>w-3) continue;
      const k=j*step*w+i,dx=widths[j*step],z=p.getZ(j*stride);
      const x=p.getX(j*stride)+dx*i;
      const r=Math.min(dx*size*(n===0?1:.15+.45*random()),.85);
      const y=heights[k],rise=r*(.42+.68*random());
      if(Math.abs(x-10)<6 && Math.abs(z+51)<4) continue;
      const dz=Math.abs(p.getZ((j+1)*stride)-z)/step;
      if(!(dz>0 && dx>0)) continue;
      const shadow=heights[k]+rise;
      for(let b=-Math.ceil(r/dz);b<=Math.ceil(r/dz);b++) {
        for(let a=-Math.floor(r/dx);a<=Math.floor(r/dx);a++) {
          const d=(a*a*dx*dx+b*b*dz*dz)/(r*r);
          if(d>1) continue;
          const id=k+a+b*w;
          blockers[id]=Math.max(blockers[id],shadow-rise*.55*d);
        }
      }
      const top=new T.Vector3(x+r*(random()-.5),y+rise,z+r*(random()-.5));
      const sides=4+Math.floor(random()*3),base=[],lip=[];
      const rotation=6.28*random(),tint=.33+random()*.48;
      for(let l=0;l<sides;l++) {
        const angle=rotation+(l+.31*random())*2*Math.PI/sides;
        const u=r*Math.cos(angle),v=r*Math.sin(angle);
        base.push(new T.Vector3(x+u,y-r*.47,z+v));
        lip.push(new T.Vector3(x+u*(.52+.47*random()),y+rise*(.24+.67*random()),z+v*.76));
      }
      for(let l=0;l<sides;l++) {
        const next=(l+1)%sides;
        face(top,lip[next],lip[l],tint);
        face(lip[l],lip[next],base[l],tint);
        face(base[l],lip[next],base[next],tint);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true}));
}
