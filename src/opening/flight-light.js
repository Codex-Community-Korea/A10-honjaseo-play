import * as T from 'three'
import { insulation } from './flight-insulation.js'
import { shipSpec } from '../ship/ship.js'
import { shipFinish } from '../world/route/shipFinish.js'
import { metals } from '../world/route/surfaces.js'

// All materials belong to the opening's instance. Never modify E's source or the shared preview.
function coatedCells(source, sun) {
  const glass = source.clone()
  glass.onBeforeCompile = shader => {
    shader.uniforms.solarDirection = {value:sun}
    shader.fragmentShader = 'uniform vec3 solarDirection;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
      // Keep the cell structure in the shoulder of the highlight. A narrow
      // second lobe follows the actual half-vector on each individual leaf.
      vec3 incident = normalize(solarDirection + normalize(vViewPosition));
      vec3 delta = incident - normal;
      float beam = exp(-2400.0 * dot(delta,delta));
      vec3 spec = max(outgoingLight - totalDiffuse, vec3(0.0));
      vec3 shoulder = spec/(spec + vec3(0.38));
      vec3 coating = vec3(0.047,0.081,0.142) + diffuseColor.rgb * 0.59;
      outgoingLight = totalDiffuse + shoulder * (coating + beam*vec3(1.24,1.38,1.5));
      #include <opaque_fragment>`)
  }
  glass.customProgramCacheKey=()=> 'second-man:solar-coating'
  return glass
}

// Small variations in optical coating and thermal finish survive at
// 20-25 pixels/metre. The 02 stencil, hatch, glass and original UVs stay put.
function serviceCoating(material){
  const albedo=material.map.image, height=material.bumpMap.image
  const color=albedo.getContext('2d'), relief=height.getContext('2d')
  const gloss=material.roughnessMap.image.getContext('2d')
  const X=m=>(m+16)*64
  function stripe(x,w,y,h,a,g,b){
    for(const [ctx,value] of [[color,a],[gloss,g],[relief,b]]){
      ctx.fillStyle=value
      ctx.fillRect(X(x),y,64*w,h)
    }
  }
  // The forward shroud has fewer seams than the equipment bay.
  for(let j=0;j<16;j++){
    const y=j*80
    stripe(11.68,3.9,y,80,'rgba(33,29,20,'+(.029*(j*17%5))+')','#a2a2a2','#808080')
    stripe(11.7,3.17,y,1.65,'#161b208e','#adadad','#454545')
    stripe(11.7,3.17,y+2,.99,'#cfd6d78a','#696969','#bcbcbc')
    if(j%4===0){
      stripe(12.09,.27,y+19,13,'#262c32','#686868','#666')
      stripe(12.13,.055,y+20,11,'#afaaa3','#555','#999')
    }
    for(const x of [-8.46,-5.29,5.49,11.69,14.78]){
      stripe(x,.18,y,80,'#26211c24','#828282','#777')
      for(let p=6;p<80;p+=17)stripe(x+.05,.04,y+p,3,'#323436be','#555','#afb0b0')
    }
    if(j%3===0){
      stripe(-8.12,.5,y+26,11,'#302c24b3','#777','#808080')
      stripe(-8.08,.082,y+28,7,'#bd8859','#888','#808080')
      stripe(-7.95,.26,y+29,1.8,'#c3c4bd','#777','#808080')
    }
  }
  for(const [x,w] of [[-10.94,.46],[-3.74,.23],[6.85,.24],[14.76,.071]]){
    stripe(x,w,0,1280,'#201e1d66','#757575','#747474')
    stripe(x,.034,0,1280,'#d7cfc49e','#676767','#999')
  }
  for(const m of [material.map,material.roughnessMap,material.bumpMap])m.needsUpdate=true
}

