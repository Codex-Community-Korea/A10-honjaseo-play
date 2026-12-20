// Shared by the studio, the server and the offline tests. Only the words come from V23.
export const model = 'gpt-realtime-2.1-mini';
export const voices = ['cedar', 'ash'];
export const speeds = [0.95, 1, 1.05, 1.10, 1.15];
export const sampleRate = 24000;

// D · SECOND-MAN-opening.json, 47.05 s cut. Keep a standalone fallback.
const windows = [
  [1.288, 3.808], [13.637, 15.317], [24.905, 26.741],
  [28.311, 31.475], [33.474, 34.694], [36.500, 37.420]
];

export function defaultCut(script) {
  if (script.length !== windows.length) throw Error('원문 여섯 줄을 확인하세요.');
  return readCut({opening: {
    durationSec: 47.05, music: { startSec: 5 },
    narration: windows.map(([startSec, voiceEndSec], i) => ({
      ...script[i], id: 'n' + (i + 1), startSec, voiceEndSec
    }))
  }}, script);
}

export function readCut(json, script) {
  const {durationSec, narration, music} = json?.opening ?? {};
  if (!Number.isFinite(durationSec) || durationSec <= 0 ||
      !Number.isFinite(music?.startSec) || music.startSec < 0 || music.startSec >= durationSec ||
      !Array.isArray(narration) || narration.length !== 6) {
    throw Error('편집기에서 내보낸 6줄짜리 오프닝 시간표 JSON을 선택하세요.');
  }
  const lines = script.map(({en, ko}, i) => {
    const id = 'n' + (i + 1);
    const line = narration.find(l => l?.id === id);
    if (line?.en !== en || line?.ko !== ko) throw Error(id + '의 대본과 원문이 다릅니다.');
    const {startSec, voiceEndSec} = line;
    if (![startSec, voiceEndSec].every(Number.isFinite) ||
        startSec < 0 || startSec >= voiceEndSec || voiceEndSec > durationSec) {
      throw Error(id + '의 독백 시각을 확인하세요.');
    }
    return {id, en, ko, startSec, voiceEndSec};
  });
  for (const line of lines) {
    const next = lines.filter(l => l !== line && l.startSec >= line.startSec);
    line.limit = Math.min(durationSec, ...next.map(l => l.startSec)) - line.startSec;
    line.target = line.voiceEndSec - line.startSec;
  }
  return {durationSec, musicStart: music.startSec, lines};
}

function words(text) {
  return text.toLowerCase().replace(/\b11\b/g, 'eleven').replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function review(line, take) {
  if (!take) return {ready: false, label: '미생성'};
  if (!Number.isFinite(take.seconds) || take.seconds < 0.08 ||
      typeof take.data !== 'string' || !take.data.startsWith('UklGR') ||
      typeof take.transcript !== 'string') return {ready: false, label: '녹음 미완료'};
  const exact = take.en === line.en && words(take.transcript) === words(line.en);
  const overlap = take.seconds - line.limit > 0.00001;
  const diff = take.seconds - line.target;
  const ready = exact && !overlap;
  const label = !exact ? '대본 불일치' : overlap ? '구간 초과' :
    diff > 0.0005 ? '+' + diff.toFixed(3) + '초' : '대본 일치';
  return {ready, exact, overlap, diff, label};
}

export function voicePack(lines, selected) {
  const clips = [];
  for (const line of lines) {
    const take = selected[line.id];
    if (review(line, take).ready) clips.push({id: line.id, en: line.en, data: take.data});
  }
  return {format: 'second-man.voices.v1', clips};
}
