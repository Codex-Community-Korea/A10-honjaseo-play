import {
  FPS, ms, clamp, end, length, makeClip, createEdit, adjust, split, voicePack, mix, wave,
  openingCut, finalOpening, titleFields, titleSettings, withOnyx, poweredPass, engineTrack, titleSignal
} from './mix.js'
import {
  atMixRate, readAudio, readVideo, toBuffer, videoAt, paint, frameAt, frames,
  formats, encode, saveSession, loadSession, sceneProject, openingRenderer
} from './media.js'

const $ = id => document.getElementById(id)
const icons = {
  type: 'M4 8V4h16v4M12 4v16m-4 0h8',
  open: 'M3 18V5h7l2 3h9v3M3 19h16l3-8H6Z',
  save: 'M4 4h13l4 4v12H4ZM8 4v6h8V4M8 20v-6h9v6',
  out: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  video: 'M2 5h14v14H2Zm14 5 6-4v12l-6-4',
  music: 'M9 17V6l11-3v12M9 10l11-3M9 17a3.5 2.5 0 1 1-7 0 3.5 2.5 0 0 1 7 0ZM20 15a3.5 2.5 0 1 1-7 0 3.5 2.5 0 0 1 7 0Z',
  mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v3m-3 0h6',
  home: 'M5 5v14m14-14L9 12l10 7Z', next: 'M6 5v14l10-7ZM19 5v14',
  back:'M18 5v14L8 12ZM5 5v14', play:'M6 3v18l15-9Z', pause:'M5 3h5v18H5ZM14 3h5v18h-5Z',
  loop:'M3 10V6h17l-3-3m3 3-3 3m4 5v4H4l3-3m-3 3 3 3',
  add:'M4 12h16M12 4v16',less:'M4 12h16',full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  undo:'M3 9h11a6 6 0 0 1 0 12h-3M8 4 3 9l5 5', redo:'M21 9H10a6 6 0 0 0 0 12h3M16 4l5 5-5 5',
  cut:'M9 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm0 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM8 9l13 11M8 15 21 4',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
  close:'M5 5l14 14M5 19 19 5', swap:'M3 8h17l-4-4M21 16H4l4 4'
}
function icon(name) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[name] + '"/></svg>'
}
for (const el of document.querySelectorAll('[data-icon]')) {
  if (!el.textContent) el.setAttribute('aria-label', el.title)
  el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
}
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fmt = x => x.toFixed(3)
const clock = x => String(Math.floor(ms(x) / 60)).padStart(2, '0') + ':' + fmt(ms(x) % 60).padStart(6, '0')
const fileKey = () => 'file-' + crypto.randomUUID()
const clipBy = id => edit.clips.find(c => c.id === id)
const chosen = () => clipBy(selected) || edit.clips[0]
const lineBy = id => project.opening.narration.find(l => l.id === id)
const voices = () => edit.clips.filter(c => c.kind === 'voice')
const source = c => assets.get(c.src)
const nameOf = c => c.kind === 'voice' ? lineBy(c.id).en : source(c)?.name ?? '파일 없음'
const conflicts = c => c.kind === 'voice' && c.src && !c.muted &&
  voices().some(n => n.id !== c.id && n.src && !n.muted && n.at < end(c) && end(n) > c.at)

let api, project, edit, assets = new Map(), selected, cursor = 0, zoom = 1, currentMix
let play, audio, repeat = false, drag, job, timer, drawing = 0, codecList = []
let editingTitle = false, pendingTitle
const undo = [], redo = []
const canvas = $('screen')
const busy = $('busy')
busy.close()
busy.oncancel = e => { e.preventDefault(); job?.abort() }
$('cancel').onclick = () => job?.abort()
function notify(text) {
  clearTimeout(timer)
  $('notice').textContent = text
  $('notice').hidden = false
  timer = setTimeout(() => $('notice').hidden = true, 5400)
}
function report(error) {
  console.error(error)
  notify(error.message || '파일을 확인하세요.')
}
async function task(title, operation, cancelable = false) {
  if (job) return
  pause()
  const controller = new AbortController()
  job = controller
  $('operation').textContent = title
  busy.querySelector('progress').removeAttribute('value')
  $('cancel').hidden = !cancelable
  busy.showModal()
  try {
    const message = await operation(controller.signal)
    if (message) notify(message)
  } catch (error) {
    if (controller.signal.aborted) notify('내보내기를 취소했습니다.')
    else report(error)
  } finally {
    job = null
    busy.close()
    if (edit) refresh()
  }
}

function validateEdit(state, opening, media) {
  const fail = () => { throw Error('저장된 편집 정보가 올바르지 않습니다.') }
  if (state.duration !== opening.durationSec || ![state.start, state.stop, state.master].every(Number.isFinite) ||
      state.start < 0 || state.stop > state.duration || state.stop <= state.start || state.master < 0 || state.master > 150) fail()
  const remaining = new Set(['music', ...opening.narration.map(l => l.id)])
  const seen = new Set()
  let videoEnd = 0
  for (const c of state.clips) {
    if (!/^[\w-]+$/.test(c.id) || seen.has(c.id) ||
        ![c.at, c.from, c.to, c.volume, c.fadeIn, c.fadeOut].every(Number.isFinite) ||
        c.at < 0 || c.from < 0 || length(c) <= 0 || end(c) > state.duration ||
        c.volume < 0 || c.volume > 200 || c.fadeIn < 0 || c.fadeOut < 0) fail()
    seen.add(c.id)
    const src = media.get(c.src)
    if (c.src !== null && (!src || c.to > src.duration + .002)) fail()
    if (c.kind === 'video') {
      if (c.at < videoEnd || (!src?.render && !src?.sink) || remaining.has(c.id)) fail()
      videoEnd = end(c)
    } else if (!remaining.delete(c.id) || c.kind !== (c.id === 'music' ? 'music' : 'voice') ||
               (c.src !== null && !src?.audio)) fail()
  }
  if (remaining.size) fail()
}

