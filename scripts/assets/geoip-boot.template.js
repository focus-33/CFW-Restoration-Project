'use strict';
// Injected at packaging time (scripts/patch-app-asar.mjs); not part of the original CFW payload.
// 1) Before the app starts: swap in a previously downloaded Country.mmdb (the core is not running yet).
// 2) After the app is ready: download a fresh Country.mmdb (at most once per day) and stage it for the next launch.
//    Attempt 1 is direct; if it fails, attempts 2 and 3 go through a proxy when one is found
//    (system proxy, proxy environment variables, or CFW's own mixed port from config.yaml). Max 3 attempts.
// The Clash core only reads a file named Country.mmdb in its home directory, so the downloaded
// Country-all.mmdb is stored under that name.

const fs = require('fs');
const path = require('path');
const { app, session } = require('electron');

/*__PROXY_DOWNLOAD__*/

const GEOIP_URL = 'https://github.com/DustinWin/ruleset_geodata/releases/download/mihomo-geodata/Country-all.mmdb';
const TARGET_NAME = 'Country.mmdb';
const MIN_SIZE = 512 * 1024;
const MIN_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 300 * 1000;
const START_DELAY_MS = 60000;
const MMDB_MARKER = Buffer.from([0xab, 0xcd, 0xef, 0x4d, 0x61, 0x78, 0x4d, 0x69, 0x6e, 0x64, 0x2e, 0x63, 0x6f, 0x6d]);

function log(message) {
  try { console.log('[geoip-update] ' + message); } catch (e) { /* ignore */ }
}

// Mirrors the Renderer: <exe dir>/data when it exists (portable mode), otherwise ~/.config/clash.
function dataDir() {
  const portable = path.join(path.dirname(app.getPath('exe')), 'data');
  if (fs.existsSync(portable)) return portable;
  return path.join(app.getPath('home'), '.config', 'clash');
}

function isMmdb(buffer) {
  if (buffer.length < MIN_SIZE) return false;
  return buffer.subarray(Math.max(0, buffer.length - 256 * 1024)).includes(MMDB_MARKER);
}

function applyStaged() {
  try {
    const dir = dataDir();
    const staged = path.join(dir, TARGET_NAME + '.new');
    if (!fs.existsSync(staged)) return;
    if (!isMmdb(fs.readFileSync(staged))) { fs.unlinkSync(staged); return; }
    fs.renameSync(staged, path.join(dir, TARGET_NAME));
    log('applied staged ' + TARGET_NAME);
  } catch (e) {
    log('could not apply staged file: ' + e.message);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function findProxy(dir) {
  const candidates = [];
  try {
    const resolved = await session.defaultSession.resolveProxy(GEOIP_URL);
    candidates.push(...cfwNet.parseProxyList(resolved));
  } catch (e) { /* ignore */ }
  for (const name of ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy', 'ALL_PROXY', 'all_proxy']) {
    const parsed = cfwNet.parseProxyUrl(process.env[name]);
    if (parsed) candidates.push(parsed);
  }
  try {
    const text = fs.readFileSync(path.join(dir, 'config.yaml'), 'utf8');
    const m = /^\s*(?:mixed-port|port)\s*:\s*(\d+)/m.exec(text);
    if (m && Number(m[1]) > 0) candidates.push({ host: '127.0.0.1', port: Number(m[1]) });
  } catch (e) { /* ignore */ }
  for (const candidate of candidates) {
    if (await cfwNet.probe(candidate.host, candidate.port)) return candidate;
  }
  return null;
}

async function stageUpdate() {
  const dir = dataDir();
  fs.mkdirSync(dir, { recursive: true });
  const current = path.join(dir, TARGET_NAME);
  const staged = path.join(dir, TARGET_NAME + '.new');
  const partial = path.join(dir, TARGET_NAME + '.download');
  if (fs.existsSync(current) && Date.now() - fs.statSync(current).mtimeMs < MIN_AGE_MS) return;
  if (fs.existsSync(staged)) return;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const proxy = attempt === 1 ? null : await findProxy(dir);
    try {
      const data = await cfwNet.fetchBuffer(GEOIP_URL, { proxy });
      if (!isMmdb(data)) throw new Error('downloaded file is not a valid mmdb');
      fs.writeFileSync(partial, data);
      fs.renameSync(partial, staged);
      log('downloaded' + (proxy ? ' via proxy ' + proxy.host + ':' + proxy.port : ' directly') + '; it will be used at the next launch');
      return;
    } catch (e) {
      log('attempt ' + attempt + '/' + MAX_ATTEMPTS + (proxy ? ' (proxy ' + proxy.host + ':' + proxy.port + ')' : ' (direct)') + ' failed: ' + e.message);
      try { fs.unlinkSync(partial); } catch (ignore) { /* ignore */ }
      if (attempt < MAX_ATTEMPTS) await sleep(RETRY_DELAY_MS);
    }
  }
}

applyStaged();
app.whenReady().then(() => setTimeout(() => { stageUpdate().catch((e) => log('update failed: ' + e.message)); }, START_DELAY_MS));

require(__ORIGINAL_MAIN__);
