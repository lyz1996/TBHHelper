# 直连版维护快照

本目录保存 v1.3.82 使用的界面替换脚本、Frida 连接脚本和 PyInstaller 归档补丁工具。运行与 marshal 字节码相关的构建必须使用 Python 3.14。

`diagnose_game.py` 为只读兼容性诊断脚本（需 `frida` Python 包）：传入运行中的 `TaskBarHero.exe` PID，可输出 `GameAssembly.dll` 大小与哈希、以及旧脚本具名锚点在新版本中的匹配情况，不调用任何游戏方法。

补丁流程依赖指定的旧归档基线、物品字典、图标与 rcedit；此目录未包含完整初始工程和全部构建输入，不提供从零构建承诺。不能反复以已经包装过 main 的新 EXE 作为基线，否则会嵌套入口包装。

PE 图标修改应只作用于 bootloader stub，再拼回原归档 overlay，并验证归档条目及脚本哈希。当前成品请从 Releases 下载。

历史 Java 与 BepInEx 代码继续保留在原目录，与当前直连发行版分开维护。个人配置、账号信息、历史记录、价格缓存和运行日志不属于维护快照。

## 1.4.3 重新适配（2026-12-28）

`auto_synthesis_frida.js` 已针对游戏 Ver 1.4.3 重新适配，构建标签 `20261228-build143-compat`。

**版本守卫**：`GAME_ASSEMBLY_VERIFIED_SIZE = 120963072`，锚点改为 `StageBox.ykh @0xD0D820` 与 `SteamInventoryAdapter.oxy @0xA3D5E0`，不再使用 2026-10-27 的 `Cube.jix` 等已失效 RVA。

**自动开箱**：1.4.3 的 `StageBox.ykh(InputButton)` 会把原生开箱协程 `ykj()` 挡在 UI 状态标志之后，因此直接调用 `ykj() @0xD0DBE0`。宝箱队列不再来自 `PlayerSaveData.BoxData`，改为 `SteamInventoryAdapter.bxxl` 静态字段取得 `bbq`，再用 `bbq.ohu()` 读取按 `EBoxType` 分组的实时队列；`BoxData.o_itemKey` 为 `ObscuredString`，按 `cryptoKey`/`hiddenChars` 逐字符 XOR 解密。

**腐蚀（核心）**：1.4.3 改为走服务器函数链路，旧魔方槽位/配方路径失效。提交入口为 `SteamInventoryAdapter.otc(List<ExchangeIngredient>, cubeLev, Action<bcv>, Action) @0xA32010`；请求由 `CorrosionFunctionRequest.Initialize @0x9F3E00` 构造，回包由 `CorrosionFunctionResult.Initialize @0x9F40F0` 解析，关键字段 `removed @0x68`、`counts @0x70`、`pollutionValue @0x78`。腐蚀候选必须存在于 `SteamInventoryAdapter.oxy()` 返回的服务器实时库存中，本地存档独有但服务器不存在的“幽灵物品”会被服务器以 `corrosion validation failed` 拒绝，现已排除。

**统计/库存**：`SteamInventoryAdapter.oxy() @0xA3D5E0` 返回 `List<InventoryItemData>`（`items @0x10`、`count @0x18`，元素从 `+0x20` 起每 8 字节），作为 1.4.3 运行时物品缓存来源；`getinventoryrows` 已能返回完整背包/仓库数据。污染度改为从服务器初始化回包与腐蚀回包缓存读取（`g_corrosionPollution143`），不再是旧版 `Plaguelands` 静态字段。

**验证**：只读回归（`status`、`checkmainthread`、`getinventoryrows`、`getcorrosionpollution`、`getcorrosiondiagnostics`、`scanboxes`、`verifyallreadonly`）全部通过；受控实测自动开箱产出物品（库存 +2、宝箱 -1），自动腐蚀获得服务器确认回包（`success=true`、`pollutionAfter=350`、消耗 1 件装备）。

**已知限制**：污染度需等一次服务器初始化/腐蚀回包后才可用，初始为 -1；仓库占用阈值仍可独立触发腐蚀。自动开箱与游戏自带连续开箱交织时，数量确认可能需一次额外扫描。无小号/沙盒测试环境，其他次要功能未做全量重测。

