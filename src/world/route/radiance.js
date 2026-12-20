import * as T from 'three';

// Fixed 128-pixel probe faces. The final CubeUV atlas already includes the
// convolution for each roughness. A square-root encoding preserves dim greys.
// Omit unpopulated columns of the atlas instead of shipping blank texels.
const w=384,h=512;
function visit(write){
  for(let y=0;y<h;y++){
    const limit=y<256?384:y<384?192:y<448?96:y<480?336:0;
    for(let x=0;x<limit;x++)write((y*w+x)*4);
  }
}

export function storeAtlas(renderer,target){
  if(target.width!==w||target.height!==h)throw new Error('Unexpected PMREM dimensions');
  const half=new Uint16Array(w*h*4);
  renderer.readRenderTargetPixels(target,0,0,w,h,half);
  const chunks=[];
  let chunk='';
  visit(offset=>{
    for(let i=0;i<3;i++){
      const f=T.DataUtils.fromHalfFloat(half[offset+i]);
      chunk+=String.fromCharCode(Math.round(255*Math.sqrt(Math.min(1,Math.max(0,f*.25)))));
    }
    if(chunk.length>=49152){chunks.push(chunk);chunk='';}
  });
  chunks.push(chunk);
  (globalThis.routeAtlases??=[]).push(btoa(chunks.join('')));
}

export function loadAtlas(data){
  if(!data)return;
  const half=new Uint16Array(w*h*4);
  let cursor=0;
  const lut=Uint16Array.from({length:256},(_,i)=>T.DataUtils.toHalfFloat(4*(i/255)**2));
  visit(offset=>{
    for(let i=0;i<3;i++)half[offset+i]=lut[data[cursor++]];
    half[offset+3]=15360;
  });
  if(data.length!==cursor)throw new Error('Unexpected PMREM payload');
  const tex=new T.DataTexture(half,w,h,T.RGBAFormat,T.HalfFloatType);
  tex.mapping=T.CubeUVReflectionMapping;
  tex.colorSpace=T.LinearSRGBColorSpace;
  tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}
