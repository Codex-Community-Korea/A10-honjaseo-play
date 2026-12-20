import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DataTexture, Float32BufferAttribute,
  Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3
} from 'three';

// All dimensions in metres. The array bearing is concentric with local Y.
// Rotating a bearing changes the incidence angle without moving the hull mounts.
export const solarLayouts = {
  A: {stations:[-3.4], sections:2, width:4.36, length:2.24},
  B: {stations:[-3.4], sections:3, width:3.20, length:2.36},
  C: {stations:[-7.1,1.84], sections:2, width:2.46, length:2.04}
};
// User-selected flight configuration. The pitch matches the approved review
// pose. A scene may choose another incidence angle for its own sunlight.
export const flightSolar = Object.freeze({panels:'B',panelPitch:-.5736653039028055});
const first = 4.68, gap = .08;
export function solarSpan(id) {
  const {sections,length} = solarLayouts[id];
  return 2*(first+sections*length+(sections-1)*gap);
}

// Dark cells with clipped corners, narrow conductors and two segmented busbars.
// Generated once per assembly and shared by all six leaves. No image downloads.
function cells(width,length) {
  const cols = 3*Math.round(width/.39), rows = 2*Math.round(length/.22);
  const w = cols*24, h = rows*20;
  const pixels = new Uint8Array(w*h*4);
  for(let y=0; y<h; y++) for(let x=0; x<w; x++) {
    const u=x%24, v=y%20, k=4*(y*w+x);
    const i=(x/24)|0, j=(y/20)|0;
    const d=(i*37+j*17+i*j*7)%11;
    const bus = x%(w/3)<3;
    const tab = y%(h/2)<2 && u>8 && u<16;
    const gap = !u || !v || Math.min(u,24-u)+Math.min(v,20-v)<4;
    const finger = u===6 || u===18;
    const value = d+(finger?13:0)+(v%4===1?3:0);
    const r=bus||tab ? 149 : gap ? 64 : 11+value;
    const g=bus||tab ? 93  : gap ? 65 : 20+value;
    const b=bus||tab ? 54  : gap ? 71 : 45+value*1.25;
    pixels[k]=r; pixels[k+1]=g; pixels[k+2]=b; pixels[k+3]=255;
  }
  const texture = new DataTexture(pixels,w,h);
  texture.colorSpace=SRGBColorSpace;
  texture.generateMipmaps=true;
  texture.minFilter=LinearMipmapLinearFilter;
  texture.magFilter=LinearFilter;
  texture.anisotropy=4;
  texture.needsUpdate=true;
  return texture;
}

// One draw per finish and pivot. No separate draw calls for individual cells,
// fasteners, or hinge pins.
function batch() {
  const positions=[], normals=[], colors=[], uv=[], indices=[];
  function add(shape,color) {
    const offset=positions.length/3;
    const {position,normal,uv:tex}=shape.attributes;
    const c=new Color(color);
    for(let i=0;i<position.count;i++) {
      positions.push(position.getX(i),position.getY(i),position.getZ(i));
      normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      colors.push(c.r,c.g,c.b);
      uv.push(tex.getX(i),tex.getY(i));
    }
    for(const i of shape.index.array)indices.push(offset+i);
    shape.dispose();
  }
  function box(x,y,z,w,h,t,color) {
    add(new BoxGeometry(w,h,t).translate(x,y,z),color);
  }
  function rod(start,end,r,color) {
    const a=new Vector3(...start), b=new Vector3(...end);
    const direction=b.clone().sub(a);
    const q=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),direction.clone().normalize());
    const centre=a.lerp(b,.5);
    add(new CylinderGeometry(r,r,direction.length(),r>.15?24:10)
      .applyQuaternion(q).translate(centre.x,centre.y,centre.z),color);
  }
  function mesh(material,name) {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new Float32BufferAttribute(normals,3));
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    const m=new Mesh(g,material);
    m.name=name;
    m.castShadow=m.receiveShadow=true;
    return m;
  }
  return {add,box,rod,mesh};
}

const alloy=0xa5a6a4, graphite=0x323941, edge=0x797e82, brass=0xb5854d;
function bearing(base,x,s) {
  base.box(x,s*3.245,0,1.52,.22,1.16,graphite);
  base.box(x,s*3.37,0,1.20,.08,1.02,edge);
  for(const i of [-1,1])for(const j of [-1,1])
    base.rod([x+i*.49,s*3.37,j*.38],[x+i*.49,s*3.45,j*.38],.052,alloy);
  for(const [a,b,r,c] of [[3.4,3.54,.48,alloy],[3.54,3.81,.411,graphite],
    [3.61,3.66,.43,brass],[3.80,3.89,.38,edge],[3.88,4.02,.255,alloy]])
    base.rod([x,s*a,0],[x,s*b,0],r,c);
}

