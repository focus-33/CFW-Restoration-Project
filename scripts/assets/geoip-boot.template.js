'use strict';
// Injected at packaging time (scripts/patch-app-asar.mjs); not part of the original CFW payload.
// 1) Before the app starts: swap in a previously downloaded Country.mmdb (the core is not running yet).
// 2) After the app is ready: download a fresh Country.mmdb (at most once per day) and stage it for the next launch.
// The Clash core only reads a file named Country.mmdb in its home directory, so the downloaded
// Country-all.mmdb is stored under that name.

const fs = require('fs');
const path = require('path');
const https = require('https');
const { app } = require('electron');

const GEOIP_URL = 'https://github.com/DustinWin/ruleset_geodata/releases/download/mihomo-geodata/Country-all.mmdb';
const TARGET_NAME = 'Country.mmdb';
const MIN_SIZE = 512 * 1024;
const MIN_AGE_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 60 * 1000;
const START_DELAY_MS = 5000;

function log(message) {
  try { console.log('[geoip-update] ' + message); } catch (e) { /* ignore */ }
}

// Mirrors the Renderer: <exe dir>/data when it exists (portable mode), otherwise ~/.config/clash.
function dataDir() {
  const portable = path.join(path.dirname(app.getPath('exe')), 'data');
  if (fs.existsSync(portable)) return portable;
  return path.join(app.getPath('home'), '.config', 'clash');
}

function looksLikeMmdb(file) {
  const stat = fs.statSync(file);
  if (stat.size < MIN_SIZE) return false;
  const length = Math.min(stat.size, 256 * 1024);
  const buffer = Buffer.alloc(length);
  const fd = fs.openSync(file, 'r');
  try { fs.readSync(fd, buffer, 0, length, stat.size - length); } finally { fs.closeSync(fd); }
  return buffer.includes(Buffer.from([0xab, 0xcd, 0xef, 0x4d, 0x61, 0x78, 0x4d, 0x69, 0x6e, 0x64, 0x2e, 0x63, 0x6f, 0x6d]));
}

function applyStaged() {
  try {
    const dir = dataDir();
    const staged = path.join(dir, TARGET_NAME + '.new');
    if (!fs.existsSync(staged)) return;
    if (!looksLikeMmdb(staged)) { fs.unlinkSync(staged); return; }
    fs.renameSync(staged, path.join(dir, TARGET_NAME));
    log('applied staged ' + TARGET_NAME);
  } catch (e) {
    log('could not apply staged file: ' + e.message);
  }
}

function download(url, destination, redirects) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, { headers: { 'User-Agent': 'clash-for-windows' } }, (response) => {
      const status = response.statusCode || 0;
      if (status >= 300 && status < 400 && response.headers.location) {
        response.resume();
        if (redirects <= 0) return reject(new Error('too many redirects'));
        return resolve(download(new URL(response.headers.location, url).toString(), destination, redirects - 1));
      }
      if (status !== 200) {
        response.resume();
        return reject(new Error('HTTP ' + status));
      }
      const out = fs.createWriteStream(destination);
      response.pipe(out);
      out.on('finish', () => out.close(() => resolve()));
      out.on('error', reject);
      response.on('error', reject);
    });
    request.setTimeout(TIMEOUT_MS, () => request.destroy(new Error('timeout')));
    request.on('error', reject);
  });
}

async function stageUpdate() {
  const dir = dataDir();
  fs.mkdirSync(dir, { recursive: true });
  const current = path.join(dir, TARGET_NAME);
  const staged = path.join(dir, TARGET_NAME + '.new');
  const partial = path.join(dir, TARGET_NAME + '.download');
  try {
    if (fs.existsSync(current) && Date.now() - fs.statSync(current).mtimeMs < MIN_AGE_MS) return;
    if (fs.existsSync(staged)) return;
    await download(GEOIP_URL, partial, 5);
    if (!looksLikeMmdb(partial)) throw new Error('downloaded file is not a valid mmdb');
    fs.renameSync(partial, staged);
    log('downloaded; it will be used at the next launch');
  } catch (e) {
    log('update skipped: ' + e.message);
    try { fs.unlinkSync(partial); } catch (ignore) { /* ignore */ }
  }
}

applyStaged();
app.whenReady().then(() => setTimeout(() => { stageUpdate(); }, START_DELAY_MS));

require(__ORIGINAL_MAIN__);
