import {movePair,scopes} from '../../missions/act1/variants/d.mjs';
import {grid} from '../../missions/act1/variants/grid.mjs';
import {instrument} from '../../missions/act2/variants/panel.mjs';

// The B playthrough keeps the original first sight. Both stages share C's
// mirrored controls, wall collisions and keyboard lifecycle with the reviews.
export const alignmentLevels=[
  scopes[0],
  {left:['....','..#.','....','....'],right:['....','....','.#..','....'],start:[12,15],goals:[1,1]}
];
const lines=[
  '내가 착륙선 쪽 신호를 볼게.\n한쪽이 먼저 맞아도 고정하기 전까지는 두 점이 같이 움직여.',
  '송신만 맞추면 네 신호는 여기까지 와도 내 답은 안 들려.\n수신 쪽도 같이 맞춰 줘.'
];
const style=`
.align{--ice:#9ee9e2;--gold:#f4be75;--dim:#adc1c6;--rail:#39515a;background:#10191d;color:#e5f1f1;
 height:100%;display:grid;grid-template-rows:auto auto minmax(0,1fr) auto auto;gap:2cqh;
 padding:2.5cqh 3.5cqw;line-height:1.36;font-size:clamp(13px,2.12cqw,19px);font-weight:500}
.align header,.align footer,.align aside{display:flex;align-items:center;gap:1.8cqw}
.align header{border-bottom:1px solid var(--rail);padding-bottom:1.6cqh;font-size:1.05em}
.align header span{margin-left:auto;color:var(--dim);font-weight:450}
.align header b,.align aside b,.align nav b,.align .blocked{color:var(--gold)}
.align aside{padding:1.45cqh 1.6cqw;background:#1a282d;border-left:2px solid var(--gold);
 font-size:.96em;word-break:keep-all;line-height:1.48}
.align aside b{white-space:nowrap}
.align aside span{white-space:pre-line;text-wrap:balance}
.align .boards{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:2cqw;min-height:0;align-items:stretch}
.align .boards>div{display:grid;min-height:0;grid-template-rows:minmax(0,1fr)}
.align .site{display:grid;grid-template-rows:auto minmax(0,1fr);gap:1cqh;text-align:center;min-height:0}
.align .site strong,.align nav,.align footer{font-size:.9em;color:var(--dim);font-weight:500}
.align .site svg{display:block;min-height:0}
.align nav{align-self:center;text-align:center}
.align nav b{display:block;font-size:1.32em}
.align nav b+b{margin-top:2.8cqh}
.align .message{text-align:center}
.align .ready{color:var(--ice)}
.align .error{color:#ffb39f}
.align footer{justify-content:space-between;border-top:1px solid var(--rail);padding-top:1.55cqh}
.align kbd{display:inline-block;color:#e5f1f1;padding:.08em .44em;border:1px solid #59767d;border-radius:3px;font:inherit}
@container (max-width:530px){.align{font-size:12px}.align aside{font-size:11px}.align .boards{gap:1cqw}}
`;
function board(level,pair,side,stopped){
  const label=side?'수신':'송신',target=level.goals[side],aligned=pair[side]===target;
  const cells=(side?level.right:level.left).join('');
  const image=grid(level.left.length,pair[side],label+' 조준판',i=>{
    if(cells[i]==='#')return '<rect x="3" y="3" width="44" height="44" rx="2" fill="#45555b"/><path d="M5 21L21 5M5 41L41 5M19 47L47 19M39 47L47 39" stroke="#829399" stroke-width="3"/>';
    const goal=i===target?'<circle cx="25" cy="25" r="15" fill="none" stroke="var(--'+(aligned?'ice':'gold')+')" stroke-width="3"/>':'';
    return goal+(i===pair[side]?'<circle cx="25" cy="25" r="7" fill="var(--ice)"/>':'');
  });
  const state=aligned?'정렬 ✓':stopped[side]?'벽에 멈춤':'탐색';
  return '<div class="site"><strong class="'+(aligned?'ready':stopped[side]?'blocked':'')+'">'+label+'　'+state+'</strong>'+image+'</div>';
}
export function createCalibration(onMove=()=>{}){
  let stage=0,level=alignmentLevels[0],pair=level.start.slice(),stopped=[],error='',done=false,revision=0;
  const aligned=()=>pair.every((v,i)=>v===level.goals[i]);
  function press(key,down){
    if(!down)return;
    revision++;error='';
    if(key==='E'){
      if(!aligned()){error='두 점이 모두 원 안에 들어가야 고정할 수 있어요.';return;}
      if(stage===alignmentLevels.length-1){done=true;return;}
      level=alignmentLevels[++stage];pair=level.start.slice();stopped=[];
      return;
    }
    const next=movePair(level,pair,key);
    stopped=next.map((v,i)=>v===pair[i]);
    if(stopped.every(Boolean))error='양쪽이 모두 막혔어요. 방향을 바꿔 보세요.';
    else onMove();
    pair=next;
  }
  function mount(root){
    const el=root.ownerDocument.createElement('section');
    el.style.cssText='width:100%;height:100%;container-type:size';
    el.setAttribute('aria-label','△ 03 통신 모듈 정렬');
    el.innerHTML=`<style>${style}</style><div class="align">
      <header><b></b><strong>송수신 정렬</strong><span>통신 모듈　△ 03</span></header>
      <aside><b>02　/　선내</b><span></span></aside>
      <div class="boards"><div></div><nav><b>↑ ↑</b>상하 동일<b>← →</b>좌우 반전</nav><div></div></div>
      <div role="status" class="message"></div>
      <footer><span><kbd>WASD</kbd> 두 점 이동</span><span>빗금 칸 · 통과 불가</span><span><kbd>E</kbd> 고정</span></footer>
    </div>`;
    root.append(el);
    const slots=el.querySelectorAll('.boards > div'),note=el.querySelector('.message');
    let drawn=-1;
    function draw(){
      if(drawn===revision)return;
      drawn=revision;
      el.querySelector('header b').textContent='0'+(stage+1)+' / 0'+alignmentLevels.length;
      el.querySelector('aside span').textContent=lines[stage];
      slots.forEach((slot,i)=>{slot.innerHTML=board(level,pair,i,stopped);});
      note.className='message '+(error?'error':aligned()?'ready':'');
      note.textContent=error||(aligned()?'두 점이 맞았어요. E로 고정하세요.':stage?
        '한쪽을 벽에 막아 두고 다른 쪽만 움직여 보세요.':'두 점을 각자의 원 안에 넣으세요. 벽에 닿은 쪽만 멈춥니다.');
    }
    return {draw,remove:()=>el.remove()};
  }
  return instrument({mount,press,advance(){},cancel(){},done:()=>done});
}