桌面助手 EXE 通过本目录的 `rebuild_exe.py` 以内嵌明文脚本替换方式重建（保持 PyInstaller TOC 结构），原始 EXE 备份为 `TBH助手-v1.3.85-backup.exe`。用法：`python rebuild_exe.py <原始EXE> <输出EXE> <新auto_synthesis_frida.js>`。

## compat8 补充修复（地图名、物品名称表、统计重置）

构建标签 `20261228-build143-compat8`，在 compat1~7 基础上追加四项：

- **关卡嵌套类桥接（地图名）**：1.4.3 将 `StageCache` / `StageInfoData` 移入命名空间为空的嵌套类型 `zt.zn` 与 `zt.StageCache`，旧脚本按顶层类名 `xi` 取静态字段恒失败，导致掉落记录 `mapName` 为空、账号页「地图信息暂不可用」。`findNestedManagedClass('zt','zn')` 用 `il2cpp_class_get_nested_types` 定位嵌套类；`stageBridge143()` 识别静态字段 `bxdt`（`List<StageCache>@0xB0`，229 项）/`bxdu`/`bxef@0x120`/`bxeg@0x128`（当前关卡）；`StageCache.bxeo@0x10` 指向 `StageInfoData`，字段按类型定位：`StageKey@0x30`、`STAGETYPE@0x40`、`STAGEDIFFICULTY@0x44`、`Act@0x48`、`StageNo@0x4C`、`StageLevel@0x50`。灵魂石字段两版兼容：旧版 `SoulStoneItemKey@0x94 Int32` / `SoulStoneAmount@0x98`；1.4.3 为 `SoulStoneItemKey@0x98 System.String` / `SoulStoneAmount@0xA0`（字符串解析数字，空串记 0）。
- **1.4.3 物品名称表**：内嵌 `taskbarhero_items_i18n.json` 为 1.3.0 版（7110 条），缺少 1.4.3 新增的 457 个 ID，新物品显示「物品编号 xxxxx」「未知品级」且被统计排除。从 `https://tbhindex.com/zh/wiki` 前端数据接口取 `game-data`（品级码/槽位/图标/等级）、`tbhNames`、`zh`（中文名/描述/装备类型）、`gradeConstants`、`tbhVariantBaseMap`，重建为 7567 条（`added 457, updated 11, missing_name 0`），含 `en/zh/grade/gradeZh/type/gearType/synthesisType/level`。示例：`121005 → 蝎子毒刺/罕见`、`191004 → 空灵魂石 - 折磨/天界`、`191101 → 灵魂石碎片/传奇`、`302171 → 次元之剑/稀有`。
- **历史存档名称迁移**：把 `auto_synthesis_history.jsonl` 与 `auto_synthesis_rare_drops.jsonl` 中 `produced` 项 `name` 为空或以 `物品编号 ` 开头、`grade` 为空或「未知品级」的条目按新表改写（本次 `changed 6, names 6, grades 5`），旧记录即可进入品质统计。
- **统计页「重置数据」**：控制器为 Python 3.14 字节码，入口包装（包装源码编译后用 `CodeType.replace(co_consts=...)` 换回原始 Controller 代码对象，避免嵌套包装）在 `tk.Misc.mainloop` 上挂钩，启动 1.5s 后在「数据统计」标题行右侧放置 `重置数据` 按钮：`messagebox.askyesno` 确认 → 清空控制器统计变量（`history_records/history_ids/rare_drop_records/_rare_drop_ids/_rare_drop_sources/_rare_drop_pending/_rare_drop_retry_after`）→ 清空两个 jsonl → 调用闭包 `refresh_box_counts(True)` 刷新界面。调试入口：环境变量 `TBH_RESET_SELFTEST=1` 触发程序内自检（日志 `%LOCALAPPDATA%/TBH-Auto-Synthesis/logs/reset-hook.log`）。

## v1.4.3.9 界面样式重构（白底黑金 · Obsidian & Amber）

只改 `ui_replacement.py` 的 `_configure_theme`（32–419）与 `_build_ui`（420–4431）视觉层，**未改任何事件绑定、变量、控件树、Treeview 数据列或响应式重排逻辑**；顶层仍只有 `main` / `_configure_theme` / `_build_ui` 三个函数。

