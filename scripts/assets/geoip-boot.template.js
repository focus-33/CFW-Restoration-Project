'use strict';
// Injected at packaging time (scripts/patch-app-asar.mjs); not part of the original CFW payload.
// 1) Before the app starts: swap in a previously downloaded Country.mmdb (the core is not running yet).
// 2) Nothing is downloaded on its own. The Renderer asks for an update (IPC "cfw-geoip-update") only after the
//    proxy connection has been verified, passing the local proxy to use. The download is staged as
//    Country.mmdb.new and applied by step 1 at the next launch.
// The Clash core only reads a file named Country.mmdb in its home directory, so the downloaded
// Country-all.mmdb is stored under that name.

const fs = require('fs');
const path = require('path');
const { app, ipcMain } = require('electron');

/*__PROXY_DOWNLOAD__*/

const GEOIP_URL = 'https://github.com/DustinWin/ruleset_geodata/releases/download/mihomo-geodata/Country-all.mmdb';
const TARGET_NAME = 'Country.mmdb';
const MIN_SIZE = 512 * 1024;
const MIN_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 5 * 1000;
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

// proxy: { host, port } of the verified local proxy, or null. Attempts: proxy, proxy, direct (or direct x3).
async function stageUpdate(proxy) {
  const dir = dataDir();
  fs.mkdirSync(dir, { recursive: true });
  const current = path.join(dir, TARGET_NAME);
  const staged = path.join(dir, TARGET_NAME + '.new');
  const partial = path.join(dir, TARGET_NAME + '.download');
  if (fs.existsSync(current) && Date.now() - fs.statSync(current).mtimeMs < MIN_AGE_MS) return 'fresh';
  if (fs.existsSync(staged)) return 'staged';

  const modes = proxy ? [proxy, proxy, null] : [null, null, null];
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const via = modes[attempt - 1];
    try {
      const data = await cfwNet.fetchBuffer(GEOIP_URL, { proxy: via });
      if (!isMmdb(data)) throw new Error('downloaded file is not a valid mmdb');
      fs.writeFileSync(partial, data);
      fs.renameSync(partial, staged);
      log('downloaded' + (via ? ' via proxy ' + via.host + ':' + via.port : ' directly') + '; it will be used at the next launch');
      return 'staged';
    } catch (e) {
      log('attempt ' + attempt + '/' + MAX_ATTEMPTS + (via ? ' (proxy ' + via.host + ':' + via.port + ')' : ' (direct)') + ' failed: ' + e.message);
      try { fs.unlinkSync(partial); } catch (ignore) { /* ignore */ }
      if (attempt < MAX_ATTEMPTS) await sleep(RETRY_DELAY_MS);
    }
  }
  return 'failed';
}

applyStaged();
let updating = null;
ipcMain.handle('cfw-geoip-update', (event, args) => {
  if (!updating) {
    const proxy = args && args.proxy && args.proxy.host && args.proxy.port ? { host: String(args.proxy.host), port: Number(args.proxy.port) } : null;
    updating = stageUpdate(proxy).catch((e) => { log('update failed: ' + e.message); return 'failed'; }).finally(() => { updating = null; });
  }
  return updating;
});

require(__ORIGINAL_MAIN__);
