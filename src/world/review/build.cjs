const {buildSync}=require('esbuild');
const fs=require('node:fs');
const {packAtlas}=require('./pack.cjs');
const path=require('node:path');

const threeDir=path.resolve(path.dirname(require.resolve('three')),'..');
const license=fs.readFileSync(path.join(threeDir,'LICENSE'),'utf8');
const study=process.argv.includes('--study');
const play=study||process.argv.includes('--play');
const route=play||process.argv.includes('--route');
const folder=study?path.resolve(__dirname,'../study'):play?path.resolve(__dirname,'../play'):route?path.resolve(__dirname,'../route'):__dirname;
const caches=['cabin','moon'].map(k=>path.resolve(__dirname,'../../../assets/world/lighting/'+k+'.rgb'));
const baked=route&&caches.every(f=>fs.existsSync(f))?caches.map(f=>packAtlas(fs.readFileSync(f))):[];
const assets=path.resolve(__dirname,'../../../assets/world');
const font=fs.readFileSync(path.join(assets,'fonts/PretendardVariable.woff2'),'base64');
const ofl=fs.readFileSync(path.join(assets,'fonts/Pretendard-OFL.txt'),'utf8');
const typeCSS="@font-face{font-family:Pretendard;font-weight:45 920;font-style:normal;font-display:block;src:url(data:font/woff2;base64,"+font+") format('woff2')}";
const withAudio=play||!route;
const clips={};
const foleyDir=path.join(assets,'foley');
const manifest=path.join(foleyDir,'manifest.json');
const foley=withAudio?JSON.parse(fs.readFileSync(manifest,'utf8')):{};
for(const [id,file] of Object.entries(foley.clips??{})){
  clips[id]=fs.readFileSync(path.join(foleyDir,file),'base64');
}
const credits=foley.clips?fs.readFileSync(path.join(foleyDir,'credits.txt'),'utf8'):'';
if(withAudio)for(const file of ['factoryBuzzer.mp3','shuttle.wav','jet.wav','touchdown.wav','carrier.mp3','static.mp3','breath.mp3']){
  clips[path.parse(file).name]=fs.readFileSync(path.join(assets,'freesound',file),'base64');
}
const result=buildSync({
  define:{BAKED_ROUTE:JSON.stringify(baked),SFX_CLIPS:JSON.stringify(clips),FOLEY_FX:JSON.stringify(foley.fx??{})},
  entryPoints:[path.join(folder,study?'compare.js':play?'game.js':route?'tour.js':'review.js')],
  nodePaths:(process.env.NODE_PATH||'').split(path.delimiter).filter(Boolean),
  bundle:true,minify:true,write:false,format:'iife',target:'es2022',legalComments:'inline'
});
// Use Pretendard on labels from E's hull and A's optional test equipment
// only in these independent B builds. Wait before painting any textures.
const script=result.outputFiles[0].text.replace(/px (?:Arial\b|(?:Consolas,\s*)?monospace\b)/g,'px Pretendard');
const html=fs.readFileSync(path.join(folder,'template.html'),'utf8')
  .replace('<style>',()=>'<style>'+typeCSS)
  .replace('<script>/* bundle */</script>',()=>'<script>document.fonts.load("400 16px Pretendard","A가0").then(()=>{ /* bundle */ });</script>')
  .replace('/* styles */',()=>fs.readFileSync(play?path.join(folder,study?'compare.css':'game.css'):path.join(__dirname,'review.css'),'utf8')+(play&&!study?fs.readFileSync(path.join(folder,'director.css'),'utf8'):''))
  .replace('CAPSULE_PNG',()=>fs.readFileSync(path.join(assets,'../opening/v1/SECOND-MAN-Main-Capsule-v1.png'),'base64'))
  .replace('/* bundle */',()=>script.replace(/<\/script/gi,'<\\/script'));
fs.writeFileSync(path.join(__dirname,study?'../descent.html':play?'../play.html':route?'../route.html':'../preview.html'),html+'\n<!-- Three.js\n'+license+'\n-->\n<!-- Pretendard\n'+ofl+'\n-->\n'+
  (withAudio?'<!-- Freesound CC0 recordings\n'+fs.readFileSync(path.join(assets,'freesound/credits.txt'),'utf8')+'\n'+credits.replace(/-->/g,'')+'\n-->\n':''));