async function install(data, state, imported = new Map()) {
  // D remaps embedded asset IDs on load. Keep the original JSON with its original IDs for saving.
  const p = data.opening
  if (!p || !Array.isArray(p.narration) || !p.narration.every(l => /^[\w-]+$/.test(l.id))) {
    throw Error('D에서 저장한 오프닝 프로젝트 JSON을 선택하세요.')
  }
  const media = new Map(imported)
  try {
    await api.loadProject(sceneProject(data))
    const air = await atMixRate(api.getMusic())
    const render = openingRenderer(api, p, () => ({ ...edit.title, glitch: edit.titleGlitch }))
    media.set('opening', { name: 'SECOND MAN', duration: p.durationSec, audio:engineTrack(p),
      render(time,scale) { api.setLook(edit.look); return render(time,scale) } })
    media.set('air', { name: p.music.piece, duration: ms(air.duration), audio: air })
    for (const l of p.narration) {
      if (!l.asset) continue
      const voice = await atMixRate(api.getVoice(l.id))
      media.set('voice-' + l.id, { name: l.fileName || l.id + '.wav', duration: ms(voice.duration), audio: voice })
    }
    const next = state || createEdit(p)
    next.title = titleSettings(p, next.title)
    // Importing an updated D timeline keeps matching D1 recordings at D's new line starts.
    if (!state && edit) {
      for (const c of next.clips.filter(c => c.kind === 'voice' && !c.src)) {
        const old = clipBy(c.id)
        if (!old?.src || lineBy(c.id)?.en !== p.narration.find(l => l.id === c.id)?.en) continue
        const item = source(old)
        if (!item?.file) continue
        c.src = old.src
        c.to = ms(Math.min(item.duration, next.duration - c.at))
        media.set(c.src, item)
      }
    }
    validateEdit(next, p, media)
    for (const asset of assets.values()) asset.input?.dispose()
    assets = media
    project = data
    edit = next
  } catch (e) {
    for (const asset of imported.values()) asset.input?.dispose()
    if (project) await api.loadProject(sceneProject(project))
    throw e.message ? e : Error('D 프로젝트의 시간표 또는 첨부한 음원을 확인하세요.')
  }
  undo.length = redo.length = 0
  editingTitle = false
  pendingTitle = null
  selected = 'music'
  zoom = 1
  cursor = state ? state.start : p.shots.find(s => s.event === 'closestApproach')?.atSec ?? 0
  currentMix = null
  buildStrip(assets.get('opening')).catch(report)
}

function remember(before, selection) {
  if (JSON.stringify(before) === JSON.stringify(edit)) return
  undo.push({ edit: before, selected: selection })
  if (undo.length > 50) undo.shift()
  redo.length = 0
  currentMix = null
  // Free media no longer reachable by either the edit or its undo snapshots.
  const used = new Set([edit, ...undo.map(s => s.edit)].flatMap(s => s.clips.map(c => c.src)))
  for (const [key, item] of assets) if (item.file && !used.has(key)) {
    item.input?.dispose()
    assets.delete(key)
  }
}
function change(fn) {
  pause()
  const before = structuredClone(edit), selection = selected
  fn()
  remember(before, selection)
  refresh()
}
function historyStep(from, to) {
  if (!from.length) return
  pause()
  to.push({ edit, selected })
  const snapshot = from.pop()
  edit = snapshot.edit
  selected = snapshot.selected
  currentMix = null
  refresh()
}
function select(id, jump = false) {
  editingTitle = false
  selected = id
  if (jump) seek(chosen().at)
  library()
  inspector()
  for (const el of document.querySelectorAll('.clip')) el.classList.toggle('selected', el.dataset.id === id)
  $('remove').disabled = !chosen().src
}
function getMix() {
  if (!currentMix) currentMix = mix(edit, assets)
  const { correction, peak } = currentMix
  $('peak').textContent = correction < 1 ? '피크 보정 ' + (20 * Math.log10(correction)).toFixed(1) + ' dB'
    : 'Peak ' + (peak ? (20 * Math.log10(peak)).toFixed(1) : '−∞') + ' dB'
  return currentMix
}
function refresh() {
  if (!clipBy(selected)) selected = 'music'
  $('undo').disabled = !undo.length
  $('redo').disabled = !redo.length
  $('lighting').value = String(edit.look ?? 0)
  $('lighting').disabled = !edit.clips.some(c=>c.src==='opening')
  $('master').value = edit.master
  $('gain').textContent = edit.master + '%'
  $('duration').textContent = clock(edit.duration)
  $('remove').disabled = !chosen().src
  cursor = clamp(cursor, 0, edit.duration)
  const opening = assets.get('opening')
  if (opening?.strip && opening.stripLook!==edit.look) {
    opening.strip = null
    buildStrip(opening).catch(report)
  }
  library()
  inspector()
  timeline()
  getMix()
  redraw()
}

