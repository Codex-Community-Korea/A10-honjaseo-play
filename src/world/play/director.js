import {takes,launchTakes,encode,defaults,largeTakes} from './takes.mjs';
import {audition} from './audition.mjs';
import {createScore} from './score.mjs';
import {loadAudio} from './sound.js';

const $=id=>document.getElementById(id);
const storage='secondman.b.takes.1';
const padded=n=>String(n).padStart(2,'0');
function read(){
  try{return launchTakes(localStorage.getItem(storage));}catch{return defaults();}
}
export function director({pause,restore,render,route,start,settings,toggleAudio,enableMotion}){
  const choice=read();
  const board=$('board'),strip=$('strip'),list=$('list'),buttons=$('variants');
  let large=false,oldIndex=2;
  let row=0,act=0,shot,frame,last,score,audio,ready,revision=0,muted=false;
  const current=()=>takes[row][0];
  const active=()=>!board.hidden||!strip.hidden;
  const testing=()=>['shake','walk'].includes(current());
  const selected=()=>large?oldIndex:choice[current()];
  function store(){
    const code=encode(choice);
    $('code').textContent=code;
    try{localStorage.setItem(storage,code);}catch{}
  }
  function hint(i,j){
    $('tip').textContent=takes[i][3][j][1];
    $('tipTitle').textContent=takes[i][1]+'　'+(j+1);
  }
  function populate(){
    list.replaceChildren();
    for(const [i,[key,title,,variants]] of takes.entries()){
      const line=document.createElement('div');
      const heading=document.createElement('strong');
      heading.innerHTML='<small>'+padded(i+1)+'</small>'+title;
      line.append(heading);
      for(const [j,[label]] of variants.entries()){
        const b=document.createElement('button');
        b.textContent=label;
        b.setAttribute('aria-label',title+' '+(j+1)+' '+label);
        b.setAttribute('aria-pressed',choice[key]===j);
        b.onpointerenter=b.onfocus=()=>hint(i,j);
        b.onclick=()=>{row=i;act=0;watch(j);};
        line.append(b);
      }
      list.append(line);
    }
    hint(row,selected());store();
  }
  function stop(){
    revision++;
    cancelAnimationFrame(frame);
    shot?.run.destroy();shot=null;
    audio?.pause();audio?.reset();score?.pause();
    $('puzzle').hidden=$('tear').hidden=$('helmet').hidden=$('hud').hidden=true;
    strip.hidden=true;document.body.classList.remove('audition','after-power');
  }
  function open(){
    if(!active())pause();
    if(!strip.hidden)document.activeElement?.blur();
    stop();large=false;
    $('intro').hidden=$('menu').hidden=true;
    board.hidden=false;populate();
    list.children[row].children[1+selected()].focus({preventScroll:true});
    list.children[row].scrollIntoView({block:'nearest'});
  }
  function close(){
    stop();board.hidden=true;restore();
  }
  function label(){
    const [,title,info]=takes[row];
    const variants=large?largeTakes:takes[row][3];
    $('gaze').hidden=!testing();
    $('gaze').textContent=large?'시선 실험　G':'이전 확대판　G';
    const {reduced,bob}=settings();
    $('motion-on').hidden=!testing()||!(current()==='shake'?reduced:bob!==0);
    $('motion-on').textContent='흔들림 켜기';
    $('take-name').textContent=title;
    $('about').textContent=variants[selected()][1];
    $('about').title=info;
    buttons.replaceChildren();
    variants.forEach(([s],i)=>{
      const b=document.createElement('button');
      b.innerHTML='<b>'+(i+1)+'</b>'+s;
      b.setAttribute('aria-pressed',i===selected());
      b.onclick=()=>watch(i);buttons.append(b);
    });
    $('switch-motion').hidden=!['shake','walk'].includes(current());
    $('switch-motion').textContent=current()==='shake'?'보행으로　T':'착륙으로　T';
    $('device').hidden=current()!=='panel';
    $('device').textContent=['이중 조준','교대 교신','회전 접점'][act]+'　⇄';
    $('marker').textContent='준비 중';
    $('progress').style.width='0%';
    $('retry-shot').textContent='다시 보기';
  }
  function soundState(){
    const off=settings().muted;
    if(audio&&off!==muted)muted=audio.mute();
    score?.mute(off);
    $('silent').textContent=off?'소리 꺼짐':'소리 켜짐';
  }
  async function watch(i){
    stop();
    if(large)oldIndex=i;else {choice[current()]=i;store();}
    label();
    const version=revision;
    board.hidden=true;strip.hidden=false;
    document.body.classList.add('audition');
    score??=createScore();
    score.reset(current()==='music'?65:0);
    ready??=loadAudio().catch(()=>null);
    audio=await ready;
    if(version!==revision)return;
    soundState();audio?.resume();
    shot=audition(current(),large?{...choice,large:true,[current()]:oldIndex}:choice,id=>audio?.cue(id),act);
    route.doors(shot.run.g.doors);
    last=performance.now();
    tick(last);
  }
  function tick(now){
    const delta=Math.min(.18,Math.max(0,(now-last)/1000));
    last=now;
    const count=Math.ceil(delta*45);
    for(let i=0;i<count;i++)shot.advance(delta/count,route.openings);
    const {run,time,length}=shot;
    const g=run.g;
    render(run,delta);
    audio?.mix(g);score.sync(g,settings().muted);
    $('marker').textContent=shot.tag();
    $('progress').style.width=(shot.finished?100:Number.isFinite(length)?Math.min(100,time/length*100):0)+'%';
    if(shot.afterPower&&!document.body.classList.contains('after-power')){
      document.body.classList.add('after-power');
      $('about').textContent='전원 투입 이후　·　F 자동 이동　·　E 조작';
    }
    if(shot.finished){
      if(shot.afterPower){
        $('action').hidden=true;
        $('about').textContent='숨 고르기 완료　·　Space 다시 보기　·　Esc 시안 선택';
      }
      audio?.pause();score.pause();$('retry-shot').textContent='다시 보기　Space';
    }else frame=requestAnimationFrame(tick);
  }
  function preview(key){
    if(!active())pause();
    row=takes.findIndex(([id])=>id===key);
    $('intro').hidden=$('menu').hidden=true;
    watch(selected());
  }
  function motionTest(){
    if(!active())pause();
    row=!strip.hidden&&current()==='shake'?2:0;
    $('intro').hidden=$('menu').hidden=true;
    watch(selected());
  }
  $('fast').onclick=$('switch-motion').onclick=motionTest;
  $('motion-on').onclick=()=>{enableMotion(current());watch(selected());};
  function toggleGaze(){large=!large;watch(selected());}
  $('gaze').onclick=toggleGaze;
  function keyboard(e,down){
    if(e.code==='KeyT'&&down&&!e.repeat&&!$('play').disabled){motionTest();return true;}
    if(!active()){
      if(e.code!=='KeyV'||!down||e.repeat||$('play').disabled)return false;
      open();return true;
    }
    const k=e.code;
    if(k==='KeyR'&&down&&!e.repeat&&shot?.run.g.phase==='done'){
      close();start();return true;
    }
    if(down&&!e.repeat&&(k==='Escape'||k==='KeyV')){
      if(!strip.hidden)open();else close();
      return true;
    }
    if(!board.hidden)return false;
    if(!down||!e.repeat){
      if(down&&/^(Digit|Numpad)[1-5]$/.test(k))watch(Number(k.at(-1))-1);
      else if(down&&['ArrowLeft','ArrowRight'].includes(k))watch((selected()+(k==='ArrowLeft'?4:1))%5);
      else if(down&&k==='KeyG'&&testing())toggleGaze();
      else if(down&&k==='Space')watch(selected());
      else if(down&&k==='KeyM'){toggleAudio();soundState();}
      else if(shot?.run.g.panel&&/^Key[WASDE]$/.test(k))shot.run.input(k.at(-1),down);
      else if(shot?.afterPower&&/^Key[FE]$/.test(k))shot.control(k,down);
      else return false;
      return true;
    }
    return false;
  }
  $('compare').onclick=open;$('back').onclick=close;$('overview').onclick=open;
  $('retry-shot').onclick=()=>watch(selected());
  $('device').onclick=()=>{act=(act+1)%3;watch(selected());};
  $('clear').onclick=()=>{Object.assign(choice,defaults());populate();};
  $('use').onclick=()=>{close();start();};
  $('silent').onclick=()=>{toggleAudio();soundState();};
  $('copy').onclick=async()=>{
    try{
      await navigator.clipboard.writeText(encode(choice));
      $('copy').textContent='복사 완료';
    }catch{
      const range=document.createRange();range.selectNodeContents($('code'));
      getSelection().removeAllRanges();getSelection().addRange(range);
      $('copy').textContent='Ctrl + C';
    }
    setTimeout(()=>$('copy').textContent='조합 복사',1400);
  };
  return {choice,open,active,keyboard,preview,blur(){if(!strip.hidden)open();}};
}