- 设计体系：页面底 `#F4F6F8` 灰画布 + `#FFFFFF` 白卡片 + 1px `#E3E9F0` hairline；主操作改墨黑 `#12181F` 白字 + 1px 金边；金色（`#A9620C` 图形/大字、`#8E5008` 小字）只做 KPI 大字、卡片 28×2 刻线、激活 tab 下划线、导航 marker、开关轨道与等宽数据；文字改中性墨色 `#141B22 / #566472 / #64717E`。
- 组件：新增 `Header.TFrame`、`Ghost.TButton`（无底无边，1px 同色描边承接 focus 金边）、`GhostDanger.TButton`（危险动作红字）、`TSpinbox`；`Utility.TButton` 补 focus 边框；顶栏 `全部关闭`/`退出助手` → GhostDanger、`隐藏游戏窗口`/`GitHub 发布页` → Ghost、`启动游戏` 保留 Utility、`一键开启` 保留 Accent；状态 Pill `wraplength` 保持 190、`sticky='ne'`。
- 选中态/状态：Treeview/日志/Listbox/`tk_setPalette` 选中底统一 `#EADFCB`；腐蚀表 tag 只设前景（`success/warning/text_weak/danger`）不再设背景；导航选中底两处硬编码统一 `#F1E6D3`。
- 对比度（依体验核查 35 条结论）：小字金一律 `#8E5008`、禁用文字 `#8B96A3`、输入框描边 `#8C99A8`、十档品质色改用白底 ≥5.1:1 的新色板（`GRADE_SLOT_COLORS` 同步浅底）。
- 字号：只上抬 `QueueNote/GroupCount/RewardPrice/RewardMeta/trade_rule/仓库数量` 8→9；`TradeSlot` 8、顶栏按钮 9、表头 9、仓库物品名 9、7pt 内联字号锁死，且**未启用 DPI 感知**。
- 重置按钮：包装入口里的 `tk.Button` 配色同步为 `bg=#FDF6EA / fg=#8E5008 / activebackground=#F1E6D3`；新增 `TBH_UI_TOUR=1` 环境变量（仅调试用：每 3.2s 依次点击 10 个导航项，日志 `reset-hook.log` 记 `tour step=i/10`），本次用它逐页截图核对。
- 验证：py3.14 编译通过；`build_controller_rebrand.py`（`BUILD_VERSION='1.4.3.9'`）→ `build_wrapper_entry.py` → `build_ui_redesign.rebuild_executable` → `update_pe_version.py` 输出 `TBH助手-143-fix16.exe`（103,824,323 B，PE FileVersion/ProductVersion=1.4.3.9）；实机 1516×989 巡检 10 页，修复一次顶栏「♥ 支持」被状态 Pill 遮挡（Pill wraplength 236→190、Ghost padding 7,4）。

## v1.4.3.10 界面样式重构（HeroUI 浅色主题 · HeroUI Blue / Zinc）

只改 `ui_replacement.py` 的 `_configure_theme` / `_build_ui` 视觉层，以及包装入口 `reset_hook_entry_src.py` 中「重置数据」按钮的 4 个颜色（需重跑 `build_wrapper_entry.py` 重新注入）；**未改任何事件绑定、变量、控件树、响应式重排或字体字号**；顶层仍只有 `main` / `_configure_theme` / `_build_ui` 三个函数。颜色 token、组件规则与维护约束见 `docs/legacy/UI-STYLE-tk.md`（v1.4.3.10 历史界面；v1.4.3.11 起为新 HeroUI 客户端）。