function library() {
  const lines = voices()
  $('total').title = lines.some(c=>c.src && (source(c)?.generated || lineBy(c.id)?.aiVoice)) ? 'AI 생성 음성 포함' : ''
  $('total').textContent = lines.filter(c => c.src).length + ' / ' + lines.length
  function row(c, kind, index) {
    const voice = kind === 'voice'
    const label = voice ? String(index + 1).padStart(2, '0') : icon(kind)
    const name = c?.src || voice ? nameOf(c) : kind === 'video' ? '영상 추가' : '음악 추가'
    const action = c?.src ? '교체' : '추가'
    const sub = voice ? fmt(c.at) + 's · ' + (c.src ? fmt(length(c)) + 's' : '파일 없음')
      : kind === 'video' ? '1280 × 720 · 24 fps' : c?.src ? fmt(c.at) + ' – ' + fmt(end(c)) + 's' : 'WAV · MP3'
    const id = c?.id || ''
    return '<div class="source ' + (id === selected ? 'selected' : '') + '">' +
      '<button class="name" data-select="' + id + '" title="' + escape(name) + '">' +
      '<span class="code ' + kind + (voice && c.src ? ' attached' : '') + '">' + label + '</span>' +
      '<span><b>' + escape(name) + '</b><small>' + sub + '</small></span></button>' +
      '<button class="flat" title="' + escape(name + ' ' + action) + '" data-file="' + (voice ? id : kind) +
      '">' + icon(c?.src ? 'swap' : 'add') + '</button></div>'
  }
  $('sources').innerHTML = row(edit.clips.find(c => c.kind === 'video'), 'video') + row(clipBy('music'), 'music')
  $('lines').innerHTML = lines.map((c, i) => row(c, 'voice', i)).join('')
}

// Map title source time into the cut, even after a split, trim or move.
function titleWindow() {
  const title = project.opening.shots.find(s => s.event === 'titleFadeIn')
  const black = project.opening.shots.find(s => s.event === 'fadeToBlack')
  const clip = edit.clips.find(c => c.src === 'opening' && c.from < black.atSec && c.to > title.untilSec)
  if (!clip) return null
  const shift = clip.at - clip.from
  return {
    still: ms(shift + clamp(title.untilSec + .1, clip.from, Math.min(clip.to - .001, black.atSec))),
    start: ms(Math.max(clip.at, title.atSec + shift - 1.5)),
    stop: ms(Math.min(end(clip), black.untilSec + shift))
  }
}

function titleInputs() {
  $('typeControls').innerHTML = '<div class="typeRow"><label>등장<span class="spacer"></span>' +
    '<select id="titleGlitch"><option value="">페이드</option><option value="A">A · 가로 밀림</option>' +
    '<option value="B">B · 글자별 수신</option><option value="C">C · 이중 잔상</option></select></label></div>' +
    Object.entries(titleFields).map(([key, [label, min, max, step]]) => {
    const attrs = ' data-type="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '"'
    return '<div class="typeRow"><label>' + label + '<span class="spacer"></span>' +
      '<input type="number" id="type-' + key + '"' + attrs + '><small>' + (key === 'weight' ? '' : 'px') +
      '</small></label><input type="range" aria-label="' + label + ' 조절"' + attrs + '></div>'
  }).join('')
}
titleInputs()

$('titleGlitch').onchange = e => {
  const value=e.target.value
  change(()=>{
    if(value)edit.titleGlitch=value
    else delete edit.titleGlitch
    cursor=ms(titleWindow().still-.68)
  })
}
function setTitleValues(except) {
  $('titleGlitch').value=edit.titleGlitch??''
  for (const input of $('typeControls').querySelectorAll('input')) {
    if (input !== except) input.value = edit.title[input.dataset.type]
  }
}

function updateTitleStrip() {
  const item = assets.get('opening')
  if (!item?.strip) return
  const title = project.opening.shots.find(s => s.event === 'titleFadeIn')
  const ctx = item.strip.getContext('2d')
  for (let i = 0; i < 24; ++i) {
    const t = (i + .5) / 24 * item.duration
    if (t >= title.atSec) ctx.drawImage(item.render(t), i * 128, 0, 128, 72)
  }
}

$('titleMode').onclick = () => {
  editingTitle = !editingTitle
  if (editingTitle) {
    seek(titleWindow().still)
    $('inspector').scrollTop = 0
  }
  inspector()
}
$('typeControls').oninput = e => {
  const input = e.target, key = input.dataset.type
  if (!Number.isFinite(input.valueAsNumber)) return
  pendingTitle ??= structuredClone(edit)
  edit.title[key] = clamp(input.valueAsNumber, Number(input.min), Number(input.max))
  setTitleValues(input)
  seek(titleWindow().still)
}
$('typeControls').onchange = () => {
  setTitleValues()
  if (!pendingTitle) return
  remember(pendingTitle, selected)
  pendingTitle = null
  refresh()
}
$('resetTitle').onclick = () => change(() => {
  edit.title = titleSettings(project.opening)
  edit.titleGlitch = 'B'
  cursor = titleWindow().still
})
$('playTitle').onclick = () => {
  const { start, stop } = titleWindow()
  run(start, stop)
}

