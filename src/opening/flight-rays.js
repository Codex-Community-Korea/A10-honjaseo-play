import * as T from 'three'
import { buildShipBVH } from './flight-bvh.js'

// Preserve H's primary rasterization, texture filtering and camera. Trace
// visibility and one glossy bounce against opaque geometry in local space.
const rays=`
uniform highp sampler2D rtBounds,rtFaces;
uniform int rtNodes;
uniform mat3 rtBasis;
uniform vec3 rtSun,rtSunColor;
varying vec3 rtPosition;
ivec2 addressRT(int i){return ivec2(i&2047,i>>11);}
bool traceRT(vec3 origin,vec3 ray,bool first,inout float farT,out vec3 N,out vec3 rgb){
  vec3 ir=1./mix(ray,vec3(1e-8),lessThan(abs(ray),vec3(1e-8)));
  bool found=false;
  int node=0;
  while(node<rtNodes){
    vec4 lo=texelFetch(rtBounds,addressRT(node*2),0);
    vec4 hi=texelFetch(rtBounds,addressRT(node*2+1),0);
    vec3 a=(lo.xyz-origin)*ir,b=(hi.xyz-origin)*ir;
    vec3 nearB=min(a,b),farB=max(a,b);
    float entry=max(0.,max(nearB.x,max(nearB.y,nearB.z)));
    float exitT=min(farT,min(farB.x,min(farB.y,farB.z)));
    if(entry>exitT+.00001){
      node=lo.w>0.?node+1:int(hi.w);
      continue;
    }
    node++;
    if(lo.w==0.)continue;
    int k=(int(lo.w)-1)*3;
    for(int i=0;i<int(hi.w);i++,k+=3){
      vec4 v=texelFetch(rtFaces,addressRT(k),0);
      vec4 e=texelFetch(rtFaces,addressRT(k+1),0);
      vec4 f=texelFetch(rtFaces,addressRT(k+2),0);
      vec3 p=cross(ray,f.xyz);
      float det=dot(e.xyz,p);
      if(abs(det)<1e-9)continue;
      vec3 s=origin-v.xyz;
      float u=dot(s,p)/det;
      if(u<0.||u>1.)continue;
      vec3 q=cross(s,e.xyz);
      float w=dot(ray,q)/det;
      if(w<0.||u+w>1.)continue;
      float t=dot(f.xyz,q)/det;
      if(t<=.0004||t>=farT)continue;
      if(first)return true;
      found=true;
      farT=t;
      N=normalize(cross(e.xyz,f.xyz))*sign(det);
      rgb=vec3(v.w,e.w,f.w);
    }
  }
  return found;
}
float visibleRT(vec3 p,vec3 d,float reach){
  vec3 n,c;
  return traceRT(p,d,true,reach,n,c)?0.:1.;
}
// The renderer resolves 2 x 2 samples per pixel. Interleave four fixed
// disc positions to soften shadows from the far wing without temporal noise.
vec3 sampleLightRT(vec3 axis){
  vec3 guide=abs(axis.z)<.95?vec3(0.,0.,1.):vec3(0.,1.,0.);
  vec3 tx=normalize(cross(guide,axis)),ty=cross(axis,tx);
  vec2 corner=mod(floor(gl_FragCoord.xy),2.)*2.-1.;
  float stepAngle=dot(axis,rtSun)>.999 ? .00232 : .006;
  return normalize(axis+stepAngle*(tx*corner.x+ty*corner.y));
}
vec3 reflectionRT(vec3 p,vec3 n,vec3 view,vec3 f0,float roughness){
  vec3 dir=reflect(-view,n);
  float t=40.;
  vec3 tint,hitN;
  if(!traceRT(p,dir,false,t,hitN,tint))return vec3(0.);
  vec3 hit=p+dir*t+hitN*.002;
  float cosLight=max(0.,dot(hitN,rtSun));
  if(cosLight>0.)cosLight*=visibleRT(hit,rtSun,40.);
  vec3 received=tint*(vec3(.025,.035,.048)+rtSunColor*(cosLight*.31831));
  vec3 fresnel=mix(f0,vec3(1.),pow(clamp(1.-dot(view,n),0.,1.),5.));
  // A single reflected ray is reliable close to the surface. Attenuate
  // unresolved, distant detail in the wider rough-metal reflection cone.
  return received*fresnel/(1.+roughness*roughness*(5.+3.*t));
}
`

const lights=T.ShaderChunk.lights_fragment_begin
  .replace(/directLight\.color \*= .*getShadow\( directionalShadowMap[^\n]+/,'')
  .replace('getDirectionalLightInfo( directionalLight, directLight );',`
    getDirectionalLightInfo( directionalLight, directLight );
    if(dot(normal,directLight.direction)>0.){
      directLight.color*=visibleRT(rtStart,sampleLightRT(rtBasis*directLight.direction),40.);
    }`)

function tracedMaterial(source,uniforms){
  const mat=source.clone()
  mat.onBeforeCompile=(shader,renderer)=>{
    source.onBeforeCompile(shader,renderer)
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='varying vec3 rtPosition;uniform mat3 rtBasis;\n'+
      shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      rtPosition=rtBasis*(modelMatrix*vec4(transformed,1.)).xyz;`)
    shader.fragmentShader=rays+shader.fragmentShader
      .replace('#include <lights_fragment_begin>',`
      vec3 rtStart=rtPosition+.0015*(rtBasis*nonPerturbedNormal);
      `+lights)
      .replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      if(roughnessFactor<.55){
        reflectedLight.indirectSpecular+=reflectionRT(rtStart,rtBasis*normal,
          rtBasis*normalize(vViewPosition),material.specularColor,roughnessFactor);
      }`)
  }
  mat.customProgramCacheKey=()=>source.customProgramCacheKey()+':ship-bvh'
  return mat
}

export function rayLighting(ship,sun){
  const tree=buildShipBVH(ship)
  const uniforms={
    rtBounds:{value:tree.bounds},rtFaces:{value:tree.faces},rtNodes:{value:tree.nodeCount},
    rtBasis:{value:new T.Matrix3()},rtSun:{value:new T.Vector3()},rtSunColor:{value:new T.Color()}
  }
  const cache=new Map()
  const trace=source=>{
    if(!cache.has(source))cache.set(source,tracedMaterial(source,uniforms))
    return cache.get(source)
  }
  const layers=[]
  ship.traverseVisible(obj=>{
    if(!obj.isMesh||!obj.castShadow)return
    const source=obj.material
    const traced=Array.isArray(source)?source.map(trace):trace(source)
    layers.push({obj,source,traced})
  })
  return enabled=>{
    if(enabled){
      const basis=uniforms.rtBasis.value.setFromMatrix4(ship.matrixWorld).transpose()
      uniforms.rtSun.value.copy(sun.position).normalize().applyMatrix3(basis)
      uniforms.rtSunColor.value.copy(sun.color).multiplyScalar(sun.intensity)
    }
    for(const {obj,source,traced} of layers)obj.material=enabled?traced:source
  }
}
