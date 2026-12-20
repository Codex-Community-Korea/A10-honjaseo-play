import { instrument, panel } from './panel.mjs';

const beat = 800;
const margin = 320;
const phrase = ['A', 'D', null, 'A'];
const responses = phrase.flatMap((key, i) => key ? [{ key, at: (i + 4.5) * beat }] : []);

export function createPuzzle({ round = 1 } = {}) {
  let mode = 'idle', origin = 0, hit = 0, message = '';
  function reset(reason) {
    message = reason;
    mode = 'idle';
    hit = 0;
  }
  function advance(now) {
    if (mode === 'reply' && now - origin > responses[hit].at + margin) {
      reset('박자를 놓쳤습니다. 동료의 신호를 다시 받으세요.');
    }
  }
  function press(key, down, now) {
    if (!down) {
      if (mode === 'send' && key === 'E') mode = 'done';
      return;
    }
    if (mode === 'idle') {
      if (key === 'E') {
        origin = now;
        mode = 'reply';
        message = '';
      }
    } else if (mode === 'ready') {
      if (key === 'E') mode = 'send';
    } else if (mode === 'reply') {
      const t = now - origin;
      const note = responses[hit];
      if (t < 4 * beat) return; // 동료가 말할 때는 송신 잠금
      if (Math.abs(t - note.at) > margin) {
        reset(t >= 6 * beat && t < 7 * beat ? '셋째 박은 쉬세요.' : '조금 빠릅니다. 아래 칸이 찰 때 누르세요.');
      } else if (key !== note.key) {
        reset('동료가 보낸 방향과 다릅니다.');
      } else if (++hit === responses.length) {
        mode = 'ready';
      }
    }
  }
  function mount(root) {
    const lanes = ['동료', '나'].map((who, row) => `
      <div class="lane"><strong>${who}<small>${row ? 'TX' : 'RX'}</small></strong>
        <div class="beats">${phrase.map(() => '<div class="pulse"></div>').join('')}<i></i></div>
      </div>`).join('');
    const { el, report, remove } = panel(root, 'act2b', round, '교대 교신',
      '동료 → 나  ·  한 박자 0.8초', `<div class="duplex">${lanes}</div>`, style);
    const cells = [...el.querySelectorAll('.pulse')];
    const bars = [...el.querySelectorAll('.beats i')];
    let previous;
    function draw(now) {
      const active = mode === 'reply';
      const count = mode === 'idle' ? 0 : active ? (now - origin) / beat : 8;
      const step = Math.floor(count);
      bars.forEach((bar, row) => {
        bar.hidden = !active || Math.floor(step / 4) !== row;
        if (!bar.hidden) bar.style.left = (count % 4) * 25 + '%';
      });
      const canPress = active && Math.abs(now - origin - responses[hit].at) <= margin;
      const state = [mode, step, hit, canPress, message].join('/');
      if (previous === state) return;
      previous = state;
      cells.forEach((cell, i) => {
        const slot = i % 4;
        const revealed = mode !== 'idle' && step >= slot;
        const present = active && step === i && (i < 4 || !phrase[slot] || canPress);
        const matched = i > 3 && (phrase[slot] ? hit >= phrase.slice(0, slot + 1).filter(Boolean).length : step > i);
        cell.className = 'pulse' + (matched ? ' passed' : present ? ' active' : '');
        cell.textContent = !revealed ? '·' : matched ? '✓' : phrase[slot] ?? '쉼';
      });
      if (mode === 'idle') return report(message ? 'E  다시 받기' : 'E  수신 시작',
        message || '동료의 네 박자를 보고 아래 줄에서 같은 박자로 답하세요.', message ? 'error' : '');
      if (mode === 'ready') return report('E  송신', '복창 일치 · E를 눌렀다 떼세요.');
      if (mode === 'send') return report('E  떼기', '송신 중');
      if (mode === 'done') return report('수신 대기', '복창 송신 완료', 'done');
      if (step < 4) return report('동료 교신 중', step === 3 ? '곧 내 차례입니다. A를 준비하세요.' : '윗줄의 신호를 보세요. 아직 누르지 마세요.');
      if (step === 6) return report('한 박자 쉬기', '키를 누르지 마세요. 마지막은 A입니다.');
      if (hit > step - 4) return report('일치', hit === 2 ? '다음은 한 박자 쉽니다.' : '다음은 D입니다.');
      report((canPress ? '지금 ' : '준비  ') + responses[hit].key, '동료의 신호에 맞춰 아래 줄을 채우세요.');
    }
    return { draw, remove };
  }
  return instrument({
    mount, press, advance, done: () => mode === 'done',
    cancel() { if (mode !== 'idle') reset('교신 중단 · 동료 신호를 다시 받으세요.'); },
  });
}

const style = `
.act2b .duplex {display:grid;gap:10px;grid-template-rows:repeat(2,1fr)}
.act2b .lane {--channel:var(--rx);display:flex;align-items:stretch;color:var(--channel)}
.act2b .lane + .lane {--channel:var(--tx)}
.act2b .lane strong {display:grid;align-content:center;gap:3px;width:15%;font-size:clamp(17px,3cqw,23px)}
.act2b .lane small {font:600 14px Consolas,monospace;letter-spacing:.15em}
.act2b .beats {position:relative; display:grid; grid-template-columns:repeat(4,1fr);flex:1;
 background:#0b1418; border:1px solid var(--line)}
.act2b .pulse {display:grid;place-items:center;border-right:1px solid var(--line);color:var(--channel);
 font:700 clamp(24px,5cqw,44px)/1 system-ui,sans-serif}
.act2b .lane + .lane .pulse {color:#94a7aa}
.act2b .lane .beats .active {background:var(--channel);color:#10191d}
.act2b .lane .beats .passed {color:var(--rx);background:#1a3436}
.act2b .beats i {position:absolute;inset-block:0;border-left:2px solid white;box-shadow:0 0 5px #fff5}
`;
