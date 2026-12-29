# 构建范围

## 当前直连版

直连版是 Python 3.14 与 Frida 维护版。`maintenance/direct-connect` 保存界面替换、连接脚本和归档补丁工具，`webui/` 保存 v1.4.3.11 起的 HeroUI 客户端源码。补丁构建需要对应的既有 PyInstaller 基线 EXE（当前为 v1.4.3.10 的 `TBH助手-143-fix19.exe`）、物品字典、图标素材与 rcedit 工具。这些文件不构成可独立从零构建的完整工程；请通过 Releases 获取成品。

根目录 build.ps1 与 src/java、src/plugin 仍对应历史 Java 插件版，不生成当前直连版本。个人配置、账号信息、日志、市场缓存和测试快照均未纳入源码。

## HeroUI 客户端（v1.4.3.11）

前端源码在 `webui/`：

```powershell
cd webui
npm install
npm run build          # 输出 webui/dist（TypeScript 检查 + Vite 构建）
```

本机完整 EXE 使用以下脚本打包（需要 Python 3.14 与既有的基线产物/工具）：

```powershell
.workbuddy\tools\py3146\python.exe .workbuddy\tools\build_hero_ui_release.py
```

该脚本会：

1. 用 `maintenance/direct-connect/ui_replacement.py` 重新编译 `auto_synthesis_controller_entry.bin`，把 `APP_VERSION` 写为 v1.4.3.11；
2. 用 `build_wrapper_entry.py` 生成统计重置入口包装；
3. 把 `webui/host.py`、`auto_synthesis_frida.js`、整个 `webui/dist/**` 与 `webui/shell/**`（WebView2 外壳及 SDK DLL）写入 PyInstaller 归档；
4. 用 `resources/imgs/tbh-helper-pixel.ico` 替换归档内 `app_icon.ico`，同时更新 PE 版本与 EXE 图标，然后校验归档；
5. 输出 `dist/TBH助手-1.4.3.11-HeroUI.exe`。

### 无边框 WebView2 外壳

可见窗口由 `webui/shell/TBHWebShell.exe` 承载（无系统标题栏、加载 `webui/dist`），源码在 `maintenance/direct-connect/webview_shell/`。在运行完整 EXE 打包脚本之前，先重新编译外壳（脚本同样使用 `resources/imgs/tbh-helper-pixel.ico` 作为外壳图标）：

```powershell
powershell -ExecutionPolicy Bypass -File maintenance\direct-connect\webview_shell\build.ps1
```

脚本使用 Windows 自带的 .NET Framework 4.8 `csc.exe`，并需要 Microsoft.Web.WebView2 NuGet 包的解压目录（默认 `.workbuddy\tools\webview2_sdk\extracted`，可用 `-SdkDir` 指定；包可从 NuGet 获取，提取其中的 `lib/net462` 与 `runtimes/win-x64/native`）。输出到 `webui/shell/`，包含 `TBHWebShell.exe`、`Microsoft.Web.WebView2.Core.dll`、`Microsoft.Web.WebView2.WinForms.dll`、`WebView2Loader.dll` 与 WebView2 许可证。宿主通过 `BUNDLE_DIR/webui/shell` 查找外壳；外壳不可用、退出码异常或初始化超时时，宿主回退到 Microsoft Edge `--app` 窗口。

打包注意事项：

- `webui/host.py` 作为数据文件在运行时加载，PyInstaller 不会自动收集它的 import。它只能使用基线 EXE 中已有的标准库/冻结模块，因此 HTTP 服务使用轻量 `socket` 实现，不依赖 `http.server`、`socketserver` 或 `webbrowser`。
- **先运行 `npm run build`**，再打包 EXE；否则归档里的 `webui/dist` 会是旧版本。
- 若测试环境设置了 `TBH_WEBUI_TOKEN` / `TBH_WEBUI_NO_BROWSER=1`，桥接会使用指定 token 且不自动打开可见窗口（WebView2 外壳或 Edge），便于自动化测试；正常使用不要设置这两个变量。
- 窗口拖动/控制调试可临时设置 `TBH_WEBUI_DEBUG=1`，宿主会把 `drag-request`、`drag-start`、`drag-end` 等写入 `%LOCALAPPDATA%\TBH-Auto-Synthesis\logs\webui.log`。
- 资源缺失或宿主启动失败时会回退显示 Tk 界面；新旧界面的样式文档分别是 `docs/UI-STYLE.md` 与 `docs/legacy/UI-STYLE-tk.md`。
- 桥接合同测试：`.workbuddy\tools\py3146\python.exe tests\webui_host_contract.py`（使用内存假 App，不需要游戏或 Tk 窗口）。

## 历史插件版构建记录

# 构建说明

环境：Windows x64、Java 17 或更高、Python 3、Windows .NET Framework C# 编译器。编译游戏插件另需 .NET SDK，以及游戏首次加载 BepInEx 后生成的 interop 程序集。

从 Releases 解压公开包，使用其中的 JAR 作为依赖基线：

```powershell
./build.ps1 -BaseApp 'C:/TBHHelper/TBH-Helper-v1.3.46.jar' -JavaPath 'C:/TBHHelper/runtime/bin/java.exe'
```

Python 不在 PATH 时，添加 `-PythonPath`。编译插件：

```powershell
./build.ps1 -BaseApp 'C:/TBHHelper/TBH-Helper-v1.3.46.jar' -JavaPath 'C:/TBHHelper/runtime/bin/java.exe' -IncludePlugin -GameDir 'C:/Games/TaskbarHero'
```

产物：`dist/TBH-Helper-v1.3.46.jar`、`build/native/TBH助手.exe` 和插件项目的 Release 目录。发布包把启动器放在根目录、内置运行库放在 `runtime`，打包脚本见仓库说明。

Java 构建使用 ECJ 编译维护模块，并将资源和编译类替换进基线 JAR。游戏 DLL 从安装目录引用，构建脚本不复制游戏文件到仓库。

BepInEx 包采用官方 [6.0.0-be.785 Windows x64 IL2CPP 构建](https://builds.bepinex.dev/projects/bepinex_be)。首次安装说明见 [官方文档](https://docs.bepinex.dev/master/articles/user_guide/installation/unity_il2cpp.html)。## 发布前校对

每次发布新版后，同步更新根目录 `README.md` 首页下载链接和“首次安装”步骤中的 Releases 链接，统一指向已经公开的新版本 tag。发布前先完成测试；发布后核对 README 首页、下载页与最新 Release 版本一致。
