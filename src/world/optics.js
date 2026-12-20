import * as T from 'three';

// Fixed exposure for review. Depth samples describe nearby contact, never
// the distant mountains seen through the forward window.
export function optics(renderer,scene,camera,samples=4) {
  const size = new T.Vector2();
  const hdr = renderer.extensions.has('EXT_color_buffer_float');
  const buffer = new T.WebGLRenderTarget(1,1,{
    type:hdr ? T.HalfFloatType : T.UnsignedByteType,
    colorSpace:hdr ? T.LinearSRGBColorSpace : T.SRGBColorSpace,
    depthTexture:new T.DepthTexture(1,1),
    samples:Math.min(samples,renderer.capabilities.maxSamples)
  });
  const pass = new T.ShaderMaterial({
    uniforms:{
      source:{value:buffer.texture}, depth:{value:buffer.depthTexture}, tone:{value:0},
      size:{value:size}, near:{value:camera.near}, far:{value:camera.far}
    },
    depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){ coord=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`
      uniform sampler2D source,depth;
      uniform vec2 size;
      uniform float near,far,tone;
      varying vec2 coord;
      float zAt(vec2 u){
        float d=texture2D(depth,u).x;
        return near*far/(far-d*(far-near));
      }
      float hash(vec2 screen){
        return fract(52.9829189*fract(dot(screen,vec2(.06711056,.00583715))));
      }
      void main(){
        vec2 uv=coord;
        vec3 col=texture2D(source,uv).rgb;
        float z=zAt(uv);
        vec2 delta=uv-.5;
        float grain=hash(gl_FragCoord.xy);
        float occlusion=0.;
        vec3 halo=vec3(0.);
        // Paired samples cancel first-order depth changes on a sloping pane.
        vec2 v=vec2(cos(grain*3.14), sin(grain*3.14));
        for (int i=0;i<9;i++){
          float r=float(i)+1.;
          vec2 d=v*(1.+.34*r*r)/vec2(1280.,720.);
          if(z<3.2){
            float a=z-zAt(uv+d);
            float b=z-zAt(uv-d);
            float bias=.0008*z;
            float q=max(a,b);
            float curvature=a+b;
            occlusion+=smoothstep(bias,bias*6.,q)*
                smoothstep(0.,bias*4.,curvature)*(1.-smoothstep(.01,.19,q));
          }
          vec3 light=texture2D(source,uv+d).rgb;
          halo+=max(light-.19,0.) / (1. + light);
          v=mat2(-.73737,.67549,-.67549,-.73737)*v;
        }
        col *= 1.-.088*occlusion;
        col += .013*halo;
        // Gentle rolloff on the sunlit surface and lamp. Keep small highlights.
        col *= 1.08-.65*dot(delta,delta);
        col = col*(1.+col*.16)/(1.+col*.67);
        // Independent B colour studies. The default treatment has no tint.
        if(tone>0.5){
          float y=dot(col,vec3(.2126,.7152,.0722));
          float weight=1.-smoothstep(.2,.72,y);
          vec3 filterColour=tone<1.5?vec3(.77,1.025,1.275):vec3(1.165,1.0,.805);
          col*=mix(vec3(1.),filterColour,weight);
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=.022*(grain-.5);
      }`
  });
  const screen = new T.Mesh(new T.PlaneGeometry(2,2),pass);
  screen.frustumCulled=false;
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
  return {
    render(tone=0){
      pass.uniforms.tone.value=tone;
      renderer.getDrawingBufferSize(size);
      buffer.setSize(size.x,size.y);
      renderer.setRenderTarget(buffer);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      renderer.render(screen,ortho);
    },
    dispose(){buffer.dispose();screen.geometry.dispose();pass.dispose();}
  };
}
