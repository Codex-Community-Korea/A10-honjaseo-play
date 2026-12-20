import { drawRotors } from './rotor.mjs'

const css = `
.act4 {
  position:relative;
  --ink:#e5f1f1; --test:#9ee9e2; --focus:#f4be75; --fault:#ff8b76;
  --wire:#87989c; --base:#10191d;
  background:var(--base); color:var(--ink); width:100%; height:100%;
  display:grid; grid-template-rows:auto minmax(0,1fr) auto; container-type:inline-size;
  font:500 15px/1.35 system-ui,"Malgun Gothic",sans-serif;
  font-variant-numeric:tabular-nums; letter-spacing:0; text-align:left;
}
.act4 .connected {position:absolute;inset:0;display:grid;place-items:center;background:#04101375}
.act4 .connected strong {color:var(--test);background:#0b1e22f5;border:1px solid #83beba;padding:1em 2em;font:600 clamp(16px,3cqw,26px) Pretendard,sans-serif}
.act4 .head,.act4 .lever {
  display:flex; align-items:center; justify-content:space-between; gap:8px;
  padding:10px 2%; font-size:clamp(13px,2cqw,17px);
}
.act4 .head {
  background:linear-gradient(165deg,#161f22,#090e10 84%);
  border-bottom:1px solid #020506; box-shadow:inset 0 -1px #252e30;
}
.act4 .target {display:flex; align-items:center; gap:.5em}
.act4 .target svg {width:1.8em; height:1.4em; color:var(--test)}
.act4 .keys {color:#c2cfd0}
.act4 code {color:var(--focus)}
.act4 code,.act4 .lever span {font:600 1em/1.35 Consolas,"Malgun Gothic",monospace}
.act4 .plate {
  position:relative; min-height:0;
  background:radial-gradient(ellipse at 35% 0%,#1d2629,#101618 57%,#080c0e);
  box-shadow:inset 0 5px 14px #0009,inset 0 -1px #2a3132;
}
.act4 .plate canvas,.act4 .diagram {
  display:block; position:absolute; inset:0; width:100%; height:100%; object-fit:contain;
}
.act4 .lever {
  border:2px solid #080c0e; min-height:36px; box-sizing:content-box;
  background:linear-gradient(#12181a,#070b0d); box-shadow:inset 0 1px #2b3435;
}
.act4 .lever.selected {border-color:var(--focus); box-shadow:inset 0 0 10px #f4be7524}
.act4 .lever strong {
  white-space:nowrap; padding:.35em .75em; border-radius:3px;
  background:linear-gradient(#2c3537,#14191b); box-shadow:inset 0 1px #535d60,0 1px 3px #000;
}
.act4 .lever strong:empty {display:none}
.act4 .lever.selected strong {color:var(--focus)}
.act4 .ready {color:var(--test)}
.act4 .fault {color:var(--fault)}
.act4 .numbers {font:600 17px Consolas,monospace; paint-order:stroke; stroke:#080d0e; stroke-width:3px}
.act4 .label {font-size:19px; font-weight:650}
@container (max-width:520px) {
  .act4 .head,.act4 .lever {flex-direction:column; gap:3px; padding:6px}
}
`

const mark = n => String(n + 1).padStart(2, '0')
const x = i => 146 + (i % 5) * 98
const y = i => 49 + Math.floor(i / 5) * 98
const ports = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]]

function contact(mask, i, live, selected) {
  const color = live ? 'var(--test)' : 'var(--wire)'
  const pins = ports.filter(([bit]) => mask & bit)
  const track = pins.map(([, dx, dy]) => `M0 0L${dx * 49} ${dy * 49}`).join('')
  return `<g transform="translate(${x(i)} ${y(i)})" stroke="${color}">
    ${selected ? '<path d="M-43 -28v-15h15 M28 -43h15v15 M43 28v15H28 M-28 43h-15V28" stroke="var(--focus)" stroke-width="3.5"/>' : ''}
    <text x="-39" y="-25" fill="${selected ? 'var(--focus)' : '#ccd6d6'}" class="numbers">${mark(i)}</text>
    <path d="${track}" stroke="#040708" stroke-width="9"/>
    ${live ? `<path d="${track}" stroke-width="13" opacity=".12"/>` : ''}
    <path d="${track}" stroke-width="${live ? 7 : 4}"/>
    ${ports.map(([bit, dx, dy]) => mask & bit
      ? `<circle cx="${dx * 33}" cy="${dy * 33}" r="5" fill="${color}"/>
         <circle cx="${dx * 33 - 1}" cy="${dy * 33 - 1.5}" r="1.8" stroke="none" fill="#fff" opacity=".55"/>`
      : `<circle cx="${dx * 33}" cy="${dy * 33}" r="3.5" stroke="#434d50" fill="#030506"/>`).join('')}
    <g stroke-width="3" fill="${live ? color : 'var(--base)'}">
      ${pins.length === 3
        ? '<path d="M-10 0L0 -10L10 0L0 10Z"/>'
        : '<circle r="8"/>'}
    </g>
  </g>`
}

const hatch = 'M-18 11V-6l7-7h22l7 7v17z M-9 11V-5h6v16 M3 11V-5h6v16'
const wrench = 'M-14 10L-2 -2Q-5 -16 8 -14L3 -8L9 -2L15 -8Q17 5 4 4L-8 16Z'

