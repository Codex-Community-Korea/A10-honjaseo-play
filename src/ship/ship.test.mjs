import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {Box3, Vector3} from 'three';
import {createShip, shipSpec, buildHull, solarSpan} from './ship.js';

const close = (a,b) => assert.ok(Math.abs(a-b)<1e-5, a+' != '+b);

test('solar wings share the hull, clear the cylinder and match the declared span', () => {
  const ship=createShip({painted:false});
  const hull=ship.getObjectByName('hull');
  assert.equal(ship.getObjectByName('solar').userData.layout,'B');
  const cells=ship.getObjectByName('solar-cells');
  const ys=cells.geometry.attributes.position;
  // Count disconnected panes by following the indexed triangles instead of
  // depending on the number of subdivisions in the cover glass.
  const groups=Array.from({length:ys.count},(_,i)=>i);
  const find=i=>groups[i]===i ? i : (groups[i]=find(groups[i]));
  const index=cells.geometry.index.array;
  for(let i=0;i<index.length;i+=3){
    const root=find(index[i]);
    groups[find(index[i+1])]=root;
    groups[find(index[i+2])]=root;
  }
  for(const side of [-1,1]){
    const panes=new Set();
    for(let k=0;k<ys.count;k++)if(side*ys.getY(k)>0)panes.add(find(k));
    assert.equal(panes.size,3);
  }
  close(ship.getObjectByName('solar-axis-0').rotation.y,-.5736653);
  close(solarSpan('B'),23.84);
  for(const layout of ['A','B','C']){
    ship.setSolarPanels(layout);
    const array=ship.getObjectByName('solar');
    const size=new Box3().setFromObject(ship,true).getSize(new Vector3());
    close(size.x,31.805); close(size.y,solarSpan(layout)); close(size.z,6.78);
    assert.equal(ship.getObjectByName('hull'),hull);
    assert.equal(array.getObjectsByProperty('name','solar-cells').length,layout==='C'?2:1);
    const glass=array.getObjectByName('solar-cells').material;
    assert.ok(glass.clearcoat>0 && glass.clearcoatRoughness<glass.roughness);
    assert.equal(glass.emissive.getHex(),0);
    array.traverse(m=>{
      if(!m.isMesh)return;
      for(const attr of Object.values(m.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite));
      if(m.name!=='solar-mounts'){
        const p=m.geometry.attributes.position;
        for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getY(i))>3.39);
      }
    });
    const a=ship.getObjectByName('solar-axis-0');
    const mount=ship.getObjectByName('solar-mounts');
    ship.setSolarPitch(-.45);
    close(a.rotation.y,-.45);
    close(mount.rotation.y,0);
    let released=false;
    glass.map.addEventListener('dispose',()=>released=true);
    ship.setSolarPanels(false);
    assert.equal(ship.getObjectByName('solar'),undefined);
    assert.ok(released);
  }
  ship.dispose();
});

test('03 shares D geometry and has five separated exits inside the heat shield', () => {
  const ship = createShip({painted:false});
  const g = ship.getObjectByName('hull').geometry;
  assert.deepEqual(g.attributes.position.data.array,buildHull());
  const {position,normal,uv}=g.attributes;
  assert.equal(g.groups.reduce((n,m)=>n+m.count,0),position.count);
  assert.equal(new Set(g.index.array).size,position.count);
  close(g.boundingBox.min.x,-16);
  close(g.boundingBox.max.x,15.805);
  const a=new Vector3(), b=new Vector3(), c=new Vector3(), n=new Vector3();
  for(let i=0;i<position.count;i++){
    n.fromBufferAttribute(normal,i);
    close(n.lengthSq(),1);
    assert.ok(Number.isFinite(uv.getX(i)+uv.getY(i)));
    if(i%3!==0)continue;
    a.fromBufferAttribute(position,i);
    b.fromBufferAttribute(position,i+1).sub(a);
    c.fromBufferAttribute(position,i+2).sub(a);
    assert.ok(b.cross(c).dot(n)>0,'triangle at vertex '+i);
  }
  const jets=shipSpec.nozzles;
  assert.equal(jets.length,5);
  jets.forEach(({name,position:[x,y,z],radius},i)=>{
    const exit=ship.getObjectByName(name);
    close(exit.position.x,i ? -15.298 : -16);
    close(exit.getWorldDirection(a).x,-1);
    close(Math.hypot(y,z),i ? 2.18 : 0);
    assert.ok(Math.hypot(y,z)+radius*1.014<2.98);
    for(const other of jets.slice(i+1)){
      const [,u,v]=other.position;
      assert.ok(Math.hypot(y-u,z-v)-1.014*(radius+other.radius)>.16);
    }
    let rim=0;
    for(let k=0;k<position.count;k++){
      if(Math.abs(position.getX(k)-x)>1e-5)continue;
      if(Math.abs(Math.hypot(position.getY(k)-y,position.getZ(k)-z)-radius)<1e-5)rim++;
    }
    assert.ok(rim>=64);
  });
  ship.dispose();
});

test('upright exterior points up, window faces −Z, all outlets face the ground', () => {
  const ship=createShip({upright:true,painted:false});
  const pos=name=>ship.getObjectByName(name).getWorldPosition(new Vector3());
  const dir=name=>ship.getObjectByName(name).getWorldDirection(new Vector3());
  close(pos('window').y,10.83);
  close(pos('window').z,-3.226);
  close(dir('window').z,-1);
  close(pos('hatch').y,4.24);
  for(const jet of shipSpec.nozzles)close(dir(jet.name).y,-1);
  ship.dispose();
});
