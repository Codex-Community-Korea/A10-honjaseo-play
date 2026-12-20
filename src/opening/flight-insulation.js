import * as T from 'three'

// H is local to the opening. Unwrap the rigid fittings once into the
// cylinder's own atlas. The moving sun still casts the directional shadow.
// Only diffuse bounce is attenuated by this short-range contact estimate.
function contactMap(ship) {
  const w=1024,h=640
  const mask=document.createElement('canvas')
  mask.width=w;mask.height=h
  const ctx=mask.getContext('2d'), p=new T.Vector3()
  const tri=[[0,0],[0,0],[0,0]]
  ship.updateWorldMatrix(true,true)
  const inverse=ship.matrixWorld.clone().invert()
  const project=obj=>{
    if(!obj.isMesh)return
    const m=inverse.clone().multiply(obj.matrixWorld)
    const {attributes:{position},index}=obj.geometry
    const count=index?.count??position.count
    for(let i=0;i<count;i+=3){
      let visible=true
      for(let j=0;j<3;j++){
        p.fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(m)
        // Confine this bake to the straight 6.4 m cylinder. Only hardware
        // within 30 cm of its surface contributes to the local occlusion.
        const z=Math.hypot(p.y,p.z)-3.2
        if(p.x< -11.26||p.x>7.31||z<.004||z>.30){visible=false;break}
        tri[j][0]=(p.x+16)*w/32
        tri[j][1]=(.5+Math.atan2(p.y,p.z)/(2*Math.PI))*h
      }
      if(!visible)continue
      for(let j=1;j<3;j++)tri[j][1]-=h*Math.round((tri[j][1]-tri[0][1])/h)
      const [[x,y],[x1,y1],[x2,y2]]=tri
      ctx.beginPath()
      ctx.moveTo(x,y);ctx.lineTo(x1,y1);ctx.lineTo(x2,y2);ctx.fill()
    }
  }
  project(ship.getObjectByName('hull'))
  ship.getObjectByName('B-thermal-review').traverse(project)
  const out=document.createElement('canvas')
  out.width=w;out.height=h
  const ao=out.getContext('2d')
  ao.fillStyle='white';ao.fillRect(0,0,w,h)
  for(const [blur,gain] of [[5,.34],[1.45,.56]]){
    ao.filter='blur('+blur+'px)';ao.globalAlpha=gain
    for(const y of [-h,0,h])ao.drawImage(mask,0,y)
  }
  const map=new T.CanvasTexture(out)
  map.wrapT=T.RepeatWrapping;map.flipY=false
  return map
}

