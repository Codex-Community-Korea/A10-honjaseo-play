// Regenerate only when static surfaces, lighting or the Three version changes.
// Build route.html first. Runtime also works without these two cached atlases.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const dest=path.resolve(__dirname,'../../../assets/world/lighting');
(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    const p=await b.newPage({viewport:{width:640,height:360},offline:true});
    p.on('console',e=>{if(e.type()==='error')console.error(e.text());});
    p.on('pageerror',e=>console.error(e));
    const url=pathToFileURL(path.resolve(__dirname,'../route.html'));
    url.search='?bake=1';
    await p.goto(url.href,{timeout:300000});
    const result=await p.evaluate(()=>window.routeAtlases);
    if(result?.length!==2)throw Error('Missing cabin or lunar reflection');
    const maps=result.map(s=>Buffer.from(s,'base64'));
    for(const b of maps){
      const mean=b.reduce((a,x)=>a+x,0)/b.length;
      if(b.length!==419328||mean<1||mean>247)throw Error('Invalid PMREM '+b.length+' / '+mean);
      console.log(b.length,mean.toFixed(2));
    }
    fs.mkdirSync(dest,{recursive:true});
    for(const [i,name] of ['cabin','moon'].entries())fs.writeFileSync(path.join(dest,name+'.rgb'),maps[i]);
  }finally{await b.close();}
})();
