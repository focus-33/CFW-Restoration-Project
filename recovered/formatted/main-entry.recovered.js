/* Recovered from the CFW 0.20.39 production main.js Webpack entry expression.
 * Formatting only; identifiers and Webpack runtime dependencies are preserved.
 * This file is an analysis/source-recovery artifact, not a standalone entry point.
 */
(() => {
    "use strict";
    n.r(r);
    var e = n(319), t = n.n(e), o = n(38), i = n.n(o), a = n(713), c = n.n(a), s = n(926), l = n.n(s), u = n(757), p = n.n(u);
    require("@vue/reactivity");
    const d = require("axios");
    var f = n.n(d), h = n(298);
    function m(e, t) { var n = Object.keys(e); if (Object.getOwnPropertySymbols) {
        var r = Object.getOwnPropertySymbols(e);
        t && (r = r.filter((function (t) { return Object.getOwnPropertyDescriptor(e, t).enumerable; }))), n.push.apply(n, r);
    } return n; }
    function b(e) { for (var t = 1; t < arguments.length; t++) {
        var n = null != arguments[t] ? arguments[t] : {};
        t % 2 ? m(Object(n), !0).forEach((function (t) { c()(e, t, n[t]); })) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : m(Object(n)).forEach((function (t) { Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t)); }));
    } return e; }
    var g, y, w, v, x, k = n(298).TouchBar, C = k.TouchBarButton, M = n(17), _ = n(147), S = n(793), O = n(948);
    global.__static = n(17).join(__dirname, "/static").replace(/\\/g, "\\\\"), O(), h.app.disableHardwareAcceleration(), h.app.commandLine.appendSwitch("disable-features", "OutOfBlinkCors"), "darwin" === process.platform && h.app.dock.hide();
    var P, I = [], T = "file://".concat(__dirname, "/index.html");
    function j() { return "linux" === process.platform; }
    function L() { g && ("win32" === process.platform ? g.isMinimized() ? g.restore() : g.show() : (g.setVisibleOnAllWorkspaces(!0), setTimeout((function () { g.show(), g.setVisibleOnAllWorkspaces(!1); }), 1))); }
    function D() { var e, r; (g = new h.BrowserWindow({ height: 603, width: 850, minWidth: 850, minHeight: 603, backgroundColor: h.nativeTheme.shouldUseDarkColors ? "#272531" : "#f5f5f5", useContentSize: !0, show: !1, minimizable: !0, frame: !1, titleBarStyle: "hidden", icon: j() ? M.join(__static, "imgs", "icon_512.png") : void 0, webPreferences: { nodeIntegration: !0, webSecurity: !0, nodeIntegrationInWorker: !1, contextIsolation: !1, preload: M.resolve(M.join(__dirname, "preload.js")) } })).setMenu(null), g.webContents.on("will-navigate", (function (e) { return e.preventDefault(); })), g.loadURL(T, { userAgent: "ClashforWindows/".concat(h.app.getVersion()) }), g.webContents.on("render-process-gone", (e = l()(p().mark((function e(t, n) { var r, o; return p().wrap((function (e) { for (;;)
        switch (e.prev = e.next) {
            case 0:
                if (r = n.reason, "darwin" !== process.platform) {
                    e.next = 3;
                    break;
                }
                return e.abrupt("return");
            case 3:
                if ("crashed" !== r) {
                    e.next = 10;
                    break;
                }
                return o = { type: "error", title: "Clash for Windows", message: "Dashboard has crashed!", buttons: ["Reload", "Exit"] }, e.next = 7, h.dialog.showMessageBox(g, o);
            case 7: 0 === e.sent.response ? A() : h.app.quit();
            case 10:
            case "end": return e.stop();
        } }), e); }))), function (t, n) { return e.apply(this, arguments); })), h.ipcMain.handle("start-download", (function (e, t, n) { g.webContents.downloadURL(t), x = n; })), g.webContents.session.on("will-download", (function (e, t, n) { x && (t.setSavePath(x), t.on("updated", (function (e, n) { "interrupted" === n ? g.webContents.send("download", "interrupted") : "progressing" === n && (t.isPaused() ? g.webContents.send("download", "paused") : g.webContents.send("download", "downloading", t.getReceivedBytes() / t.getTotalBytes())); })), t.once("done", (function (e, t) { "completed" === t ? g.webContents.send("download", "completed") : g.webContents.send("download", "failed", t); })), x = null); })), h.ipcMain.handle("app", (function (e, t) { for (var n = arguments.length, r = new Array(n > 2 ? n - 2 : 0), o = 2; o < n; o++)
        r[o - 2] = arguments[o]; switch (t) {
        case "isPackaged": return h.app.isPackaged;
        case "getPath": return h.app.getPath.apply(h.app, r);
        case "getAppPath": return h.app.getAppPath();
        case "getName": return h.app.getName();
        case "getVersion": return h.app.getVersion();
        case "setLoginItemSettings": return h.app.setLoginItemSettings.apply(h.app, r);
        case "relaunch": return h.app.relaunch();
        case "exit": return h.app.exit.apply(h.app, r);
        case "quit": return h.app.quit();
    } })), h.ipcMain.handle("window", (function (e, t) { for (var n, r, o = arguments.length, i = new Array(o > 2 ? o - 2 : 0), a = 2; a < o; a++)
        i[a - 2] = arguments[a]; switch (t) {
        case "close": return g.close();
        case "minimize": return g.minimize();
        case "maximize": return g.maximize();
        case "unmaximize": return g.unmaximize();
        case "setAlwaysOnTop": return (n = g).setAlwaysOnTop.apply(n, i);
        case "isVisible": return g.isVisible();
        case "isMaximized": return g.isMaximized();
        case "setFullScreen": return (r = g).setFullScreen.apply(r, i);
        case "reload": return g.reload();
    } })), g.on("hide", (function () { g.webContents.send("window-event", "hide"); })), g.on("show", (function () { "darwin" === process.platform && h.app.dock.show(), g.webContents.send("window-event", "show"); })), g.on("close", (function (e) { if (h.app.isQuiting)
        h.globalShortcut.unregisterAll(), h.app.exit();
    else {
        if (e.preventDefault(), "darwin" === process.platform && g.isFullScreen())
            return void g.setFullScreen(!1);
        g.webContents.send("window-event", "close"), v ? (g.blur(), g.hide(), "darwin" === process.platform && h.app.dock.hide()) : g.minimize();
    } return !1; })), g.on("maximize", (function (e) { g.webContents.send("window-event", "maximize"); })), g.on("unmaximize", (function (e) { g.webContents.send("window-event", "unmaximize"); })), g.on("enter-full-screen", (function (e) { g.webContents.send("window-event", "enter-full-screen"); })), g.on("leave-full-screen", (function (e) { g.webContents.send("window-event", "leave-full-screen"); })), g.on("session-end", (function (e) { e.preventDefault(), g.webContents.send("app-exit"); })), h.ipcMain.handle("webContent", (function (e, t) { if ("toggleDevTools" === t)
        return g.webContents.toggleDevTools(); })), h.ipcMain.handle("dialog", (r = l()(p().mark((function e(t, n) { var r, o, i, a = arguments; return p().wrap((function (e) { for (;;)
        switch (e.prev = e.next) {
            case 0:
                for (r = a.length, o = new Array(r > 2 ? r - 2 : 0), i = 2; i < r; i++)
                    o[i - 2] = a[i];
                e.t0 = n, e.next = "showMessageBox" === e.t0 ? 4 : "showOpenDialogSync" === e.t0 ? 7 : 8;
                break;
            case 4: return e.next = 6, h.dialog.showMessageBox.apply(h.dialog, [g].concat(o));
            case 6: return e.abrupt("return", e.sent);
            case 7: return e.abrupt("return", h.dialog.showOpenDialogSync.apply(h.dialog, [g].concat(o)));
            case 8:
            case "end": return e.stop();
        } }), e); }))), function (e, t) { return r.apply(this, arguments); })), h.ipcMain.handle("globalShortcut", (function (e, t) { for (var n = arguments.length, r = new Array(n > 2 ? n - 2 : 0), o = 2; o < n; o++)
        r[o - 2] = arguments[o]; switch (t) {
        case "register": return h.globalShortcut.register(r[0], (function () { g.webContents.send("shortcut-pressed", r[0]); }));
        case "unregister": return h.globalShortcut.unregister.apply(h.globalShortcut, r);
        case "isRegistered": return h.globalShortcut.isRegistered.apply(h.globalShortcut, r);
    } })), h.ipcMain.handle("nativeTheme", (function (e, t) { if ("shouldUseDarkColors" === t)
        return h.nativeTheme.shouldUseDarkColors; })), h.nativeTheme.on("updated", (function () { g.webContents.send("native-theme-updated", h.nativeTheme.shouldUseDarkColors); })), h.ipcMain.handle("powerSaveBlocker", (function (e, t) { for (var n, r, o = arguments.length, i = new Array(o > 2 ? o - 2 : 0), a = 2; a < o; a++)
        i[a - 2] = arguments[a]; switch (t) {
        case "start": return (n = powerSaveBlocker).start.apply(n, i);
        case "stop": return (r = powerSaveBlocker).stop.apply(r, i);
    } })), h.ipcMain.on("set-allow-unsafe-urls", (function (e, t) { I = t; })), g.setTouchBar(new k({ items: [new C({ label: "General", backgroundColor: "#505050", click: function () { g.webContents.send("menu-item-change", "general"); } }), new C({ label: "Proxies", backgroundColor: "#505050", click: function () { g.webContents.send("menu-item-change", "proxy"); } }), new C({ label: "Profiles", backgroundColor: "#505050", click: function () { g.webContents.send("menu-item-change", "server"); } }), new C({ label: "Logs", backgroundColor: "#505050", click: function () { g.webContents.send("menu-item-change", "log"); } }), new C({ label: "Connections", backgroundColor: "#505050", click: function () { g.webContents.send("menu-item-change", "connection"); } }), new C({ label: "Settings", backgroundColor: "#505050", click: function () { g.webContents.send("menu-item-change", "setting"); } }), new C({ label: "Feedback", backgroundColor: "#505050", click: function () { g.webContents.send("menu-item-change", "about"); } })] })), h.powerMonitor.on("suspend", (function () { g.webContents.send("power-event", "suspend"); })), h.powerMonitor.on("resume", (function () { g.webContents.send("power-event", "resume"); })), h.ipcMain.handle("window-control", (function (e, t) { switch (t) {
        case "hide":
            h.app.quit();
            break;
        case "show":
            L();
            break;
        case "show-or-hide": g.isVisible() && g.isFocused() ? h.app.quit() : L();
    } })), h.ipcMain.on("cleanup-done", (function (e) { h.app.isQuiting = !0, h.app.quit(); })), h.ipcMain.on("status-changed", (function (e, t) { try {
        "darwin" !== process.platform && v.setImage(t);
    }
    catch (e) { } })), h.ipcMain.on("show-notification", (function (e, t) { var n = M.join(global.__static, "imgs/logo_64.png"), r = new h.Notification(b(b({}, t), {}, { icon: "darwin" !== process.platform ? h.nativeImage.createFromPath(n) : null })), o = t.folder, i = t.url; o && r.on("click", (function () { h.shell.openPath(t.folder); })), i && r.on("click", (function () { h.shell.openExternal(i); })), r.show(); })), h.ipcMain.on("clash-core-info", (function (e, t) { var n = t.port, r = t.secret; n > 0 && (P = f().create({ baseURL: "http://127.0.0.1:".concat(n, "/"), timeout: 5e3, headers: { Authorization: "Bearer ".concat(r) } })); })); var o, a = { systemProxyChecked: !1, tunModeChecked: !1, mixinChecked: !1, isReady: !1, menuMode: "", menuStyle: 0, isShowDelayIcon: !1 }, s = function (e) { return h.nativeImage.createFromPath(M.join(__static, "imgs", "tray-proxy-".concat(e, ".png"))).resize({ width: 8, height: 8 }); }, u = (s("default"), s("online")), d = s("offline"), m = (o = l()(p().mark((function e() { var n, r, o, c, s, l, f, m, b, y, w, v; return p().wrap((function (e) { for (;;)
        switch (e.prev = e.next) {
            case 0:
                if (n = [], e.prev = 1, j() && 2 !== !a.menuStyle) {
                    e.next = 12;
                    break;
                }
                return e.next = 5, Promise.all([P.get("/proxies"), P.get("/providers/proxies")]);
            case 5: r = e.sent, o = i()(r, 2), c = o[0], s = o[1], l = (null == c ? void 0 : c.data) || {}, f = l.proxies, m = (null == s ? void 0 : s.data) || {}, b = m.providers, f && ((y = Object.entries(f).reduce((function (e, n) { var r = i()(n, 2), o = r[0], a = r[1]; return "Selector" === (a || {}).type ? [].concat(t()(e), [{ name: o, all: a.all, now: a.now }]) : e; }), [])).sort((function (e, t) { var n = f.GLOBAL.all; return n.findIndex((function (t) { return t === e.name; })) - n.findIndex((function (e) { return e === t.name; })); })), w = Object.entries(b).reduce((function (e, n) { var r = i()(n, 2), o = (r[0], (r[1] || {}).proxies), a = void 0 === o ? [] : o; return [].concat(t()(e), t()(a)); })), n = y.map((function (e) { var t = e.name, n = e.all, r = e.now; return { label: t, submenu: n.map((function (e) { var n = w.find((function (t) { return t.name === e; })) || []; return { label: e, type: "radio", checked: e === r, icon: a.isShowDelayIcon ? n.alive ? u : d : null, click: function () { P && P.put("/proxies/".concat(encodeURIComponent(t)), { name: e }).then((function (e) { 204 === e.status && (g.webContents.send("persist-selected-proxy"), g.webContents.send("break-connections", t)); })).catch((function (e) { })); } }; })) }; })));
            case 12:
                e.next = 16;
                break;
            case 14: e.prev = 14, e.t0 = e.catch(1);
            case 16: return v = [[{ label: "Proxy Groups", enabled: !1 }].concat(t()(n)), [{ label: "Proxy Groups", submenu: n }], []][a.menuStyle || 0], e.abrupt("return", [{ label: "Dashboard", click: L }, { label: "Run Tray Script", visible: "linux" !== process.platform, click: function () { return g.webContents.send("run-tray-script"); } }, { type: "separator" }, { label: "&System Proxy", type: "checkbox", id: "system-proxy", checked: a.systemProxyChecked, enabled: a.isReady, visible: "linux" !== process.platform, click: function (e) { var t = e.checked; g.webContents.send("system-proxy-changed", t); } }, { label: "TUN Mode", type: "checkbox", id: "tun", enabled: a.isReady, checked: a.tunModeChecked, click: function (e) { var t = e.checked; g.webContents.send("tun-changed", t); } }, { label: "Mixin", type: "checkbox", id: "mixin", enabled: a.isReady, checked: a.mixinChecked, click: function (e) { var t = e.checked; g.webContents.send("mixin-changed", t); } }, { type: "separator" }, { label: "Proxy Mode", id: "mode", enabled: !1 }, { label: "Global", type: "radio", id: "mode-global", enabled: a.isReady, checked: "global" === a.menuMode, click: function () { return g.webContents.send("mode-changed", "global"); } }, { label: "Rule", type: "radio", id: "mode-rule", enabled: a.isReady, checked: "rule" === a.menuMode, click: function () { return g.webContents.send("mode-changed", "rule"); } }, { label: "Direct", type: "radio", id: "mode-direct", enabled: a.isReady, checked: "direct" === a.menuMode, click: function () { return g.webContents.send("mode-changed", "direct"); } }, { label: "Script", type: "radio", id: "mode-script", enabled: a.isReady, checked: "script" === a.menuMode, click: function () { return g.webContents.send("mode-changed", "script"); } }, { type: "separator" }].concat(t()(v), [{ type: "separator" }, { label: "Connections", id: "connection", enabled: !1 }, { label: "Close All", type: "normal", enabled: a.isReady, click: function () { P.delete("/connections"); } }, { type: "separator" }, { label: "More", submenu: [{ label: "Toggle DevTools", click: function () { g.webContents.toggleDevTools(); } }, { label: "Move Dashboard To Nearest Monitor", click: function () { g.setBounds(B(g.getBounds())), L(); } }, { label: "Restart", click: function () { h.app.relaunch(), h.app.exit(0); } }, { label: "Force Quit", click: function () { h.app.isQuiting = !0, h.app.quit(); } }] }, { type: "separator" }, { label: "Quit", click: function () { return g.webContents.send("app-exit"); } }]));
            case 18:
            case "end": return e.stop();
        } }), e, null, [[1, 14]]); }))), function () { return o.apply(this, arguments); }), S = function () { var e; if (!v) {
        var t = h.nativeImage.createFromPath(M.join(__static, "imgs", "logo_64_eyes.png")).resize({ width: 24, height: 24 });
        t.setTemplateImage(!0);
        var n = M.join(__static, "tray", "win", "tray_normal.ico"), r = M.join(__static, "imgs", "logo_reverse_32.png"), o = (e = {}, c()(e, "win32", n), c()(e, "darwin", t), c()(e, "linux", r), e)[process.platform];
        (v = new h.Tray(o)).setToolTip("Clash for Windows"), v.on("right-click", (function () { m().then((function (e) { v.popUpContextMenu(h.Menu.buildFromTemplate(e)); })); })), v.on("click", (function () { "darwin" !== process.platform && L(); })), v.on("mouse-down", L);
    } }; S(), h.ipcMain.handle("tray-create-destroy", (function (e) { var t = arguments.length > 1 && void 0 !== arguments[1] ? arguments[1] : "create"; "create" === t && S(), "destroy" === t && v && (v.destroy(), v = null); })); var O = h.Menu.buildFromTemplate([{ label: "Dashboard", click: L }, { type: "separator" }, { label: "TUN Mode", type: "checkbox", id: "tun", enabled: !1, click: function (e) { var t = e.checked; g.webContents.send("tun-changed", t); } }, { label: "Mixin", type: "checkbox", id: "mixin", enabled: !1, click: function (e) { var t = e.checked; g.webContents.send("mixin-changed", t); } }, { type: "separator" }, { label: "Proxy Mode", id: "mode", enabled: !1 }, { label: "Global", type: "radio", id: "mode-global", enabled: !1, click: function () { return g.webContents.send("mode-changed", "global"); } }, { label: "Rule", type: "radio", id: "mode-rule", enabled: a.isReady, checked: "rule" === a.menuMode, click: function () { return g.webContents.send("mode-changed", "rule"); } }, { label: "Direct", type: "radio", id: "mode-direct", enabled: !1, click: function () { return g.webContents.send("mode-changed", "direct"); } }, { label: "Script", type: "radio", id: "mode-script", enabled: !1, click: function () { return g.webContents.send("mode-changed", "script"); } }, { type: "separator" }, { label: "More", submenu: [{ label: "Toggle DevTools", click: function () { g.webContents.toggleDevTools(); } }, { label: "Move Dashboard To Nearest Monitor", click: function () { g.setBounds(B(g.getBounds())), L(); } }, { label: "Restart", click: function () { h.app.relaunch(), h.app.exit(0); } }, { label: "Force Quit", click: function () { h.app.isQuiting = !0, h.app.quit(); } }] }, { type: "separator" }, { label: "Quit", click: function () { return g.webContents.send("app-exit"); } }]); function D() { j() && v && v.setContextMenu(O); } D(), h.ipcMain.on("clash-core-status-change", (function (e, t) { if (a.isReady = !0, j()) {
        var n = O.getMenuItemById("system-proxy");
        n && (n.enabled = 1 !== t);
        var r = O.getMenuItemById("mixin");
        r && (r.enabled = 1 !== t);
        var o = O.getMenuItemById("tun");
        o && (o.enabled = 1 !== t), ["global", "rule", "direct", "script"].forEach((function (e) { var n = O.getMenuItemById("mode-".concat(e)); n && (n.enabled = 1 !== t); })), D();
    } })), h.ipcMain.handle("tray-proxies-style", (function (e, t) { a.menuStyle = t; })), h.ipcMain.handle("tray-proxies-icon", (function (e, t) { a.isShowDelayIcon = t; })), h.ipcMain.on("mode-changed", (function (e, t) { if (a.menuMode = t, j()) {
        var n = "mode-".concat(t), r = O.getMenuItemById(n);
        r && (r.checked = !0), D();
    } })), h.ipcMain.on("system-proxy-changed", (function (e, t) { a.systemProxyChecked = t; })), h.ipcMain.on("mixin-changed", (function (e, t) { if (a.mixinChecked = t, j()) {
        var n = O.getMenuItemById("mixin");
        n && (n.checked = t), D();
    } })), h.ipcMain.on("tun-changed", (function (e, t) { if (a.tunModeChecked = t, j()) {
        var n = O.getMenuItemById("tun");
        n && (n.checked = t), D();
    } })), h.ipcMain.on("enhanced-tray-click", L), h.ipcMain.on("speed-update", (function (e, t, n) { var r = arguments.length > 3 && void 0 !== arguments[3] ? arguments[3] : "#fff"; try {
        if (v) {
            var o = h.nativeImage.createFromDataURL(t);
            if ("win32" === process.platform) {
                if (60 === n)
                    return void (y && (y.destroy(), y = null, w = 0));
                var i = o.crop({ x: 0, y: 0, width: n + 8, height: 69 }), a = M.join(h.app.getPath("temp"), "cfw-sub.html"), c = i.getSize(), s = c.width, l = c.height;
                _.writeFileSync(a, '\n          <body style="position:relative;background-color:'.concat(r, ';overflow:hidden;-webkit-app-region:drag;margin:0;width:100%;height:100%;box-sizing:border-box;">\n            <img id="img" style="height:100%;width:100%;" src="').concat(i.toDataURL(), '" />\n            <div style="position:absolute;width:50%;height:100%;top:0;left:50%;-webkit-app-region:no-drag;" onclick="handleClick()"></div>\n          </body>\n          <script>\n            const { ipcRenderer } = require(\'electron\');\n            ipcRenderer.on(\'speed-update-win\', (e, url, bgc) => {\n              document.getElementById("img").src = url;\n              document.body.style.backgroundColor = bgc;\n            })\n            const handleClick = () => {\n              ipcRenderer.send(\'enhanced-tray-click\');\n            }\n          <\/script>\n          ')), y || (y = new h.BrowserWindow({ show: !0, alwaysOnTop: !0, closable: !1, focusable: !1, frame: !1, useContentSize: !0, maximizable: !1, transparent: !0, minimizable: !1, resizable: !1, webPreferences: { nodeIntegration: !0, contextIsolation: !1 } })).loadFile(a), y.show(), y.webContents.send("speed-update-win", i.toDataURL(), r), w !== n && y.setBounds({ height: Math.ceil(l / 2.8), width: Math.ceil(s / 2.8) }), w = n;
            }
            if ("darwin" === process.platform) {
                var u = ("" === t ? h.nativeImage.createFromPath(M.join(__static, "imgs", "logo_64_eyes.png")) : o.crop({ x: 0, y: 0, width: n, height: 69 })).resize({ height: 23 });
                u.setTemplateImage(!0), v.setImage(u);
            }
        }
    }
    catch (e) { } })); var E, z, F = [{ label: h.app.name, submenu: [{ role: "about" }, { type: "separator" }, { role: "services" }, { type: "separator" }, { role: "hide" }, { role: "hideothers" }, { role: "unhide" }, { label: "Close", accelerator: "Command+W", click: function () { } }, { type: "separator" }, { label: "Quit Clash for Windows", accelerator: "Command+Q", click: function () { g.webContents.send("app-exit"); } }] }, { role: "editMenu" }, { label: "View", submenu: [{ role: "reload" }, { role: "forceReload" }, { role: "toggleDevTools" }, { type: "separator" }, { role: "resetZoom" }, { role: "zoomIn", accelerator: "CmdOrCtrl+=" }, { role: "zoomOut" }, { type: "separator" }, { role: "togglefullscreen" }] }, { role: "windowMenu" }, { role: "help", submenu: [{ label: "Github", click: (z = l()(p().mark((function e() { var t, r; return p().wrap((function (e) { for (;;)
                        switch (e.prev = e.next) {
                            case 0: return t = n(298), r = t.shell, e.next = 3, r.openExternal("https://github.com/Fndroid/clash_for_windows_pkg");
                            case 3:
                            case "end": return e.stop();
                        } }), e); }))), function () { return z.apply(this, arguments); }) }, { label: "Document", click: (E = l()(p().mark((function e() { var t, r; return p().wrap((function (e) { for (;;)
                        switch (e.prev = e.next) {
                            case 0: return t = n(298), r = t.shell, e.next = 3, r.openExternal("https://docs.cfw.lbyczf.com/");
                            case 3:
                            case "end": return e.stop();
                        } }), e); }))), function () { return E.apply(this, arguments); }) }] }]; h.Menu.setApplicationMenu(h.Menu.buildFromTemplate(F)), h.ipcMain.handle("wlan-status-wanted", R); }
    function R() { if (g)
        try {
            n(354).addEventListener("wlan-status-changed", (function (e, t) { e ? g.webContents.send("wlan-status-listen-error", JSON.stringify(e)) : g.webContents.send("wlan-status-changed", t); }));
        }
        catch (e) {
            g.webContents.send("wlan-status-listen-error", e.message);
        } }
    function A() { h.app.relaunch(), h.app.exit(0); }
    var E, z = h.app.requestSingleInstanceLock();
    function B(e) { var t = e.x, n = e.y, r = h.screen.getAllDisplays().find((function (e) { var r = e.bounds; if (r) {
        var o = r.x, i = r.y, a = r.width, c = r.height;
        return S.inRange(t, o, o + a) && S.inRange(n, i, i + c);
    } })); if (!r) {
        var o = h.screen.getDisplayNearestPoint({ x: t, y: n }).bounds;
        if (o)
            return { x: o.x, y: o.y };
    } return { x: t, y: n }; }
    h.app.setAppUserModelId("com.lbyczf.clashwin"), h.app.setAsDefaultProtocolClient("clash"), h.app.setName("Clash for Windows"), h.app.setAboutPanelOptions({ version: "" }), h.app.on("open-url", (function (e, t) { g.webContents.send("app-open", [t]); })), z ? (h.app.on("second-instance", (function (e, t, n) { g && (g.webContents.send("app-open", t), g.isMinimized() && g.restore(), L()); })), h.app.on("ready", (function () { n(113).init(), h.powerMonitor.on("shutdown", (function (e) { e.preventDefault(), g.webContents.send("app-exit"), setTimeout((function () { h.app.isQuiting = !0, h.app.quit(); }), 5e3); })), D(); }))) : h.app.quit(), h.app.on("activate", (function () { null === g ? D() : L(); })), h.app.on("certificate-error", (E = l()(p().mark((function e(t, n, r, o, i, a) { var c, s; return p().wrap((function (e) { for (;;)
        switch (e.prev = e.next) {
            case 0:
                c = fales;
                try {
                    s = new URL(r), c = "raw.githubusercontent.com" === s.host && "/Fndroid/ads/master/ads_v2.json" === s.path;
                }
                catch (e) { }
                if (!c && !I.includes(r)) {
                    e.next = 7;
                    break;
                }
                t.preventDefault(), a(!0), e.next = 13;
                break;
            case 7: return e.next = 9, h.dialog.showMessageBox({ type: "warning", buttons: ["Trust", "Cancel"], title: "Certificate Error", message: "Failed verify the certificate for ".concat(r, ". This may be because the certificate is self-signed or the certificate authority is not recognized. Do you want to trust this certificate?") });
            case 9: 0 === e.sent.response && h.dialog.showCertificateTrustDialog(g, { certificate: i, message: "If you keep seeing this error, you need to go to Keychain APP to trust the certificate." }).catch((function (e) { console.error(e); })), a(!1);
            case 13:
            case "end": return e.stop();
        } }), e); }))), function (e, t, n, r, o, i) { return E.apply(this, arguments); }));
})(), module.exports = r;