- **配色体系**：画布 zinc-100 `#F4F4F5` + 白卡片/侧栏/顶栏 `#FFFFFF` + 1px `#E4E4E7` hairline；HeroUI 蓝主色 `#006FEE`（hover `#005BC4` / pressed `#004493` / soft `#E6F1FE` / 小字蓝 `#005BC4` / deep `#004493`）；文字 `#18181B / #52525B / #6B6B75`（白、画布、选中蓝三底 ≥4.5:1，文本弱色由 `#71717A` 加深至 `#6B6B75` 解决选中行对比度）；状态四件套 success `#0E793C/#E8FAF0`、warning `#8A4B08/#FEF3D6`、danger `#C20E4D/#FEE7EF`；旧键（`ink*`/`accent*`/`cool*` 等）全部保留并映射到 primary 族。
- **按钮与焦点**：`Accent`=实心蓝；`TButton`/`Utility`=白底描边（`relief='solid'`，hover 边 `#BFDBFE`，focus 蓝环）；`Ghost`/`GhostDanger`/`Sponsor` 焦点统一 2px 蓝环；`Danger` pressed 边 Deep 红；`style.map` 改 first-match 顺序 `disabled → focus → pressed → active`（修复 clam 旧 bug：pressed 从未显示）；`TCheckbutton` 焦点 = `primary_soft` 底 + `primary_text` 字双信号，行高不变。
- **圆角卡片（路线 C）**：`_configure_theme` 用 PIL（无 ImageDraw，SDF 逐像素 + 4× 超采样 BOX 缩回）生成 4 张 12×12 角贴图（radius 10、1px 边、弧内 alpha=0 不遮正文、角外烘画布色），`card()` 用 4 角 `tk.Label` + 4 条 1px `tk.Frame` 直边全部 `place()`、`takefocus=0`；`box` 为 `tk.Frame(highlightthickness=0)`，`inside` padding 原值 +1 保外框几何不变；`radius=0` 或缺贴图回退旧直角 `tk.Frame(highlight)` 路径。**路线 A（四角遮罩 Canvas）实测双线（`box` highlight 环被子窗口裁剪盖不住）；路线 B（ttk 9-slice 图片元素）实测启动 6s→64s、30 卡 `root.update()` 4.9s vs 路线 C 0.9s，均淘汰**。
- **其它**：KPI `CardValue` 改 `#18181B`；仓库页「查询报价」`Accent→Utility`（每屏实心蓝 ≤2）；导航选中 `#E6F1FE` 底 + 3px `#006FEE` 条 + `#004493` 粗体（两处逐字一致）；开关 `switch_specs` 换蓝轨道 `#006FEE` / 关 `#D4D4D8`；三套 Treeview 表头 `#F4F4F5`/`#52525B`、选中 `#E6F1FE`（`foreground=[]` 保留）；仓库 Canvas 卡选中 `#E6F1FE` + 2px 蓝描边、hover 只改 fill 不动 outline、混色基准取 `panel` token；统计 tab 四行语义（未选中画布色 / 选中下 2 行主色）；腐蚀/状态 tag 用 soft 底深字；日志等宽 9pt 底 `#F4F4F5`；重置按钮 danger-soft（`#FEE7EF/#C20E4D/#FBD9E5`）。
- **质量与验证**：颜色对比度按 WCAG 三底契约实测（最差 `text_weak` 选中蓝 4.61、品质色天界 4.69，传奇调深为 `#B23A0A`）；clam 实测结论（`relief='flat'` 不画边框、不设 `focuscolor` 默认黑环、map first-match）已固化；实机 1516×989 巡检 10 页 + 圆角 400% 放大（`corner-400pct.png`）无锯齿/无双线/直边接缝无缝；启动 7s。构建链同 v1.4.3.9（`BUILD_VERSION='1.4.3.10'`），产物 `TBH助手-143-fix19.exe`（103,826,118 B，PE FileVersion/ProductVersion=1.4.3.10）。

## v1.4.3.11 HeroUI 客户端重构（深色玻璃控制台）

可见客户端改为 **React 19 + HeroUI v3.2.9 + Tailwind 4 + Recharts + Lucide**，源码位于仓库根目录 `webui/`。视觉参考 HeroUI Pro 展示页的深色玻璃仪表盘：深蓝黑渐变画布 + 粉色/紫色/青色环境光晕、半透明圆角卡片、紫蓝渐变主按钮与柔和描边。