function load(row, linked) {
  const service = row === 1
  const color = linked ? (service ? 'var(--fault)' : 'var(--test)') : 'var(--wire)'
  const label = ['거주동 1', '정비선', '거주동 2'][row]
  return `<g transform="translate(587 ${49 + row * 98})" stroke="${color}">
    <path d="M0 0H35" stroke-width="${linked ? 7 : 3}"/>
    <circle cx="35" r="11" fill="#050708" stroke="#3a4142" stroke-width="2"/>
    <circle cx="35" r="7" fill="${linked ? color : '#151f22'}" stroke-width="2"/>
    <ellipse cx="33" cy="-3" rx="3" ry="1.6" fill="#fff" stroke="none" opacity="${linked ? 0.76 : 0.26}"/>
    <path transform="translate(68 0)" d="${service ? wrench : hatch}" stroke-width="3"/>
    <text x="98" y="-4" class="label" fill="var(--ink)" stroke="none">${label}</text>
    <text x="98" y="21" class="label" fill="${color}" stroke="none">${linked ? '연결' : '분리'}</text>
  </g>`
}

function diagram({ pins, cursor, breaker, circuit: { live, outputs, gaps } }) {
  return `<g stroke="var(--test)" stroke-width="3">
      <path d="M26 133H65V161H26Z M34 127H42M49 127H57M32 147H42M37 142V152M49 147H59"/>
      <path d="M65 147H97" stroke-width="7"/>
      <text x="46" y="190" class="label" text-anchor="middle" fill="var(--test)" stroke="none">전원</text>
    </g>
    ${pins.map((mask, i) => contact(mask, i, live.has(i), !breaker && cursor === i)).join('')}
    ${outputs.map((linked, row) => load(row, linked)).join('')}
    ${gaps.map(({ i, side }) => {
      const [, dx, dy] = ports.find(([bit]) => bit === side)
      return `<g transform="translate(${x(i) + dx * 49} ${y(i) + dy * 49})">
        <circle r="11" fill="var(--base)"/>
        <path d="M-6 -6L6 6M-6 6L6 -6" stroke="var(--fault)" stroke-width="4"/>
      </g>`
    }).join('')}`
}

function gapLabel({ i, inlet, next, label }) {
  if (inlet) return `전원–${mark(i)}`
  return next === null ? `${mark(i)} ${label}` : `${mark(i)}–${mark(next)}`
}

function diagnosis({ circuit: { ready, gaps, outputs }, rejected, done }) {
  if (done) return '전원 투입'
  if (ready) return '거주동 두 회선 연결 · 투입 가능'
  const reason = outputs[1] ? '정비선을 분리하세요'
    : gaps.length ? `${gaps.map(gapLabel).join(', ')} 끊김` : '거주동 두 회선을 연결하세요'
  return (rejected ? '투입 차단 · ' : '시험 신호 · ') + reason
}

export function mountPanel(root) {
  const el = root.ownerDocument.createElement('div')
  el.className = 'act4'
  el.innerHTML = `<style>${css}</style>
    <div class="head">
      <strong class="target">
        <svg viewBox="-20 -16 40 32" aria-hidden="true">
          <path d="${hatch}" stroke="currentColor" stroke-width="3" fill="none"/>
        </svg>
        거주동 1·2 연결 · 정비선 분리
      </strong>
      <span class="keys"></span>
    </div>
    <div class="plate">
      <canvas width="1560" height="636" aria-hidden="true"></canvas>
      <svg class="diagram" viewBox="0 -12 780 318" fill="none" role="img" aria-label="배선 시험"></svg>
    </div>
    <div class="lever"><span role="status"></span><strong class="keys"></strong></div>`
  root.append(el)
  // 캔버스와 SVG 모두 같은 비율로 중앙에 맞춘다. viewBox 위쪽 여백은 12다.
  drawRotors(el.querySelector('canvas'), Array.from({ length: 15 }, (_, i) => [x(i), y(i) + 12]))
  const board = el.querySelector('.diagram')
  const keys = el.querySelector('.keys')
  const lever = el.querySelector('.lever')
  const message = el.querySelector('[role=status]')
  const action = el.querySelector('.lever strong')
  return {
    update(state) {
      const { breaker, circuit, rejected, done, cursor } = state
      board.innerHTML = diagram(state)
      const selection = breaker ? '투입기' : `접점 ${mark(cursor)}`
      board.setAttribute('aria-label', `배선 시험, ${selection} 선택. ${diagnosis(state)}`)
      keys.innerHTML = breaker ? '<code>W</code> 접점으로 돌아가기' : '<code>WASD</code> 이동　<code>E</code> 시계 방향 회전'
      lever.classList.toggle('selected', breaker)
      message.textContent = diagnosis(state)
      message.className = circuit.ready ? 'ready' : rejected || circuit.outputs[1] ? 'fault' : ''
      if (state.automatic) {
        action.textContent = done ? '' : '연결 시 자동으로 전원 공급'
        if (done) {
          keys.textContent = ''
          el.insertAdjacentHTML('beforeend', '<div class="connected" role="status"><strong>전원이 연결되었습니다.</strong></div>')
        }
        return
      }
      action.innerHTML = done ? '' : breaker ? '<code>E</code> 전원 투입' : '아래 칸에서 <code>S</code> ↓ 투입기 선택'
    },
    remove() { el.remove() },
  }
}
