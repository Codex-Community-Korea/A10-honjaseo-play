import {execFile} from 'node:child_process';
import {promisify, parseEnv} from 'node:util';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const run = promisify(execFile);
const shell = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const flags = ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA'];
const query = "[Microsoft.Win32.Registry]::GetValue('HKEY_CURRENT_USER\\Software\\SecondMan\\OpeningVoice','Key',$null)";
const envKey = process.env.OPENAI_API_KEY?.trim();

// Read just the approved variable, without applying other settings to the process.
async function localKey() {
  if (envKey) return envKey;
  try {
    const contents = await readFile(new URL('./.env.local', import.meta.url), 'utf8');
    return parseEnv(contents).OPENAI_API_KEY?.trim();
  } catch (e) {
    if (e.code !== 'ENOENT') throw Error('env');
  }
}

async function invoke(args, timeout = 8000) {
  try {
    // Only anonymous child pipes. Never propagate PowerShell output or exceptions to HTTP/logs.
    const {stdout} = await run(shell, [...flags, ...args], {windowsHide: true, timeout});
    return stdout.trim();
  } catch (e) {
    throw Error(e.code === 2 ? 'cancel' : 'windows');
  }
}

export async function keySource() {
  if (await localKey()) return 'env';
  if (process.platform !== 'win32') return 'missing';
  return await invoke(['-Command', 'if (' + query + ') { "saved" }']) || 'missing';
}

export async function configure() {
  if (await localKey() || process.platform !== 'win32') throw Error('env');
  await invoke(['-File', fileURLToPath(new URL('./setup.ps1', import.meta.url))], 300000);
  return keySource();
}

export async function apiKey() {
  const local = await localKey();
  if (local) return local;
  if (process.platform !== 'win32') throw Error('missing');
  const key = await invoke(['-Command', [
    "$ErrorActionPreference='Stop'",
    '$value=' + query,
    'if ($value) {',
    '  $secret = ConvertTo-SecureString -String $value',
    "  $credential = [System.Net.NetworkCredential]::new('', $secret)",
    '  [Console]::Out.Write($credential.Password)',
    '}'
  ].join('\n')]);
  if (!key) throw Error('missing');
  return key;
}