- **入口变化**：`ui_replacement.py` 顶层仍只有 `main` / `_configure_theme` / `_build_ui`；新的 `main` 在 `App` 初始化后加载 `webui/host.py`、保持 Tk 窗口隐藏并启动本地桥接。`_configure_theme` / `_build_ui` 及原控制器逻辑保持不变。
- **桥接**：`webui/host.py` 运行在控制器进程内，启动 `127.0.0.1` 随机端口 HTTP（自定义 `socket` HTTP/1.0 实现，不依赖发布包缺失的 `http.server` / `socketserver` / `webbrowser`）；每个动作经队列投递到 Tk 主线程执行原变量/回调。一次性 token 保护 `/api/state`、`/api/action`、`/api/window/drag` 与 `/api/icon/`。
- **无边框窗口**：优先启动 `webui/shell/TBHWebShell.exe`（WebView2，无系统标题栏，1516×989；源码和编译脚本在 `maintenance/direct-connect/webview_shell/`）。顶栏通过 `window.*` 动作与本机 `/api/window/drag` 负责拖动、最小化、最大化/还原与关闭；关闭窗口后驻留托盘。WebView2 初始化失败（非零退出码）、启动超时或外壳缺失时回退 Microsoft Edge `--app`；无 Edge 时用 `os.startfile` 退回默认浏览器。无托盘时关闭窗口 5 秒后自动退出。
- **移除观星**：新界面无对应导航/页面；启动时强制关闭 `drop_preview_var`，写入 `showDropPreview=false` 并移除 `lastAutomationSettings.showDropPreview`。新托盘不含预览项。
- **保留核心**：自动开箱、自动腐蚀、自动存仓、数据统计仍由原控制器执行；设置保存、统计读取、物品忽略清单、门票门槛等通过原回调/配置完成。
- **旧界面回退**：`webui` 资源缺失、`host.py` 加载失败或桥接启动失败时恢复显示原 Tk 窗口；`messagebox` 代理在新界面下把提示转成 toast。
- **构建**：先 `cd webui && npm run build`，运行 `maintenance/direct-connect/webview_shell/build.ps1`，再用 `.workbuddy/tools/py3146/python.exe .workbuddy/tools/build_hero_ui_release.py` 生成 `dist/TBH助手-1.4.3.11-HeroUI.exe`。构建脚本会重新注入 UI/入口包装、把 `webui/host.py` + `auto_synthesis_frida.js` + `webui/dist/**` + `webui/shell/**` 写入归档，用 `resources/imgs/tbh-helper-pixel.ico` 替换归档图标，并更新 PE 版本与 EXE 图标。
- **界面收尾**：可见界面铺满窗口（无外框留白与圆角）、底部提示居中；任务栏/托盘/EXE 统一使用 TBH 像素助手图标；账号、设置、仓库、地图与说明等主要界面将宿主机、沙盒、实例、进程、PID 等术语改写为本机游戏、多开游戏、账号、游戏窗口与已连接等白话。腐蚀保护清单新增「保护圣物」（Frida 侧随包脚本同步生效）；南瓜灯峡谷/杰克入场券入口已从可见界面隐藏，底层配置与逻辑保留。
- **验证**：真实 EXE 启动后确认隐藏 Tk、无边框 WebView2 外壳与 API 正常；无系统标题栏，顶栏窗口拖动、双击最大化/还原、最小化/最大化/关闭与尺寸恢复经过验证；通过界面实际操作验证自动开箱开关、合成品级、开箱间隔、合成忽略清单、统计重置、多开窗口选择、图标接口与退出动作；未连接游戏以避免与本机运行中的旧助手重复操作。详见 [v1.4.3.11 发布说明](../../docs/RELEASE-v1.4.3.11.md) 与 [界面样式说明](../../docs/UI-STYLE.md)。

## compat9 新版地图/门票与副本宝箱自动化（2026-12-29）

构建标签 `20261229-build143-compat9`，在 `compat8` 与 HeroUI 客户端基础上新增游戏 1.4.3 新版副本与宝箱支持：