// Fine relief at the edges of the thermal blankets. The radial seams follow
// the wrap of the actual hull atlas and remain fixed when the ship turns.
function skinMaterial(source) {
  const skin = source.clone(), {width:w,height:h}=source.map.image
  const surface=document.createElement('canvas')
  surface.width=w;surface.height=h
  const a=surface.getContext('2d')
  a.fillStyle='#aeaeae';a.fillRect(0,0,w,h)
  let seed=291
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const x=m=>(m+16)*w/32
  for (let y=0;y<h;y+=h/8) {
    a.fillStyle='#656565';a.fillRect(x(-11),y,x(10)-x(-11),2)
    for(let u=x(-11);u<x(10);u+=7+random()*15){
      a.fillStyle='rgba(255,255,255,.09)'
      a.fillRect(u,y+3,2,random()*h/8)
    }
  }
  for (const p of [-11.2,-7.2,-3.4,1,6.84,9.74,10.25,14.8]) {
    a.fillStyle='#3a3a3a';a.fillRect(x(p)-1,0,2,h)
    a.fillStyle='#dbdbdb';a.fillRect(x(p)+1,0,1,h)
    for(let y=4;y<h;y+=25){
      a.fillStyle='#525252';a.fillRect(x(p)-4,y,1.75,1.75)
    }
  }
  const tex=new T.CanvasTexture(surface)
  tex.wrapT=T.RepeatWrapping; tex.flipY=false; tex.anisotropy=4
  skin.roughnessMap=tex;skin.roughness=.61
  skin.bumpMap=tex;skin.bumpScale=.008
  return skin
}

function exhaustCluster(ship) {
  const c=document.createElement('canvas')
  c.width=c.height=128
  const p=c.getContext('2d'), gradient=p.createRadialGradient(64,64,0,64,64,64)
  for (const [r,a] of [[0,1],[.09,.81],[.22,.29],[.46,.07],[1,0]]) {
    gradient.addColorStop(r,'rgba(255,255,255,'+a+')')
  }
  p.fillStyle=gradient;p.fillRect(0,0,128,128)
  const map=new T.CanvasTexture(c)
  const volume=new T.BoxGeometry(12,8,8).translate(-6,0,0)
  const update=shipSpec.nozzles.map((nozzle,index)=>exhaustBell(ship,nozzle,index,map,volume))
  return (power,residual,time,count)=>{
    // A saved v1 project only powers the main bell. Never enable auxiliaries
    // for a residual-glow lighting preview without a running engine.
    for(const [index,setDrive] of update.entries()){
      setDrive(index<count ? power : 0,index===0&&residual,time)
    }
  }
}

