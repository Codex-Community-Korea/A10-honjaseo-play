import * as T from 'three'

// A rigid ship needs one acceleration structure, even while the camera
// and vehicle move. All coordinates and distances below are ship metres.
const width=2048
function floatTexture(data){
  const h=Math.ceil(data.length/(4*width))
  const pixels=new Float32Array(4*width*h)
  pixels.set(data)
  const texture=new T.DataTexture(pixels,width,h,T.RGBAFormat,T.FloatType)
  texture.needsUpdate=true
  return texture
}

export function buildShipBVH(ship){
  ship.updateWorldMatrix(true,true)
  const inverse=ship.matrixWorld.clone().invert()
  const meshes=[]
  let count=0
  ship.traverseVisible(obj=>{
    if(!obj.isMesh || !obj.castShadow)return
    const {index,attributes}=obj.geometry
    count+=(index?.count??attributes.position.count)/3
    meshes.push(obj)
  })
  if(!count)throw Error('No opaque ship geometry')
  const triangles=new Float32Array(count*12)
  const centroids=new Float32Array(count*3)
  const order=new Uint32Array(count)
  const pts=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
  const color=new T.Color()
  let n=0
  for(const obj of meshes){
    const m=inverse.clone().multiply(obj.matrixWorld)
    const {index,attributes,groups}=obj.geometry
    const parts=Array.isArray(obj.material)?groups:[{start:0,count:index?.count??attributes.position.count}]
    for(const part of parts){
      const mat=Array.isArray(obj.material)?obj.material[part.materialIndex]:obj.material
      const albedo=mat.color.clone().multiplyScalar(1-.58*mat.metalness)
      if(mat.name==='skin')albedo.multiplyScalar(.66)
      if(obj.name==='solar-cells')albedo.setRGB(.022,.047,.105)
      for(let i=part.start;i<part.start+part.count;i+=3){
        order[n]=n
        color.copy(albedo)
        for(let j=0;j<3;j++){
          const id=index?index.getX(i+j):i+j
          const v=pts[j].fromBufferAttribute(attributes.position,id).applyMatrix4(m)
          if(!j&&mat.vertexColors&&attributes.color){
            const c=attributes.color
            color.r*=c.getX(id);color.g*=c.getY(id);color.b*=c.getZ(id)
          }
          v.toArray(triangles,12*n+4*j)
        }
        const [a,b,c]=pts
        centroids[n*3]=(a.x+b.x+c.x)/3
        centroids[n*3+1]=(a.y+b.y+c.y)/3
        centroids[n*3+2]=(a.z+b.z+c.z)/3
        triangles[12*n+3]=color.r
        triangles[12*n+7]=color.g
        triangles[12*n+11]=color.b
        n++
      }
    }
  }
  // Preorder with escape indices: a missed box jumps directly to its
  // next sibling. Leaves store the 1-based offset of packed triangles.
  const nodes=[], sorted=new Float32Array(n*12)
  function split(start,end){
    const at=nodes.length
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
    for(let i=start;i<end;i++){
      const id=order[i],j=id*12
      for(let k=0;k<3;k++){
        const a=triangles[j+k],b=triangles[j+k+4],c=triangles[j+k+8],v=centroids[id*3+k]
        min[k]=Math.min(min[k],a,b,c);max[k]=Math.max(max[k],a,b,c)
        lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v)
      }
    }
    nodes.push(...min,0,...max,0)
    if(end-start<=5){
      nodes[at+3]=start+1
      nodes[at+7]=end-start
      for(let i=start;i<end;i++){
        const src=order[i]*12,dst=i*12
        for(let j=0;j<12;j++){
          const val=triangles[src+j]
          sorted[dst+j]=j<4||j%4===3 ? val : val-triangles[src+j%4]
        }
      }
    }else{
      let axis=0
      for(let k=1;k<3;k++)if(hi[k]-lo[k]>hi[axis]-lo[axis])axis=k
      const center=(lo[axis]+hi[axis])*.5
      let mid=start
      for(let i=start;i<end;i++)if(centroids[order[i]*3+axis]<center){
        const tmp=order[i];order[i]=order[mid];order[mid++]=tmp
      }
      if(mid===end||mid===start)mid=(start+end)>>>1
      split(start,mid);split(mid,end)
      nodes[at+7]=nodes.length/8
    }
  }
  split(0,n)
  return {bounds:floatTexture(nodes),faces:floatTexture(sorted),nodeCount:nodes.length/8,triangleCount:n}
}
