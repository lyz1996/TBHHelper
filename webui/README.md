# TBH 助手 · HeroUI 客户端

这是 v1.4.3.11 起桌面客户端可见界面的源码。界面使用 **React 19 + HeroUI v3 + Tailwind CSS v4** 重写，视觉风格为截图中的深色玻璃质感控制台。

## 架构

```
auto_synthesis_controller (原有控制器)
        │  保留全部自动化、连接与统计逻辑；Tk 主窗口仅作为隐藏控制层
        ▼
webui/host.py (进程内桥接)
        │  127.0.0.1 随机端口 + 一次性 token
        │  GET  /api/state   状态快照
        │  POST /api/action  在 Tk 主线程执行原有控件/变量回调
        │  POST /api/window/drag  顶栏窗口拖动
        ▼
WebView2 无边框外壳（webui/shell/TBHWebShell.exe） ── webui/dist (HeroUI SPA)
```

- **核心功能没有重写**：自动开箱、自动腐蚀、自动存仓、数据统计仍由原控制器执行。桥接层只调用原控制器已有的变量、回调和 RPC。
- **观星/掉落预览已移除**：新界面没有对应页面或入口；启动时会强制关闭旧配置中的 `showDropPreview`，并把它从一键开启的恢复项中清理掉。
- **回退**：如果打包资源缺失或宿主启动失败，程序会恢复显示原有的 Tk 界面，避免客户端无法使用。
- **托盘**：关闭客户端窗口不会退出后台助手；使用托盘菜单可以重新打开界面或退出。界面右上角的「更多」菜单也提供退出入口。
- **无边框窗口**：WebView2 外壳不显示系统标题栏；顶栏可拖动、双击最大化，右侧提供最小化/最大化/关闭按钮。关闭按钮只隐藏到托盘，彻底退出仍在「更多」与托盘菜单。WebView2 不可用时宿主回退到 Microsoft Edge `--app` 窗口。

## 本地开发

需要 Node.js 20+（本次使用 Node 24 / npm 11 验证）。

```powershell
cd webui
npm install
npm run dev
```

打开 <http://127.0.0.1:5173/?demo=1> 可查看演示数据界面；演示模式不会连接真实控制器。正常使用由桌面 EXE 自动打开带 token 的本地地址。

生产构建：

```powershell
npm run build
```

构建产物在 `webui/dist/`，随后由客户端打包脚本注入 EXE（见 `docs/BUILD.md`）。

WebView2 外壳源码在 `maintenance/direct-connect/webview_shell/`，重新编译：

```powershell
powershell -ExecutionPolicy Bypass -File maintenance\direct-connect\webview_shell\build.ps1
```

不启动游戏和 Tk 窗口的桥接合同测试：

```powershell
cd ..
.workbuddy\tools\py3146\python.exe tests\webui_host_contract.py
```

## 目录

| 路径 | 说明 |
| --- | --- |
| `src/App.tsx` | 页面路由、轮询、动作调用、通知与 toast |
| `src/pages/` | 总览、账号、自动开箱、自动腐蚀、仓库、地图、统计、日志、设置、说明 |
| `src/components/` | 侧栏、顶栏、玻璃卡片、图表、表单控件、弹窗 |
| `host.py` | 本地 HTTP 桥、状态快照、动作处理器、WebView2 外壳/Edge 启动、窗口控制、托盘 |
| `dist/` | Vite 生产构建产物（不提交） |

## 设计要点

- 画布：深蓝黑底 + 粉/紫/青环境光晕。
- 表面：半透明玻璃卡片（`backdrop-filter`，1px 高光描边）。
- 字体：Plus Jakarta Sans（拉丁）+ 系统中文字体；日志使用 JetBrains Mono。
- 主操作：紫蓝渐变实心按钮；危险操作：低饱和红色描边。
- 页面结构：左侧导航、顶部运行状态与操作、右侧可滚动内容区。

## 桥接动作摘要

| 动作 | 用途 |
| --- | --- |
| `page.enter` | 通知隐藏控制器切到对应页面，触发原页面的自动刷新 |
| `config.set` | 切换或修改原控制器中的 Tk 变量并调用原回调 |
| `synthesis.category.set` / `corrosion.rule.set` | 合成与腐蚀分类别规则 |
| `itemRule.save` | 合成忽略清单 |
| `accounts.*` | 连接、刷新、窗口、帧率、沙盒选择 |
| `warehouse.*` | 仓库刷新、报价、筛选、交易船 |
| `stats.reset` | 清空宝箱与掉落历史（双文件） |
| `top.*` | 一键开启、启动游戏、全部关闭、隐藏窗口、退出 |
| `window.minimize` / `window.toggleMaximize` / `window.close` | 无边框外壳的最小化、最大化/还原、关闭窗口（收起到托盘） |

完整动作列表与实现见 `host.py`。
