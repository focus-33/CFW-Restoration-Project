// Usage: node scripts/set-original-icon.mjs <original Clash for Windows.exe> <target exe>
// Copies the icon resources (RT_ICON + RT_GROUP_ICON) from the original executable into the target.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [, , sourceExe, targetExe] = process.argv;
if (!sourceExe || !targetExe) {
  console.error('usage: set-original-icon.mjs <original.exe> <target.exe>');
  process.exit(2);
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(path.join(root, '.build-tools', 'noop.js'));
let ResEdit;
try { ResEdit = req('resedit'); } catch { ResEdit = await import(pathToFileURL(req.resolve('resedit')).href); }
ResEdit = ResEdit.default ?? ResEdit;
const { NtExecutable, NtExecutableResource } = ResEdit;

const RT_ICON = 3;
const RT_GROUP_ICON = 14;
const source = NtExecutableResource.from(NtExecutable.from(fs.readFileSync(sourceExe), { ignoreCert: true }));
const iconEntries = source.entries.filter((e) => e.type === RT_ICON || e.type === RT_GROUP_ICON);
if (!iconEntries.some((e) => e.type === RT_GROUP_ICON)) throw new Error('No icon group found in ' + sourceExe);

const exe = NtExecutable.from(fs.readFileSync(targetExe), { ignoreCert: true });
const resource = NtExecutableResource.from(exe);
resource.entries = resource.entries.filter((e) => e.type !== RT_ICON && e.type !== RT_GROUP_ICON).concat(iconEntries);
resource.outputResource(exe);
fs.writeFileSync(targetExe, Buffer.from(exe.generate()));
console.log('Copied ' + iconEntries.length + ' icon resource entries into ' + targetExe);