function inspector() {
  const window = titleWindow()
  if (!window) editingTitle = false
  $('titleMode').disabled = !window
  $('titleMode').title = window ? '달과 타이틀 보기' : 'D 오프닝의 타이틀 구간이 있어야 편집할 수 있습니다.'
  $('titleMode').setAttribute('aria-pressed', editingTitle)
  $('inspector').classList.toggle('typography', editingTitle)
  $('panelName').textContent = editingTitle ? '타이틀 편집' : '클립 편집'
  $('titlePanel').hidden = !editingTitle
  $('details').hidden = editingTitle
  $('remove').disabled = editingTitle || !chosen().src
  if (editingTitle) {
    $('kind').textContent = 'Pretendard'
    setTitleValues()
    return
  }
  const c = chosen(), item = source(c), video = c.kind === 'video', voice = c.kind === 'voice'
  const fields = (key, label) => '<label>' + label + '<input type="number" min="0" step=".001" data-key="' +
    key + '" value="' + fmt(c[key]) + '"></label>'
  $('kind').textContent = video ? '영상' : voice ? '독백 ' + c.id.slice(1).padStart(2, '0') : '음악'
  const generated = item?.generated || (c.src === 'voice-' + c.id && lineBy(c.id)?.aiVoice)
  const subtitle = voice ? lineBy(c.id).ko + '\n' + (item?.name || '연결된 음성 없음') + (generated ? ' · AI 생성 음성' : '')
    : video ? (c.src==='opening' ? '03 선체 · B형 태양전지판 6장 · ' : item.audio ? '원음 포함 · ' : '화면만 · ') + fmt(item.duration) + '초'
    : c.src === 'air' ? project.opening.music.performer || 'D 프로젝트 음악' : '외부 음악'
  $('details').innerHTML = '<h3>' + escape(nameOf(c)) + '</h3><p>' + escape(subtitle) + '</p>' +
    '<div class="fields">' + fields('at','배치 시각 (초)') + '<button id="place">재생 위치로</button>' +
    (item ? fields('from','원본 시작 (초)') + fields('to','원본 끝 (초)') +
      fields('fadeIn','페이드 인 (초)') + fields('fadeOut','페이드 아웃 (초)') : '') + '</div>' +
    (item?.audio ? '<label class="gain">' + (c.src==='opening' && project.opening.burn ? '버너' : video ? '원음' : '음량') +
      '<input type="range" id="volume" min="0" max="200" value="' + c.volume + '"><output id="level" class="data">' +
      c.volume + '%</output></label>' : '') +
    '<div class="actions">' + (item?.audio ? '<button id="mute" aria-pressed="' + c.muted + '">' +
      (c.muted ? '음소거 해제' : '음소거') + '</button>' : '') +
    (item ? '<button id="audition">구간 재생</button>' : '') + '</div>' +
    '<div class="actions"><button id="replace">' + icon(item ? 'swap' : 'add') + (item ? '파일 교체' : '파일 추가') +
    '</button>' + (voice ? '<button id="align">자막에 맞춤</button>' :
      '<button id="restore">' + (video ? 'D 영상 복원' : 'D 음악 복원') + '</button>') + '</div>' +
    (conflicts(c) ? '<p class="warn">다른 독백과 소리가 겹칩니다.</p>' : '') +
    (c.kind === 'music' && item ? '<button id="duck" aria-pressed="'+!!edit.duckMusic+'">독백 중 배경음 낮추기 · '+(edit.duckMusic?'켬':'끔')+'</button>' +
      '<button id="signal" aria-pressed="'+!!edit.titleSignal+'" title="전체 믹스에만 적용됩니다">잡음과 타이틀 신호음 · '+(edit.titleSignal?'켬':'끔')+'</button>' :
    item ? '<p>재생 ' + fmt(c.at) + ' – ' + fmt(end(c)) + '초 · ' + fmt(length(c)) + '초</p>' : '')
  if ($('volume')) $('volume').oninput = e => $('level').textContent = e.target.value + '%'
}

function editValue(key, value) {
  const c = chosen()
  change(() => adjust(edit, c, key, value, source(c)?.duration ?? length(c)))
}
$('details').onchange = e => {
  const key = e.target.dataset.key || e.target.id
  editValue(key, e.target.valueAsNumber)
}
$('details').onclick = e => {
  const button = e.target.closest('button')
  if (!button || !edit) return
  const c = chosen()
  switch (button.id) {
    case 'signal': change(() => edit.titleSignal=edit.titleSignal?null:titleSignal(project.opening)); break
    case 'duck': change(() => edit.duckMusic = !edit.duckMusic); break
    case 'mute': change(() => c.muted = !c.muted); break
    case 'place': editValue('at', cursor); break
    case 'audition': run(c.at, end(c)); break
    case 'align': editValue('at', lineBy(c.id).startSec); break
    case 'replace': pick(c.kind === 'voice' ? c.id : c.kind); break
    case 'restore':
      change(() => {
        const original = createEdit(project.opening).clips.find(n => n.kind === c.kind)
        if (c.kind === 'video') {
          edit.clips = [original, ...edit.clips.filter(n => n.kind !== 'video')]
        } else Object.assign(c, original)
        selected = original.id
      })
  }
}
// Build a compact contact sheet once per source. Trims reuse the same thumbnails.
async function buildStrip(item) {
  if (item.strip) return
  const owner = assets, look = edit.look
  const strip = document.createElement('canvas')
  const tiles = 24
  strip.width = tiles * 128
  strip.height = 72
  const ctx = strip.getContext('2d')
  for (let i = 0; i < tiles; ++i) {
    if (owner !== assets || item.input?.disposed) return
    let frame
    try {
      frame = await frameAt(item, (i + .5) / tiles * item.duration)
    } catch (error) {
      if (owner !== assets || item.input?.disposed) return
      throw error
    }
    if (frame) ctx.drawImage(frame, 128 * i, 0, 128, 72)
    if (i % 3 === 0) await new Promise(resolve => setTimeout(resolve, 0))
  }
  if (item===assets.get('opening') && edit.look!==look) return buildStrip(item)
  item.strip = strip
  item.stripLook = look
  if (!drag && owner === assets && !item.input?.disposed) timeline()
}

