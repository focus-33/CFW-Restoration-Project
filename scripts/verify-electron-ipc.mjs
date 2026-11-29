import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mainPath = path.join(root, 'recovered/app-runtime/dist/electron/main.js');
const rendererPath = path.join(root, 'recovered/app-runtime/dist/electron/renderer.js');

function readRequired(file) {
  if (!fs.existsSync(file)) throw new Error(`Required Electron bundle is missing: ${file}`);
  return fs.readFileSync(file, 'utf8');
}
function channels(source, expression) {
  return [...new Set([...source.matchAll(expression)].map((match) => match[1].replace(/\\+$/, '')))].sort();
}
function difference(left, right) {
  return left.filter((item) => !right.includes(item));
}

const main = readRequired(mainPath);
const renderer = readRequired(rendererPath);
const api = {
  mainHandle: channels(main, /ipcMain\.handle\(\s*["']([^"']+)/g),
  mainOn: channels(main, /ipcMain\.on\(\s*["']([^"']+)/g),
  mainSend: channels(main, /webContents\.send\(\s*["']([^"']+)/g),
  rendererInvoke: channels(renderer, /ipcRenderer\.invoke\(\s*["']([^"']+)/g),
  rendererSend: channels(renderer, /ipcRenderer\.send\(\s*["']([^"']+)/g),
  rendererOn: channels(renderer, /ipcRenderer\.on\(\s*["']([^"']+)/g),
  embeddedWindowOn: channels(main, /ipcRenderer\.on\(\s*\\?["']([^"']+)/g),
  embeddedWindowSend: channels(main, /ipcRenderer\.send\(\s*\\?["']([^"']+)/g),
};

const errors = [];
const missingHandlers = difference(api.rendererInvoke, api.mainHandle);
const missingSendHandlers = difference(api.rendererSend, api.mainOn);
const missingRendererListeners = difference(api.mainSend, api.rendererOn);
const missingAllWindowListeners = difference(missingRendererListeners, api.embeddedWindowOn);

if (missingHandlers.length) errors.push(`Renderer invoke channels without ipcMain.handle: ${missingHandlers.join(', ')}`);
if (missingSendHandlers.length) errors.push(`Renderer send channels without ipcMain.on: ${missingSendHandlers.join(', ')}`);

// The main bundle creates a small HTML speed window at runtime. Its inline script
// owns speed-update-win and emits enhanced-tray-click back to the main process.
const unexpectedMainEvents = missingAllWindowListeners;
if (unexpectedMainEvents.length) errors.push(`Main-to-renderer events without a dashboard listener: ${unexpectedMainEvents.join(', ')}`);

console.log('CFW 0.20.39 Electron IPC contract check');
console.log(`  ipcMain.handle:       ${api.mainHandle.length}`);
console.log(`  ipcRenderer.invoke:   ${api.rendererInvoke.length}`);
console.log(`  ipcMain.on:           ${api.mainOn.length}`);
console.log(`  ipcRenderer.send:     ${api.rendererSend.length}`);
console.log(`  main webContents.send:${String(api.mainSend.length).padStart(4)}`);
console.log(`  renderer ipcRenderer.on:${String(api.rendererOn.length).padStart(2)}`);
console.log(`  Renderer invoke coverage: ${api.rendererInvoke.length - missingHandlers.length}/${api.rendererInvoke.length}`);
console.log(`  Renderer send coverage:   ${api.rendererSend.length - missingSendHandlers.length}/${api.rendererSend.length}`);
console.log(`  Primary Renderer event coverage: ${api.mainSend.length - missingRendererListeners.length}/${api.mainSend.length}`);
console.log(`  Embedded-window listeners found: ${api.embeddedWindowOn.join(', ') || '(none)'}`);
console.log(`  Embedded-window sends found: ${api.embeddedWindowSend.join(', ') || '(none)'}`);
if (missingRendererListeners.length) {
  console.log(`  Events handled outside primary Renderer: ${missingRendererListeners.join(', ')}`);
}
if (errors.length) {
  for (const error of errors) console.error(`ERROR: ${error}`);
  process.exitCode = 1;
} else {
  console.log('PASS: all dashboard request channels have matching main-process handlers.');
  console.log('PASS: all main-process events have a primary Renderer or embedded-window listener.');
}
