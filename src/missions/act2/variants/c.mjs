import { instrument, panel } from './panel.mjs';

// 송신을 시작하기 전에는 빈 구간이 몇 번 지나가도 실패하지 않는다.
const cycle = 4400;
const start = 1300;
const lengths = [1000, 1800];
const tolerance = 350;
const pos = ms => (ms / cycle * 100) + '%';

export function createPuzzle({ round = 1 } = {}) {
  let part = 0, origin = 0, txAt = null, error = '';
  const done = () => part === lengths.length;
  const phase = now => (now - origin) % cycle;
  const end = () => start + lengths[part];

  function restart(now, reason) {
    origin = now;
    txAt = null;
    error = reason;
  }
  function advance(now) {
    if (txAt !== null && now > origin + end() + tolerance) {
      restart(now, '송신이 깁니다. 손을 떼고 다시 시도하세요.');
    }
  }
  function press(key, down, now) {
    if (key !== 'E') return;
    if (down) {
      const t = phase(now);
      if (Math.abs(t - start) > tolerance) {
        restart(now, '첫 띠에 들어올 때 눌러 주세요.');
        return;
      }
      origin = now - t;
      txAt = t;
      error = '';
    } else if (txAt !== null) {
      if (now - origin < end() - tolerance) {
        restart(now, '송신이 짧습니다. 두 번째 띠까지 유지하세요.');
      } else {
        part++;
        restart(now, '');
      }
    }
  }

  function mount(root) {
    const { el, report, remove } = panel(root, 'act2c', round, '채널 틈새', 'E 누르기  →  유지  →  떼기', `
      <div class="wave">
        <div class="packets"><b></b><b></b></div>
        <div class="channel" aria-hidden="true">
          <div class="noise"></div>
          <div class="window"><span>송신 구간</span><i></i></div>
          <div class="noise"></div>
          <div class="edge"><strong>누르기</strong></div>
          <div class="edge"><strong>떼기</strong></div>
          <div class="pointer"></div>
        </div>
      </div>`, style);
    const packets = [...el.querySelectorAll('.packets b')];
    const edges = [...el.querySelectorAll('.edge')];
    const noise = [...el.querySelectorAll('.noise')];
    const pointer = el.querySelector('.pointer');
    const gap = el.querySelector('.window');
    const pulse = el.querySelector('.window i');
    noise.forEach(side => {
      side.innerHTML = Array.from({length: 28}, (_, i) =>
        `<i style="height:${22 + Math.round(Math.abs(Math.sin(i * 2.35 + 1)) * 49)}%"></i>`).join('');
    });
    let prev;
    function draw(now) {
      const t = phase(now);
      const last = done() ? cycle : end();
      const held = txAt !== null;
      pointer.style.left = pos(t);
      pulse.style.right = pos(cycle - t);
      const open = Math.abs(t - (held ? last : start)) <= tolerance;
      const state = [part, held, open, t > start + tolerance, error].join('/');
      if (state === prev) return;
      prev = state;
      packets.forEach((p, i) => {
        p.textContent = (part > i ? '✓ ' : '0' + (i + 1) + '  ') + (i ? '긴 송신' : '짧은 송신');
        p.className = part === i ? 'current' : part > i ? 'sent' : '';
      });
      if (done()) return report('수신 대기', '두 구간 송신 완료', 'done');
      edges.forEach((edge, i) => {
        edge.style.left = pos((i ? last : start) - tolerance);
        edge.style.width = pos(2 * tolerance);
        edge.classList.toggle('lit', i === Number(held) && open);
      });
      noise[0].style.width = pos(start - tolerance);
      noise[1].style.width = pos(cycle - last - tolerance);
      gap.querySelector('span').style.left = pos((start + last) / 2);
      pulse.hidden = !held;
      pulse.style.left = pos(txAt ?? start);
      if (held) return report(open ? '지금 E 떼기' : 'E 유지', '세로선이 떼기 띠에 닿을 때 손을 떼세요.');
      if (open) return report('지금 E 누르기', '누른 채로 다음 띠까지 기다리세요.');
      report(t > start ? '다음 기회 대기' : 'E 준비', error || '세로선이 첫 띠에 오면 E를 누르고 두 번째 띠에서 떼세요.', error ? 'error' : '');
    }
    return { draw, remove };
  }
  return instrument({ mount, press, advance, done,
    cancel(now) { restart(now, txAt === null ? '' : '송신 중단 · 이 구간만 다시 보내세요.'); },
  });
}

const style = `
.act2c .wave {display:grid;grid-template-rows:auto 1fr;gap:12px}
.act2c .packets {display:flex;gap:12px}
.act2c .packets b {width:50%;border-bottom:2px solid #33494e;padding:0 0 8px;color:#95abb0;font-size:16px}
.act2c .packets .current {color:var(--tx);border-color:currentColor}
.act2c .packets .sent {color:var(--rx);border-color:currentColor}
.act2c .channel {border:1px solid var(--line);background:repeating-linear-gradient(to right,#203237 0 1px,transparent 1px 5%) #0a1417;position:relative}
.act2c .noise {position:absolute;inset-block:0;display:flex;align-items:center;justify-content:space-evenly;background:#22313666}
.act2c .noise i {width:2%;background:#576f74}
.act2c .noise:nth-child(3) {right:0}
.act2c .window {position:absolute;inset:0}
.act2c .window span {position:absolute;bottom:9%;transform:translateX(-50%);font-size:15px;color:var(--rx)}
.act2c .window i {position:absolute;top:48%;height:4%;background:var(--rx);box-shadow:0 0 12px #9ee9e299}
.act2c .edge {position:absolute;inset-block:0;border-inline:1px dashed var(--tx);background:#f4be7512;color:var(--tx);text-align:center}
.act2c .edge strong {display:inline-block;margin-top:10px;font-size:16px}
.act2c .edge.lit {background:#f4be7533;border-inline-style:solid}
.act2c .edge.lit strong {background:var(--tx);color:#10191d;padding:1px 4px}
.act2c .pointer {position:absolute;inset-block:0;width:2px;background:white;box-shadow:0 0 8px white}
.act2c .pointer::after {content:'';position:absolute;bottom:0;left:-6px;border:7px solid transparent;border-bottom:9px solid white}
`;
