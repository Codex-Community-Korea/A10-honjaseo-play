const {gzipSync}=require('node:zlib');

// The two PMREM atlases are nearly neutral. Group G, R-G and B-G in
// separate planes so that gzip can encode long runs of small residuals.
// Arithmetic wraps modulo 256. No samples are dropped or requantized.
function packAtlas(rgb){
  if(rgb.length!==419328)throw new Error('Unexpected PMREM size. Rebuild the reflection probes.');
  const n=rgb.length/3,planes=Buffer.alloc(rgb.length);
  for(let i=0;i<n;i++){
    const g=rgb[i*3+1];
    planes[i]=g;
    planes[n+i]=rgb[i*3]-g;
    planes[2*n+i]=rgb[i*3+2]-g;
  }
  return gzipSync(planes,{level:9}).toString('base64');
}
module.exports={packAtlas};
