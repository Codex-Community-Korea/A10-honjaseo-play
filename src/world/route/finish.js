import * as T from 'three';
import {random} from '../parts.js';

// The luminance, variation in gloss and machining marks are independent.
// Sample in metres instead of stretching one image across every small part.
function coating(){
  const n=512,a=new Uint8Array(4*n*n),rng=random(1207);
  for(let y=0;y<n;y++){
    const line=rng()*.36;
    for(let x=0;x<n;x++){
      const k=4*(y*n+x);
      a[k]=Math.round(rng()*255);a[k+1]=Math.round((line+rng()*.64)*255);
      a[k+2]=128;a[k+3]=255;
    }
  }
  for(let i=0;i<1840;i++){
    const x=n*rng(),y=n*rng(),t=rng()*6.28,d=rng()**4*57+3;
    const dx=Math.cos(t),dy=Math.sin(t)*.61,k=rng()>.35?53:198;
    for(let j=0;j<d;j++){
      const ix=(Math.floor(x+dx*j)+n)%n,iy=(Math.floor(y+dy*j)+n)%n;
      a[4*(iy*n+ix)+2]=k;
    }
  }
  const tx=new T.DataTexture(a,n,n);
  tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.generateMipmaps=true;
  tx.minFilter=T.LinearMipmapLinearFilter;tx.magFilter=T.LinearFilter;
  tx.anisotropy=4;tx.needsUpdate=true;
  return tx;
}
export function agedAlloy(m,refined){
  const packed=coating();
  for(const mat of [m.titanium,m.slate,m.charcoal,m.pale,m.nickel,m.brass]){
    mat.onBeforeCompile=shader=>{
      shader.uniforms.coating={value:packed};
      const spec='varying vec3 localP; varying vec3 localN;\n';
      shader.vertexShader=spec+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nlocalP=position; localN=normal;');
      shader.fragmentShader=spec+'uniform sampler2D coating;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`
          #include <map_fragment>
          vec3 an=abs(normalize(localN));
          vec2 sheet=an.y>max(an.x,an.z)?localP.xz:an.x>an.z?localP.zy:localP.xy;
          vec3 polish=texture2D(coating,sheet*1.84).rgb-.5;
          float wear=texture2D(coating,sheet*.52).r-.5;
          float broad=texture2D(coating,sheet*.016).r-.5;
          float spots=texture2D(coating,sheet*.104).r-.5;
          float dirt=clamp(.34*(.5+broad)+.19*spots+.07*wear,0.,.48);
          float edgeArea=1.-smoothstep(.843,.998,max(max(an.x,an.y),an.z));
          diffuseColor.rgb*=${refined?'1.046-.48*dirt+.28*polish.b+.119*polish.g+.15*edgeArea':'1.08-dirt+.44*polish.b+.15*polish.g'};
        `)
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor+.13*polish.g+.18*wear-.36*polish.b+
            ${refined?'.136*spots+.079*broad-.067*edgeArea':'.27*spots+.13*broad'},.215,.91);
        `);
    };
    mat.customProgramCacheKey=()=> 'route/brushed-alloy/'+refined;
  }
  return packed;
}
