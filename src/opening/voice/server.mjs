import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {apiKey, configure, keySource} from './key.mjs';
import {synthesize} from './realtime.mjs';
import {defaultCut, readCut, model, voices, speeds} from './script.mjs';

const host = '127.0.0.1';
const port = 49179;
const file = path => readFile(new URL(path, import.meta.url), 'utf8');
const source = JSON.parse(await file('../../../data/prologue.json')).opening.narration;
const script = source.map(({en, ko}) => ({en, ko}));
const pages = new Map([
  ['/', ['text/html', 'index.html']],
  ['/studio.css', ['text/css', 'studio.css']],
  ['/studio.mjs', ['text/javascript', 'studio.mjs']],
  ['/script.mjs', ['text/javascript', 'script.mjs']],
  ['/api/onyx', ['application/json', 'onyx/SECOND-MAN.voices.json']],
  ['/Onyx-preview.wav', ['audio/wav', 'onyx/Onyx-preview.wav']],
  ['/Onyx-47s.wav', ['audio/wav', 'onyx/Onyx-47s.wav']]
]);

// Read the static default JSON and licensed typeface only. Never run the editor code.
async function opening() {
  const html = await file('../editor.html').catch(() => '');
  const font = html.match(/id="pretendard">([A-Za-z0-9+/=\s]+)<\/script>/);
  const license = html.match(/<template id="fontLicense">([\s\S]+?)<\/template>/);
  if (font && license) {
    pages.set('/pretendard.woff2', ['font/woff2', null, Buffer.from(font[1], 'base64')]);
    pages.set('/font-license', ['text/plain', null, license[1]]);
  }
  const initial = html.match(/const initial\s*=\s*({[\s\S]*?\n});/);
  if (initial) {
    try {
      const cut = readCut({opening: JSON.parse(initial[1])}, script);
      if (cut.durationSec === 47.05 && cut.musicStart === 5) return cut;
    } catch { /* The editor may be mid-save. */ }
  }
  return defaultCut(script);
}
export const cut = await opening();

export const messages = {
  missing: '이 PC에 OpenAI API 키를 먼저 설정하세요.',
  windows: 'Windows 설정을 열지 못했습니다. voice 폴더의 setup.ps1을 실행해 주세요.',
  env: '서버의 OPENAI_API_KEY 환경변수를 확인하세요.',
  cancel: '작업을 취소했습니다.',
  key: 'OpenAI가 키를 거부했습니다. 프로젝트 키를 확인하세요.',
  model: '프로젝트의 Realtime 모델 접근 권한을 확인하세요.',
  balance: '선택한 OpenAI 조직의 API 크레딧을 모두 사용했습니다. API 결제 설정에서 잔액을 확인하세요.',
  rate: '분당 요청 한도에 도달했습니다. 잠시 후 다시 시도하세요.',
  quota: 'API 크레딧이나 지출 한도를 확인하세요.',
  network: 'OpenAI에 연결하지 못했습니다. 키와 인터넷 연결, WebSocket 허용 여부를 확인하세요.',
  request: 'OpenAI가 요청을 거절했습니다. 키와 모델 사용 권한을 확인하세요.',
  timeout: '60초 안에 음성이 완성되지 않았습니다. 잠시 후 다시 시도하세요.',
  incomplete: '응답이 중간에 끊겨 이번 녹음을 제외했습니다.',
  transcript: '발화 기록을 받지 못해 이번 녹음을 제외했습니다.',
  audio: '유효한 음성 데이터를 받지 못했습니다.',
  input: '원문 대사와 음성 설정을 확인하세요.',
  busy: '다른 작업이 진행 중입니다. 잠시 후 다시 시도하세요.'
};

async function checkModel(key) {
  const res = await fetch('https://api.openai.com/v1/models/' + model, {
    headers: {Authorization: 'Bearer ' + key}, redirect: 'error', signal: AbortSignal.timeout(12000)
  }).catch(() => { throw Error('network'); });
  await res.body?.cancel();
  if (!res.ok) throw Error(({401: 'key', 403: 'model', 404: 'model', 429: 'quota'})[res.status] || 'request');
}

async function requestData(req) {
  let data = '';
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 512) throw Error('input');
  }
  try {
    const input = JSON.parse(data);
    if (input && typeof input === 'object' && !Array.isArray(input)) return input;
  } catch { /* Only the allowlisted fields below are accepted. */ }
  throw Error('input');
}

export function studio({sourceOfKey = keySource, saveKey = configure, getKey = apiKey,
    record = synthesize, check = checkModel} = {}) {
  let busy = false;
  return createServer(async (req, res) => {
    const address = host + ':' + req.socket.localPort;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; media-src 'self' blob:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
    const json = (status, body) => {
      res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8'});
      res.end(JSON.stringify(body));
    };
    const url = req.url;
    try {
      if (req.headers.host !== address) return json(403, {});
      if (req.method === 'GET' && pages.has(url)) {
        const [type, path, content] = pages.get(url);
        const bytes = content ?? await readFile(new URL(path, import.meta.url));
        res.writeHead(200, {'Content-Type': type + (type.startsWith('text/') ? '; charset=utf-8' : '')});
        return res.end(bytes);
      }
      if (req.method === 'GET' && url === '/api/studio') {
        const source = await sourceOfKey().catch(() => 'unavailable');
        return json(200, {source, cut, font: pages.has('/font-license')});
      }
      if (req.method !== 'POST' || !['/api/setup', '/api/check', '/api/record'].includes(url)) {
        return json(404, {});
      }
      if (req.headers.origin !== 'http://' + address || req.headers['content-type'] !== 'application/json') {
        return json(403, {});
      }
      const input = await requestData(req);
      const {id, voice, speed} = input;
      const line = cut.lines.find(l => l.id === id);
      if (url === '/api/record' ? !line || !voices.includes(voice) || !speeds.includes(speed) ||
          Object.keys(input).length !== 3 : Object.keys(input).length !== 0) throw Error('input');
      if (busy) throw Error('busy');
      busy = true;
      const ctl = new AbortController();
      res.on('close', () => ctl.abort());
      try {
        if (url === '/api/setup') return json(200, {source: await saveKey()});
        const key = await getKey();
        if (url === '/api/check') {
          await check(key);
          return json(200, {ok: true});
        }
        const take = await record(key, {line, voice, speed}, ctl.signal);
        return json(200, take);
      } finally {
        busy = false;
      }
    } catch (e) {
      const code = Object.hasOwn(messages, e.message) ? e.message : 'request';
      json(code === 'input' ? 400 : code === 'busy' ? 409 : 502, {error: messages[code]});
    }
  });
}

if (import.meta.main) {
  const server = studio();
  server.on('error', e => {
    console.error(e.code === 'EADDRINUSE' ? '49179 포트를 이미 사용 중입니다.' : '음성 제작 서버를 시작할 수 없습니다.');
    process.exitCode = 1;
  });
  server.listen(port, host, () => console.log('SECOND MAN · http://' + host + ':' + port + '/'));
}
