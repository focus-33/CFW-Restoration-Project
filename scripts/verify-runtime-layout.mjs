import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const root = process.cwd();
const runtime = path.join(root, 'recovered', 'app-runtime');
const pkgPath = path.join(runtime, 'package.json');
const fail = message => { console.error(`FAIL: ${message}`); process.exitCode = 1; };
const ok = message => console.log(`OK: ${message}`);

if (!fs.existsSync(pkgPath)) {
  fail('recovered/app-runtime/package.json is missing');
  process.exit();
}
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const mainPath = path.resolve(runtime, pkg.main || '');
if (!mainPath.startsWith(runtime + path.sep) || !fs.existsSync(mainPath)) fail(`Main entry is missing or escapes runtime root: ${pkg.main}`);
else ok(`Main entry ${pkg.main}`);

const electronDir = path.join(runtime, 'dist', 'electron');
const htmlPath = path.join(electronDir, 'index.html');
const html = fs.existsSync(htmlPath) ? fs.readFileSync(htmlPath, 'utf8') : '';
const rendererMatch = html.match(/src=["']?([^\s"'>]*renderer\.js)/i);
if (!rendererMatch || !fs.existsSync(path.resolve(electronDir, rendererMatch[1]))) fail('index.html renderer.js reference is missing or unresolved');
else ok(`Renderer entry ${rendererMatch[1]}`);

const missingDeps = [];
for (const name of Object.keys(pkg.dependencies || {})) {
  const depPkg = path.join(runtime, 'node_modules', ...name.split('/'), 'package.json');
  if (!fs.existsSync(depPkg)) missingDeps.push(name);
}
if (missingDeps.length) fail(`Missing direct production dependencies: ${missingDeps.join(', ')}`);
else ok(`All ${Object.keys(pkg.dependencies || {}).length} direct production dependencies are present`);

// Check that each declared dependency resolves to an actual runtime entrypoint.
// Merely finding package.json is insufficient: the previous recovered tree
// contained @vue/reactivity/index.js but omitted its required dist/*.cjs.js.
const runtimeRequire = createRequire(pkgPath);
const unresolvedDeps = [];
// @babel/runtime intentionally exposes helper subpaths through its package
// exports map and does not need to expose the package root. Validate a helper
// that the recovered Babel output actually imports instead of resolving the
// unexported package root.
const resolutionTargets = new Map([
  ['@babel/runtime', '@babel/runtime/helpers/interopRequireDefault']
]);
for (const name of Object.keys(pkg.dependencies || {})) {
  const target = resolutionTargets.get(name) || name;
  try {
    runtimeRequire.resolve(target);
  } catch (error) {
    unresolvedDeps.push(`${name} (${target}): ${error.code || error.message}`);
  }
}
if (unresolvedDeps.length) fail(`Unresolvable production dependencies: ${unresolvedDeps.join('; ')}`);
else ok(`All ${Object.keys(pkg.dependencies || {}).length} production dependency entrypoints resolve`);

const vueDistFiles = [
  path.join(runtime, 'node_modules', '@vue', 'reactivity', 'dist', 'reactivity.cjs.js'),
  path.join(runtime, 'node_modules', '@vue', 'reactivity', 'dist', 'reactivity.cjs.prod.js'),
  path.join(runtime, 'node_modules', '@vue', 'shared', 'dist', 'shared.cjs.js'),
  path.join(runtime, 'node_modules', '@vue', 'shared', 'dist', 'shared.cjs.prod.js')
];
for (const file of vueDistFiles) {
  if (!fs.existsSync(file)) fail(`Vue runtime distribution file is missing: ${path.relative(runtime, file)}`);
  else ok(`Vue runtime file ${path.relative(runtime, file)}`);
}

const nativeRoot = path.join(runtime, 'node_modules', '@fndroid', 'network-interface', 'build', 'Release');
const nativeNames = ['win-x64.node', 'win-ia32.node', 'mac-x64.node', 'mac-arm64.node'];
for (const name of nativeNames) {
  const file = path.join(nativeRoot, name);
  if (!fs.existsSync(file)) { fail(`Missing native addon ${name}`); continue; }
  const data = fs.readFileSync(file);
  if (name.startsWith('win-')) {
    if (data.length < 64 || data.toString('ascii', 0, 2) !== 'MZ') { fail(`${name} is not a PE binary`); continue; }
    const peOffset = data.readUInt32LE(0x3c);
    if (peOffset + 6 > data.length || data.toString('ascii', peOffset, peOffset + 4) !== 'PE\0\0') { fail(`${name} has an invalid PE header`); continue; }
    const machine = data.readUInt16LE(peOffset + 4);
    const expected = name === 'win-x64.node' ? 0x8664 : 0x014c;
    if (machine !== expected) fail(`${name} PE machine mismatch: 0x${machine.toString(16)}`);
    else ok(`${name} PE machine 0x${machine.toString(16)}`);
  } else ok(`${name} present (${data.length} bytes)`);
}

const main = fs.readFileSync(mainPath, 'utf8');
const preloadReferenced = /preload\s*:[^}]*?preload\.js/.test(main);
const preloadPath = path.join(path.dirname(mainPath), 'preload.js');
if (preloadReferenced && !fs.existsSync(preloadPath)) {
  console.warn('WARN: Main references preload.js, but it is absent. Electron startup may log a preload-load error; no placeholder will be fabricated.');
} else if (preloadReferenced) ok('Referenced preload.js exists');
else ok('No missing preload reference detected');

const report = {
  application: pkg.name,
  version: pkg.version,
  main: path.relative(runtime, mainPath).replaceAll('\\', '/'),
  directDependencyCount: Object.keys(pkg.dependencies || {}).length,
  nativeAddons: nativeNames,
  preloadReferenced,
  preloadPresent: fs.existsSync(preloadPath),
  mainSha256: crypto.createHash('sha256').update(fs.readFileSync(mainPath)).digest('hex'),
  rendererSha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(electronDir, 'renderer.js'))).digest('hex')
};
const reportPath = path.join(root, 'recovered', 'runtime-layout-verification.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
if (!process.exitCode) ok(`Runtime layout report written: ${path.relative(root, reportPath)}`);
