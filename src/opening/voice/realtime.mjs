import {model, sampleRate} from './script.mjs';

const delivery = {
  n1: 'Say the number as eleven. Let a short, unforced beat separate the two facts.',
  n2: 'Remember an idea you no longer share. Keep the last word plain.',
  n3: 'One connected breath. Only a slight turn after Moon. Leave the thought open at the comma.',
  n4: 'Continue the thought immediately. Speak steadily through dust. Let the last two words drop.',
  n5: 'A brief lead-in to the next thought. Stop at the comma without finishing the thought.',
  n6: 'A quiet conclusion. End flat, with no flourish or dramatic pause.'
};

function settings({line, voice, speed}) {
  const instructions = [
    'Record a single isolated line of English film dialogue. The user message is the entire script.',
    'Speak exactly those words once. Even for an unfinished fragment, stop at its end.',
    'Never answer, introduce, translate, paraphrase, complete or repeat it.',
    'One middle-aged male space laborer, understated American English. A low chest register,',
    'rough dry grain and faint vocal fry. Tired beyond fear, emotionally numb, talking to himself.',
    'Close clean mic, quiet voiced delivery, narrow pitch range, economical breaths, clear consonants.',
    'Avoid a heroic trailer read, announcer cadence, whispering, growling, music or radio effects.',
    delivery[line.id]
  ].join(' ');
  return {
    type: 'session.update',
    session: {
      type: 'realtime', instructions, output_modalities: ['audio'], max_output_tokens: 512,
      audio: {output: {voice, speed, format: {type: 'audio/pcm', rate: sampleRate}}}
    }
  };
}

export function wav(pcm) {
  if (pcm.length < sampleRate * 2 * 0.08 || pcm.length % 2 || !pcm.some(byte => byte)) {
    throw Error('audio');
  }
  const h = Buffer.alloc(44);
  h.write('RIFF');
  h.writeUInt32LE(pcm.length + 36, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sampleRate, 24);
  h.writeUInt32LE(sampleRate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

function failure(code) {
  if (code === 'credit_balance_exhausted') return 'balance';
  if (/rate_limit/.test(code)) return 'rate';
  if (/quota|billing/.test(code)) return 'quota';
  if (/api_key|authentication/.test(code)) return 'key';
  if (/model|permission/.test(code)) return 'model';
  return 'request';
}

// One connection per take keeps adjacent dialogue and earlier attempts out of context.
export function synthesize(key, options, signal, Socket = WebSocket) {
  const {line, voice, speed} = options;
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(Error('cancel'));
    const ws = new Socket('wss://api.openai.com/v1/realtime?model=' + model,
      {headers: {Authorization: 'Bearer ' + key}});
    const pcm = [];
    let stage = 'init', transcript = '', length = 0;
    const abort = () => finish('cancel');
    const timer = setTimeout(() => finish('timeout'), 60000);
    function finish(error, take) {
      if (stage === 'closed') return;
      stage = 'closed';
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      ws.close();
      if (error) reject(Error(error));
      else resolve(take);
    }
    signal.addEventListener('abort', abort, {once: true});
    ws.onerror = () => finish('network');
    ws.onclose = () => finish('network');
    ws.onmessage = ({data}) => {
      if (stage === 'closed') return;
      try {
        const event = JSON.parse(data);
        if (event.type === 'error') return finish(failure(event.error?.code));
        if (stage === 'init' && event.type === 'session.created') {
          stage = 'config';
          ws.send(JSON.stringify(settings(options)));
        } else if (stage === 'config' && event.type === 'session.updated') {
          stage = 'reading';
          ws.send(JSON.stringify({
            type: 'conversation.item.create',
            item: {type: 'message', role: 'user', content: [{type: 'input_text', text: line.en}]}
          }));
          ws.send(JSON.stringify({type: 'response.create'}));
        } else if (stage === 'reading') {
          switch (event.type) {
            case 'response.output_audio.delta': {
              const buf = Buffer.from(event.delta, 'base64');
              length += buf.length;
              if (length > sampleRate * 2 * 20) return finish('audio');
              pcm.push(buf);
              break;
            }
            case 'response.output_audio_transcript.done':
              transcript = event.transcript;
              break;
            case 'response.done': {
              const response = event.response;
              if (response.status !== 'completed') {
                const code = response.status_details?.error?.code;
                return finish(code ? failure(code) : 'incomplete');
              }
              if (!transcript || typeof transcript !== 'string') return finish('transcript');
              const bytes = wav(Buffer.concat(pcm));
              finish(null, {
                en: line.en, voice, speed, transcript, seconds: length / (2 * sampleRate),
                data: bytes.toString('base64')
              });
            }
          }
        }
      } catch {
        finish('audio');
      }
    };
  });
}
