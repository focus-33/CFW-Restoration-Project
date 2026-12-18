'use strict';

const net = require('net');

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeDomain(value) {
  if (typeof value !== 'string') return null;
  const domain = value.trim().replace(/\.$/, '').toLowerCase();
  if (!domain || domain.length > 253 || net.isIP(domain)) return null;
  const labels = domain.split('.');
  if (labels.some((label) => !label || label.length > 63 ||
      !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label))) return null;
  return domain;
}

/**
 * Convert only hosts entries whose values are arrays of IP literals.
 * Scalar hosts entries remain untouched for the original Premium parser.
 */
function transform(config) {
  if (!isObject(config)) throw new TypeError('Clash configuration must be a mapping.');
  const hosts = config.hosts;
  if (!isObject(hosts)) return { config, changed: false, domains: [] };

  const entries = Object.entries(hosts).filter(([, value]) => Array.isArray(value));
  if (entries.length === 0) return { config, changed: false, domains: [] };

  const nextHosts = Object.assign({}, hosts);
  const domains = [];
  for (const [rawDomain, addresses] of entries) {
    const domain = normalizeDomain(rawDomain);
    if (!domain) throw new Error('Invalid domain in multi-IP hosts: ' + rawDomain);
    if (addresses.length === 0 || addresses.some((address) =>
      typeof address !== 'string' || net.isIP(address.trim()) === 0)) {
      throw new Error('hosts.' + rawDomain + ' must contain one or more valid IP addresses.');
    }
    delete nextHosts[rawDomain];
    if (!domains.includes(domain)) domains.push(domain);
  }

  const output = Object.assign({}, config);
  if (Object.keys(nextHosts).length) output.hosts = nextHosts;
  else delete output.hosts;

  const currentFilter = config['fallback-filter'];
  if (currentFilter !== undefined && !isObject(currentFilter)) {
    throw new Error('fallback-filter must be a mapping to use multi-IP hosts.');
  }
  const fallbackFilter = Object.assign({}, currentFilter || {});
  const currentDomains = fallbackFilter.domain;
  if (currentDomains !== undefined && !Array.isArray(currentDomains) && typeof currentDomains !== 'string') {
    throw new Error('fallback-filter.domain must be a string or a list of strings.');
  }
  const domainList = currentDomains === undefined ? [] :
    (Array.isArray(currentDomains) ? currentDomains.slice() : [currentDomains]);
  for (const domain of domains) {
    const suffixRule = '+.' + domain;
    if (!domainList.includes(suffixRule)) domainList.push(suffixRule);
  }
  fallbackFilter.domain = domainList;
  output['fallback-filter'] = fallbackFilter;

  return { config: output, changed: true, domains };
}

/**
 * Write a separate core-only config. The user's config.yaml is never rewritten.
 */
function prepare(clashPath, config, yaml, fs, path) {
  recover(clashPath, fs, path);
  const result = transform(config);
  if (!result.changed) return { hasMulti: false, domains: [] };
  const runtimePath = path.join(clashPath, 'config.cfw-multi-ip.yaml');
  fs.writeFileSync(runtimePath, yaml.stringify(result.config), 'utf8');
  return { hasMulti: true, path: runtimePath, domains: result.domains };
}

function recover(clashPath, fs, path) {
  const configPath = path.join(clashPath, 'config.yaml');
  const backupPath = path.join(clashPath, 'config.cfw-multi-ip.original.yaml');
  const runtimePath = path.join(clashPath, 'config.cfw-multi-ip.yaml');
  let restored = false;
  if (fs.existsSync(backupPath)) {
    if (fs.existsSync(configPath)) fs.unlinkSync(configPath);
    fs.renameSync(backupPath, configPath);
    restored = true;
  }
  if (fs.existsSync(runtimePath)) fs.unlinkSync(runtimePath);
  return restored;
}

function activateForService(clashPath, prepared, fs, path) {
  if (!prepared || !prepared.hasMulti) return null;
  recover(clashPath, fs, path);
  const configPath = path.join(clashPath, 'config.yaml');
  const backupPath = path.join(clashPath, 'config.cfw-multi-ip.original.yaml');
  if (!fs.existsSync(configPath)) throw new Error('Original config.yaml is missing; refusing service-mode activation.');
  if (fs.existsSync(backupPath)) throw new Error('A previous multi-IP hosts config backup exists and could not be recovered.');
  fs.renameSync(configPath, backupPath);
  try {
    fs.copyFileSync(prepared.path, configPath);
  } catch (error) {
    fs.renameSync(backupPath, configPath);
    throw error;
  }
  return { configPath, backupPath };
}

function restore(clashPath, swap, fs, path) {
  const state = swap || {
    configPath: path.join(clashPath, 'config.yaml'),
    backupPath: path.join(clashPath, 'config.cfw-multi-ip.original.yaml')
  };
  if (!fs.existsSync(state.backupPath)) return false;
  if (fs.existsSync(state.configPath)) fs.unlinkSync(state.configPath);
  fs.renameSync(state.backupPath, state.configPath);
  const runtimePath = path.join(clashPath, 'config.cfw-multi-ip.yaml');
  if (fs.existsSync(runtimePath)) fs.unlinkSync(runtimePath);
  return true;
}

async function restoreWhenReady(vm, swap) {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      await vm.getClashStatus();
      if (vm.clashMixedPort > 0) {
        restore(vm.clashPath, swap, require('fs'), require('path'));
        return true;
      }
    } catch (error) { /* keep waiting for the core API */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  restore(vm.clashPath, swap, require('fs'), require('path'));
  return false;
}

module.exports = { transform, prepare, recover, activateForService, restore, restoreWhenReady };
