import {
  BufferGeometry, CanvasTexture, Color, BufferAttribute, Group, InterleavedBuffer,
  InterleavedBufferAttribute, Matrix4, Mesh, MeshStandardMaterial, Object3D,
  RepeatWrapping, SRGBColorSpace, Vector3
} from 'three';
import {buildHull, shipSpec} from './hull.js';
import {paintHull} from './paint.js';
import {createSolarArrays, flightSolar} from './solar.js';

export {shipSpec, buildHull, paintHull};
export {createSolarArrays, flightSolar, solarLayouts, solarSpan} from './solar.js';

const finishes = new Map([
  [1, ['skin',     0xffffff, .435, .19]],
  [2, ['alloy',    0x62656a, .330, .68]],
  [3, ['gasket',   0x2e3136, .480, .40]],
  [4, ['titanium', 0x908e8b, .320, .62]],
  [5, ['window',   0xffffff, .145, .46]],
  [6, ['lining',   0x524943, .460, .55]],
  [8, ['bell',     0x797a7a, .290, .76]],
  [9, ['lip',      0xb6b2aa, .265, .72]]
]);

// Keep D's original interleaved stream. Group triangles by finish so each
// material is drawn once, even with five separate thruster assemblies.
export function createShipGeometry() {
  const data = buildHull();
  const g = new BufferGeometry();
  const stream = new InterleavedBuffer(data,7);
  g.setAttribute('position',new InterleavedBufferAttribute(stream,3,0));
  g.setAttribute('normal',new InterleavedBufferAttribute(stream,3,3));
  const indices = new Map([...finishes.keys()].map(id => [id,[]]));
  const uv = new Float32Array(2*stream.count);
  const tint = new Float32Array(3*stream.count).fill(1);
  const glass = shipSpec.window;
  for (let i=0; i<stream.count; i+=3) {
    const id = data[i*7+6];
    indices.get(id).push(i,i+1,i+2);
    for (let j=i; j<i+3; j++) {
      const k = j*7;
      uv[j*2] = (data[k]+16)/32;
      uv[j*2+1] = .5+Math.atan2(data[k+1],data[k+2])/(2*Math.PI);
      if (id===5) {
        const t = (data[k]-glass.position[0])/glass.height+.5;
        tint.set([.008+.037*t,.018+.086*t,.028+.112*t],3*j);
      }
    }
    // Unwrap faces that straddle the back seam before mipmap selection.
    const k = i*2+1, a = uv[k], b = uv[k+2], c = uv[k+4];
    if (Math.max(a,b,c)-Math.min(a,b,c)>.5) {
      for (let v=k; v<=k+4; v+=2) if (uv[v]<.5) uv[v]+=1;
    }
  }
  g.setAttribute('uv',new BufferAttribute(uv,2));
  g.setAttribute('color',new BufferAttribute(tint,3));
  const ordered = new Uint32Array(stream.count);
  let cursor = 0;
  for (const batch of indices.values()) {
    g.addGroup(cursor,batch.length,g.groups.length);
    ordered.set(batch,cursor);
    cursor+=batch.length;
  }
  g.setIndex(new BufferAttribute(ordered,1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

function skinTexture() {
  const canvas = document.createElement('canvas');
  paintHull(canvas.getContext('2d'));
  const map = new CanvasTexture(canvas);
  map.flipY = false;
  map.wrapT = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// A rotation only. B owns the translation, including any landing clearance.
export function uprightRotation() {
  const {angle} = shipSpec.window;
  const c = Math.cos(angle), s = Math.sin(angle);
  return new Matrix4().makeBasis(
    new Vector3(0,1,0),new Vector3(c,0,-s),new Vector3(-s,0,-c)
  );
}

export function createShip({
  upright=false, painted=true, panels=flightSolar.panels, panelPitch=flightSolar.panelPitch
}={}) {
  const root = new Group();
  root.name = 'SECOND MAN 03';
  const map = painted ? skinTexture() : null;
  const materials = Array.from(finishes,([id,[name,color,roughness,metalness]]) =>
    new MeshStandardMaterial({
      name, roughness, metalness, vertexColors:id===5,
      color: new Color(id===1 && !map ? 0x93989a : color),
      map:id===1 ? map : null
    })
  );
  const hull = new Mesh(createShipGeometry(),materials);
  hull.name = 'hull';
  hull.castShadow = hull.receiveShadow = true;
  root.add(hull);
  function anchor(name,position,direction) {
    const node = new Object3D();
    node.name = name;
    node.position.fromArray(position);
    node.quaternion.setFromUnitVectors(new Vector3(0,0,1),new Vector3(...direction));
    root.add(node);
  }
  for (const key of ['window','hatch']) {
    const part = shipSpec[key];
    anchor(key,part.position,part.normal);
  }
  for (const jet of shipSpec.nozzles) anchor(jet.name,jet.position,shipSpec.exhaust);
  let arrays=null;
  root.setSolarPanels = (layout,pitch=panelPitch) => {
    const next=layout ? createSolarArrays(layout,pitch) : null;
    panelPitch=pitch;
    if (arrays) {
      root.remove(arrays);
      arrays.dispose();
    }
    arrays=next;
    if (arrays) root.add(arrays);
  };
  root.setSolarPitch = radians => {
    panelPitch=radians;
    arrays?.setPitch(radians);
  };
  root.setSolarPanels(panels);
  if (upright) root.quaternion.setFromRotationMatrix(uprightRotation());
  root.dispose = () => {
    arrays?.dispose();
    hull.geometry.dispose();
    materials.forEach(m => m.dispose());
    map?.dispose();
  };
  return root;
}
