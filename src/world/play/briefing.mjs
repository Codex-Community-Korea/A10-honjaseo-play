// A mission brief lives in the instrument slot, before the interactive
// instrument exists. The same gate is used in play and in the scene viewer.
export const briefings={
  configure:{
    location:'임무 01　/　선내 작업대',
    title:'통신 모듈 정렬',
    goal:'두 단계에서 송신점과 수신점을 각자의 원 안에 맞춰 고정하세요.',
    why:'월면의 △ 03 통신대에 이 모듈을 설치할 예정입니다. 양쪽을 모두 맞춰야 착륙선에서 보낸 답신도 들을 수 있습니다.',
    action:'정렬 시작',
    icon:'<circle cx="24" cy="24" r="14"/><path d="M24 3v12m0 18v12M3 24h12m18 0h12"/><circle cx="24" cy="24" r="3" fill="currentColor"/>'
  },
  test:{
    location:'임무 01　/　월면 통신대　△ 03',
    title:'교신 시험',
    goal:'02가 보낸 네 박자를 보고 같은 리듬으로 답하세요.',
    why:'02는 착륙선에 남아 있습니다. 방금 설치한 모듈로 신호가 양방향으로 오가는지 확인해야 합니다.',
    action:'시험 시작',
    icon:'<path d="M4 21v6m7-14v22m7-29v36m6-25v14m7-20v26m7-21v16m6-11v6"/>'
  },
  circuit:{
    location:'임무 02　/　월면 배전반',
    title:'거주동 전력 공급',
    goal:'거주동 1·2를 전원에 연결하고 정비선은 분리하세요. 배선이 맞으면 전원이 자동으로 들어옵니다.',
    why:'전원이 들어와야 02가 거주동의 기압계를 읽고 안으로 들어가도 될지 판단할 수 있습니다.',
    action:'배선 시작',
    icon:'<circle cx="7" cy="24" r="4"/><circle cx="41" cy="9" r="4"/><circle cx="41" cy="39" r="4"/><path d="M11 24h10V9h16M21 24v15h16M30 24h5m5 0h4"/>'
  }
};
const style=`
.brief{width:100%;height:100%;container-type:size;color:#e9eeed;background:linear-gradient(122deg,#19262b,#10181c 72%);font-weight:450}
.brief article{height:100%;display:grid;grid-template-rows:auto 1fr auto;padding:6cqh 5.5cqw 5cqh;gap:3cqh;overflow:auto}
.brief header{display:flex;align-items:center;gap:3cqw;border-bottom:1px solid #425359;padding-bottom:4cqh}
.brief svg{color:#a6d6cf;width:8cqw;flex-shrink:0}
.brief small,.brief dt{color:#edc08d;font-size:clamp(12px,2.28cqw,16px);font-weight:550;letter-spacing:.06em}
.brief h2{margin:1.5cqh 0 0;font-size:clamp(21px,4.5cqw,32px);line-height:1.15;font-weight:620;letter-spacing:-.025em}
.brief dl{display:grid;grid-template-columns:max-content 1fr;gap:3.4cqh 4cqw;align-content:center;margin:0}
.brief dt{padding-top:.22em}
.brief dd{margin:0;word-break:keep-all;text-wrap:pretty;font-size:clamp(14px,2.85cqw,20px);line-height:1.52;font-weight:550}
.brief dd:last-child{grid-column:2;color:#bac8cc;font-size:clamp(13px,2.55cqw,18px);font-weight:430}
.brief button{justify-self:end;display:flex;align-items:center;gap:12px;border:1px solid #8aafa9;padding:1.7cqh 3.3cqw;background:#223b3d;color:#d3f5ef;font-size:clamp(14px,2.55cqw,18px);font-weight:550;cursor:pointer}
.brief kbd{display:inline-grid;place-items:center;min-width:1.6em;height:1.6em;border:1px solid #9ccec8;font-size:.9em;border-radius:3px}
.brief button:hover,.brief button:focus-visible{outline:1px solid #e4ede9;outline-offset:2px;background:#315155}
@container (max-height:280px){.brief article{padding-block:3cqh}.brief header{padding-bottom:2cqh}.brief dl{row-gap:2cqh}.brief dd{font-size:14px}.brief svg{width:6cqw}.brief h2{font-size:19px}}
`;
export function createBriefing(phase,begin){
  const info=briefings[phase];
  let el,closed=false;
  function start(){if(!closed)begin();}
  function mount(root){
    if(el||closed)return;
    el=root.ownerDocument.createElement('section');
    el.className='brief';
    el.setAttribute('aria-label',info.title+' 안내');
    el.innerHTML=`<style>${style}</style><article>
      <header><svg viewBox="0 0 48 48" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none" aria-hidden="true">${info.icon}</svg>
        <div><small>${info.location}</small><h2>${info.title}</h2></div></header>
      <dl><dt>목표</dt><dd>${info.goal}</dd><dd>${info.why}</dd></dl>
      <button type="button"><kbd>E</kbd> ${info.action}</button>
    </article>`;
    el.querySelector('button').onclick=start;
    root.append(el);
  }
  return {briefing:true,mount,input(key,down){if(key==='E'&&down)start();},cancel(){},
    destroy(){closed=true;el?.remove();el=null;}};
}
