// Multi-IP `hosts` support for the bundled core. Embedded into the Renderer helper by scripts/patch-app-asar.mjs.
// Binary-confirmed: the core's hosts table stores ONE address per domain (trie.DomainTrie[netip.Addr]), so a list
// value is rejected. Entries with 2+ IPs are therefore answered by a tiny local UDP DNS responder and wired in
// through dns.nameserver-policy (the core queries it for exactly those domains). Single IPs stay in `hosts`.
// Evidence tag for the nameserver-policy/fake-ip-filter behavior: inferred from Clash v1.18.0, not tested on the binary.
function createHostsDns(deps) {
  var dgram = deps.dgram;
  var net = deps.net;
  var log = deps.log || { log: function () {}, warn: function () {} };
  var socket = null;
  var port = 0;
  var table = []; // [{ pattern, ips }]

  function isObject(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function isList(v) { return Array.isArray(v) || (v && typeof v === 'object' && typeof v.length === 'number' && typeof v !== 'string'); }
  function lower(v) { return String(v === undefined || v === null ? '' : v).toLowerCase(); }
  function normalizeDomain(d) { return lower(d).trim().replace(/\.$/, ''); }

  function uniqueIps(values) {
    var out = [];
    values.forEach(function (v) {
      var ip = String(v).trim();
      if (net.isIP(ip) && out.indexOf(ip) < 0) out.push(ip);
    });
    return out;
  }

  function ipv6ToBuffer(text) {
    var parts = text.split('::');
    var head = parts[0] ? parts[0].split(':') : [];
    var tail = parts.length > 1 && parts[1] ? parts[1].split(':') : [];
    function expand(groups) {
      var out = [];
      groups.forEach(function (g) {
        if (g.indexOf('.') >= 0) { // embedded IPv4
          var b = g.split('.').map(Number);
          out.push((b[0] << 8) | b[1], (b[2] << 8) | b[3]);
        } else {
          out.push(parseInt(g || '0', 16));
        }
      });
      return out;
    }
    var h = expand(head), t = expand(tail);
    var zeros = parts.length > 1 ? 8 - h.length - t.length : 0;
    var words = h.concat(new Array(Math.max(zeros, 0)).fill(0), t);
    var buf = Buffer.alloc(16);
    words.slice(0, 8).forEach(function (w, i) { buf.writeUInt16BE(w, i * 2); });
    return buf;
  }

  // ---- matching, using Clash's domain patterns --------------------------------------------------
  function match(name) {
    var best = null, bestRank = 99;
    table.forEach(function (entry) {
      var p = entry.pattern, rank = 99;
      if (p === name) rank = 0;
      else if (p.indexOf('*.') === 0) {
        var base = p.slice(2);
        if (name.length > base.length + 1 && name.slice(-(base.length + 1)) === '.' + base && name.slice(0, -(base.length + 1)).indexOf('.') < 0) rank = 1;
      } else if (p.charAt(0) === '.') {
        var b2 = p.slice(1);
        if (name.length > b2.length + 1 && name.slice(-(b2.length + 1)) === '.' + b2) rank = 2;
      } else if (p.indexOf('+.') === 0) {
        var b3 = p.slice(2);
        if (name === b3 || (name.length > b3.length + 1 && name.slice(-(b3.length + 1)) === '.' + b3)) rank = 3;
      }
      if (rank < bestRank || (rank === bestRank && best && p.length > best.pattern.length)) { best = entry; bestRank = rank; }
    });
    return bestRank < 99 ? best : null;
  }

  // ---- DNS wire format ---------------------------------------------------------------------------
  function parseQuestion(msg) {
    if (msg.length < 17 || msg.readUInt16BE(4) !== 1) return null;
    var pos = 12, labels = [];
    for (;;) {
      if (pos >= msg.length) return null;
      var len = msg[pos];
      if (len === 0) { pos++; break; }
      if (len & 0xc0) return null;
      pos++;
      if (pos + len > msg.length) return null;
      labels.push(msg.toString('ascii', pos, pos + len));
      pos += len;
    }
    if (pos + 4 > msg.length) return null;
    return { name: labels.join('.').toLowerCase(), qtype: msg.readUInt16BE(pos), end: pos + 4 };
  }

  // Returns the response packet for a query, or null if it is not a query we can parse.
  function respond(msg) {
    var q = parseQuestion(msg);
    if (!q || (msg.readUInt16BE(2) & 0x8000)) return null;
    var entry = match(q.name);
    var records = [];
    if (entry) {
      entry.ips.forEach(function (ip) {
        var v6 = net.isIP(ip) === 6;
        if ((q.qtype === 1 && !v6) || (q.qtype === 28 && v6)) {
          var rdata = v6 ? ipv6ToBuffer(ip) : Buffer.from(ip.split('.').map(Number));
          var rr = Buffer.alloc(12 + rdata.length);
          rr.writeUInt16BE(0xc00c, 0);
          rr.writeUInt16BE(v6 ? 28 : 1, 2);
          rr.writeUInt16BE(1, 4);
          rr.writeUInt32BE(60, 6);
          rr.writeUInt16BE(rdata.length, 10);
          rdata.copy(rr, 12);
          records.push(rr);
        }
      });
    }
    var header = Buffer.alloc(12);
    msg.copy(header, 0, 0, 2);
    header.writeUInt16BE(0x8000 | 0x0400 | (msg.readUInt16BE(2) & 0x0100) | 0x0080, 2);
    header.writeUInt16BE(1, 4);
    header.writeUInt16BE(records.length, 6);
    return Buffer.concat([header, msg.slice(12, q.end)].concat(records));
  }

  function start() {
    if (socket) return;
    try {
      socket = dgram.createSocket('udp4');
      socket.on('error', function (e) { log.warn('[hosts-dns] ' + e.message); });
      socket.on('message', function (msg, rinfo) {
        try {
          var reply = respond(msg);
          if (reply) socket.send(reply, rinfo.port, rinfo.address);
        } catch (e) { /* ignore malformed packets */ }
      });
      socket.bind(0, '127.0.0.1', function () { port = socket.address().port; });
    } catch (e) {
      socket = null;
      log.warn('[hosts-dns] could not start: ' + e.message);
    }
  }

  // Rewrites a config object (without mutating it) so the core can load it.
  function prepare(config) {
    if (!isObject(config) || !isObject(config.hosts)) return config;
    var single = {}, multi = [], changed = false;
    Object.keys(config.hosts).forEach(function (domain) {
      var value = config.hosts[domain];
      if (!isList(value)) { single[domain] = value; return; }
      changed = true;
      var ips = uniqueIps(Array.prototype.slice.call(value));
      if (ips.length === 1) single[domain] = ips[0];
      else if (ips.length > 1) multi.push({ domain: domain, ips: ips });
    });
    if (!changed) return config;

    var out = Object.assign({}, config, { hosts: single });
    var dnsEnabled = isObject(config.dns) && config.dns.enable === true;
    if (multi.length && dnsEnabled && port) {
      table = multi.map(function (e) { return { pattern: normalizeDomain(e.domain), ips: e.ips }; });
      var dns = Object.assign({}, config.dns);
      var policy = Object.assign({}, isObject(dns['nameserver-policy']) ? dns['nameserver-policy'] : {});
      multi.forEach(function (e) { policy[e.domain] = '127.0.0.1:' + port; });
      dns['nameserver-policy'] = policy;
      if (lower(dns['enhanced-mode']) === 'fake-ip') {
        var filter = Array.isArray(dns['fake-ip-filter']) ? dns['fake-ip-filter'].slice() : [];
        multi.forEach(function (e) { if (filter.indexOf(e.domain) < 0) filter.push(e.domain); });
        dns['fake-ip-filter'] = filter;
      }
      out.dns = dns;
      log.log('[hosts-dns] ' + multi.length + ' multi-IP host(s) served on 127.0.0.1:' + port);
    } else if (multi.length) {
      multi.forEach(function (e) { single[e.domain] = e.ips[0]; });
      log.warn('[hosts-dns] DNS is disabled or the responder is not ready: only the first IP is used for ' + multi.length + ' host(s)');
    }
    return out;
  }

  return { start: start, prepare: prepare, respond: respond, getPort: function () { return port; } };
}
