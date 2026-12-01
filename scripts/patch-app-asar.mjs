// Usage: node scripts/patch-app-asar.mjs <input app.asar> <output app.asar> <unpack-node|inline>
// Adds the GeoIP auto-update bootstrap to an app.asar and points package.json "main" at it.
// Works for the rebuilt ASAR and for a third-party (e.g. localized) original-layout ASAR.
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
const require = createRequire(path.join(root, '.build-tools', 'noop.js'));
const asar = require('@electron/asar');

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'cfw-asar-'));
try {
  asar.extractAll(inAsar, work);
  const pkgPath = path.join(work, 'package.json');
  if (!fs.existsSync(pkgPath)) throw new Error('package.json missing in ' + inAsar);
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  if (!pkg.main) throw new Error('package.json has no "main"');
  const mainFile = path.join(work, pkg.main);
  for (const required of [mainFile, path.join(work, 'dist', 'electron', 'renderer.js')]) {
    if (!fs.existsSync(required)) throw new Error('expected file missing in ASAR: ' + path.relative(work, required));
  }
  const bootFile = path.join(path.dirname(mainFile), 'geoip-boot.js');
  if (fs.existsSync(bootFile)) throw new Error('ASAR is already patched');
  const template = fs.readFileSync(path.join(root, 'scripts', 'assets', 'geoip-boot.template.js'), 'utf8');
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