function wing(frame,glass,s,{sections,width:w,length:l}) {
  // Bifurcated yoke with a small return line on its underside.
  const share=w*.32;
  frame.rod([0,s*3.97,0],[0,s*4.18,0],.225,graphite);
  frame.rod([0,s*4.03,0],[0,s*4.10,0],.242,alloy);
  for(const i of [-1,1]) {
    frame.rod([i*.11,s*4.10,0],[i*share,s*first,0],.067,edge);
    frame.rod([i*.11,s*4.10,-.09],[i*share,s*first,-.065],.021,brass);
    frame.box(i*share,s*(first-.04),0,.21,.16,.15,graphite);
  }
  for(let n=0;n<sections;n++) {
    const y0=first+n*(l+gap), y=s*(y0+l*.5);
    // Recessed laminate, perimeter rails and exposed rear stiffeners.
    frame.box(0,y,0,w-.068,l-.068,.076,graphite);
    for(const i of [-1,1]) {
      frame.box(i*(w*.5-.021),y,0,.042,l,.122,edge);
      frame.box(0,y+i*(l*.5-.023),0,w-.084,.046,.122,alloy);
      frame.box(i*w/6,y,-.055,.041,l-.092,.046,edge);
      frame.box(i*w/6,y,-.082,.014,l-.092,.014,brass);
      if(n) {
        const c=i*share, joint=s*(y0-gap*.5);
        frame.box(c,joint,-.014,.21,.22,.11,graphite);
        frame.rod([c-.145,joint,.039],[c+.145,joint,.039],.049,alloy);
        frame.rod([c-.053,joint,.039],[c+.053,joint,.039],.052,brass);
      }
    }
    frame.box(.06,y,-.07,.34,.22,.072,edge);
    frame.rod([.06,y,-.107],[w/6,y,-.084],.018,graphite);
    // Small slope differences across the cover glass break up the solar glint.
    const pane=new PlaneGeometry(w-.12,l-.128,6,4);
    const normal=pane.attributes.normal;
    for(let j=0;j<normal.count;j++) {
      const nx=.006*Math.sin(n*2+j*.7), ny=.004*Math.cos(s*n+j*2);
      normal.setXYZ(j,nx,ny,Math.sqrt(1-nx*nx-ny*ny));
    }
    glass.add(pane.translate(0,y,.041),0xffffff);
  }
}

export function createSolarArrays(id=flightSolar.panels,pitch=flightSolar.panelPitch) {
  const layout=solarLayouts[id];
  if(!layout)throw new RangeError('Unknown solar layout '+id);
  const root=new Group();
  root.name='solar';
  root.userData.layout=id;
  root.userData.span=solarSpan(id);
  const metal=new MeshStandardMaterial({
    name:'solar-frame',vertexColors:true,metalness:.63,roughness:.36
  });
  const map=cells(layout.width,layout.length);
  const cover=new MeshPhysicalMaterial({
    name:'solar-glass',map,metalness:.12,roughness:.31,ior:1.48,
    clearcoat:.46,clearcoatRoughness:.19
  });
  const base=batch(), frame=batch(), glass=batch();
  for(const side of [-1,1]) {
    wing(frame,glass,side,layout);
    for(const x of layout.stations)bearing(base,x,side);
  }
  const support=base.mesh(metal,'solar-mounts');
  const rails=frame.mesh(metal,'solar-rails'), cellsMesh=glass.mesh(cover,'solar-cells');
  root.add(support);
  const pivots=layout.stations.map((x,i)=>{
    const pivot=new Group();
    pivot.name='solar-axis-'+i;
    pivot.position.x=x;
    pivot.add(i?rails.clone():rails,i?cellsMesh.clone():cellsMesh);
    root.add(pivot);
    return pivot;
  });
  root.setPitch=radians=>{for(const pivot of pivots)pivot.rotation.y=radians};
  root.setPitch(pitch);
  root.dispose=()=>{
    for(const mesh of [support,rails,cellsMesh])mesh.geometry.dispose();
    metal.dispose(); cover.dispose(); map.dispose();
  };
  return root;
}
