import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { transform, prepare, activateForService, restore, recover } = require('./assets/multi-ip-hosts');

const original = {
  hosts: {
    'dns.google': ['8.8.8.8', '8.8.4.4'],
    'legacy.example': '192.0.2.10'
  },
  'fallback-filter': {
    geoip: true,
    'geoip-code': 'CN',
    ipcidr: ['240.0.0.0/4'],
    domain: ['+.google.com']
  },
  dns: { enable: true }
};

const converted = transform(original);
assert.strictEqual(converted.changed, true);
assert.deepStrictEqual(converted.domains, ['dns.google']);
assert.deepStrictEqual(converted.config.hosts, { 'legacy.example': '192.0.2.10' });
assert.deepStrictEqual(converted.config['fallback-filter'].domain, ['+.google.com', '+.dns.google']);
assert.strictEqual(converted.config['fallback-filter'].geoip, true);
assert.deepStrictEqual(converted.config['fallback-filter'].ipcidr, ['240.0.0.0/4']);
assert.deepStrictEqual(original.hosts['dns.google'], ['8.8.8.8', '8.8.4.4']);

const unchanged = transform({ hosts: { 'legacy.example': '192.0.2.10' } });
assert.strictEqual(unchanged.changed, false);
assert.strictEqual(unchanged.config.hosts['legacy.example'], '192.0.2.10');

const normalized = transform({ hosts: { 'DNS.Google.': ['8.8.8.8'] } });
assert.deepStrictEqual(normalized.domains, ['dns.google']);

const allMulti = transform({ hosts: { 'v6.example': ['2001:4860:4860::8888', '2001:4860:4860::8844'] } });
assert.strictEqual(Object.prototype.hasOwnProperty.call(allMulti.config, 'hosts'), false);
assert.deepStrictEqual(allMulti.config['fallback-filter'].domain, ['+.v6.example']);

assert.throws(() => transform({ hosts: { 'bad.example': ['8.8.8.8', 'not-an-ip'] } }), /valid IP addresses/);
assert.throws(() => transform({ hosts: { 'bad domain': ['8.8.8.8'] } }), /Invalid domain/);
assert.throws(() => transform({ hosts: { 'empty.example': [] } }), /valid IP addresses/);

let written = null;
const fakeFs = { existsSync() { return false; }, writeFileSync(file, content, encoding) { written = { file, content, encoding }; } };
const fakeYaml = { stringify(value) { return JSON.stringify(value); } };
const result = prepare('C:/Users/test/.config/clash', original, fakeYaml, fakeFs, path);
assert.strictEqual(result.hasMulti, true);
assert.strictEqual(result.path, path.join('C:/Users/test/.config/clash', 'config.cfw-multi-ip.yaml'));
assert.strictEqual(written.file, result.path);
assert.strictEqual(written.encoding, 'utf8');
assert.strictEqual(JSON.parse(written.content).hosts['legacy.example'], '192.0.2.10');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cfw-multi-ip-hosts-'));
try {
  const configPath = path.join(tempDir, 'config.yaml');
  const runtimePath = path.join(tempDir, 'config.cfw-multi-ip.yaml');
  fs.writeFileSync(configPath, 'user-authored-config', 'utf8');
  fs.writeFileSync(runtimePath, 'core-compatible-config', 'utf8');
  const swap = activateForService(tempDir, { hasMulti: true, path: runtimePath }, fs, path);
  assert.strictEqual(fs.readFileSync(configPath, 'utf8'), 'core-compatible-config');
  assert.strictEqual(fs.readFileSync(swap.backupPath, 'utf8'), 'user-authored-config');
  assert.strictEqual(restore(tempDir, swap, fs, path), true);
  assert.strictEqual(fs.readFileSync(configPath, 'utf8'), 'user-authored-config');
  assert.strictEqual(fs.existsSync(swap.backupPath), false);
  assert.strictEqual(fs.existsSync(runtimePath), false);
  fs.writeFileSync(runtimePath, 'core-compatible-config', 'utf8');

  activateForService(tempDir, { hasMulti: true, path: runtimePath }, fs, path);
  assert.strictEqual(recover(tempDir, fs, path), true);
  assert.strictEqual(fs.readFileSync(configPath, 'utf8'), 'user-authored-config');
  assert.strictEqual(fs.existsSync(runtimePath), false);
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}

console.log('PASS: multi-IP hosts transform, preservation, validation, runtime config, service staging, and crash recovery.');
