// Converts mainstream subscriptions for the bundled (2023.08) Clash Premium core. Embedded into the Renderer
// helper by scripts/patch-app-asar.mjs. Pure logic: all I/O goes through `deps`.
//   deps.yaml                      yaml module (parse/stringify)
//   deps.template                  optional: text of a user template. When present the subscription is only used
//                                  as a node source (see convertWithTemplate); otherwise the generic conversion runs.
//   deps.fetchRuleFile(url)        -> Promise<Buffer|null>      (generic mode only)
//   deps.saveRuleFile(name, text)  -> relative path             (generic mode only)
// Evidence for what the core supports (binary-confirmed from the original clash-win64.exe):
//   outbounds: direct, reject, http, socks5, ss, ssr, snell, trojan, vless, vmess, wireguard
//   vless/vmess transports: tcp, http, ws, h2, grpc (+tls); no flow/xtls, no reality, no fingerprint, no xudp tags
//   no hysteria/tuic; rule files: domain, domain_keyword, domain_suffix, geoip, group, ipcidr, ipset, match,
//   port, process, ruleset, script (no GEOSITE, no logical AND/OR/NOT)
// Field names come from the proxy:"..." struct tags found in the binary and Clash v1.18.0 sources.
function createSubscriptionConverter(deps) {
  var yaml = deps.yaml;

  var SS_CIPHERS = ['aes-128-gcm', 'aes-192-gcm', 'aes-256-gcm', 'chacha20-ietf-poly1305', 'xchacha20-ietf-poly1305',
    'aes-128-ctr', 'aes-192-ctr', 'aes-256-ctr', 'aes-128-cfb', 'aes-192-cfb', 'aes-256-cfb',
    'chacha20-ietf', 'xchacha20', 'rc4-md5', 'dummy'];
  var RULE_TYPES = ['DOMAIN', 'DOMAIN-SUFFIX', 'DOMAIN-KEYWORD', 'GEOIP', 'IP-CIDR', 'IP-CIDR6', 'SRC-IP-CIDR', 'SRC-PORT',
    'DST-PORT', 'INBOUND-PORT', 'PROCESS-NAME', 'PROCESS-PATH', 'IPSET', 'RULE-SET', 'SCRIPT', 'MATCH'];
  var GROUP_TYPES = ['select', 'url-test', 'fallback', 'load-balance', 'relay'];
  var BUILTIN_TARGETS = ['DIRECT', 'REJECT'];

  function isObject(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function lower(v) { return String(v === undefined || v === null ? '' : v).toLowerCase(); }
  function decodeB64(text) {
    var s = String(text).trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return Buffer.from(s, 'base64').toString('utf8');
  }
  function safeDecode(text) { try { return decodeURIComponent(text); } catch (e) { return text; } }
  function parseQuery(query) {
    var out = {};
    String(query || '').split('&').forEach(function (pair) {
      if (!pair) return;
      var i = pair.indexOf('=');
      out[safeDecode(i < 0 ? pair : pair.slice(0, i))] = i < 0 ? '' : safeDecode(pair.slice(i + 1));
    });
    return out;
  }
  function splitHostPort(text) {
    var m = /^\[?([^\]]+?)\]?:(\d+)$/.exec(text);
    return m ? { host: m[1], port: Number(m[2]) } : null;
  }

  // ---- URI parsers (return a Clash proxy object, or {unsupported: reason}) ----------------------
  function parseSs(rest) {
    var hash = rest.indexOf('#');
    var name = hash >= 0 ? safeDecode(rest.slice(hash + 1)) : '';
    if (hash >= 0) rest = rest.slice(0, hash);
    var qi = rest.indexOf('?');
    var query = qi >= 0 ? parseQuery(rest.slice(qi + 1)) : {};
    if (qi >= 0) rest = rest.slice(0, qi);
    rest = rest.replace(/\/$/, '');
    var userinfo, hostport;
    if (rest.indexOf('@') >= 0) {
      var at = rest.lastIndexOf('@');
      userinfo = rest.slice(0, at);
      hostport = rest.slice(at + 1);
      if (userinfo.indexOf(':') < 0) userinfo = decodeB64(userinfo);
      else userinfo = safeDecode(userinfo);
    } else {
      var decoded = decodeB64(rest);
      var at2 = decoded.lastIndexOf('@');
      if (at2 < 0) return { unsupported: 'ss: malformed' };
      userinfo = decoded.slice(0, at2);
      hostport = decoded.slice(at2 + 1);
    }
    var ci = userinfo.indexOf(':');
    var hp = splitHostPort(hostport);
    if (ci < 0 || !hp) return { unsupported: 'ss: malformed' };
    var proxy = { name: name || hp.host + ':' + hp.port, type: 'ss', server: hp.host, port: hp.port, cipher: userinfo.slice(0, ci), password: userinfo.slice(ci + 1), udp: true };
    if (query.plugin) {
      var parts = query.plugin.split(';');
      var pname = parts[0];
      var opts = {};
      parts.slice(1).forEach(function (kv) { var i = kv.indexOf('='); if (i < 0) opts[kv] = true; else opts[kv.slice(0, i)] = kv.slice(i + 1); });
      if (pname === 'obfs-local' || pname === 'simple-obfs' || pname === 'obfs') {
        proxy.plugin = 'obfs';
        proxy['plugin-opts'] = { mode: opts.obfs || 'http', host: opts['obfs-host'] || '' };
      } else if (pname === 'v2ray-plugin') {
        proxy.plugin = 'v2ray-plugin';
        proxy['plugin-opts'] = { mode: opts.mode || 'websocket', tls: opts.tls === true || opts.tls === 'true', host: opts.host || '', path: opts.path || '/', mux: opts.mux === true || opts.mux === 'true' };
      } else {
        return { unsupported: 'ss plugin ' + pname };
      }
    }
    return proxy;
  }

  function parseVmess(rest) {
    var j;
    try { j = JSON.parse(decodeB64(rest)); } catch (e) { return { unsupported: 'vmess: malformed' }; }
    var net = lower(j.net || 'tcp');
    var proxy = { name: j.ps || (j.add + ':' + j.port), type: 'vmess', server: j.add, port: Number(j.port), uuid: j.id, alterId: Number(j.aid || 0), cipher: j.scy || 'auto', udp: true };
    var tls = lower(j.tls) === 'tls' || j.tls === true;
    if (tls) { proxy.tls = true; if (j.sni || j.host) proxy.servername = j.sni || j.host; }
    if (net === 'tcp' && lower(j.type) === 'http') {
      proxy.network = 'http';
      proxy['http-opts'] = { method: 'GET', path: [j.path || '/'], headers: j.host ? { Host: [j.host] } : {} };
    } else if (net === 'tcp') {
      // plain tcp: no network field
    } else if (net === 'ws') {
      proxy.network = 'ws';
      proxy['ws-opts'] = { path: j.path || '/', headers: j.host ? { Host: j.host } : {} };
    } else if (net === 'h2') {
      proxy.network = 'h2'; proxy.tls = true;
      proxy['h2-opts'] = { host: j.host ? [j.host] : [], path: j.path || '/' };
    } else if (net === 'grpc') {
      proxy.network = 'grpc'; proxy.tls = true;
      proxy['grpc-opts'] = { 'grpc-service-name': j.path || '' };
    } else {
      return { unsupported: 'vmess transport ' + net };
    }
    return proxy;
  }

  function parseTrojan(rest) {
    var hash = rest.indexOf('#');
    var name = hash >= 0 ? safeDecode(rest.slice(hash + 1)) : '';
    if (hash >= 0) rest = rest.slice(0, hash);
    var qi = rest.indexOf('?');
    var q = qi >= 0 ? parseQuery(rest.slice(qi + 1)) : {};
    if (qi >= 0) rest = rest.slice(0, qi);
    var at = rest.lastIndexOf('@');
    var hp = at >= 0 ? splitHostPort(rest.slice(at + 1).replace(/\/$/, '')) : null;
    if (!hp) return { unsupported: 'trojan: malformed' };
    if (lower(q.security) === 'reality' || q.flow) return { unsupported: 'trojan reality/flow' };
    var proxy = { name: name || hp.host + ':' + hp.port, type: 'trojan', server: hp.host, port: hp.port, password: safeDecode(rest.slice(0, at)), udp: true };
    if (q.sni || q.peer) proxy.sni = q.sni || q.peer;
    if (q.allowInsecure === '1' || lower(q.allowInsecure) === 'true') proxy['skip-cert-verify'] = true;
    if (q.alpn) proxy.alpn = q.alpn.split(',');
    var type = lower(q.type || 'tcp');
    if (type === 'ws') {
      proxy.network = 'ws';
      proxy['ws-opts'] = { path: q.path || '/', headers: q.host ? { Host: q.host } : {} };
    } else if (type === 'grpc') {
      proxy.network = 'grpc';
      proxy['grpc-opts'] = { 'grpc-service-name': q.serviceName || '' };
    } else if (type !== 'tcp') {
      return { unsupported: 'trojan transport ' + type };
    }
    return proxy;
  }

  function parseSsr(rest) {
    var decoded = decodeB64(rest);
    var qi = decoded.indexOf('/?');
    var main = qi >= 0 ? decoded.slice(0, qi) : decoded;
    var q = parseQuery(qi >= 0 ? decoded.slice(qi + 2) : '');
    var f = main.split(':');
    if (f.length < 6) return { unsupported: 'ssr: malformed' };
    var password = decodeB64(f.slice(5).join(':'));
    var proxy = { name: q.remarks ? decodeB64(q.remarks) : f[0] + ':' + f[1], type: 'ssr', server: f.slice(0, f.length - 5).join(':'), port: Number(f[f.length - 5]), protocol: f[f.length - 4], cipher: f[f.length - 3], obfs: f[f.length - 2], password: password, udp: true };
    if (q.obfsparam) proxy['obfs-param'] = decodeB64(q.obfsparam);
    if (q.protoparam) proxy['protocol-param'] = decodeB64(q.protoparam);
    return proxy;
  }

  function parseVless(rest) {
    var hash = rest.indexOf('#');
    var name = hash >= 0 ? safeDecode(rest.slice(hash + 1)) : '';
    if (hash >= 0) rest = rest.slice(0, hash);
    var qi = rest.indexOf('?');
    var q = qi >= 0 ? parseQuery(rest.slice(qi + 1)) : {};
    if (qi >= 0) rest = rest.slice(0, qi);
    var at = rest.lastIndexOf('@');
    var hp = at >= 0 ? splitHostPort(rest.slice(at + 1).replace(/\/$/, '')) : null;
    if (!hp) return { unsupported: 'vless: malformed' };
    var security = lower(q.security || 'none');
    if (security === 'reality' || security === 'xtls' || q.flow) return { unsupported: 'vless reality/flow' };
    if (q.encryption && lower(q.encryption) !== 'none') return { unsupported: 'vless encryption' };
    var proxy = { name: name || hp.host + ':' + hp.port, type: 'vless', server: hp.host, port: hp.port, uuid: safeDecode(rest.slice(0, at)), udp: true };
    if (security === 'tls') {
      proxy.tls = true;
      if (q.sni || q.host) proxy.servername = q.sni || q.host;
      if (q.allowInsecure === '1' || lower(q.allowInsecure) === 'true') proxy['skip-cert-verify'] = true;
    }
    var type = lower(q.type || 'tcp');
    if (type === 'tcp' && lower(q.headerType) === 'http') {
      proxy.network = 'http';
      proxy['http-opts'] = { method: 'GET', path: [q.path || '/'], headers: q.host ? { Host: [q.host] } : {} };
    } else if (type === 'tcp') {
      // plain tcp
    } else if (type === 'ws') {
      proxy.network = 'ws';
      proxy['ws-opts'] = { path: q.path || '/', headers: q.host ? { Host: q.host } : {} };
    } else if (type === 'h2' || type === 'http') {
      proxy.network = 'h2'; proxy.tls = true;
      proxy['h2-opts'] = { host: q.host ? [q.host] : [], path: q.path || '/' };
    } else if (type === 'grpc') {
      proxy.network = 'grpc'; proxy.tls = true;
      proxy['grpc-opts'] = { 'grpc-service-name': q.serviceName || '' };
    } else {
      return { unsupported: 'vless transport ' + type };
    }
    return proxy;
  }

  function parseUri(line) {
    var m = /^([a-z0-9+.-]+):\/\/(.*)$/i.exec(line.trim());
    if (!m) return null;
    var scheme = lower(m[1]);
    if (scheme === 'ss') return parseSs(m[2]);
    if (scheme === 'vmess') return parseVmess(m[2]);
    if (scheme === 'trojan') return parseTrojan(m[2]);
    if (scheme === 'ssr') return parseSsr(m[2]);
    if (scheme === 'vless') return parseVless(m[2]);
    return { unsupported: scheme };
  }

  function parseUriList(text) {
    var body = String(text).trim();
    if (!body) return null;
    if (body.indexOf('://') < 0) {
      try { body = decodeB64(body); } catch (e) { return null; }
      if (body.indexOf('://') < 0) return null;
    }
    var proxies = [], dropped = {};
    body.split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var p = parseUri(line);
      if (!p) return;
      if (p.unsupported) { dropped[p.unsupported] = (dropped[p.unsupported] || 0) + 1; return; }
      proxies.push(p);
    });
    return { proxies: proxies, dropped: dropped };
  }

  // ---- Template mode -------------------------------------------------------------------------------
  // The template is the user's own full config. Only these places are filled in:
  //   * the top-level `proxies:` block, replaced by the subscription's nodes exactly as they are;
  //   * the first proxy group whose `proxies:` list is empty (the url-test group): it gets all node names;
  //   * the group named MAIN_GROUP (the main select group): the node names are appended after its own items.
  // Everything else, including comments and formatting, is kept byte for byte. No blank line is left inside or
  // directly after the generated lists.
  var MAIN_GROUP = '🔰 节点选择';
  var FALLBACK_GROUP = '🐟 漏网之鱼';
  function q(value) { return JSON.stringify(String(value)); }

  // Inserts `items` after line `at` and removes the blank lines that directly follow the inserted block.
  function insertLines(out, at, items) {
    Array.prototype.splice.apply(out, [at + 1, 0].concat(items));
    var next = at + 1 + items.length;
    while (next < out.length && !out[next].trim()) out.splice(next, 1);
  }

  // Index of the line `<indent>proxies:` that belongs to the group called `name`, plus the index of its last list item.
  function findGroupList(out, name, from) {
    var header = null;
    for (var i = from; i < out.length; i++) {
      var m = /^(\s*)-\s+name:\s*(.*?)\s*(#.*)?$/.exec(out[i]);
      if (!m) continue;
      var value = m[2].replace(/^(['"])(.*)\1$/, '$2');
      if (value !== name) continue;
      header = { indent: m[1].length, line: i };
      break;
    }
    if (!header) return null;
    for (var j = header.line + 1; j < out.length; j++) {
      if (new RegExp('^\\s{0,' + header.indent + '}(-\\s|\\S)').test(out[j]) && !/^\s*#/.test(out[j])) break; // next group / next top-level key
      var pm = /^(\s+)proxies:[ \t]*(#.*)?$/.exec(out[j]);
      if (!pm) continue;
      var last = j, itemIndent = null;
      for (var k = j + 1; k < out.length; k++) {
        if (!out[k].trim()) continue;
        var im = /^(\s*)-\s/.exec(out[k]);
        if (im && im[1].length > pm[1].length) { last = k; if (itemIndent === null) itemIndent = im[1]; } else break;
      }
      return { headerLine: j, lastItem: last, itemIndent: itemIndent === null ? pm[1] + '  ' : itemIndent };
    }
    return null;
  }

  function generateFromTemplate(templateText, nodes) {
    var lines = String(templateText).split(/\r?\n/);
    var start = -1, end = lines.length, i;
    for (i = 0; i < lines.length; i++) { if (/^proxies:[ \t]*(#.*)?$/.test(lines[i])) { start = i; break; } }
    if (start < 0) throw new Error('template has no top-level "proxies:" key');
    for (i = start + 1; i < lines.length; i++) { if (/^[^\s#]/.test(lines[i])) { end = i; break; } }

    // unique names
    var taken = {};
    nodes.forEach(function (n) {
      var base = String(n.name), k = 2;
      n.name = base;
      while (taken[n.name]) n.name = base + ' ' + (k++);
      taken[n.name] = true;
    });

    var generated = [];
    nodes.forEach(function (n) {
      yaml.stringify([n], { lineWidth: 0 }).replace(/\n$/, '').split('\n').forEach(function (l) { generated.push('  ' + l); });
    });
    var head = nodes.length ? lines.slice(0, start + 1) : lines.slice(0, start).concat(['proxies: []']);
    var out = head.concat(generated, lines.slice(end));
    var tailStart = head.length + generated.length;

    var names = nodes.map(function (n) { return n.name; });
    var groups = -1;
    for (i = tailStart; i < out.length; i++) { if (/^proxy-groups:/.test(out[i])) { groups = i; break; } }
    var scanFrom = groups < 0 ? tailStart : groups;

    // 1) first group with an empty `proxies:` list
    var filledEmpty = false;
    for (i = scanFrom; i < out.length && !filledEmpty; i++) {
      var m = /^(\s+)proxies:[ \t]*(#.*)?$/.exec(out[i]);
      if (!m) continue;
      var j = i + 1;
      while (j < out.length && !out[j].trim()) j++;
      var next = j < out.length ? /^(\s*)-\s/.exec(out[j]) : null;
      if (next && next[1].length > m[1].length) continue; // already has items
      insertLines(out, i, names.length ? names.map(function (n) { return m[1] + '  - ' + q(n); }) : [m[1] + '  - DIRECT']);
      filledEmpty = true;
    }

    // 2) the main select group: node names after its own items
    var filledMain = false;
    var main = findGroupList(out, MAIN_GROUP, scanFrom);
    if (main && names.length) {
      insertLines(out, main.lastItem, names.map(function (n) { return main.itemIndent + '- ' + q(n); }));
      filledMain = true;
    }

    // 3) the fallback group: node names after DIRECT
    var filledFallback = false;
    var fallback = findGroupList(out, FALLBACK_GROUP, scanFrom);
    if (fallback && names.length) {
      insertLines(out, fallback.lastItem, names.map(function (n) { return fallback.itemIndent + '- ' + q(n); }));
      filledFallback = true;
    }

    return {
      text: out.join('\n'),
      groupFilled: filledEmpty,
      mainFilled: filledMain || !main,
      fallbackFilled: filledFallback || !fallback
    };
  }

  async function convertWithTemplate(text) {
    var report = { source: 'template', nodes: 0, skipped: 0, note: '', droppedProxies: [], droppedProxyReasons: {}, droppedRules: 0, droppedGroups: [], convertedProviders: [], droppedProviders: [] };
    var proxies = null;
    var doc = null;
    try { doc = yaml.parse(String(text), { merge: true }); } catch (e) { doc = null; }
    if (isObject(doc) && Array.isArray(doc.proxies)) {
      proxies = doc.proxies;
    } else {
      var list = parseUriList(text);
      if (list) {
        proxies = list.proxies;
        Object.keys(list.dropped).forEach(function (k) { report.skipped += list.dropped[k]; report.droppedProxyReasons[k] = list.dropped[k]; });
      }
    }
    if (!proxies) return { text: text, changed: false, report: report };
    // every node the core can run is used as it is (vless, vmess, trojan, ss, ssr, snell, socks5, http, ...)
    var nodes = [];
    proxies.forEach(function (p) {
      var problem = proxyProblem(p);
      if (problem) { report.skipped++; report.droppedProxyReasons[problem] = (report.droppedProxyReasons[problem] || 0) + 1; }
      else nodes.push(p);
    });
    report.nodes = nodes.length;
    var result = generateFromTemplate(deps.template, nodes);
    if (!nodes.length) report.note = 'the subscription has no node this core can run; the group with the empty "proxies:" list only contains DIRECT';
    if (!result.groupFilled) report.note = (report.note ? report.note + '; ' : '') + 'no empty "proxies:" list was found in the template, so the nodes are not listed in a group';
    if (!result.mainFilled) report.note = (report.note ? report.note + '; ' : '') + 'the nodes could not be added to the group "' + MAIN_GROUP + '"';
    return { text: result.text, changed: true, report: report };
  }

  // ---- Clash YAML sanitizing (generic mode) --------------------------------------------------------
  // Returns a reason string when the core cannot use the proxy, otherwise null.
  function proxyProblem(p) {
    if (!isObject(p) || !p.name || !p.server || !p.port) return 'incomplete';
    var type = lower(p.type);
    if (['ss', 'ssr', 'vmess', 'vless', 'trojan', 'snell', 'socks5', 'http', 'wireguard'].indexOf(type) < 0) return 'type ' + type;
    if (p['reality-opts']) return 'reality';
    if (type === 'wireguard' && (!p['private-key'] || !p['public-key'] || p.reserved || p['allowed-ips'] || p['amnezia-wg-option'])) return 'wireguard options';
    if (type === 'vless') {
      if (p.flow) return 'vless flow';
      if (p.encryption && lower(p.encryption) !== 'none') return 'vless encryption';
      var vnet = lower(p.network || 'tcp');
      if (['tcp', 'http', 'ws', 'h2', 'grpc'].indexOf(vnet) < 0) return 'vless transport ' + vnet;
      if (p['ws-opts'] && p['ws-opts']['v2ray-http-upgrade']) return 'vless http-upgrade';
    }
    if (type === 'ss') {
      if (SS_CIPHERS.indexOf(lower(p.cipher).replace(/^aead_/, '').replace(/_/g, '-')) < 0) return 'ss cipher ' + p.cipher;
      if (p.plugin && ['obfs', 'v2ray-plugin'].indexOf(lower(p.plugin)) < 0) return 'ss plugin ' + p.plugin;
    }
    if (type === 'vmess') {
      var net = lower(p.network || 'tcp');
      if (['tcp', 'http', 'ws', 'h2', 'grpc'].indexOf(net) < 0) return 'vmess transport ' + net;
      if (p['ws-opts'] && p['ws-opts']['v2ray-http-upgrade']) return 'vmess http-upgrade';
    }
    if (type === 'trojan') {
      var tnet = lower(p.network || 'tcp');
      if (['tcp', 'ws', 'grpc'].indexOf(tnet) < 0) return 'trojan transport ' + tnet;
      if (p.flow) return 'trojan flow';
    }
    if (type === 'snell' && Number((p['obfs-opts'] && p.version) || p.version || 1) > 3) return 'snell version';
    return null;
  }

  function expandGroup(group, proxyNames) {
    var out = (Array.isArray(group.proxies) ? group.proxies : []).slice();
    var wantsAll = group['include-all'] || group['include-all-proxies'] || group.filter;
    if (wantsAll) {
      var names = proxyNames.slice();
      if (group.filter) { try { var inc = new RegExp(group.filter); names = names.filter(function (n) { return inc.test(n); }); } catch (e) { /* keep all */ } }
      if (group['exclude-filter']) { try { var exc = new RegExp(group['exclude-filter']); names = names.filter(function (n) { return !exc.test(n); }); } catch (e) { /* ignore */ } }
      names.forEach(function (n) { if (out.indexOf(n) < 0) out.push(n); });
    }
    ['include-all', 'include-all-proxies', 'filter', 'exclude-filter', 'exclude-type', 'hidden', 'icon', 'lazy', 'expected-status'].forEach(function (k) { delete group[k]; });
    return out;
  }

  function ruleParts(rule) { return String(rule).split(',').map(function (s) { return s.trim(); }); }
  function ruleTarget(parts) { return lower(parts[0]) === 'match' ? parts[1] : parts[2]; }

  async function convertRuleProviders(doc, report) {
    var providers = doc['rule-providers'];
    if (!isObject(providers)) return;
    var removed = {};
    for (var name of Object.keys(providers)) {
      var p = providers[name];
      if (!isObject(p)) { delete providers[name]; removed[name] = true; continue; }
      var fmt = lower(p.format || 'yaml');
      var url = String(p.url || '');
      var needs = p.type === 'http' && (fmt === 'text' || fmt === 'mrs' || /\.(list|txt|mrs)(\?|#|$)/i.test(url));
      delete p.format;
      if (!needs) continue;
      var behavior = lower(p.behavior || 'classical');
      var candidates = (fmt === 'mrs' || /\.mrs(\?|#|$)/i.test(url)) ? [url.replace(/\.mrs(?=\?|#|$)/i, '.yaml'), url.replace(/\.mrs(?=\?|#|$)/i, '.list')] : [url];
      var converted = null;
      for (var c = 0; c < candidates.length && !converted; c++) {
        var buf = null;
        try { buf = await deps.fetchRuleFile(candidates[c]); } catch (e) { buf = null; }
        if (!buf) continue;
        var r = convertRuleText(buf.toString('utf8'), behavior);
        if (r.count > 0) converted = { text: r.text, source: candidates[c] };
      }
      if (!converted) { delete providers[name]; removed[name] = true; report.droppedProviders.push(name); continue; }
      providers[name] = { type: 'file', behavior: behavior, path: deps.saveRuleFile(name, converted.text), interval: p.interval, 'x-cfw-source-url': converted.source, 'x-cfw-source-behavior': behavior };
      if (providers[name].interval === undefined) delete providers[name].interval;
      report.convertedProviders.push(name);
    }
    return removed;
  }

  function convertRuleText(text, behavior) {
    var items = [];
    var parsed = null;
    try { parsed = yaml.parse(text); } catch (e) { parsed = null; }
    var lines = isObject(parsed) && Array.isArray(parsed.payload) ? parsed.payload.map(String) : String(text).split(/\r?\n/);
    behavior = lower(behavior);
    lines.forEach(function (raw) {
      var line = String(raw).trim().replace(/^-\s*/, '').replace(/^['"]|['"]$/g, '');
      if (!line || /^(#|\/\/|;)/.test(line)) return;
      var parts = line.split(',').map(function (s) { return s.trim(); });
      var type = parts[0].toUpperCase();
      var known = RULE_TYPES.indexOf(type) >= 0 && parts.length > 1;
      if (behavior === 'domain') {
        if (known && type === 'DOMAIN-SUFFIX') items.push('+.' + parts[1]);
        else if (known && type === 'DOMAIN') items.push(parts[1]);
        else if (!known && parts.length === 1) items.push(/^\./.test(line) ? '+' + line : line);
      } else if (behavior === 'ipcidr') {
        if (known && /^IP-CIDR6?$/.test(type)) items.push(parts[1]);
        else if (!known && parts.length === 1 && /^[0-9a-f:.]+\/\d+$/i.test(line)) items.push(line);
      } else {
        if (known && type !== 'RULE-SET' && type !== 'MATCH') items.push(parts.join(','));
      }
    });
    var unique = items.filter(function (v, i) { return items.indexOf(v) === i; });
    return { count: unique.length, text: yaml.stringify({ payload: unique }) };
  }

  function uniqueName(name, taken) {
    var n = String(name), i = 2;
    while (taken[n]) n = name + ' ' + (i++);
    taken[n] = true;
    return n;
  }

  function skeletonFromProxies(proxies) {
    var taken = {};
    proxies.forEach(function (p) { p.name = uniqueName(p.name, taken); });
    var names = proxies.map(function (p) { return p.name; });
    return {
      proxies: proxies,
      'proxy-groups': [
        { name: 'PROXY', type: 'select', proxies: ['AUTO'].concat(names, ['DIRECT']) },
        { name: 'AUTO', type: 'url-test', proxies: names.length ? names : ['DIRECT'], url: 'http://www.gstatic.com/generate_204', interval: 300 }
      ],
      rules: ['GEOIP,CN,DIRECT', 'MATCH,PROXY']
    };
  }

  // Main entry. Returns { text, changed, report }.
  async function convert(text) {
    if (deps.template) return convertWithTemplate(text);
    var report = { source: 'yaml', droppedProxies: [], droppedProxyReasons: {}, droppedRules: 0, droppedGroups: [], convertedProviders: [], droppedProviders: [], note: '' };
    var doc = null;
    try { doc = yaml.parse(String(text), { merge: true }); } catch (e) { doc = null; }
    var changed = false;
    if (!isObject(doc) || !(Array.isArray(doc.proxies) || isObject(doc['proxy-providers']) || Array.isArray(doc.rules) || Array.isArray(doc['proxy-groups']))) {
      var list = parseUriList(text);
      if (!list) return { text: text, changed: false, report: report };
      report.source = 'uri-list';
      Object.keys(list.dropped).forEach(function (k) { report.droppedProxyReasons[k] = list.dropped[k]; report.droppedProxies.push(k + ' x' + list.dropped[k]); });
      doc = skeletonFromProxies(list.proxies);
      changed = true;
      if (!list.proxies.length) report.note = 'no usable nodes (only protocols the old core cannot run)';
    } else {
      var kept = [], dropped = {};
      (Array.isArray(doc.proxies) ? doc.proxies : []).forEach(function (p) {
        var problem = proxyProblem(p);
        if (problem) { dropped[p && p.name] = true; report.droppedProxies.push((p && p.name) || '?'); report.droppedProxyReasons[problem] = (report.droppedProxyReasons[problem] || 0) + 1; changed = true; }
        else kept.push(p);
      });
      if (Array.isArray(doc.proxies)) doc.proxies = kept;
      var proxyNames = kept.map(function (p) { return p.name; });

      await convertRuleProviders(doc, report);
      if (report.convertedProviders.length || report.droppedProviders.length) changed = true;

      var groups = Array.isArray(doc['proxy-groups']) ? doc['proxy-groups'] : [];
      var survivors = groups.filter(function (g) {
        if (!isObject(g) || GROUP_TYPES.indexOf(lower(g.type)) < 0) { if (g && g.name) report.droppedGroups.push(g.name); changed = true; return false; }
        return true;
      });
      var valid = {};
      BUILTIN_TARGETS.concat(proxyNames, survivors.map(function (g) { return g.name; })).forEach(function (n) { valid[n] = true; });
      survivors.forEach(function (g) {
        var before = JSON.stringify(g);
        var refs = expandGroup(g, proxyNames).map(function (n) { return n === 'REJECT-DROP' ? 'REJECT' : n; }).filter(function (n) { return valid[n]; });
        var hasProviders = Array.isArray(g.use) && g.use.length > 0;
        g.proxies = refs.length || hasProviders ? refs : ['DIRECT'];
        if (!g.proxies.length) delete g.proxies;
        if (JSON.stringify(g) !== before) changed = true;
      });
      doc['proxy-groups'] = survivors;

      if (Array.isArray(doc.rules)) {
        var providersLeft = isObject(doc['rule-providers']) ? doc['rule-providers'] : {};
        var rules = [];
        doc.rules.forEach(function (rule) {
          var parts = ruleParts(rule);
          var type = parts[0].toUpperCase();
          var target = ruleTarget(parts);
          if (target === 'REJECT-DROP') { parts[lower(parts[0]) === 'match' ? 1 : 2] = 'REJECT'; target = 'REJECT'; }
          var ok = RULE_TYPES.indexOf(type) >= 0 && !!valid[target];
          if (ok && type === 'RULE-SET' && !providersLeft[parts[1]]) ok = false;
          if (ok) rules.push(parts.join(',')); else { report.droppedRules++; changed = true; }
        });
        doc.rules = rules;
      }
    }
    if (!changed) return { text: text, changed: false, report: report };
    return { text: yaml.stringify(doc), changed: true, report: report };
  }

  function summary(report) {
    if (report.source === 'template') {
      var s = report.nodes + ' node(s) written into the template';
      if (report.skipped) s += ', ' + report.skipped + ' skipped (protocol or option the core cannot run)';
      if (report.note) s += '; ' + report.note;
      return s;
    }
    var bits = [];
    if (report.source === 'uri-list') bits.push('converted a subscription link list to a Clash profile');
    if (report.droppedProxies.length) bits.push('dropped ' + report.droppedProxies.length + ' node(s) the old core cannot run');
    if (report.convertedProviders.length) bits.push('converted ' + report.convertedProviders.length + ' rule set(s)');
    if (report.droppedProviders.length) bits.push('dropped ' + report.droppedProviders.length + ' rule set(s) that could not be converted');
    if (report.droppedRules) bits.push('dropped ' + report.droppedRules + ' unsupported rule(s)');
    if (report.droppedGroups.length) bits.push('dropped ' + report.droppedGroups.length + ' unsupported group(s)');
    if (report.note) bits.push(report.note);
    return bits.join('; ');
  }

  return { convert: convert, convertRuleText: convertRuleText, summary: summary, parseUriList: parseUriList, generateFromTemplate: generateFromTemplate };
}
