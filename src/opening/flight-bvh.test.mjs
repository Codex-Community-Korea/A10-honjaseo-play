import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createShip } from '../ship/ship.js'
import { buildShipBVH } from './flight-bvh.js'
import { rayLighting } from './flight-rays.js'

// Follow the packed node jumps independently and compare closest hits
// with Three's original indexed triangles, including transformed leaves.
function closest(tree,ray) {
  const b=tree.bounds.image.data,t=tree.faces.image.data
  const a=new T.Vector3(),u=a.clone(),v=a.clone(),hit=a.clone()
  const box=new T.Box3()
  let distance=Infinity,node=0
  while(node<tree.nodeCount){
    const k=node*8
    box.min.fromArray(b,k);box.max.fromArray(b,k+4)
    const leaf=b[k+3]>0
    if(!ray.intersectsBox(box)){
      const next=leaf?node+1:b[k+7]
      assert(next>node&&next<=tree.nodeCount)
      node=next
      continue
    }
    node++
    if(!leaf)continue
    const first=b[k+3]-1,end=first+b[k+7]
    assert(end<=tree.triangleCount)
    for(let j=first*12;j<end*12;j+=12){
      a.fromArray(t,j);u.fromArray(t,j+4).add(a);v.fromArray(t,j+8).add(a)
      if(ray.intersectTriangle(a,u,v,false,hit))distance=Math.min(distance,ray.origin.distanceTo(hit))
    }
  }
  return distance
}

test('Flight BVH matches the indexed hull, both wings and off-silhouette rays',()=>{
  const ship=createShip({painted:false,panelPitch:.45})
  const tree=buildShipBVH(ship)
  assert(tree.triangleCount>75000)
  const meshes=[]
  ship.traverse(o=>{
    if(!o.isMesh)return
    for(const m of [o.material].flat())m.side=T.DoubleSide
    meshes.push(o)
  })
  const cast=new T.Raycaster()
  let hits=0
  for(const aim of [[0,0,0],[5,1,0],[-8,2,1],[12,0,1],[-14,-1,-1],[16,4,2],[2,15,1]]){
    const target=new T.Vector3(...aim)
    for(const eye of [[4,5,35],[-26,1,1],[8,30,2]]){
      const start=new T.Vector3(...eye)
      cast.set(start,target.clone().sub(start).normalize())
      const want=cast.intersectObjects(meshes,false)[0]?.distance??Infinity
      const got=closest(tree,cast.ray)
      assert(got===want||Math.abs(got-want)<.0001,'expected '+want+' got '+got)
      if(isFinite(got))hits++
    }
  }
  assert(hits>8&&hits<21)
  const hull=ship.getObjectByName('hull'),original=hull.material
  const enable=rayLighting(ship,new T.DirectionalLight())
  enable(true)
  assert.notEqual(original,hull.material)
  const shader={...T.ShaderLib.standard,uniforms:{}}
  hull.material[0].onBeforeCompile(shader)
  assert.match(shader.fragmentShader,/visibleRT\(rtStart/)
  assert.doesNotMatch(shader.fragmentShader,/getShadow\( directionalShadowMap/)
  enable(false)
  assert.equal(original,hull.material)
})
