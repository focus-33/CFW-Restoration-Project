// Injected at the top of renderer.js by scripts/patch-app-asar.mjs; not part of the original CFW payload.
//  * window.__cfwRuleProviderUpdate: manual rule-provider update through the local proxy (Providers / Rules pages)
//  * window.__cfwConvertSubscription: converts a downloaded subscription into a profile the old core can load
//  * window.__cfwPrepareHosts: multi-IP `hosts` support (see hosts-dns.js)
(function () {
  var nodeRequire = window.require;
  if (typeof nodeRequire !== 'function') return;
  var require = nodeRequire; // the embedded code below uses require()

  /*__PROXY_DOWNLOAD__*/

  /*__SUBSCRIPTION_CONVERT__*/

  /*__HOSTS_DNS__*/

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
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, converted.text);
        return original();
      }

      if (def.type !== 'http' || !def.url) return original();
      var data = await downloadWithFallback(vm.clashAxiosClient, def.url, hasPayload);
      if (!data) return original();

      fs.mkdirSync(path.dirname(file), { recursive: true });
      var tmp = file + '.cfw-tmp';
      fs.writeFileSync(tmp, data);
      fs.renameSync(tmp, file);

      var root = vm;
      while (root && typeof root.refreshProfile !== 'function') root = root.$parent;
      if (!root) return original();
      await root.refreshProfile();
      return { status: 204, data: {} };
    } catch (e) {
      return original();
    }
  };

  window.__cfwConvertSubscription = async function (text, url, store) {
    try {
      var fs = nodeRequire('fs');
      var path = nodeRequire('path');
      var app = store.state.app;
      var client = store.getters.clashAxiosClient;
      var tag = nodeRequire('crypto').createHash('md5').update(String(url)).digest('hex').slice(0, 8);
      var converter = createSubscriptionConverter({
        yaml: nodeRequire('yaml'),
        fetchRuleFile: function (u) { return downloadWithFallback(client, u, notAHtmlPage); },
        saveRuleFile: function (name, content) {
          var rel = './providers/rule/cfw-' + tag + '-' + String(name).replace(/[^A-Za-z0-9._-]/g, '_') + '.yaml';
          var file = path.resolve(app.clashPath, rel);
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, content);
          return rel;
        }
      });
      var result = await converter.convert(String(text));
      if (!result.changed) return text;
      var message = converter.summary(result.report);
      console.log('[subscription-convert] ' + message);
      try { if (typeof Notification === 'function') new Notification('Subscription converted', { body: message }); } catch (e) { /* ignore */ }
      return result.text;
    } catch (e) {
      console.error('[subscription-convert] skipped:', e);
      return text;
    }
  };

  // ---- Multi-IP hosts ---------------------------------------------------------------------------
  // The responder starts with the app; the config is rewritten right before it is sent to the core.
  // Everything here is guarded so that a failure can never leave window.__cfwPrepareHosts undefined, and so that
  // the user is told (once per session) what happened.
  var sessionNotices = {};
  function notifyOnce(key, title, body) {
    if (sessionNotices[key]) return;
    sessionNotices[key] = true;
    try { if (typeof Notification === 'function') new Notification(title, { body: body }); } catch (e) { /* ignore */ }
  }

  // Diagnostics: one line per event. File: %TEMP%\cfw-hosts-debug.log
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

  var hostsDns = null;
  var hostsInitError = null;
  var netModule = null;
  var dgramModule = null;
  try { netModule = nodeRequire('net'); } catch (e) { hostsInitError = e; }
  try { dgramModule = nodeRequire('dgram'); } catch (e) { hostsInitError = e; }
  try {
    hostsDns = createHostsDns({ dgram: dgramModule, net: netModule || { isIP: function (v) { return /^\d{1,3}(\.\d{1,3}){3}$/.test(v) ? 4 : (/:/.test(v) ? 6 : 0); } }, log: console });
    hostsDns.start();
  } catch (e) {
    hostsInitError = e;
  }
  dbg('helper loaded; responder: ' + (hostsDns ? (hostsDns.getPort() || 'starting') : 'unavailable') + (hostsInitError ? '; init error: ' + (hostsInitError.stack || hostsInitError) : ''));
  if (hostsInitError) notifyOnce('init', 'Multi-IP hosts unavailable', String(hostsInitError.message || hostsInitError));

  // Layer 1: called from the patched "apply profile" code.
  window.__cfwPrepareHosts = function (config) {
    try {
      var before = describeHosts(config);
      var out = hostsDns ? hostsDns.prepare(config) : config;
      dbg('layer 1 called: ' + before + (/list/.test(before) ? '  =>  ' + describeHosts(out) : ''));
      if (/list/.test(before) && out !== config) notifyOnce('converted', 'hosts: multi-IP entries converted', 'List-style hosts were rewritten for the core (' + before.replace(/:list/g, ' x') + ').');
      return out;
    } catch (e) {
      dbg('layer 1 failed: ' + (e && e.stack ? e.stack : e));
      notifyOnce('layer1', 'hosts conversion failed', String(e && e.message ? e.message : e));
      return config;
    }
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
        if (req && req.method === 'PUT' && /\/configs(\?|$)/.test(req.url) && typeof body === 'string') {
          dbg('layer 2 saw PUT /configs (payload has hosts: ' + /hosts\s*:/.test(body) + ')');
          if (hostsDns && /hosts\s*:/.test(body)) {
            var json = JSON.parse(body);
            if (json && typeof json.payload === 'string') {
              var yaml = nodeRequire('yaml');
              var parsed = yaml.parse(json.payload);
              var fixed = hostsDns.prepare(parsed);
              if (fixed !== parsed) {
                json.payload = yaml.stringify(fixed);
                body = JSON.stringify(json);
                dbg('layer 2 (request level) rewrote the payload; layer 1 had not converted it. hosts: ' + describeHosts(parsed) + '  =>  ' + describeHosts(fixed));
                notifyOnce('layer2', 'hosts: converted at request level', 'List-style hosts were rewritten just before sending to the core.');
              }
            }
          }
        }
      } catch (e) {
        dbg('layer 2 failed: ' + (e && e.stack ? e.stack : e));
      }
      return xhrSend.call(this, body);
    };
  } catch (e) {
    dbg('layer 2 not installed: ' + (e && e.message ? e.message : e));
  }
})();
