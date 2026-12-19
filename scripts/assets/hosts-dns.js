// Multi-IP `hosts` support for the bundled core. Embedded into the Renderer helper by scripts/patch-app-asar.mjs.
// Binary-confirmed: the core's hosts table stores ONE address per domain (trie.DomainTrie[netip.Addr]), so a list
// value is rejected ("cannot unmarshal !!seq into string"). The core also needs the entry in `hosts` itself: only then
// it sets the connection's destination IP before the rules run, which is what makes IP-CIDR rules match and makes the
// proxy receive an IP instead of the domain. So a list is reduced to ONE of its IPs, chosen at random each time a
// profile is applied (so over time every IP of the list is used). Single values are left untouched.
function createHostsDns(deps) {
  var net = deps.net;
  var random = deps.random || Math.random;
  var log = deps.log || { log: function () {}, warn: function () {} };

  function isObject(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function isList(v) { return Array.isArray(v) || (v && typeof v === 'object' && typeof v.length === 'number' && typeof v !== 'string'); }

  function uniqueIps(values) {
    var out = [];
    values.forEach(function (v) {
      var ip = String(v).trim();
      if (net.isIP(ip) && out.indexOf(ip) < 0) out.push(ip);
    });
    return out;
  }

  // Returns a new config (the input is not modified) or the same object when there is nothing to change.
  function prepare(config) {
    if (!isObject(config) || !isObject(config.hosts)) return config;
    var single = {}, changed = false, picks = [];
    Object.keys(config.hosts).forEach(function (domain) {
      var value = config.hosts[domain];
      if (!isList(value)) { single[domain] = value; return; }
      changed = true;
      var ips = uniqueIps(Array.prototype.slice.call(value));
      if (!ips.length) return; // nothing usable: the entry is dropped
      var ip = ips.length === 1 ? ips[0] : ips[Math.min(ips.length - 1, Math.floor(random() * ips.length))];
      single[domain] = ip;
      if (ips.length > 1) picks.push(domain + ' -> ' + ip + ' (of ' + ips.join(', ') + ')');
    });
    if (!changed) return config;
    if (picks.length) log.log('[hosts] one IP chosen per domain: ' + picks.join('; '));
    return Object.assign({}, config, { hosts: single });
  }

  return { start: function () {}, prepare: prepare, getPort: function () { return 0; } };
}
