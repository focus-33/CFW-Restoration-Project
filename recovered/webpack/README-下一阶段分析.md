# Clash for Windows v0.20.39 代码恢复工作区

## 本轮分析结论

- 应用包元数据：name=`clash_win`，version=`0.20.39`，author=`Fndroid`，入口 `dist/electron/main.js`。
- UI 技术栈：Vue 2.7.14、Vuex 3.6.2、Vue Router 3.5.1；应用使用 Webpack 发布打包。
- 主进程 bundle：`main.js` 31,413 字节；本轮 AST 精确拆出模块表中的 21 个 Webpack 模块。主进程应用入口逻辑位于 Webpack 启动包装器的模块表之外，因此完整入口保存在 `original-bundles/main.js`，不能只依赖 `modules/main/`。
- 渲染进程 bundle：`renderer.js` 3,413,794 字节；本轮 AST 精确拆出 643 个 Webpack 模块。先前口头估计的约653个是粗略扫描值，以本轮 AST 解析的643个为准。
- 另有三个按需加载的 chunk：`287.js`、`295.js`、`585.js`，以及 `editor.worker.js`。
- 应用自身没有找到 `main.js.map` 或 `renderer.js.map`；`renderer.js` 末尾出现的 sourceMappingURL 字符串属于 CSS loader 为 CSS source map 生成的代码，不是 renderer JavaScript 的外部 source map。
- `package.json` 只有运行时 dependencies，没有 scripts、devDependencies、lockfile；没有发现 Webpack、Webpack CLI、Vue CLI 等应用构建工具。因此现有目录不是原始可直接 npm build 的开发工程。

## 本轮生成的恢复文件

- `modules/main/<模块ID>.js`：主进程拆分模块。
- `modules/renderer/<模块ID>.js`：渲染进程拆分模块。
- `modules/main-index.json`、`modules/renderer-index.json`：模块 ID、原始 bundle 字节偏移、字节长度和模块文件映射。
- `webpack-module-summary.json`：模块拆分统计。
- `extract-webpack-modules.js`：使用应用包内的 Babel Parser 解析 bundle 并按模块拆分的脚本。

拆分模块保留了 Webpack 原始模块函数代码和内部压缩变量名，没有声称恢复成作者原始 `.vue` / `.js` 源文件。它的价值是把大 bundle 切成可定位、可比较、可单独审阅的模块。

## 已识别的界面组件

AlertView, CodeView, ConnectionInfoView, DNSView, DiffView, EditListView, EditObjectView, HintView, InputView, InterfacesView, MenuView, QRCodeView, ResetDNSSettingsView, RouterConfigView, RouterView, ScriptView, SelectView, ToastView, TunSettingsView

## 路由字符串（从发布 bundle 中提取）

*, /, /home, /home/, /home/about, /home/connection, /home/general, /home/log, /home/provider, /home/proxy, /home/router, /home/server, /home/setting, /vscode-remote-resource, about, connection, general, log, provider, proxy, router, server, setting

## Electron 主进程 IPC 监听通道

app, clash-core-info, clash-core-status-change, cleanup-done, dialog, enhanced-tray-click, globalShortcut, mixin-changed, mode-changed, nativeTheme, powerSaveBlocker, set-allow-unsafe-urls, show-notification, speed-update, start-download, status-changed, system-proxy-changed, tray-create-destroy, tray-proxies-icon, tray-proxies-style, tun-changed, webContent, window, window-control, wlan-status-wanted

## IPC 通道字符串（主进程与渲染进程合并扫描）

app, app-exit, app-open, break-connections, clash-core-info, clash-core-status-change, cleanup-done, dialog, download, globalShortcut, menu-item-change, mixin-changed, mode-changed, native-theme-updated, nativeTheme, persist-selected-proxy, power-event, powerSaveBlocker, run-tray-script, set-allow-unsafe-urls, shortcut-pressed, speed-update, start-download, status-changed, system-proxy-changed, tray-create-destroy, tray-proxies-icon, tray-proxies-style, tun-changed, webContent, window, window-control, window-event, wlan-status-changed, wlan-status-listen-error, wlan-status-wanted

## Windows 原生运行组件

完整恢复包中的 `resources/static/files/win` 包含 Clash 核心 `clash-win64.exe`、`go-tun2socks.exe`、核心服务 `clash-core-service.exe`、`service.exe`、`wintun.dll`、`sysproxy.exe`、`EnableLoopback.exe` 以及 TAP 驱动安装文件。`@fndroid/network-interface` 还包含 win-x64 / win-ia32 / macOS 原生 `.node` 模块。

## 构建结论与下一步

1. 当前发布目录可以作为运行时基线；不应直接把它当作原始开发源码工程。
2. 下一步应按功能分组识别模块：主窗口/托盘/IPC、Clash 核心生命周期、系统代理、TUN/DNS、配置/订阅、日志/连接、路由器与脚本编辑器。
3. 对需要修改的模块，先建立模块依赖和导出关系，再做最小修改；不直接全局替换压缩 bundle。
4. 修改后可先尝试重建 ASAR 并用原 Electron 运行时验证。要做到“独立编译完整应用”，仍需重建前端构建配置和缺失的开发依赖；不能保证能恢复作者原版构建流程。
5. Electron 运行时版本还需要从 PE 版本资源或运行时二进制进一步核实；本轮不凭猜测填写版本号。

## 注意

本恢复工作以用户提供的 v0.20.39 Windows x64 发布包为基线。未修改原始应用逻辑、Clash 配置、DNS、TUN 或代理行为。