- **自动开箱接入 `EBoxType` 3–6**：`BOX_TYPE_NAMES`、`scanBoxSnapshot143()`、`scanBoxSnapshot()` 与 `scanCurrentBoxSnapshot()` 均已扩展支持 `3=丰饶宝箱`、`4=镀金宝箱`、`5=闪耀裂隙宝箱`、`6=璀璨裂隙宝箱`，`callStageBoxAutoOpen()` 优先清理副本/裂隙宝箱避免触及 20 箱上限；开箱产物经 `SteamInventoryAdapter.oxy()` delta（含裂隙不可交易装备）写入掉落统计。
- **1.4.3 关卡入口桥接**：`resolveAutoBossStageBridge()` 优先识别 1.4.3 嵌套类 `zt.zn`：
  - 普通/污染 Boss（`StageType 1/3`）：`zt.zn.nde(int)`（`0x9993E0`）、`zt.zn.nds(StageCache)`（`0x99AD50`）、`zt.zn.ndt(StageCache)`（`0x99AEB0`）、`zt.zn.ndu(StageCache, Action<bool>)`（`0x99B130`），成功回调使用 `StageNode.<>c.jst(bool)`（`<>9__22_3`）。
  - 丰饶（材料副本，`StageType 6`）与镀金（金币副本，`StageType 7`）：通过 `zt.zn.mza(int stageKey, EToastType)`（`0x98D910`）进入；读取 `CommonSaveData.maxCompletedStage` 与 `materialDungeonClearedTier` / `goldDungeonClearedTier` 自动判定当前可进的最高阶段（`min(3, cleared + 1)`），支持地图页独立配置「最高可进 / 1–3 阶段」。
  - 闪耀裂隙（`StageType 5`）与璀璨裂隙（`StageType 8`）：通过 `zt.zn.myk()` / `zt.zn.myl()` 读取当前地图可进的最高等级裂隙关卡号，由 `StageManager.koj()`（`0x8B7790`）与 `StageManager.kok()`（`0x8B78A0`）原生入口进图。
- **合并计数与保护**：可交易与不可交易灵魂石合并计数（`190xxx+195xxx`、`1912xx+1952xx`、`1913xx+1953xx`）；空灵魂石与灵魂石碎片仅作为制作材料不触发进图，且继续受腐蚀「跳过灵魂石」保护（前缀 `19` 统一保护）。
- **实时污染度直读修复**：`readLivePollution143()` 直接通过 1.4.3 嵌套类 `zt.Plaguelands.bwue`（`zt.PlaguelandsController`）调用 `mfp(qt.isn())`（按服务器实时时间计算当前污染度，回退 `zt.yf.mgh()` 解密 `ObscuredLong`），不再等待首次服务器初始化/腐蚀回包，彻底解决「污染度读取失败」问题。
- **只读实机验证**：在运行的 `TaskBarHero` 进程上无 Hook 只读验证全部 1.4.3 入口方法、原生回调委托、`CommonSaveData` 通关阶段（`maxCompletedStage=4310`，折磨 3 阶段自动解析为 `401143`/`402143`）、7 类宝箱快照、合并门票计数与实时污染度直读均正常。

## compat10 自动腐蚀链路与产物命名优化（v1.4.3.12，2026-12-29）

构建标签 `20261229-build143-compat10`，产物统一命名为 `dist/TBH助手-{VERSION}.exe`（`dist/TBH助手-1.4.3.12.exe`，不再附带 `-HeroUI` 后缀）：

- **修复保护圣物失效 Bug**：`corrosionProtectedItemKey()` 原使用 `id.substring(0, 2) === '7'`（2 位前缀永远不等于 `'7'`），导致 `7xxxxx` 圣物未被保护，现改为 `/^7[0-9]/.test(id)`，与 `corrosionCategoryForRow()` 一致。
- **修复规则变更冷却延迟**：`startLoop()` 在自动腐蚀处于开启状态时重置 `g_corrosionNextCheckAt = 0`，修改类别规则、最高品级、仓库参与开关或阈值后立即生效，不再等待原间隔计时器。
- **修复跳过无提示问题**：新增 `describeCorrosionNoCandidates()`，当已达触发条件但无可腐蚀候选时，通过 `本轮腐蚀跳过：...`（命中控制器可见日志白名单 `本轮腐蚀`）节流写入运行日志，明确区分未启用类别、仓库物品未参与、圣物保护冲突、价格缓存缺失与品级上限/保护清单过滤；前端自动腐蚀页与总览页同步增加醒目提示。
- **修复堆叠材料部分腐蚀与污染增量回传**：`processCorrosionBatch()` 仅按允许来源（仅背包或含仓库/材料仓库）计算提交数量，同时保留 `totalQuantity` 作为腐蚀前总数量；`finishCorrosionBatch()` 仅对完全移除的 UID 调用 `localSaveDropItems()`，并修复 `response.pollutionGain` 被 `pending.pollutionGain`（`null`）覆盖的问题。