function exhaustBell(ship,nozzle,index,map,volume) {
  const engine=new T.Group(), main=index===0
  const ratio=nozzle.radius/shipSpec.nozzles[0].radius
  engine.name='plume-'+nozzle.name
  engine.position.fromArray(nozzle.position)
  ship.add(engine)
  const haze=new T.Sprite(new T.SpriteMaterial({map,color:0x70adf6,opacity:.44,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  haze.position.x=-.35*ratio
  const cavity=new T.Mesh(new T.CircleGeometry(nozzle.radius*.71,48),
    new T.MeshBasicMaterial({color:0xb9d9fc,side:T.FrontSide}))
  cavity.position.x=.53*ratio; cavity.rotation.y=-Math.PI/2
  // One broad bounce for the cluster, plus local warm light at each exit.
  const spill=main ? new T.PointLight(0xaccff8,0,7.1,2) : null
  if(spill){
    spill.position.x=-2.25
    engine.add(spill)
  }
  const throat=new T.PointLight(0xffe9ce,0,3.28*ratio,2)
  throat.position.x=-.46*ratio
  engine.add(haze,cavity,throat)
  // Integrate the gas in units of the main nozzle. Scale only the volume
  // geometry and recover that coordinate system when computing the ray.
  const jet=new T.ShaderMaterial({
    uniforms:{power:{value:0},seconds:{value:0}},
    transparent:true,premultipliedAlpha:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec3 entry, delta;
      void main(){
        entry=position;
        // Invert the rotation and uniform scale without a matrix inverse.
        vec3 eye=(vec4(cameraPosition-modelMatrix[3].xyz,0.0)*modelMatrix).xyz
                  / dot(modelMatrix[0].xyz,modelMatrix[0].xyz);
        delta=position-eye;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      varying vec3 entry, delta;
      uniform float power,seconds;
      void main(){
        vec3 d=normalize(delta);
        vec3 farPlane=mix(vec3(-12.,-4.,-4.),vec3(0.,4.,4.),step(vec3(0.),d));
        vec3 stride=abs(farPlane-entry)/max(abs(d),vec3(.000001));
        float ds=min(min(stride.x,stride.y),stride.z)/32.;
        float core=0., fringe=0., edge=0.;
        float reach=.67+.47*power;
        for(int i=0;i<32;i++){
          vec3 p=entry+(float(i)+.5)*ds*d;
          float x=max(0.,-p.x)/reach;
          // Smooth, low-amplitude changes in the shear layer. Never
          // drive the whole jet with random brightness or frame count.
          float wave=sin(3.1*x-14.9*seconds+1.4*p.y+2.7*p.z)*
                     sin(1.8*x-10.4*seconds-2.2*p.y+1.5*p.z);
          float r=1.04+.218*x+.044*wave*smoothstep(.05,1.55,x);
          float q=dot(p.yz,p.yz)/(r*r);
          // A hard far plane would leave a square edge when the camera
          // looks obliquely into the jet during the outbound track.
          float falloff=(1.-smoothstep(6.25,11.98,-p.x))*
                        (1.-smoothstep(2.25,3.98,length(p.yz)));
          float dens=falloff*pow(1.04/r,4.)*exp(-.115*x);
          core+=dens*exp(-1.7*q*q)*(1.+.068*wave);
          edge+=dens*exp(-24.*(q-.79)*(q-.79)-.64*x);
          fringe+=dens*exp(-.56*q);
        }
        // Bright inner flow rolls into a dim cooler layer. Fade before
        // the integration boundary, including when viewed from behind.
        vec3 radiance=power*ds*(core*vec3(1.93,2.24,2.64)
             +edge*vec3(.42,.315,.22)+fringe*vec3(.045,.084,.162));
        // The WebGL layer is composited over the planets. Empty gas cells
        // must carry zero coverage or the volume box eclipses Earth.
        vec3 glow=1.-exp(-radiance);
        gl_FragColor=vec4(glow,max(glow.r,max(glow.g,glow.b)));
      }`
  })
  const gas=new T.Mesh(volume,jet)
  gas.scale.setScalar(ratio)
  engine.add(gas)
  return (drive,residual,time)=>{
    const power=main ? drive : .79*drive
    engine.visible=power>0||residual
    if(!engine.visible)return
    const idle=residual ? .34 : 0
    jet.uniforms.power.value=power
    jet.uniforms.seconds.value=time+index*.157
    if(spill)spill.intensity=5.5*idle+135*power
    throat.intensity=68*power*ratio*ratio
    haze.material.opacity=.43*idle+(main ? .44 : .29)*power
    haze.scale.setScalar((6.4+5*Math.sqrt(power))*ratio)
    cavity.material.color.setRGB(.82,.91,1).multiplyScalar(idle+power*3.8)
  }
}

export function lighting(scene,ship,sun,bounce,sky) {
  const cells=ship.getObjectByName('solar-cells'), plain=cells.material
  const direction=new T.Vector3(), coated=coatedCells(plain,direction)
  const hull=ship.getObjectByName('hull')
  const index=hull.material.findIndex(m=>m.name==='skin')
  const original=hull.material[index], detailed=skinMaterial(original)
  const engine=exhaustCluster(ship)
  // B's removable service hardware only belongs to the two study looks.
  // Construct once, using the original E atlas before applying overrides.
  const base=hull.material
  let finish,thermal
  return (look,v) => {
    direction.fromArray(v.sun).normalize()
    cells.material=look ? coated : plain
    const study=look>=3
    base[index]=original
    if(study&&!finish){
      finish=shipFinish(ship,metals())
      finish(true)
      serviceCoating(hull.material[index])
    }
    finish?.(study)
    if(look===7){
      thermal ??= insulation(ship,hull.material)
      hull.material=thermal
    }
    if(!study)base[index]=look ? detailed : original
    // Earth's reflected light grazes the rear contour. Its direction is
    // reconstructed from the same camera rotation as the visible disc.
    sky.intensity=look===7 ? .83 : look>=5 ? .88 : study ? .29 : look ? .14 : .22
    bounce.intensity=look===7 ? 1.40 : look>=5 ? 1.48 : study ? .91 : look ? .82 : .21
    sun.intensity=look===7 ? 9.8 : study ? 8.1 : 3.45
    sun.color.setHex(study ? 0xfff7eb : look ? 0xf9fbff : 0xfff9ed)
    engine(v.drive||0,look===2,v.exhaustTime||0,v.activeNozzles??1)
  }
}
