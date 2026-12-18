'use strict';

const net = require('net');

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeDomain(value) {
  if (typeof value !== 'string') return null;
  const domain = value.trim().replace(/\\.$/, '').toLowerCase();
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
  const result = transform(config);
  if (!result.changed) return { hasMulti: false, domains: [] };
  const runtimePath = path.join(clashPath, 'config.cfw-multi-ip.yaml');
  fs.writeFileSync(runtimePath, yaml.stringify(result.config), 'utf8');
  return { hasMulti: true, path: runtimePath, domains: result.domains };
}

module.exports = { transform, prepare };
