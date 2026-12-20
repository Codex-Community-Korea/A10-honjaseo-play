// Inverse of review/pack.cjs. Decode while loading, never in the frame loop.
// On an older browser the caller can fall back to capturing the empty scene.
export async function unpackAtlas(text){
  const bytes=Uint8Array.from(atob(text),c=>c.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const planes=new Uint8Array(await new Response(stream).arrayBuffer());
  if(planes.length!==419328)throw new Error('Unexpected PMREM payload');
  const n=planes.length/3,rgb=new Uint8Array(planes.length);
  for(let i=0;i<n;i++){
    const g=planes[i];
    rgb[3*i]=planes[n+i]+g;
    rgb[3*i+1]=g;
    rgb[3*i+2]=planes[2*n+i]+g;
  }
  return rgb;
}
