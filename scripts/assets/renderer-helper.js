// Injected at the top of renderer.js by scripts/patch-app-asar.mjs; not part of the original CFW payload.
// Manual rule-provider update (Providers / Rules pages): download the rule file through the local proxy
// (the core's own mixed port) up to 3 times, then directly once, write it where the core expects it and let
// the app re-apply the profile so the core loads the fresh file. If everything fails, fall back to the
// core's own update call, which is the original behavior.
(function () {
  var nodeRequire = window.require;
  if (typeof nodeRequire !== 'function') return;
  var require = nodeRequire; // the embedded downloader below uses require()

  /*__PROXY_DOWNLOAD__*/

  function looksLikeRuleFile(buffer) {
    var head = buffer.subarray(0, 4096).toString('utf8');
    return buffer.length > 0 && head.trimStart().charAt(0) !== '<' && /^\s*payload\s*:/m.test(buffer.toString('utf8'));
  }

  window.__cfwRuleProviderUpdate = async function (vm, name, original) {
    try {
      var fs = nodeRequire('fs');
      var path = nodeRequire('path');
      var app = vm.$store.state.app;
      var raw = app.currentProfilePayload && app.currentProfilePayload['rule-providers'] && app.currentProfilePayload['rule-providers'][name];
      if (!raw) return original();
      var def = Object.assign({}, raw['<<'] || {}, raw);
      if (def.type !== 'http' || !def.url || !def.path) return original();

      var proxy = null;
      try {
        var cfg = await vm.clashAxiosClient.get('/configs', { timeout: 3000 });
        var port = cfg && cfg.data && (cfg.data['mixed-port'] || cfg.data.port);
        if (port && (await cfwNet.probe('127.0.0.1', port))) proxy = { host: '127.0.0.1', port: Number(port) };
      } catch (e) { /* no running core API: go direct */ }

      var modes = proxy ? [proxy, proxy, proxy, null] : [null];
      var data = null;
      for (var i = 0; i < modes.length && !data; i++) {
        try {
          var buf = await cfwNet.fetchBuffer(def.url, { proxy: modes[i], timeoutMs: 30000 });
          if (looksLikeRuleFile(buf)) data = buf;
        } catch (e) { /* try next */ }
      }
      if (!data) return original();

      var file = path.resolve(app.clashPath, def.path);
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
})();
