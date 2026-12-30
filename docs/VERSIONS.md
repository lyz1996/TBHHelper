# 版本维护台账

本仓库自 **v1.4.3.8** 起由 **yumizhou** 独立维护版本号，不再沿用上游 `buguniaoOVO/TBHHelper` 的 `v1.3.85` 及 `v1.4.3-compat` 兼容标签。

## 版本号规则

- 格式：`v1.4.3.N`，其中 `1.4.3` 表示所适配的游戏版本，第四位 `N` 为本仓库维护序号，每次发布实质更新递增 1。
- 同步位置（发布时必须全部一致）：
  1. 控制器 `APP_VERSION` 与 PE 的 FileVersion / ProductVersion；当前 HeroUI 版本的本地构建脚本是 `.workbuddy/tools/build_hero_ui_release.py`（`VERSION` 同时写入三处）。历史构建器 `maintenance/direct-connect/build_feature_update.py` 的 `BUILD_VERSION` 仅用于旧打包链；
  2. Git tag `v1.4.3.N` 与 GitHub Release / Gitee 发行版的标签；
  3. `README.md`、`docs/QUICKSTART.md` 中的当前版本与下载链接；
  4. `maintenance/direct-connect/auto_synthesis_frida.js` 的 `SCRIPT_BUILD_TAG`（格式 `YYYYMMDD-build143-compatN`，仅在 Frida 脚本变更时递增，用于核对 EXE 内嵌脚本）；
  5. `docs/VERSIONS.md` 本表新增一行；
  6. `webui/package.json` 的版本号与 `webui/README.md` 的说明。
- 仓库路径统一：GitHub `https://github.com/lyz1996/TBHHelper` ↔ Gitee `https://gitee.com/Lyz515524127/tbhhelper`（展示名统一为 `TBHHelper`）。
- 自动更新检测读取 `https://github.com/lyz1996/TBHHelper/releases.atom`，只识别 `v?[0-9]+(.[0-9]+){1,3}` 形式的标签，因此两边 Git tag 必须保持一致且为纯数字点分（如 `v1.4.4.1`，游戏大版本更新时递增前三位并重置第四位为 `.1`），不能带 `-compat` 等后缀。
- 产物命名规范：本地与 Gitee 发行版附件使用 `TBH助手-<版本>.exe`；GitHub Release 附件 `name` 使用纯英文 `TBHHelper-<版本>.exe`（避免 GitHub 自动将中文替换为点号导致 `TBH.-<版本>.exe`）、显示 `label` 为 `TBH助手-<版本>.exe`，两边文件字节与 SHA-256 严格一致。
- 上游 `v1.3.85`、历史 `docs/RELEASE-v1.3.xx.md` 与旧标签 `v1.4.3-compat` 保留为历史记录，不参与版本比较。

## 版本历史