## compat11 合成品级联动修复与 1.4.3 DLC 自适应存仓（v1.4.3.13，2026-12-29）

构建标签 `20261229-build143-compat11`，产物 `dist/TBH助手-1.4.3.13.exe`：

- **修复合成品级下拉选择失效**：`webui/host.py` `_synthesis_grade_options()` 原直接返回 `GRADE_VALUE_TO_LABEL`（`普通及以下..神圣及以下`），当自动腐蚀开启时控制器 `sync_synthesis_grade_options()` 会把变量值切为 `罕见～神圣` 等区间文案，导致前端 Select `selectedKey` 失配、选择后回弹空白。现优先调用控制器 `synthesis_grade_options(auto_corrosion, corrosion_max_grade)`（回退读取 `synthesis_grade_boxes` 中 `(var, widget)` 元组的 `widget.cget("values")`），并在 `synthesis.category.set` 中兼容按品级值归一化映射。
- **1.4.3 自动存仓链路重映射**：`AUTO_DEPOSIT_BRIDGE_CURRENT` 由旧版 `sj.iti @0x9181e0` 更新为 1.4.3 `tc.kcy @0x8a9ce0`，新增只读预校验 `tc.kcz(MoveRequest) -> ValidationResult @0x8a9fc0`，`resolveMoveResultCallback()` 兼容 1.4.3 `tc.<>c`（动态定位 `Action<MoveResult>` 静态字段与 `ret` 空回调 `kcg @0x70be20`）。
- **材料仓库 DLC 自适应**：通过 `zt.xy.mbw() @0x978db0`（内部检查 `DLCManager.ium(5413620)`）判定账号是否拥有材料仓库 DLC，结合 `zt.xy.mcb(itemKey) @0x979530` 与 `tc.kcz` 预校验，仅在拥有 DLC 且该物品归属材料仓库时以 `ESlotType.MATERIALSTASH (6)`、`TargetIndex = itemKey` 存入材料仓库并按「材料仓库」数量确认；无 DLC 或非材料仓库物品自动回退至普通仓库。
- **扩展仓库页 DLC 自适应**：`readPlacedUidsBackpackStash()` 读取 `StashSaveData.IsUnLock` 统计真实已解锁容量 `stashCapacity` 与已解锁页数 `stashUnlockedPages`（取代硬编码 7 页 / 343 格）；`firstEmptyStashIndex` 仅从已解锁空位选取并经 `tc.kcz` 校验；`corrosionThresholdStateFor()`、`corrosionThresholdAllows()` 与 `fridaInventoryRowsSnapshot()` 同步改用 `effectiveStashCapacity()`，确保未购买扩展仓库页 DLC 的玩家仓库占用百分比与腐蚀触发准确无误。
- **1.4.3 魔方合成异常隔离**：1.4.3 重构了 `UI_Cube` 自动填充与魔方入口，`startLoop()` 捕获旧合成桥接异常并优雅跳过，防止误开自动合成时中断开箱/腐蚀/存仓/门票主循环。

## compat12 自动开箱防停滞、存仓协同与日志降噪（v1.4.3.14，2026-12-30）

构建标签 `20261230-build143-compat12`，产物 `dist/TBH助手-1.4.3.14.exe`：

- **修复自动开箱中途停滞**：
  - `findObjectsOfType(k, includeInactive)` 支持 Unity 两参 `FindObjectsOfType(Type, bool includeInactive)`；`findStageBoxInstances()` 优先使用激活 `StageBox`，在窗口隐藏或宝箱面板收起（`activeInHierarchy=false`）时自动回退读取非激活 `StageBox` 实例并按 `contentType`（普通/首领 vs 副本/裂隙）优先排序（已验证 `StageBox.ykj()` 为纯 `UniTask` 状态机，无需 GameObject 激活即可安全执行）。
  - `runAutoBoxOpen()` 仅在 `g_boxDetectedAt <= 0` 时记录首次检出时间，不再因刷图期间持续掉落新宝箱导致等待计时器被反复清零而饿死；移除常规 `g_depositQueued` 对开箱的阻塞；背包空间已满暂停开箱时按 5 分钟节流输出可见日志 `开箱失败：背包空间已满，已暂停自动开箱...`。
