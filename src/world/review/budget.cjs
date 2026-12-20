// With no arguments, report the working tree. With --package, count ALL
// bytes in the specified submission files/folders, including hidden files.
// The two modes are deliberately different: a working tree isn't a release.
const fs=require('node:fs');
const path=require('node:path');
const limit=500_000_000;
const repo=path.resolve(__dirname,'../../..');

function bucket(relative){
  const parts=relative.split(path.sep);
  if(parts.includes('node_modules'))return '개발 의존성 폴더';
  if(parts.includes('.review'))return '검토용 폴더';
  if(parts[0]==='dist')return '루트 dist';
  if(parts.includes('dist'))return '하위 dist';
  return '기타 소스와 자료';
}

function measure(targets){
  const exact=targets.length>0,seen=new Set(),groups=new Map();
  let bytes=0,files=0;
  function visit(file){
    const stat=fs.lstatSync(file);
    if(stat.isSymbolicLink())throw Error('링크 대신 실제 파일로 확인해 주세요. '+file);
    if(stat.isDirectory()){
      for(const name of fs.readdirSync(file)){
        if(!exact&&name==='.git')continue;
        visit(path.join(file,name));
      }
      return;
    }
    if(!stat.isFile())throw Error('크기를 측정할 수 없는 항목입니다. '+file);
    const real=fs.realpathSync.native(file);
    if(seen.has(real))return;
    seen.add(real);
    const label=exact?(path.extname(file).toLowerCase()||'기타'):bucket(path.relative(repo,file));
    groups.set(label,(groups.get(label)||0)+stat.size);
    bytes+=stat.size;
    files++;
  }
  for(const target of exact?targets:[repo])visit(path.resolve(target));
  return {files,bytes,remaining:limit-bytes,groups:Object.fromEntries([...groups].sort((a,b)=>b[1]-a[1]))};
}

if(require.main===module){
  const [option,...targets]=process.argv.slice(2),exact=option==='--package';
  if(option&&(!exact||!targets.length))throw Error('node src/world/review/budget.cjs [--package 파일이나폴더 ...]');
  const report=measure(targets);
  if(exact&&!report.files)throw Error('제출 후보가 비어 있습니다.');
  console.log(exact?'제출 후보 전체':'작업 폴더 참고치 (.git 제외)');
  console.log(JSON.stringify(report,null,2));
  console.log((report.bytes/1e6).toFixed(3)+' MB / 500 MB');
  if(exact&&report.remaining<0)process.exitCode=1;
}
module.exports={measure,limit};
