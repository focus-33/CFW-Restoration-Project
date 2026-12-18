// Usage: node scripts/patch-app-asar.mjs <input app.asar> <output app.asar> <unpack-node|inline>
// Patches an app.asar (the rebuilt one or a third-party original-layout one):
//   * Main process: GeoIP auto-update bootstrap (package.json "main" is pointed at it)
//   * Renderer: removes the remote ads, routes manual rule-provider updates through the local proxy
// Every Renderer patch is reported; optional legacy patches warn, required multi-IP patches fail closed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const [, , inAsar, outAsar, mode] = process.argv;
if (!inAsar || !outAsar || !['unpack-node', 'inline'].includes(mode)) {
  console.error('usage: patch-app-asar.mjs <in.asar> <out.asar> <unpack-node|inline>');
  process.exit(2);
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assets = path.join(root, 'scripts', 'assets');
const require = createRequire(path.join(root, '.build-tools', 'noop.js'));
const asar = require('@electron/asar');

const readAsset = (name) => fs.readFileSync(path.join(assets, name), 'utf8');
const proxyModule = readAsset('proxy-download.js').replace(/^'use strict';\r?\n/, '');
const embeddedNet = 'const cfwNet = (function () {\nconst module = { exports: {} };\n' + proxyModule + '\nreturn module.exports;\n})();';
const subscriptionModule = readAsset('subscription-convert.js');
const multiIpModule = readAsset('multi-ip-hosts.js');
const embeddedMultiIp = 'const cfwMultiIpHosts = (function () {\nconst module = { exports: {} };\n(function (module, exports, require) {\n' + multiIpModule + '\n})(module, module.exports, require);\nreturn module.exports;\n})();';
const embed = (text) => text.split('/*__PROXY_DOWNLOAD__*/').join(embeddedNet).split('/*__SUBSCRIPTION_CONVERT__*/').join(subscriptionModule).split('/*__MULTI_IP_HOSTS__*/').join(embeddedMultiIp);

// ---- Renderer patches ------------------------------------------------------------------
// Each rule: [description, regex, replacer]. Identifiers are minified names, so they are captured.
const rendererRules = [
  ['Update check: do not contact the removed upstream repository',
    /(\w+)\(\)\.get\("https:\/\/api\.github\.com\/repos\/Fndroid\/clash_for_windows_pkg\/releases\/latest"\)/g,
    () => 'Promise.resolve({status:0,data:{}})'],
  ['Profile download: convert mainstream subscriptions for the old core',
    /(\w+)\.next=\d+,(\w+)\((\w+),(\w+),!0\);case \d+:if\(\w+=\1\.sent,\w+=(\w+)\.Z\.state\.app\.profiles\.files/g,
    (m, e, parse, url, body, store) => m.replace(parse + '(' + url + ',' + body + ',!0)', 'window.__cfwConvertSubscription(' + body + ',' + url + ',' + store + '.Z).then(function(c){return ' + parse + '(' + url + ',c,!0)})')],
  ['About/App ads: do not request the remote ad list',
    /(\w+)\(\)\.get\("[^"]*ads_v2\.json[^"]*"\+\(new Date\)\.getTime\(\)\)/g,
    () => 'Promise.resolve({status:0,data:{}})'],
  ['About page: do not show cached ads',
    /(\w+)\.adImages=(\w+)\.Z\.get\((\w+)\.Z\.AD_IMAGES\)\|\|\[\]/g,
    (m, a) => a + '.adImages=[]'],
  ['Providers page: manual rule-provider update via proxy',
    /(\w+)\.clashAxiosClient\.put\("\/providers\/rules\/"\.concat\(encodeURIComponent\((\w+)\)\),\{\},\{validateStatus:function\(\w+\)\{return!0\},timeout:0,signal:\1\.updateAbortCtl\.signal\}\)/g,
    (m, vm, name) => 'window.__cfwRuleProviderUpdate(' + vm + ',' + name + ',function(){return ' + m + '})'],
  ['Rules page: RULE-SET click update via proxy',
    /(\w+)\.clashAxiosClient\.put\("\/providers\/rules\/"\.concat\(encodeURIComponent\((\w+)\)\)\)/g,
    (m, vm, name) => 'window.__cfwRuleProviderUpdate(' + vm + ',' + name + ',function(){return ' + m + '})'],
  ['Multi-IP hosts: transform profile payload before core API submission',
    /le\(\)\.stringify\(Oe\(Oe\(\{\},y\),\{\},\{ipv6:De,"log-level":Ne\}\)\)/g,
    (m) => m.replace('Oe(Oe({},y),{},', 'Oe(Oe({},window.__cfwMultiIpHosts.transform(y).config),{},')],
  ['Multi-IP hosts: recover a pending user config backup before loading',
    /loadConfData:function\(\)\{ee\.info\("load data from general config\.yaml"\);var e=oe\(\)\.join\(this\.clashPath,"config\.yaml"\);/g,
    (m) => m.replace(';var e=', ';window.__cfwMultiIpHosts.recover(this.clashPath,ie(),oe());var e=')],
  ['Multi-IP hosts: prepare the original config for core startup',
    /s=e\.confData\["log-level"\],e\.isLocalMode\)\{/g,
    () => 's=e.confData["log-level"],h=window.__cfwMultiIpHosts.prepare(e.clashPath,e.confData,le(),ie(),oe()),e.isLocalMode){'],
  ['Multi-IP hosts: stage the generated config for privileged service startup',
    /return t\.next=20,re\(\)\.post\("http:\/\/127\.0\.0\.1:53000\/start",\{path:e\.devMode\?\(0,ne\.join\)\(process\.cwd\(\),o\):o,cwd:e\.clashPath,silent:"silent"===s\},\{validateStatus:function\(e\)\{return!0\}\}\);/g,
    (m) => {
      const call = m.slice('return t.next=20,'.length).replace(/;$/, '');
      return 'return h&&h.hasMulti&&(h.serviceSwap=window.__cfwMultiIpHosts.activateForService(e.clashPath,h,ie(),oe())),t.next=20,' +
        call + '.catch(function(error){window.__cfwMultiIpHosts.restore(e.clashPath,h&&h.serviceSwap,ie(),oe());throw error});';
    }],
  ['Multi-IP hosts: restore the original config after the service core is ready',
    /200===r\.status\?e\.setLogFilePath\(\{path:a\}\):/g,
    () => '200===r.status?(e.setLogFilePath({path:a}),h&&h.serviceSwap&&window.__cfwMultiIpHosts.restoreWhenReady(e,h.serviceSwap)) :'],
  ['Multi-IP hosts: restore the original config before local fallback',
    /ee\.info\("fail to spawn in service mode, fallback to local mode"\),e\.setIsLocalMode\(\{isLocal:!0\}\),e\.spawnClash\(\)/g,
    (m) => m.replace('e.setIsLocalMode', 'window.__cfwMultiIpHosts.restore(e.clashPath,h&&h.serviceSwap,ie(),oe()),e.setIsLocalMode')],
  ['Multi-IP hosts: pass the generated config path to local core startup',
    /l=\[\],e\.portableMode&&\(l=\["-d",e\.clashPath\]\),c=J\(\)\.spawn\(o,l,\{windowsHide:!0\}\)/g,
    (m) => m.replace('c=J().spawn(o,l,', 'h&&h.hasMulti&&l.push("-f",h.path),c=J().spawn(o,l,')],

];

function patchRenderer(dir) {
  const counts = rendererRules.map(() => 0);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && !f.endsWith('.LICENSE.txt'));
  for (const file of files) {
    const full = path.join(dir, file);
    let text = fs.readFileSync(full, 'utf8');
    let changed = false;
    rendererRules.forEach(([, regex, replacer], index) => {
      text = text.replace(regex, (...args) => { counts[index]++; changed = true; return replacer(...args); });
    });
    if (file === 'renderer.js') {
      text = embed(readAsset('renderer-helper.js')) + '\n' + text;
      changed = true;
    }
    if (changed) fs.writeFileSync(full, text);
  }
  rendererRules.forEach(([description], index) => {
    console.log((counts[index] > 0 ? 'PATCHED ' : 'WARNING: NOT MATCHED ') + '[' + counts[index] + '] ' + description);
  });
  const required = [
    'Multi-IP hosts: transform profile payload before core API submission',
    'Multi-IP hosts: recover a pending user config backup before loading',
    'Multi-IP hosts: prepare the original config for core startup',
    'Multi-IP hosts: stage the generated config for privileged service startup',
    'Multi-IP hosts: restore the original config after the service core is ready',
    'Multi-IP hosts: restore the original config before local fallback',
    'Multi-IP hosts: pass the generated config path to local core startup'
  ];
  const missing = required.filter((description) => {
    const index = rendererRules.findIndex((rule) => rule[0] === description);
    return index < 0 || counts[index] !== 1;
  });
  if (missing.length) throw new Error('Required multi-IP hosts Renderer patch did not match exactly once: ' + missing.join('; '));
  // Diagnostics: other possible ad text that the rules above do not cover.
  const bundle = path.join(dir, 'renderer.js');
  if (fs.existsSync(bundle)) {
    const text = fs.readFileSync(bundle, 'utf8').replace(/data:[a-z\/+\-]+;base64,[A-Za-z0-9+\/=]+/g, '');
    const seen = new Set();
    for (const m of text.matchAll(/.{0,60}(?:\bVPN\b|\bvpn\b|机场|翻墙|梯子).{0,60}/g)) {
      const snippet = m[0].replace(/\s+/g, ' ');
      if (seen.size < 8 && !seen.has(snippet)) { seen.add(snippet); console.log('DIAGNOSTIC (ad-like text in renderer.js): ' + snippet); }
    }
  }
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'cfw-asar-'));
try {
  asar.extractAll(inAsar, work);
  const pkgPath = path.join(work, 'package.json');
  if (!fs.existsSync(pkgPath)) throw new Error('package.json missing in ' + inAsar);
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  if (!pkg.main) throw new Error('package.json has no "main"');
  const mainFile = path.join(work, pkg.main);
  const electronDir = path.join(work, 'dist', 'electron');
  for (const required of [mainFile, path.join(electronDir, 'renderer.js')]) {
    if (!fs.existsSync(required)) throw new Error('expected file missing in ASAR: ' + path.relative(work, required));
  }
  const bootFile = path.join(path.dirname(mainFile), 'geoip-boot.js');
  if (fs.existsSync(bootFile)) throw new Error('ASAR is already patched');

  patchRenderer(electronDir);

  const template = embed(readAsset('geoip-boot.template.js'));
  fs.writeFileSync(bootFile, template.replace('__ORIGINAL_MAIN__', JSON.stringify('./' + path.basename(mainFile))));
  pkg.main = './' + path.relative(work, bootFile).split(path.sep).join('/');
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));

  fs.rmSync(outAsar, { force: true });
  fs.rmSync(outAsar + '.unpacked', { recursive: true, force: true });
  fs.mkdirSync(path.dirname(outAsar), { recursive: true });
  await asar.createPackageWithOptions(work, outAsar, mode === 'unpack-node' ? { unpack: '*.node' } : {});
  console.log('Patched ASAR written: ' + outAsar + ' (main=' + pkg.main + ')');
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