- **修复自动存仓抢跑腐蚀与间隔失效**：
  - `autoDepositCandidate()` 在自动腐蚀开启时自动避让命中 `corrosionCandidate(row)` 的物品，确保待腐蚀物品留在背包先被腐蚀；仅在满包紧急抢救路径中按「非腐蚀优先、腐蚀兜底」排序。
  - `runAutoDepositPass()` 在腐蚀任务活跃/排队或开箱结算期间让路；批次启动时对候选 UID 建快照（`g_depositBatchUidSet`），本批搬完即进入完整冷却周期，不再被新掉落物品无限续跑。
  - `startLoop()` 在 `autoDeposit` 持续开启期间修改配置（如调整间隔分钟数）时保留 `g_lastDepositAt`，不再归零触发立即清包；同时不再因无关配置变更推迟 `g_lastBoxPumpAt`。
- **修复自动存仓被「一键开启」自动打开**：
  - `ui_replacement.py` `start_automation()` 首次默认配置不再强制开启 `auto_deposit_unsynthable_var`；`save_ui_config_with_feature_rules()` 在任一自动化开关处于开启状态时同步刷新 `lastAutomationSettings`，手动关闭自动存仓后点击「一键开启」不会再将其恢复打开。
- **消除自动腐蚀正常空闲刷屏**：
  - `describeCorrosionNoCandidates()` 区分真实配置阻断（`actionable=true`：未启用类别、圣物保护冲突、仅背包但仓库可腐蚀、报价缓存缺失）与正常空闲（`no-matching-items`）；后者不再写入运行日志，前者按 15 分钟节流且不再于每次腐蚀完成后清空节流键。
- **界面文案澄清**：在「自动开箱与合成」页补充 1.4.3 游戏内置魔方自动合成说明；在「仓库 → 自动存仓」页明确说明间隔执行、自动腐蚀优先与 DLC 仓库自适应规则。
- **1.4.3 等级 × 品级矩阵选品（腐蚀 & 合成）与双向同步**：
  - 新增 `lookupItemMeta143(itemKey)`（经 `caq` 单例的 `badi` / `babw` / `back` 读取真实 `ItemInfoData.Level`、`GearInfoData.UniqueModKey` 与 `MaterialInfoData.EMaterialType` 并按 `itemKey` 缓存），补齐 1.4.3 `readRuntimeItemCache143()` 中的物品等级、独特装备标识与材料类型。
  - `corrosionCandidate()` 与 `runAutoCorrosionPass()` 支持 `corrosionMatrix`（装备/饰品 11 等级段、材料 4 组、圣物 2 组 × 10 档品级 + `excludeUniqueGear`），排序改为「低品级、高等级优先」；并保留旧版 `corrosionCategoryRules` 自动迁移与全部保护清单/价格保护。
  - 新增 RPC `readcubefillfilters()`（经 `zt.Cube.ldt()` 读取游戏内 `CubeFillFilterSaveData`）与 `synccubefillfilters(payload)`（克隆并经 `zt.Cube.lcm()` 写回游戏魔方自动填充设置）；前端新增 `FilterMatrixCard` 组件接入自动腐蚀页与独立自动合成页，总览四张任务卡片支持点击跳转对应二级页面。
- **1.4.3 无 UI 全自动脱手合成与权威开箱计数**：
  - 接入 `zt.Cube.lcw(EItemSynthesisType)`（原生矩阵配组）+ `zt.Cube.leb(sret, sets, 0)`（`RunAutoSynthesisSkipAsync` 无动画批量服务器事务 `SteamInventoryAdapter.owu`）+ `zt.Cube.lec` 被动结算挂钩，在 1.4.3 上实现全程后台脱手自动合成（支持合成忽略清单过滤），严格按「腐蚀 → 合成 → 存仓」优先级执行。
  - `scanBoxSnapshot143()` 改用游戏原生权威计数器 `xl.luc(EBoxType, EContentType)`，修复 `bbq.ohu()` 残留空首领宝箱阻塞开箱、`box-detected` 漏置 `g_boxSweepActive=true` 导致误睡 60s 与启动首扫延迟；补齐 `currentPlacementSources()` 对 `materialStashSaveDatas` 与 `itemKey` 堆叠合并的存仓确认。