function visualize(el, c) {
  const item = source(c)
  if (!item || (c.kind === 'video' && !item.strip)) return
  const graph = document.createElement('canvas')
  el.prepend(graph)
  const ctx = graph.getContext('2d')
  graph.width = Math.max(1, Math.min(8192, el.clientWidth))
  graph.height = el.clientHeight
  const w = graph.width, h = graph.height
  if (!h) return
  if (c.kind === 'video') {
    const tiles = Math.max(1, Math.round(w / (h * 16 / 9)))
    for (let i = 0; i < tiles; ++i) {
      const t = c.from + length(c) * (i + .5) / tiles
      const tile = clamp(Math.floor(t / item.duration * 24), 0, 23)
      ctx.drawImage(item.strip, tile * 128, 0, 128, 72, i * w / tiles, 0, w / tiles, h)
    }
  } else {
    const data = item.audio.getChannelData(0), rate = item.audio.sampleRate
    const step = rate * length(c) / w
    ctx.fillStyle = c.kind === 'music' ? '#78d5c1' : '#ffc182'
    for (let x = 0; x < w; ++x) {
      const begin = Math.floor(c.from * rate + x * step)
      let peak = 0
      for (let i = begin; i < Math.min(data.length, begin + step); i++) peak = Math.max(peak, Math.abs(data[i]))
      const y = Math.max(1, h * Math.min(.95, Math.sqrt(peak)) * c.volume / 100)
      ctx.fillRect(x, (h - y) / 2, 1, y)
    }
  }
  ctx.fillStyle = '#080a11aa'
  ctx.beginPath()
  ctx.moveTo(0, h); ctx.lineTo(0, 0); ctx.lineTo(w * c.fadeIn / length(c), 0)
  ctx.moveTo(w, h); ctx.lineTo(w, 0); ctx.lineTo(w - w * c.fadeOut / length(c), 0)
  ctx.fill()
}

function timeline() {
  updateTitleStrip()
  const pct = n => 100 * n / edit.duration + '%'
  $('lanes').style.width = (100 * zoom) + '%'
  $('zoom').textContent = zoom + '×'
  $('more').disabled = zoom >= 8
  $('less').disabled = zoom <= 1
  $('start').value = fmt(edit.start)
  $('stop').value = fmt(edit.stop)
  $('before').style.width = pct(edit.start)
  $('after').style.width = pct(edit.duration - edit.stop)
  const px = $('lanes').clientWidth / edit.duration
  const interval = [ .25, .5, 1, 2, 5, 10, 20, 30, 60, 120, 300 ].find(n => px * n > 50) || 600
  const marks = []
  for (let n = 0; n * interval / 5 < edit.duration; n++) {
    const t = ms(n * interval / 5)
    marks.push('<span style="left:' + pct(t) + '" class="' + (n % 5 ? '' : 'major') + '">' +
      (n % 5 ? '' : t) + '</span>')
  }
  $('ruler').innerHTML = marks.join('')
  for (const id of ['video','music','voice']) $(id).replaceChildren()
  const elements = []
  for (const c of edit.clips) {
    if (!c.src && c.kind === 'music') continue
    const el = document.createElement('button')
    const tag = c.kind === 'voice' ? c.id.toUpperCase() : c.kind === 'music' ? nameOf(c) : ''
    el.className = ['clip', c.kind, !c.src && 'empty', selected === c.id && 'selected',
      c.muted && c.kind !== 'video' && 'silent', conflicts(c) && 'conflict'].filter(Boolean).join(' ')
    el.dataset.id = c.id
    el.title = nameOf(c) + ' · ' + fmt(c.at) + ' – ' + fmt(end(c)) + '초'
    el.setAttribute('aria-label', el.title)
    el.style.left = pct(c.at)
    el.style.width = pct(length(c))
    el.innerHTML = (tag ? '<b>' + escape(tag) + '</b>' : '') +
      (c.src ? '<i data-edge="left"></i><i data-edge="to"></i>' : '')
    $(c.kind).append(el)
    elements.push([el,c])
  }
  for (const [el, c] of elements) visualize(el, c)
  position()
}

function position(scroll = false) {
  $('head').style.left = cursor * 100 / edit.duration + '%'
  $('playtime').textContent = clock(cursor)
  if (scroll) {
    const box = $('scroll'), x = cursor / edit.duration * $('lanes').offsetWidth
    if (x < box.scrollLeft || x >= box.scrollLeft + box.clientWidth - 1) box.scrollLeft = x - box.clientWidth * .2
  }
}

function pointerTime(e) {
  const r = $('lanes').getBoundingClientRect()
  return ms(clamp((e.clientX - r.left) * edit.duration / r.width, 0, edit.duration))
}
$('lanes').onpointerdown = e => {
  if (e.button !== 0 || drag) return
  e.preventDefault()
  const el = e.target.closest('.clip')
  pause()
  if (el) select(el.dataset.id)
  drag = { id: e.pointerId, x: e.clientX, el, key: e.target.dataset.edge || 'at', before: structuredClone(edit) }
  $('lanes').setPointerCapture(e.pointerId)
  seek(pointerTime(e), false)
}
$('lanes').onpointermove = e => {
  if (drag?.id !== e.pointerId) return
  const { el, key, before } = drag
  if (!el) return seek(pointerTime(e), false)
  const dx = e.clientX - drag.x
  if (!drag.moved && Math.abs(dx) < 3) return
  drag.moved = true
  const old = before.clips.find(c => c.id === el.dataset.id)
  const c = clipBy(old.id), dt = dx * edit.duration / $('lanes').clientWidth
  Object.assign(c, old)
  adjust(edit, c, key, (key === 'to' ? old.to : old.at) + dt, source(c)?.duration || length(c))
  el.style.left = c.at * 100 / edit.duration + '%'
  el.style.width = length(c) * 100 / edit.duration + '%'
  inspector()
  seek(key === 'to' ? Math.max(c.at, end(c) - 1 / FPS) : c.at, false)
}
function drop(e) {
  if (drag?.id !== e.pointerId) return
  const finished = drag
  drag = null
  if (e.type === 'pointercancel') edit = finished.before
  else if (finished.moved) remember(finished.before, selected)
  if (finished.moved) refresh()
}
$('lanes').onpointerup = $('lanes').onpointercancel = $('lanes').onlostpointercapture = drop
$('lanes').onclick = e => {
  const id = e.target.closest('.clip')?.dataset.id
  if (id && !e.detail && e.pointerType !== 'touch') select(id, true)
}