// Raised insulation behind the crew cabin, ceramic forebody, and exposed
// alloy collars. Keep the original stencil, latches, window and UVs.
export function insulation(ship,materials) {
  const skin=materials.find(m=>m.name==='skin').clone()
  const copy=key=>{
    const source=skin[key],c=document.createElement('canvas')
    c.width=source.image.width;c.height=source.image.height
    const ctx=c.getContext('2d')
    ctx.drawImage(source.image,0,0)
    const texture=new T.CanvasTexture(c)
    texture.wrapT=T.RepeatWrapping;texture.flipY=false
    texture.colorSpace=source.colorSpace;texture.anisotropy=4
    skin[key]=texture
    return ctx
  }
  const paint=copy('map'),bump=copy('bumpMap'),gloss=copy('roughnessMap')
  const {width:w,height:h}=paint.canvas
  let seed=721
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const X=m=>Math.round((m+16)*w/32)
  const grey=t=>'rgb('+t+','+t+','+t+')'
  const panels=[-10.91,-8.47,-5.29,-3.41,-2.28,1.71,5.49,7.21].map(X)
  for(let j=0;j<16;j++){
    const y=j*h/16
    for(let i=1;i<panels.length;i++){
      const x=panels[i-1],dx=panels[i]-x
      const cloth=i<=3
      // Thin stitched insulation is confined to the aft service bay.
      // Keep the broad central radiator quiet around the 02 marking.
      paint.fillStyle=random()<.68?'#69512c':'#35485d'
      paint.globalAlpha=(cloth ? .055:.016)+random()*(cloth ? .16:.09)
      paint.fillRect(x+1,y+1,dx-2,h/16-2)
      paint.globalAlpha=1
      if(!cloth)continue
      gloss.fillStyle=grey(202+Math.floor(48*random()))
      gloss.globalAlpha=.82;gloss.fillRect(x+2,y+2,dx-4,76);gloss.globalAlpha=1
      // Each quilt has a slightly different raised profile. Use derivatives
      // of this height field for light response instead of painted shadows.
      const relief=bump.getImageData(x,y,dx,80), a=relief.data
      const n=Math.round(dx/25), phi=random()*6.28
      for(let b=3;b<78;b++)for(let u=3;u<dx-2;u++){
        const k=4*(b*dx+u)
        const sx=(u-2)/(dx-4),sy=(b-2)/76
        const ripple=Math.sin(sx*16+sy*4+phi)*Math.cos(sy*15+sx*3)
        const cell=Math.abs(Math.sin(sx*n*Math.PI+.10*ripple)*Math.sin(sy*3*Math.PI))
        const bow=Math.sin(sx*Math.PI)*Math.sin(sy*Math.PI)
        const value=a[k]+(cell-.48)*82+bow*22+14*ripple+(random()-.5)*7
        a[k]=a[k+1]=a[k+2]=value
      }
      bump.putImageData(relief,x,y)
      // Stitched seams have a soft crease, interrupted by narrow tapes.
      const fibers=paint.getImageData(x,y,dx,80), f=fibers.data
      for(let b=3;b<78;b++)for(let u=3;u<dx-2;u++){
        const k=4*(b*dx+u)
        const crease=Math.max(0,127-a[k])*.26
        const variation=(random()-.5)*9-crease
        for(let rgb=0;rgb<3;rgb++)f[k+rgb]+=variation
      }
      paint.putImageData(fibers,x,y)
      paint.fillStyle='#71706cb0'
      paint.fillRect(x+3,y+3,dx-5,2)
      paint.fillStyle='#eee5d4a0'
      paint.fillRect(x+4,y+4,dx-7,1)
      if((j*5+i)%3===0){
        paint.fillStyle='#38352fd6';paint.fillRect(x+9,y+59,19,10)
        paint.fillStyle='#b39d77';paint.fillRect(x+11,y+61,4,6)
        paint.fillStyle='#a5a49d';paint.fillRect(x+17,y+62,9,1)
        paint.fillRect(x+17,y+65,5,1)
      }
      for(const edge of [x+3,x+dx-4]){
        paint.fillStyle='#403b357a'
        for(let v=5;v<76;v+=5)paint.fillRect(edge,y+v,1.4,2.2)
      }
    }
    // The nose tapers. Circumferential courses need fewer joints as the
    // radius decreases. Use wider tiles near the tip.
    for(let row=0;row<5;row++){
      const left=X(11.72+row*.61),right=X(11.72+(row+1)*.61)
      const count=row<3?3:2
      for(let tile=0;tile<count;tile++){
        const a=y+tile*80/count,dy=80/count
        paint.fillStyle='rgba(78,63,46,'+(.028+random()*.15)+')'
        paint.fillRect(left,a,right-left,dy)
        paint.fillStyle='#24282c5a'
        paint.fillRect(left,a,right-left,.92);paint.fillRect(left,a,.92,dy)
        gloss.fillStyle=grey(116+Math.floor(random()*64))
        gloss.fillRect(left,a,right-left,dy)
        bump.fillStyle=grey(118+Math.floor(random()*21))
        bump.fillRect(left+1,a+1,right-left-1,dy-1)
        bump.fillStyle='#494949';bump.fillRect(left,a,right-left,1)
      }
    }
  }
  skin.aoMap=contactMap(ship)
  skin.bumpScale=.017
  skin.roughness=.74
  skin.metalness=.052
  skin.color.setRGB(.78,.78,.765)
  return materials.map(material=>{
    if(material.name==='skin')return skin
    if(material.name!=='titanium'&&material.name!=='alloy')return material
    const metal=material.clone()
    metal.roughness=.29;metal.metalness=.71
    return metal
  })
}