| 版本 | 日期 | 对应构建标签 | 主要内容 |
| --- | --- | --- | --- |
| v1.4.4.1 | 2026-12-30 | `20261230-build144-compat1`（全量适配游戏 Ver 1.4.4 + 圣物防误合 4 层防线 + 存仓最低品级默认传奇及以上 + 无 DLC 仓库页权威校验 + 宝箱计数防虚高 + GPU 降耗 + 地图秒级间隔/连战开关 + 进 Boss 野指针修复） | **全量适配游戏 Ver 1.4.4 并合并全部热修复与体验升级（强烈建议所有用户立刻升级）**：① **Ver 1.4.4 全量适配**：更新模块校验大小（`121319424`）及全部核心接口 RVA（`StageBox.ykh/ykj`、`SteamInventoryAdapter.oxy/otc/owt/oxe`、`tc.kcy/kcz`、`CorrosionFunction*`、`InventoryExchangeResult`、`InventoryInitResult`），同步上调资源圣所/镀金宝箱上限 `20 → 99`，全面兼容不可交易灵魂石入材料仓后的合并计数；② **4 层防线彻底修复未勾选品类（圣物/圣物箱）被误合**：旧分支严格白名单禁圣物、矩阵按 `synthesisType` 交叉核验并区分圣物/圣物箱行号、配方阶段二次复核、旧配置加载时自动固化矩阵（圣物 `[0, 0]`），并默认关闭「仓库物品参与合成」开关（关闭时 0 仓库物品进入候选）；③ **重构腐蚀/合成/存仓闭环**：自动存仓统一避让待合成背包物品，新增 **「装备/饰品最低存仓品级」** 下拉选项（默认 **传奇及以上**），低品级装备不再塞满仓库；④ **修复无扩展仓库 DLC 存进仓库 5**：接入 `zt.Stash.ngx()` / `zt.Stash.ngw()` 与 `StashSaveData.IsUnLock` 取交集，严格锁定真实已解锁页；⑤ **修复开 1 个宝箱统计成十几个**：权威计数模式（`zt.xl.luc`）下剔除陈旧 `bbq.ohu()` UID 残留放大，严格以真实差值为准且封顶；⑥ **大幅降低 WebView2 GPU 占用**：移除 60fps 无限漂移 `blur(90px)` 光球动画与嵌套全屏 `backdrop-filter`，隐藏/托盘自动暂停轮询并做状态签名去重绘；⑦ **地图与门票升级秒级间隔 + 连战开关 + 修复进 Boss 非法内存访问**：「检查门票间隔」与「地图检测间隔」单位改为 **秒（最低 6 秒）**；新增 **「开启连战（自动重试）」** 开关同步控制游戏内 Boss（`zt.yy.mvt`）与资源圣所（`StageManager.kpe`）自动重试；修复 `nativeAutoBossEntryCallback` 误传临时缓冲给 `il2cpp_field_static_set_value` 导致多次进 Boss 报 `accessing 0x0 / 0x4c0000004b` 的野指针 Bug（新增 `il2cpp_gchandle_new` 保活与自动自愈校验）；产物 `dist/TBH助手-1.4.4.1.exe` |
| v1.4.3.14 | 2026-12-30 | `20261230-build143-compat14`（1.4.3 无 UI 直连后台自动合成 + 腐蚀/合成二维矩阵选品 + 仓库参与开关与日志清理 + 开箱权威计数与存仓协同修复） | **打通 1.4.3 后台无 UI 直连自动合成，升级矩阵选品并彻底修复 5 项实测异常**：① **打通 1.4.3 全程无 UI 直连后台自动合成**：直接读取游戏原生配方表 `caq.ceea`（605 条全类别合成配方），按合成矩阵自动选出最优 9 件并直连服务器接口 `SteamInventoryAdapter.owt` 提交；回包后调用原生 `SteamInventoryAdapter.oxe` 将产出高品级装备自动入包，同时清理已消耗原料的本地存档记录（无红叉幽灵），全程无需打开魔方窗口，严格按 **自动开箱（独立周期）→ ① 自动腐蚀 → ② 自动合成 → ③ 自动存仓** 优先级协同运行；新增 **「仓库物品参与合成」开关（默认关闭）** 保护玩家仓库珍藏；② **自动腐蚀 & 自动合成双端升级二维矩阵选品**：1:1 对齐游戏 1.4.3「自动填充设置」（装备/饰品/材料/圣物四标签 × 等级段 × 10 档品级 + 排除独特装备 `GearInfoData.UniqueModKey` + 低品级高等级优先 + 整行/整列一键切换 + 双向「从游戏导入 / 同步到游戏」），修复勾选闪烁并无损迁移旧配置；③ **彻底修复自动开箱中途停滞**：改用游戏权威计数器 `xl.luc(boxType, contentType)`（消除 `bbq.ohu()` 残留空首领宝箱死磕），支持非激活 `StageBox` 实例、首次启动立刻扫描、检出即置 `g_boxSweepActive=true`、消除 16 秒配置失配重启循环并补充满包日志提示；④ **修复自动存仓协同与材料仓确认**：主动避让待腐蚀与待合成物品、按批次快照严格遵守存仓间隔、移除首次默认强开并同步 `lastAutomationSettings`、补齐 `materialStashSaveDatas` 与按 `itemKey` 堆叠确认；⑤ 消除自动腐蚀正常空闲时的每 2 分钟刷屏日志；⑥ 总览页四张任务卡片支持点击跳转对应二级页面，拆分「自动开箱」与「自动合成」为独立侧边栏二级页面，并在运行日志页新增 **「清理记录」** 按钮与 **「自动合成」** 筛选标签；产物 `dist/TBH助手-1.4.3.14.exe` |
| v1.4.3.13 | 2026-12-29 | `20261229-build143-compat11`（合成品级选择修复 + 1.4.3 自动存仓与 DLC 仓库自适应） | **修复合成品级选择失效 + 1.4.3 自动存仓重映射与 DLC 仓库自适应**：修复开启自动腐蚀时 `webui/host.py` `_synthesis_grade_options()` 返回静态 `...及以下` 选项而非控制器联动区间选项（如 `罕见～神圣`）导致「最高合成品级」下拉选不中/失效的问题；重映射 1.4.3 自动存仓链路（`tc.kcy` + `tc.kcz` 预校验 + `tc.<>c` 回调）；通过 `zt.xy.mbw()`（检测材料仓库 DLC 5413620）与 `zt.xy.mcb(itemKey)` 识别材料仓库 DLC，已拥有时自动优先将可入库材料存入材料仓库（`ESlotType.MATERIALSTASH=6`，`TargetIndex=itemKey`），无 DLC 或非材料仓库物品自动回退至普通仓库；按 `StashSaveData.IsUnLock` 真实统计已解锁仓库容量与页数（不再硬编码 7 页 / 343 格），未购扩展仓库页 DLC 的玩家可准确计算仓库占用触发腐蚀，且存仓不会尝试写入未解锁页；同步隔离 1.4.3 魔方合成旧入口异常防止影响开箱/腐蚀/存仓；产物 `dist/TBH助手-1.4.3.13.exe` |
| v1.4.3.12 | 2026-12-29 | `20261229-build143-compat10`（自动腐蚀全链路优化与保护修复） | **自动腐蚀诊断与执行优化 + 简化产物命名**：修复 `g_corrosionProtectRelics` 前缀长度错误（`prefix === '7'` 恒为 false → `/^7[0-9]/`）导致保护圣物失效的问题；修复 `finishCorrosionBatch` 中 `pollutionGain` 被覆盖为 `null` 的问题；修复堆叠材料跨背包/材料仓库在「仅背包」模式下按总堆叠数提交及部分消耗误清本地记录的问题；配置变更时立即重置腐蚀检测节流，开启类别/仓库选项后无需等待上一轮冷却；达到触发条件但未启用任何类别、仅背包无候选（仓库存在可腐蚀物品）、保护圣物冲突或价格缓存未命中时，在自动腐蚀页与总览页醒目提示，并在运行日志输出节流后的明确跳过原因（`本轮腐蚀跳过：...`）；构建产物命名统一简化为 `dist/TBH助手-1.4.3.12.exe`（移除 `-HeroUI` 后缀） |
| v1.4.3.11 | 2026-12-29 | `20261229-build143-compat9`（新增保护圣物、新版地图/门票与副本宝箱自动开箱） | **可见客户端重构为 React 19 + HeroUI v3 深色玻璃控制台 + 1.4.3 新版门票/副本宝箱自动化**：新增 `webui/`（Vite + Tailwind 4 + Recharts + Lucide）与 `webui/host.py` 进程内桥接；原 Tk 窗口隐藏并作为控制层，原自动开箱/腐蚀/存仓/统计逻辑不改；新增本地 127.0.0.1 随机端口 + 一次性 token、状态轮询、动作队列、WebView2 无边框外壳（内置 `TBHWebShell.exe`，顶栏集成拖动/最小化/最大化/关闭；WebView2 不可用时回退 Edge `--app`）、托盘、`messagebox` 代理转 toast；移除侧栏「本地管理员」身份卡与总览问候语；**移除掉落预览（观星）** 的导航、页面与恢复项并在启动时强制关闭；界面改为铺满窗口、提示居中、TBH 像素助手图标与玩家化连接文案；腐蚀保护清单新增保护圣物；隐藏南瓜灯峡谷/杰克入场券入口（后端逻辑保留）；**新增 1.4.3 丰饶/镀金/闪耀裂隙/璀璨裂隙入口与门票自动化**（`zt.zn.nds/ndt/ndu/mza/myk/myl`、`StageManager.koj/kok`、可交易与不可交易灵魂石合并计数、丰饶/镀金阶段选择默认最高可进、保留普通/污染 Boss 自动挑战）并将 `EBoxType` 3–6 副本宝箱接入自动开箱与掉落统计；构建产物 `dist/TBH助手-1.4.3.11-HeroUI.exe`（本地迭代版本，随 v1.4.3.12 一并发布） |
| v1.4.3.10 | 2026-12-28 | `20261228-build143-compat8` | 界面样式重构为 **HeroUI 浅色主题（HeroUI Blue / Zinc）**：zinc-100 画布 + 白卡 + 1px `#E4E4E7` hairline + 10px 圆角（路线 C：四角 1:1 贴图 + 1px 直边条，启动 7s、30 卡 0.9s；路线 A 遮罩双线、路线 B 9-slice 启动 64s 均实测淘汰）；主按钮实心蓝 `#006FEE`（hover `#005BC4` / pressed `#004493`），描边/Utility 按钮 `relief=solid` + 蓝 hover 边 + 蓝 focus 环，`style.map` 改 first-match（修复 pressed 从未显示），Ghost/GhostDanger/Sponsor 焦点统一，`TCheckbutton` 焦点淡蓝底+蓝字；KPI `#18181B`；导航 `#E6F1FE` 底 + 3px 蓝条；开关蓝轨道；表格/日志/统计 tab 蓝下划线；「重置数据」danger-soft；10 档品质色按白底/选中蓝底重校；仅改 `ui_replacement.py` 样式层与 `reset_hook_entry_src.py` 4 个颜色（重注入），事件/逻辑未动；`APP_VERSION`=PE=tag=`1.4.3.10` |
| v1.4.3.9 | 2026-12-28 | `20261228-build143-compat8` | 界面样式重构「白底黑金 · Obsidian & Amber」：灰画布+白卡片+hairline 分层、墨黑主按钮+金边、金刻线与金 KPI、Ghost/GhostDanger 顶栏按钮分级、金轨道开关、token 化全部硬编码色、选中行 `#EADFCB` / 导航选中底 `#F1E6D3`、状态 tag 去背景、重置按钮配色同步；仅改 `ui_replacement.py` 样式层，事件/逻辑未动；`APP_VERSION`=PE=tag=`1.4.3.9` |
| v1.4.3.8 | 2026-12-28 | `20261228-build143-compat8` | compat1~7 全部适配（版本守卫、服务器腐蚀链路、原生开箱、统计/掉落明细、活动记录、启动摘要、无效物品清理），新增：`zt.zn` 嵌套类关卡桥接修复掉落记录/账号页地图名；wiki 数据接口重建 1.4.3 物品名称表（7567 条，新增 457）并迁移历史记录名称/品级；统计页「重置数据」按钮；作者署名更换为 yumizhou、支持页改为 `https://ifdian.net/a/yumizhou`、更新源改到本仓库 Release |

## 维护者

- 维护：yumizhou · GitHub [lyz1996](https://github.com/lyz1996) · Gitee [Lyz515524127](https://gitee.com/Lyz515524127)
- 支持页：https://ifdian.net/a/yumizhou
- 原项目：由阿丸AWan 维护的 [buguniaoOVO/TBHHelper](https://github.com/buguniaoOVO/TBHHelper) v1.3.85，LICENSE / NOTICE 中的原版权声明完整保留。