async function redraw() {
  const token = ++drawing
  const time = Math.min(cursor, edit.duration - .0001), c = videoAt(edit, time)
  canvas.setAttribute('aria-busy', 'true')
  try {
    const frame = c && await frameAt(source(c), c.from + (time - c.at))
    if (token === drawing) paint(canvas, frame, c, time)
  } catch (e) {
    if (token === drawing) report(e)
  } finally {
    if (token === drawing) canvas.setAttribute('aria-busy', 'false')
  }
  position()
}
function pause() {
  if (!play) return
  if (play.started) play.node.stop()
  play.node.disconnect()
  cancelAnimationFrame(play.raf)
  play.iterator?.return().catch(() => {})
  play = null
  $('play').innerHTML = icon('play')
  $('previewLabel').textContent = '미리보기'
}
function seek(time, scroll = true) {
  pause()
  cursor = clamp(ms(time), 0, edit.duration)
  position(scroll)
  redraw()
}

async function run(start, stop) {
  pause()
  const begin = ms(start), limit = ms(stop)
  if (limit <= begin) return
  const pcm = begin >= edit.start && limit <= edit.stop ? getMix() : mix(edit, assets, begin, limit)
  const offset = pcm === currentMix ? begin - edit.start : 0
  audio ||= new AudioContext({ sampleRate: 48000 })
  const p = play = { node: audio.createBufferSource() }
  ++drawing
  canvas.setAttribute('aria-busy', 'false')
  try {
    await audio.resume()
    if (play !== p) return
    p.node.buffer = toBuffer(pcm)
    p.node.connect(audio.destination)
    const hasFile = edit.clips.some(c => c.kind === 'video' && source(c).sink)
    if (hasFile) p.iterator = frames(edit, assets, begin, limit)
    const t0 = audio.currentTime + .03
    p.node.start(t0, offset, limit - begin)
    p.started = true
    $('play').innerHTML = icon('pause')
    $('previewLabel').textContent = '재생 중'
    let lastFrame = -1
    const tick = async () => {
      if (p !== play) return
      try {
        cursor = Math.min(limit, begin + Math.max(0, audio.currentTime - t0))
        position(true)
        if (cursor >= limit) {
          pause()
          if (repeat) run(edit.start, edit.stop)
          else redraw()
          return
        }
        const target = Math.floor((cursor - begin) * FPS)
        if (target !== lastFrame) {
          if (p.iterator) {
            while (lastFrame < target) {
              const { value, done } = await p.iterator.next()
              if (p !== play || done) return
              lastFrame = value.i
              if (lastFrame === target) paint(canvas, value.frame, value.c, value.time)
            }
          } else {
            lastFrame = target
            const time = begin + target / FPS, c = videoAt(edit, time)
            paint(canvas, c && source(c).render(c.from + (time - c.at)), c, time)
          }
        }
        p.raf = requestAnimationFrame(tick)
      } catch (error) { if (p === play) { pause(); report(error) } }
    }
    tick()
  } catch (error) {
    if (p === play) { pause(); report(error) }
  }
}
function toggle() {
  if (play) return pause()
  run(cursor < edit.start || cursor >= edit.stop - .001 ? edit.start : cursor, edit.stop)
}

function setRange(key, time) {
  change(() => {
    if (!Number.isFinite(time)) return
    edit[key] = ms(key === 'start' ? clamp(time, 0, edit.stop - .042) : clamp(time, edit.start + .042, edit.duration))
  })
}
function divide() {
  const c = videoAt(edit, cursor)
  const id = 'v-' + crypto.randomUUID()
  change(() => {
    if (split(edit, c, cursor, id)) selected = id
    else notify('영상 안쪽으로 재생 위치를 옮기세요. 양쪽에 한 프레임 이상 필요합니다.')
  })
}
function remove() {
  change(() => {
    const c = chosen()
    if (c.kind === 'video') {
      edit.clips.splice(edit.clips.indexOf(c), 1)
      selected = 'music'
    } else if (c.kind === 'voice') {
      Object.assign(c, createEdit(project.opening).clips.find(n => n.id === c.id), { src: null })
    } else c.src = null
  })
}
function pick(target) {
  pause()
  const input = $('files')
  input.value = ''
  input.multiple = target === 'bundle'
  input.accept = target === 'open' ? '.json,.smmix' : target === 'video' ? 'video/*,.mp4,.webm,.mov'
    : target === 'bundle' ? 'audio/*,.wav,.json' : 'audio/*,.wav,.mp3,.m4a,.flac'
  input.onchange = () => {
    const files = [...input.files]
    if (files.length) task('파일을 읽는 중…', () => importFiles(files, target))
  }
  input.click()
}

