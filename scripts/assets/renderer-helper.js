// Injected at the top of renderer.js by scripts/patch-app-asar.mjs; not part of the original CFW payload.
//  * window.__cfwRuleProviderUpdate: manual rule-provider update through the local proxy (Providers / Rules pages)
//  * window.__cfwConvertSubscription: builds the profile from the user's template + the subscription's nodes
//  * window.__cfwPrepareHosts: called when a profile is applied: list-style `hosts` (one IP kept per domain, see
//    hosts-dns.js) and "update only after the proxy connection works" for rule sets and Country.mmdb
(function () {
  var nodeRequire = window.require;
  if (typeof nodeRequire !== 'function') return;
  var require = nodeRequire; // the embedded code below uses require()

  /*__PROXY_DOWNLOAD__*/

  /*__SUBSCRIPTION_CONVERT__*/

  /*__HOSTS_DNS__*/

  // Default content of <clash dir>/subscription-template.yaml (created on first use; edit that file afterwards).
  var DEFAULT_TEMPLATE = '';
  /*__DEFAULT_TEMPLATE__*/
  var TEMPLATE_FILE = 'subscription-template.yaml';
  var NEVER = 315360000; // seconds (10 years): keeps the core from updating rule sets on its own

  // ---- small utilities ----------------------------------------------------------------------------
  var sessionNotices = {};
  function notifyOnce(key, title, body) { // errors only
    if (sessionNotices[key]) return;
    sessionNotices[key] = true;
    try { if (typeof Notification === 'function') new Notification(title, { body: body }); } catch (e) { /* ignore */ }
  }
  var debugFile = null;
  try { debugFile = nodeRequire('path').join(nodeRequire('os').tmpdir(), 'cfw-hosts-debug.log'); } catch (e) { /* ignore */ }
  function dbg(message) {
    try { if (debugFile) nodeRequire('fs').appendFileSync(debugFile, new Date().toISOString() + ' ' + message + '\n'); } catch (e) { /* ignore */ }
  }
  function describeHosts(config) {
    try {
      var h = config && config.hosts;
      if (!h || typeof h !== 'object') return 'no hosts';
      return Object.keys(h).map(function (k) { return k + ':' + (Array.isArray(h[k]) ? 'list' + h[k].length : typeof h[k]); }).join(', ');
    } catch (e) { return 'describe failed'; }
  }

  // Proxy: the local mixed port of the running core (so traffic follows the user's rules).
  async function localProxy(client) {
    try {
      var cfg = await client.get('/configs', { timeout: 3000 });
      var port = cfg && cfg.data && (cfg.data['mixed-port'] || cfg.data.port);
      if (port && (await cfwNet.probe('127.0.0.1', port))) return { host: '127.0.0.1', port: Number(port) };
    } catch (e) { /* no running core API: go direct */ }
    return null;
  }

  // 3 attempts through the proxy (when available), then one direct attempt. Returns a Buffer or null.
  async function downloadWithFallback(client, url, accept) {
    var proxy = await localProxy(client);
    var modes = proxy ? [proxy, proxy, proxy, null] : [null];
    for (var i = 0; i < modes.length; i++) {
      try {
        var buf = await cfwNet.fetchBuffer(url, { proxy: modes[i], timeoutMs: 30000 });
        if (buf.length > 0 && (!accept || accept(buf))) return buf;
      } catch (e) { /* try next */ }
    }
    return null;
  }

  function notAHtmlPage(buffer) { return buffer.subarray(0, 512).toString('utf8').trimStart().charAt(0) !== '<'; }
  function hasPayload(buffer) { return notAHtmlPage(buffer) && /^\s*payload\s*:/m.test(buffer.toString('utf8')); }

  function writeAtomic(file, data) {
    var fs = nodeRequire('fs');
    fs.mkdirSync(nodeRequire('path').dirname(file), { recursive: true });
    var tmp = file + '.cfw-tmp';
    fs.writeFileSync(tmp, data);
    fs.renameSync(tmp, file);
  }

  // ---- manual rule-provider update (Providers / Rules pages) ----------------------------------------
  window.__cfwRuleProviderUpdate = async function (vm, name, original) {
    try {
      var fs = nodeRequire('fs');
      var path = nodeRequire('path');
      var app = vm.$store.state.app;
      var raw = app.currentProfilePayload && app.currentProfilePayload['rule-providers'] && app.currentProfilePayload['rule-providers'][name];
      if (!raw) return original();
      var def = Object.assign({}, raw['<<'] || {}, raw);
      if (!def.path) return original();
      var file = path.resolve(app.clashPath, def.path);

      // Rule sets converted from a mainstream format: re-download, convert, rewrite the local file;
      // the core's own update call then re-reads that file.
      if (def.type === 'file' && def['x-cfw-source-url']) {
        var source = await downloadWithFallback(vm.clashAxiosClient, def['x-cfw-source-url'], notAHtmlPage);
        if (!source) return original();
        var converted = createSubscriptionConverter({ yaml: nodeRequire('yaml') }).convertRuleText(source.toString('utf8'), def['x-cfw-source-behavior'] || def.behavior);
        if (!converted.count) return original();
        writeAtomic(file, converted.text);
        return original();
      }

      if (def.type !== 'http' || !def.url) return original();
      var data = await downloadWithFallback(vm.clashAxiosClient, def.url, hasPayload);
      if (!data) return original();
      writeAtomic(file, data);

      var root = vm;
      while (root && typeof root.refreshProfile !== 'function') root = root.$parent;
      if (!root) return original();
      await root.refreshProfile();
      return { status: 204, data: {} };
    } catch (e) {
      return original();
    }
  };

  // ---- subscription -> profile ----------------------------------------------------------------------
  // The user's template (<clash dir>/subscription-template.yaml) is the profile; the subscription is only used
  // as a source of nodes that fit the template. An empty template file switches this off (generic conversion).
  // MD5 (LF line endings) of earlier default templates: a template file that still equals one of them is replaced by
  // the current default (the old file is kept as subscription-template.yaml.old). Edited files are never touched.
  var OLD_TEMPLATE_MD5 = ['7f2035975dbaabb8531f39412331fce8'];
  function loadTemplate(clashPath) {
    var fs = nodeRequire('fs');
    var file = nodeRequire('path').join(clashPath, TEMPLATE_FILE);
    try {
      if (!fs.existsSync(file)) { fs.mkdirSync(clashPath, { recursive: true }); fs.writeFileSync(file, DEFAULT_TEMPLATE); return DEFAULT_TEMPLATE; }
      var content = fs.readFileSync(file, 'utf8');
      var md5 = nodeRequire('crypto').createHash('md5').update(content.replace(/\r\n/g, '\n')).digest('hex');
      if (OLD_TEMPLATE_MD5.indexOf(md5) >= 0) {
        fs.writeFileSync(file + '.old', content);
        fs.writeFileSync(file, DEFAULT_TEMPLATE);
        dbg('template upgraded to the current default (old file kept as .old)');
        return DEFAULT_TEMPLATE;
      }
      return content;
    } catch (e) {
      return DEFAULT_TEMPLATE;
    }
  }

  window.__cfwConvertSubscription = async function (text, url, store) {
    try {
      var path = nodeRequire('path');
      var app = store.state.app;
      var client = store.getters.clashAxiosClient;
      var tag = nodeRequire('crypto').createHash('md5').update(String(url)).digest('hex').slice(0, 8);
      var template = loadTemplate(app.clashPath);
      var converter = createSubscriptionConverter({
        yaml: nodeRequire('yaml'),
        template: template.trim() ? template : null,
        fetchRuleFile: function (u) { return downloadWithFallback(client, u, notAHtmlPage); },
        saveRuleFile: function (name, content) {
          var rel = './providers/rule/cfw-' + tag + '-' + String(name).replace(/[^A-Za-z0-9._-]/g, '_') + '.yaml';
          writeAtomic(path.resolve(app.clashPath, rel), content);
          return rel;
        }
      });
      var result = await converter.convert(String(text));
      if (!result.changed) return text;
      var message = converter.summary(result.report);
      console.log('[subscription-convert] ' + message);
      if (result.report.source === 'template' && result.report.nodes === 0) notifyOnce('nonodes', 'Subscription: no usable node', message);
      return result.text;
    } catch (e) {
      console.error('[subscription-convert] skipped:', e);
      notifyOnce('convert', 'Subscription conversion failed', String(e && e.message ? e.message : e));
      return text;
    }
  };

  // ---- list-style hosts -------------------------------------------------------------------------------
  // The core keeps one IP per hosts entry and rejects lists, so each list is reduced to one of its IPs (random,
  // re-chosen every time a profile is applied). See hosts-dns.js.
  var hostsDns = null;
  try {
    var netModule = null;
    try { netModule = nodeRequire('net'); } catch (e) { /* use the fallback below */ }
    hostsDns = createHostsDns({ net: netModule || { isIP: function (v) { return /^\d{1,3}(\.\d{1,3}){3}$/.test(v) ? 4 : (/:/.test(v) ? 6 : 0); } }, log: console });
  } catch (e) {
    dbg('hosts support unavailable: ' + (e && e.stack ? e.stack : e));
    notifyOnce('init', 'hosts list support unavailable', String(e && e.message ? e.message : e));
  }
  dbg('helper loaded');

  // ---- updates only after the proxy connection works ---------------------------------------------------
  // The core would download stale/missing rule sets on its own (directly, before any proxy works). So the
  // config sent to the core gets a huge `interval` for http rule sets, a harmless placeholder file for rule sets
  // that do not exist yet, and the app itself updates them (and Country.mmdb) once a proxy node answers.
  var PLACEHOLDERS = {
    domain: "# cfw-placeholder\npayload:\n  - 'cfw-placeholder.invalid'\n",
    ipcidr: "# cfw-placeholder\npayload:\n  - '203.0.113.255/32'\n",
    classical: "# cfw-placeholder\npayload:\n  - DOMAIN,cfw-placeholder.invalid\n"
  };
  var providerInfo = {}; // name -> { url, path, interval (s), behavior }

  function guardProviders(config, app) {
    var providers = config && config['rule-providers'];
    if (!providers || typeof providers !== 'object') return config;
    var fs = nodeRequire('fs');
    var path = nodeRequire('path');
    var clashPath = app && app.$store && app.$store.state && app.$store.state.app && app.$store.state.app.clashPath;
    var copy = {};
    var changed = false;
    Object.keys(providers).forEach(function (name) {
      var p = providers[name];
      if (!p || typeof p !== 'object' || p.type !== 'http' || !p.url || !p.path) { copy[name] = p; return; }
      var behavior = String(p.behavior || 'classical').toLowerCase();
      providerInfo[name] = { url: String(p.url), path: String(p.path), interval: Number(p.interval) > 0 ? Number(p.interval) : 86400, behavior: behavior };
      try {
        if (clashPath) {
          var file = path.resolve(clashPath, p.path);
          if (!fs.existsSync(file)) writeAtomic(file, PLACEHOLDERS[behavior] || PLACEHOLDERS.classical);
        }
      } catch (e) { dbg('placeholder failed for ' + name + ': ' + e.message); }
      copy[name] = Object.assign({}, p, { interval: NEVER });
      changed = true;
    });
    return changed ? Object.assign({}, config, { 'rule-providers': copy }) : config;
  }

  // "Connected" = the core answers and at least one real proxy node answers (recent health check or a delay test).
  var GROUP_TYPES = ['direct', 'reject', 'selector', 'urltest', 'fallback', 'loadbalance', 'relay', 'compatible', 'pass'];
  async function isConnected(client) {
    var proxies;
    try {
      var r = await client.get('/proxies', { timeout: 5000 });
      proxies = r && r.data && r.data.proxies;
    } catch (e) { return false; }
    if (!proxies || typeof proxies !== 'object') return false;
    var real = Object.keys(proxies).filter(function (n) { return GROUP_TYPES.indexOf(String(proxies[n].type).toLowerCase()) < 0; });
    if (!real.length) return true; // nothing to wait for
    for (var i = 0; i < real.length; i++) {
      var h = proxies[real[i]].history;
      if (Array.isArray(h) && h.length && h[h.length - 1].delay > 0) return true;
    }
    for (var j = 0; j < Math.min(3, real.length); j++) {
      try {
        var d = await client.get('/proxies/' + encodeURIComponent(real[j]) + '/delay', { params: { url: 'http://www.gstatic.com/generate_204', timeout: 5000 }, timeout: 8000 });
        if (d && d.data && d.data.delay > 0) return true;
      } catch (e) { /* next */ }
    }
    return false;
  }

  async function updateRuleProviders(app) {
    var fs = nodeRequire('fs');
    var path = nodeRequire('path');
    var clashPath = app.$store.state.app.clashPath;
    var updated = 0;
    var names = Object.keys(providerInfo);
    for (var i = 0; i < names.length; i++) {
      var info = providerInfo[names[i]];
      var file = path.resolve(clashPath, info.path);
      var stale = true;
      try {
        var age = Date.now() - fs.statSync(file).mtimeMs;
        stale = fs.readFileSync(file, 'utf8').slice(0, 20).indexOf('# cfw-placeholder') === 0 || age > info.interval * 1000;
      } catch (e) { stale = true; }
      if (!stale) continue;
      var data = await downloadWithFallback(app.clashAxiosClient, info.url, hasPayload);
      if (!data) { dbg('rule set update failed: ' + names[i]); continue; }
      writeAtomic(file, data);
      updated++;
      dbg('rule set updated: ' + names[i]);
    }
    if (updated && typeof app.refreshProfile === 'function') await app.refreshProfile(); // the core re-reads the fresh files
    return updated;
  }

  async function stageGeoip(client) {
    try {
      var ipc = nodeRequire('electron').ipcRenderer;
      var result = await ipc.invoke('cfw-geoip-update', { proxy: await localProxy(client) });
      dbg('Country.mmdb: ' + result);
    } catch (e) { dbg('Country.mmdb update request failed: ' + e.message); }
  }

  var watcherStarted = false;
  function startConnectionWatcher(app) {
    if (watcherStarted) return;
    watcherStarted = true;
    var busy = false, everConnected = false, lastRun = 0;
    async function tick() {
      if (busy) return;
      busy = true;
      try {
        var client = app.clashAxiosClient;
        if (!client) return;
        if (everConnected && Date.now() - lastRun < 30 * 60 * 1000) return;
        if (!(await isConnected(client))) return;
        if (!everConnected) { everConnected = true; dbg('proxy connection verified'); }
        lastRun = Date.now();
        await stageGeoip(client);
        await updateRuleProviders(app);
      } catch (e) {
        dbg('connected tasks failed: ' + (e && e.stack ? e.stack : e));
      } finally {
        busy = false;
      }
    }
    setInterval(tick, 15000);
  }

  // Called from the patched "apply profile" code with the config about to be sent to the core, and the App.
  window.__cfwPrepareHosts = function (config, app) {
    var out = config;
    try {
      var before = describeHosts(config);
      out = hostsDns ? hostsDns.prepare(config) : config;
      dbg('apply profile: ' + before + (/list/.test(before) ? '  =>  ' + describeHosts(out) : ''));
    } catch (e) {
      dbg('hosts conversion failed: ' + (e && e.stack ? e.stack : e));
      notifyOnce('hosts', 'hosts conversion failed', String(e && e.message ? e.message : e));
      out = config;
    }
    try {
      out = guardProviders(out, app);
      if (app) startConnectionWatcher(app);
    } catch (e) {
      dbg('provider guard failed: ' + (e && e.stack ? e.stack : e));
    }
    return out;
  };

  // Layer 2: independent of the patched call site. Any PUT /configs carrying a `payload` that still has
  // list-style hosts is rewritten at the XMLHttpRequest level, right before it is sent to the core.
  try {
    var xhrProto = XMLHttpRequest.prototype;
    var xhrOpen = xhrProto.open;
    var xhrSend = xhrProto.send;
    xhrProto.open = function (method, url) {
      this.__cfwReq = { method: String(method).toUpperCase(), url: String(url) };
      return xhrOpen.apply(this, arguments);
    };
    xhrProto.send = function (body) {
      try {
        var req = this.__cfwReq;
        if (req && req.method === 'PUT' && /\/configs(\?|$)/.test(req.url) && typeof body === 'string' && hostsDns && /hosts\s*:/.test(body)) {
          var json = JSON.parse(body);
          if (json && typeof json.payload === 'string') {
            var yaml = nodeRequire('yaml');
            var parsed = yaml.parse(json.payload);
            var fixed = hostsDns.prepare(parsed);
            if (fixed !== parsed) {
              json.payload = yaml.stringify(fixed);
              body = JSON.stringify(json);
              dbg('request level rewrote the payload; hosts: ' + describeHosts(parsed) + '  =>  ' + describeHosts(fixed));
            }
          }
        }
      } catch (e) {
        dbg('request level conversion failed: ' + (e && e.stack ? e.stack : e));
      }
      return xhrSend.call(this, body);
    };
  } catch (e) {
    dbg('request level conversion not installed: ' + (e && e.message ? e.message : e));
  }
})();
