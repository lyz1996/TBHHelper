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

只改 `ui_replacement.py` 的 `_configure_theme` / `_build_ui` 视觉层，以及包装入口 `reset_hook_entry_src.py` 中「重置数据」按钮的 4 个颜色（需重跑 `build_wrapper_entry.py` 重新注入）；**未改任何事件绑定、变量、控件树、响应式重排或字体字号**；顶层仍只有 `main` / `_configure_theme` / `_build_ui` 三个函数。颜色 token、组件规则与维护约束见 `docs/UI-STYLE.md`。

- **配色体系**：画布 zinc-100 `#F4F4F5` + 白卡片/侧栏/顶栏 `#FFFFFF` + 1px `#E4E4E7` hairline；HeroUI 蓝主色 `#006FEE`（hover `#005BC4` / pressed `#004493` / soft `#E6F1FE` / 小字蓝 `#005BC4` / deep `#004493`）；文字 `#18181B / #52525B / #6B6B75`（白、画布、选中蓝三底 ≥4.5:1，文本弱色由 `#71717A` 加深至 `#6B6B75` 解决选中行对比度）；状态四件套 success `#0E793C/#E8FAF0`、warning `#8A4B08/#FEF3D6`、danger `#C20E4D/#FEE7EF`；旧键（`ink*`/`accent*`/`cool*` 等）全部保留并映射到 primary 族。
- **按钮与焦点**：`Accent`=实心蓝；`TButton`/`Utility`=白底描边（`relief='solid'`，hover 边 `#BFDBFE`，focus 蓝环）；`Ghost`/`GhostDanger`/`Sponsor` 焦点统一 2px 蓝环；`Danger` pressed 边 Deep 红；`style.map` 改 first-match 顺序 `disabled → focus → pressed → active`（修复 clam 旧 bug：pressed 从未显示）；`TCheckbutton` 焦点 = `primary_soft` 底 + `primary_text` 字双信号，行高不变。
- **圆角卡片（路线 C）**：`_configure_theme` 用 PIL（无 ImageDraw，SDF 逐像素 + 4× 超采样 BOX 缩回）生成 4 张 12×12 角贴图（radius 10、1px 边、弧内 alpha=0 不遮正文、角外烘画布色），`card()` 用 4 角 `tk.Label` + 4 条 1px `tk.Frame` 直边全部 `place()`、`takefocus=0`；`box` 为 `tk.Frame(highlightthickness=0)`，`inside` padding 原值 +1 保外框几何不变；`radius=0` 或缺贴图回退旧直角 `tk.Frame(highlight)` 路径。**路线 A（四角遮罩 Canvas）实测双线（`box` highlight 环被子窗口裁剪盖不住）；路线 B（ttk 9-slice 图片元素）实测启动 6s→64s、30 卡 `root.update()` 4.9s vs 路线 C 0.9s，均淘汰**。
- **其它**：KPI `CardValue` 改 `#18181B`；仓库页「查询报价」`Accent→Utility`（每屏实心蓝 ≤2）；导航选中 `#E6F1FE` 底 + 3px `#006FEE` 条 + `#004493` 粗体（两处逐字一致）；开关 `switch_specs` 换蓝轨道 `#006FEE` / 关 `#D4D4D8`；三套 Treeview 表头 `#F4F4F5`/`#52525B`、选中 `#E6F1FE`（`foreground=[]` 保留）；仓库 Canvas 卡选中 `#E6F1FE` + 2px 蓝描边、hover 只改 fill 不动 outline、混色基准取 `panel` token；统计 tab 四行语义（未选中画布色 / 选中下 2 行主色）；腐蚀/状态 tag 用 soft 底深字；日志等宽 9pt 底 `#F4F4F5`；重置按钮 danger-soft（`#FEE7EF/#C20E4D/#FBD9E5`）。
- **质量与验证**：颜色对比度按 WCAG 三底契约实测（最差 `text_weak` 选中蓝 4.61、品质色天界 4.69，传奇调深为 `#B23A0A`）；clam 实测结论（`relief='flat'` 不画边框、不设 `focuscolor` 默认黑环、map first-match）已固化；实机 1516×989 巡检 10 页 + 圆角 400% 放大（`corner-400pct.png`）无锯齿/无双线/直边接缝无缝；启动 7s。构建链同 v1.4.3.9（`BUILD_VERSION='1.4.3.10'`），产物 `TBH助手-143-fix19.exe`（103,826,118 B，PE FileVersion/ProductVersion=1.4.3.10）。