async function attach(files, generated = false) {
  const decoded = new Map()
  for (const [id, file] of files) {
    if (!lineBy(id) || decoded.has(id)) throw Error('각 파일 이름을 n1.wav부터 n6.wav로 구분하세요.')
    decoded.set(id, { ...await readAudio(file), generated })
  }
  if (!decoded.size) return '묶음에 완성된 독백이 없습니다.'
  const truncated = []
  change(() => {
    for (const [id, item] of decoded) {
      const c = clipBy(id)
      const available = ms(edit.duration - c.at)
      if (available < item.duration) truncated.push(id)
      c.src = fileKey()
      assets.set(c.src, item)
      c.from = 0
      c.to = Math.min(available, item.duration)
      c.muted = false
      selected = id
    }
    selected = decoded.keys().next().value
    cursor = clipBy(selected).at
  })
  return '영어 독백 ' + decoded.size + '개를 연결했습니다.' +
    (truncated.length ? ' 오프닝 끝에서 잘린 독백 ' + truncated.join(', ') : '') +
    (voices().some(conflicts) ? ' 겹치는 독백을 확인하세요.' : '')
}

async function importFiles(files, target) {
  const file = files[0]
  if (target === 'open' && /\.smmix$/i.test(file.name)) {
    const { project, edit, media } = await loadSession(file)
    await install(project, edit, media)
    for (const item of media.values()) if (item.sink) buildStrip(item).catch(report)
    return '저장한 믹스를 열었습니다.'
  }
  if (target === 'open' || (target === 'bundle' && files.length === 1 && /\.json$/i.test(file.name))) {
    const data = JSON.parse(await file.text())
    if (data?.format === 'second-man.voices.v1') {
      const clips = voicePack(data, project.opening.narration)
      return attach(clips.map(c => [c.id, new File([Uint8Array.fromBase64(c.data)], c.id + '.wav', { type: 'audio/wav' })]), true)
    }
    await install(data)
    return 'D 시간표와 첨부 음원을 적용했습니다.'
  }
  if (target === 'bundle') {
    return attach(files.map(f => [f.name.match(/^(n\d+)\.[^.]+$/i)?.[1].toLowerCase(), f]))
  }
  if (target !== 'video' && target !== 'music') return attach([[target, file]])
  const video = target === 'video'
  const item = await (video ? readVideo : readAudio)(file)
  const key = fileKey()
  change(() => {
    assets.set(key, item)
    if (video) {
      edit.clips = [makeClip('v1', 'video', key, 0, 0, Math.min(item.duration, edit.duration)),
        ...edit.clips.filter(c => c.kind !== 'video')]
      selected = 'v1'
      cursor = 0
    } else {
      const c = clipBy('music')
      c.src = key
      c.from = 0
      c.to = ms(Math.min(item.duration, edit.duration - c.at))
      c.muted = false
      selected = c.id
      cursor = c.at
    }
  })
  if (video) buildStrip(item).catch(report)
  return item.warning || (video ? '영상 전체를 교체했습니다. 원음은 클립 편집에서 조절하세요.' : '음악을 교체했습니다.')
}
function download(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'SECOND-MAN-' + name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
function exportMenu() {
  pause()
  const missing = voices().filter(c => !c.src).map(c => c.id.toUpperCase())
  $('summary').textContent = clock(edit.start) + ' – ' + clock(edit.stop) + ' · ' + fmt(edit.stop - edit.start) + '초'
  $('missing').textContent = missing.length ? missing.join(', ') + ' 음성이 없어 해당 독백은 무음으로 저장됩니다.' : ''
  $('format').replaceChildren(...codecList.map(f => new Option(f.ext.toUpperCase() + ' · ' +
    (f.video === 'avc' ? 'H.264' : f.video.toUpperCase()) + ' / ' + f.audio.toUpperCase(), f.ext)))
  if (!codecList.length) $('format').add(new Option('영상 인코더 없음 · Chrome 권장'))
  $('movie').disabled = !codecList.length
  $('exports').showModal()
}
$('movie').onclick = () => {
  $('exports').close()
  const format = codecList.find(f => f.ext === $('format').value)
  task('영상을 준비하는 중…', async signal => {
    const bake=new URLSearchParams(location.search).get('bake')==='1080'
    const target=bake ? Object.assign(document.createElement('canvas'),{width:1920,height:1080}) : canvas
    const result = await encode(edit, assets, getMix(), format, target, signal, (n, count) => {
      busy.querySelector('progress').value = n / count
      $('operation').textContent = '영상 저장 · ' + n + ' / ' + count + ' 프레임'
    })
    signal.throwIfAborted()
    download(result, 'opening.' + format.ext)
    return '영상 다운로드를 시작했습니다.'
  }, true)
}
$('wav').onclick = () => {
  const track = $('stem').value
  $('exports').close()
  task('WAV를 준비하는 중…', async () => {
    const pcm = track === 'all' ? getMix() : mix(edit, assets, edit.start, edit.stop, track)
    download(new Blob([wave(pcm)], { type: 'audio/wav' }), track + '.wav')
    return pcm.peak === 0 ? '선택한 구간의 WAV는 무음입니다.' : 'WAV 다운로드를 시작했습니다.'
  })
}

$('library').onclick = e => {
  const el = e.target.closest('button')
  if (!el) return
  if (el.id === 'bundle') pick('bundle')
  else if (el.dataset.file) pick(el.dataset.file)
  else if (el.dataset.select) select(el.dataset.select, true)
  else pick('video')
}
$('labels').onclick = e => {
  const kind = e.target.closest('button')?.dataset.track
  if (!kind) return
  const c = edit.clips.find(c => c.kind === kind && cursor >= c.at && cursor < end(c)) || edit.clips.find(c => c.kind === kind)
  if (c) select(c.id)
  else pick('video')
}
$('open').onclick = () => pick('open')
$('save').onclick = () => {
  pause()
  download(saveSession(project, edit, assets), 'opening.smmix')
  notify('원본과 편집 내용을 담은 믹스 파일을 저장합니다.')
}
$('output').onclick = exportMenu
$('play').onclick = canvas.onclick = toggle
$('full').onclick = () => $('stage').requestFullscreen().catch(report)
$('loop').onclick = () => $('loop').setAttribute('aria-pressed', repeat = !repeat)
$('home').onclick = () => seek(edit.start)
$('back').onclick = () => seek((Math.round(cursor * FPS) - 1) / FPS)
$('next').onclick = () => seek((Math.round(cursor * FPS) + 1) / FPS)
$('undo').onclick = () => historyStep(undo, redo)
$('redo').onclick = () => historyStep(redo, undo)
$('split').onclick = divide
$('remove').onclick = remove
$('master').oninput = e => $('gain').textContent = e.target.value + '%'
$('master').onchange = e => change(() => edit.master = e.target.valueAsNumber)
for (const id of ['start','stop']) $(id).onchange = e => setRange(id, e.target.valueAsNumber)
$('markIn').onclick = () => setRange('start', cursor)
$('markOut').onclick = () => setRange('stop', cursor)
$('resetRange').onclick = () => change(() => { edit.start = 0; edit.stop = edit.duration })
for (const id of ['more', 'less']) $(id).onclick = () => {
  zoom = clamp(zoom * (id === 'more' ? 2 : .5), 1, 8)
  timeline()
  $('scroll').scrollLeft = $('head').offsetLeft - $('scroll').clientWidth / 2
}

document.addEventListener('keydown', e => {
  if (!edit || drag || job || $('exports').open || /INPUT|SELECT/.test(e.target.tagName)) return
  const shortcuts = { Space: 'play', ArrowLeft: 'back', ArrowRight: 'next', Home: 'home',
    KeyS: 'split', KeyI: 'markIn', KeyO: 'markOut', Delete: 'remove' }
  const key = (e.ctrlKey || e.metaKey)
    ? ({ KeyZ: e.shiftKey ? 'redo' : 'undo', KeyY: 'redo', KeyS: 'save' })[e.code] : shortcuts[e.code]
  if (key && !e.altKey) { e.preventDefault(); $(key).click() }
})
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
new ResizeObserver(() => { if (edit && !drag) timeline() }).observe($('scroll'))

$('lighting').onchange = () => {
  const value = Number($('lighting').value)
  change(() => { edit.look = value })
}
task('오프닝을 읽는 중…', async () => {
  const frame = $('opening')
  if (!frame.contentWindow.secondManOpening &&
      (frame.contentWindow.location.href === 'about:blank' || frame.contentDocument.readyState !== 'complete')) {
    await new Promise(resolve => frame.addEventListener('load', resolve, { once: true }))
  }
  api = frame.contentWindow.secondManOpening
  if (!api) throw Error('D 편집기 연결 실패 · editor.html을 확인하고 다시 여세요.')
  await api.ready
  for (const font of frame.contentDocument.fonts) document.fonts.add(font)
  const params = new URLSearchParams(location.search)
  const opening = openingCut(api.getProject(), params.get('cut') === 'absolute')
  const flight = api.getShip?.()
  if (!flight) throw Error('E 기체를 초기화할 수 없습니다. WebGL 2를 확인하세요.')
  const onyx = params.get('voice') !== 'off'
  if (onyx) finalOpening(poweredPass(opening))
  if (params.get('flight')==='coast') delete opening.flight.trackingRoll
  const data = onyx ? withOnyx(opening, api.getOnyx()) : {opening,files:{}}
  const settings = createEdit(data.opening)
  settings.duckMusic = onyx
  if (onyx) settings.titleSignal=titleSignal(opening)
  const glitch=params.get('glitch')?.toUpperCase() ?? (onyx ? 'B' : '')
  if(['A','B','C'].includes(glitch))settings.titleGlitch=glitch
  const preset=['a','b','c','d','e','f','g','h','i'].indexOf(params.get('look'))
  settings.look = preset>=0 ? preset : onyx ? 7 : 0
  await install(data, settings)
  cursor = onyx ? 0 : opening.shots.find(s=>s.event==='closestApproach').atSec
  const cue = params.get('cue') || location.hash.slice(1)
  if (cue === 'signal') cursor = Math.max(0,(settings.titleSignal?.start??41)-1.5)
  if (cue === 'skin') cursor = 24.2
  if (cue === 'hold') cursor = opening.shots.find(s=>s.event==='closestApproach').atSec
  if (cue === 'spark') cursor = 16.25
  if (cue === 'nose') cursor = 17.125
  if (cue === 'glint') cursor = settings.look>=5 ? 21+17/24 : 23.0
  if (cue === 'engine') cursor = opening.burn ? 29.4 : 34.75
  if (cue === 'ignition' || cue === 'boost') cursor = 26.9
  if (cue === 'cruise') cursor = 21.5
  if (cue === 'tail') cursor = 35.5
  if (cue === 'approach') cursor = 6
  if (cue === 'retreat') cursor = opening.shots.find(s => s.event === 'closestApproach').untilSec - .5
  if (cue === 'start') cursor = 0
  if (cue === 'earth') cursor = opening.shots.find(s => s.event === 'earthFadeIn').untilSec
  if (cue === 'moon') cursor = opening.shots.find(s => s.event === 'moonCentered').atSec
  if (cue === 'title' && titleWindow()) {
    editingTitle = true
    cursor = titleWindow().still
  }
  codecList = await formats().catch(() => [])
})
