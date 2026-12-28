# TBH助手 · 1.4.3 兼容版（二次开发）

> **二次开发声明**
> 本仓库由 [yumizhou](https://gitee.com/Lyz515524127)（GitHub：[lyz1996](https://github.com/lyz1996)）基于 [buguniaoOVO/TBHHelper](https://github.com/buguniaoOVO/TBHHelper) 的 **v1.3.85 源码快照**二次开发，**非官方发布**，与原维护者「阿丸AWan」及 TaskBarHero 游戏开发者无关联，现由 yumizhou 独立维护。原项目 `LICENSE`（MIT，Copyright (c) 2026 Awan）与 `NOTICE.md` 完整保留；本次新增的 1.4.3 适配代码沿用 MIT，既有代码、游戏道具图像与第三方组件的权利仍归各自权利人。
> 本分支的唯一目标：修复游戏更新至 **Ver 1.4.3** 后原助手出现的「当前游戏版本未校验」失效问题，优先保证 **自动开箱 → 腐蚀 → 统计** 三项能力。

## 本次更新点（相对上游 v1.3.85）

| 模块 | 上游 v1.3.85 | 本仓库 1.4.3 适配 |
| --- | --- | --- |
| 版本守卫 | `GAME_ASSEMBLY_VERIFIED_SIZE = 114753536`，`requireCurrentGameBuild()` 直接拒绝 1.4.3 | 改为 `120963072`，锚点换成 `StageBox.ykh @0xD0D820` 与 `SteamInventoryAdapter.oxy @0xA3D5E0` |
| 腐蚀（核心） | `Cube` 魔方槽位 / 配方 + `Plaguelands` 静态字段 | 改为服务器函数链路：`SteamInventoryAdapter.otc @0xA32010` → `CorrosionFunctionRequest.Initialize @0x9F3E00` → `CorrosionFunctionResult.Initialize @0x9F40F0` |
| 腐蚀候选 | 读取本地存档 | 只取 `SteamInventoryAdapter.oxy()` 服务器实时库存，排除会被 `corrosion validation failed` 拒绝的「幽灵物品」 |
| 自动开箱 | `StageBox` 右键 `InputButton` 分支 | 直接调用原生开箱协程 `StageBox.ykj @0xD0DBE0`；宝箱队列改由 `SteamInventoryAdapter.bxxl` → `bbq.ohu()` 按 `EBoxType` 分组读取 |
| 统计 / 库存 | `LocalInventoryManager` 运行时缓存 | `SteamInventoryAdapter.oxy() @0xA3D5E0` 返回 `List<InventoryItemData>` 作为缓存来源；`ObscuredString` 用 `cryptoKey`/`hiddenChars` XOR 解密 |
| 污染度 | `Plaguelands` / `PlaguelandsController` 静态字段 | 从服务器初始化回包与腐蚀回包缓存读取（`g_corrosionPollution143`） |
| 开箱确认 / 调度 | 按 `EBoxType` 桶数量变化确认消耗，`boxInventoryMutationActive()` 会阻止腐蚀入队 | 1.4.3 宝箱队列异步刷新：整体数量下降即确认；超时按原生入口调用乐观确认并立即释放 `g_boxOpenInFlight`，腐蚀不再被开箱状态饿死 |
| 掉落明细 | `PlayerSaveData` 本地存档采样 | 改用 `SteamInventoryAdapter.oxy()` 库存快照 delta 作为产物来源，恢复掉落记录与品质汇总写入 |
| 桌面助手 EXE | 内嵌 2026-10-27 旧脚本 | 用 `maintenance/direct-connect/rebuild_exe.py` / `.workbuddy/tools/rebuild_exe2.py` 替换内嵌明文脚本与控制器（保持 PyInstaller TOC 结构），构建标签 `20261228-build143-compat8` |
| 活动记录显示（compat4 修复） | 控制器 `customer_log_text()` 白名单只放行 自动合成 / 自动开箱 / 自动存仓 / 交易船 / 战斗参数 / Steam出售 / 记录 / 自动周期，`[自动腐蚀]` 日志被静默丢弃 | 控制器白名单把未使用的「自动周期」槽位替换为「自动腐蚀」（关键词 腐蚀完成 / 腐蚀失败 / 腐蚀成功 / 本轮腐蚀），活动记录可显示腐蚀结算（含污染值前后与消耗物品明细） |
| 启动摘要 / 污染度（compat5 修复） | 启动日志按旧字段 `corrosionMaxGrade` 打印「普通及以下」，与设置页分门别类（装备/首饰/材料/圣物各自品级上限）不一致；冷启动首轮污染度显示 `None` | `corrosionRuleSummary()` 按 `corrosionCategoryRules` 输出真实规则（如 装备≤传奇、首饰≤稀有、材料≤稀有，仅背包，间隔 5 分钟，污染阈值 300，仓库占用≥26%）；旧「类别」改名「合成类别」；`pollutionBefore` 回退缓存，仍未知时显示「未知」 |

| 腐蚀后出现「无效物品」（compat6/7 修复） | 直调 `otc` 绕过了原生结果处理，服务器 `removed` 的 UID 仍留在本地 `itemSaveDatas` / 槽位列表，背包按本地槽位渲染服务器已移除的物品，显示红叉无效物品 | 结算成功后 `localSaveDropItems()` 同步清掉命中的 `ItemUniqueId`（背包/仓库/材料仓库槽位数量与 `itemSaveDatas` 记录，swap-with-last 压缩并回写 `_size`）；`purgeInvalidLocalSaveItems()` 对服务器库存（`oxy`）中已不存在、连续 15s 未出现的本地记录做 8s 节流兜底清理（含无槽位引用的孤儿记录）；清理结果输出 `[自动腐蚀] 本轮腐蚀已清理本地存档中 N 条失效物品记录…` |
| 地图名称为空（compat8 修复） | 1.4.3 把 `StageCache`/`StageInfoData` 移入嵌套类（命名空间为空），旧脚本按顶层类名 `xi` 取静态字段恒失败，掉落记录 `mapName` 为空显示「未知地图」、账号页显示「地图信息暂不可用」 | `findNestedManagedClass('zt','zn')` 通过 `il2cpp_class_get_nested_types` 定位嵌套类，`stageBridge143()` 识别 `zt.zn` 的 `bxdt`（`List<StageCache>`）/`bxeg`/`bxef`，`StageInfoData` 按字段类型定位（0x10），`StageKey@0x30 / STAGETYPE@0x40 / STAGEDIFFICULTY@0x44 / Act@0x48 / StageNo@0x4C / StageLevel@0x50`，灵魂石字段兼容两版（1.4.3 `SoulStoneItemKey@0x98` 为 `System.String`，`SoulStoneAmount@0xA0`） |
| 物品名称与品级（compat8 修复） | 内嵌名称表为 1.3.0 版（7110 条），缺 1.4.3 新增的 457 个物品 ID，新物品在日志/掉落记录里显示「物品编号 xxxxx」「未知品级」并被统计排除 | 从 `tbhindex.com/zh/wiki` 数据接口（`game-data`、`tbhNames`、`zh`、`gradeConstants`、`tbhVariantBaseMap`）重建名称表（7567 条，品级 10 档中文 + 槽位/类别），打包进助手；历史 `auto_synthesis_history.jsonl` / `auto_synthesis_rare_drops.jsonl` 中旧名/空品级条目按新表修正（如 `121005 蝎子毒刺`、`191004 空灵魂石 - 折磨`、`191101 灵魂石碎片`） |
| 统计页重置（compat8 新增） | 统计只能累计，无法清零 | 控制器入口包装（`reset_hook_entry_src.py` → `build_wrapper_entry.py` 替换原始 Controller `CodeType` 常量）在「数据统计」标题行右侧放置「重置数据」按钮：确认弹窗 → 清空内存统计与两个 jsonl 存档 → 刷新界面（箱数、概率、明细归零） |
| 界面样式重构（v1.4.3.10） | 白底黑金配色，与主流现代组件库观感差异大 | 改为 **HeroUI 浅色设计语言**（HeroUI Blue / Zinc）：灰画布 `#F4F4F5` + 白卡片 + 1px `#E4E4E7` hairline + **10px 圆角**（四角 1:1 贴图 + 1px 直边条，零拉伸开销），主按钮实心蓝 `#006FEE`、描边按钮蓝 hover/focus 环、顶栏 Ghost/GhostDanger 分级，KPI 大字 zinc-900，导航选中淡蓝底 `#E6F1FE` + 3px 蓝条，开关蓝轨道，selected/chips 全部 soft 底深字，10 档品质色按白底/选中蓝底重校（≥4.5:1），表格/日志/统计 tab/重置按钮配色同步；**只改样式层，事件绑定与功能逻辑未动**，详见 [界面样式说明](docs/UI-STYLE.md) |

### 运行时验证（2026-12-28 二次修复）

- 自动腐蚀：启动即提交，并按 `corrosionMinimumIntervalMs = 300000` 周期执行；连续两轮服务器回包 `success=true`（污染值 326 → 323），不再出现「已读取 1 个达到条件」却无动作。
- 统计：`auto_synthesis_history.jsonl` 恢复写入 `box` 与 `box-loot` 记录，产物明细如「材料/不朽 雷鸣石×1」「装备/稀有 次元斧×1」，统计页近 24 小时宝箱与掉落品质汇总开始累计。
- 自动开箱：仍由 `StageBox.ykj` 正常消耗宝箱，日志从「开箱失败：未确认宝箱消耗」变为「开箱完成」。
- 活动记录（compat4/5）：日志出现 `[自动腐蚀] 腐蚀完成：消耗 2 件；…；装备/罕见 次元手套×1、装备/稀有 永恒弩×1`，启动摘要显示 `自动腐蚀=开启（装备≤传奇、首饰≤稀有、材料≤稀有，仅背包，间隔5分钟，污染阈值300，仓库占用≥26%）`，与设置页一致。
- 无效物品修复（compat6/7）：腐蚀结算后活动记录出现 `[自动腐蚀] 本轮腐蚀已清理本地存档中 2 条失效物品记录，背包不再出现无效物品。`；探针核对 `slotGhostUids: []`、`ghostCount: 0`（另 72 条无槽位引用的孤儿记录由兜底清理清空），游戏背包与装备栏不再出现红叉无效物品。
- 游戏启动：设置页「一键开启宿主机游戏」开启后，顶部「启动游戏」即可从助手启动/重启宿主机游戏（此前该开关为关闭，点击会弹「请先选择宿主游戏/或沙盒」）。
- 地图名称修复（compat8）：当前关卡实测 `stageKey=201420, stageType=2, difficulty=3, act=23, stageNo=20, level=90` → 「瘟疫之地 折磨 20 层」，`getgamecontext` 返回 `stageName=瘟疫之地 折磨 20 层`，掉落记录与账号页 8 个读取点恢复正常地图名。
- 物品名称/品级（compat8）：新名称表 `total 7567, added 457, updated 11, missing_name 0`，`191004 → 空灵魂石 - 折磨/天界/MATERIAL`、`191101 → 灵魂石碎片/传奇`、`121005 → 蝎子毒刺/罕见`，未知品级不再被统计排除；历史存档迁移 `records 2638, changed 6, names 6, grades 5`。
- 统计重置（compat8）：程序内自检切到统计页并 `invoke()` 重置按钮，`reset-hook.log` 记录 `selftest invoking reset button: 重置数据` → `statistics reset: files=2 refresh=True`，两个 jsonl 清零，统计页显示 `近24小时宝箱 0`、`累计宝箱 0`、概率表全 0、右上角出现「重置数据」按钮。

新增/修改的诊断与验证脚本：`diagnose_game.py`（只读兼容检查）、`capture_corrosion_143.py`（只读腐蚀抓包）、`test_143_readonly.py` / `test_143_live.py`（只读回归 / 受控实测）、`rebuild_exe.py`（EXE 重建）。完整技术细节见 [1.4.3 适配说明](maintenance/direct-connect/README.md)。

**[下载 v1.4.3.10 版助手 EXE](https://github.com/lyz1996/TBHHelper-1.4.3-compat/releases/download/v1.4.3.10/TBHHelper-1.4.3-compat-win-x64.exe)** · [Release 说明](https://github.com/lyz1996/TBHHelper-1.4.3-compat/releases/tag/v1.4.3.10) · [支持页](https://ifdian.net/a/yumizhou) · [原项目](https://github.com/buguniaoOVO/TBHHelper) · [使用说明](docs/QUICKSTART.md)

> **版本维护**：自 `v1.4.3.8` 起采用 `v1.4.3.N` 递增版本号（每次实质更新 N+1），当前为 **v1.4.3.10**；同步 Git tag、Release、`APP_VERSION` 与 PE 版本信息；历史与递增规则见 [版本维护台账](docs/VERSIONS.md)。自动更新检测已改为本仓库的 Release 源，支持页为 https://ifdian.net/a/yumizhou。

> **代码双份发布**：[GitHub `lyz1996/TBHHelper-1.4.3-compat`](https://github.com/lyz1996/TBHHelper-1.4.3-compat) · [Gitee `Lyz515524127/tbhhelper`](https://gitee.com/Lyz515524127/tbhhelper)（[Gitee 发行版](https://gitee.com/Lyz515524127/tbhhelper/releases)）。两处内容保持同步，EXE 附件分别在各平台的发行版页面提供。

---

# 原项目说明（v1.3.85，保留原文）

TaskBarHero Windows 托管助手，维护署名 **by yumizhou**（原上游维护署名 by 阿丸AWan 保留于历史文档）。当前发布版 **v1.3.85** 使用 Frida 连接正在运行的游戏进程，支持本机与 Sandboxie 多开实例，无需向游戏目录部署插件。

> **兼容性状态（2026-12-28 已完成 1.4.3 重新适配）**：游戏 **Ver 1.4.3** 的 `GameAssembly.dll` 内存大小为 120963072（旧版校验值 114753536）。仓库 v1.3.85 与上游 v1.4.3 发布包内嵌的都是 2026-10-27 的旧 Frida 脚本，会在 `requireCurrentGameBuild()` 处以“当前游戏版本未校验”拒绝连接。本仓库 `maintenance/direct-connect/auto_synthesis_frida.js` 已按 1.4.3 重新映射（`20261228-build143-compat8`），并已重建桌面助手 EXE。详见 [1.4.3 适配说明](maintenance/direct-connect/README.md)。只读兼容性检查仍可用 `maintenance/direct-connect/diagnose_game.py`。

**[下载 v1.3.85 Windows x64 ZIP](https://github.com/buguniaoOVO/TBHHelper/releases/download/v1.3.85/TBHHelper-v1.3.85-win-x64.zip)** · [更新公告](https://github.com/buguniaoOVO/TBHHelper/releases/tag/v1.3.85) · [使用说明](docs/QUICKSTART.md) · [介绍帖](docs/forum-post.md) · [问题反馈](https://github.com/buguniaoOVO/TBHHelper/issues)

![账号与进程控制](docs/images/02-accounts-redacted.png)

## 本次账号页状态展示

账号卡片按进程显示地图、交易船槽位总数、占用数量及逐槽冷却状态。余时可读时显示倒计时。账号页每15秒进行一次只读刷新。基础交易船有4格；Trade Ship Pack增加5格；官方规则为每格上船后冷却8小时，冷却开始后不能撤销。单个进程读取超时会提示，其他账号仍独立刷新。

![账号页地图与交易船槽位状态示例：测试数据，用户名已遮盖](docs/images/10-account-dashboard.png)

## 界面响应修复

v1.3.83 起修复统计标签页背景平铺导致的大量重绘。窗口拖动保持固定 DPI 字体，按窗口宽度调整工具栏；导航页只布局当前页面。统计刷新增加缓存并合并连续掉落事件。

恢复游戏窗口改为异步投递，每个账号独立确认；超时后保留重试入口，其他账号继续处理。掉落记录删除概率列，品质概率汇总保留。游戏本体卡死尚未复现，此版本修复已确认的助手重绘与跨进程窗口等待问题。

## 账号页状态更新

- 账号卡片新增当前地图、交易船总槽位、占用数量和每格冷却状态。
- 只在账号页每15秒使用只读接口刷新；一个进程读取繁忙或超时会提示，其他账号继续更新。
- 基础船4格，每格上船后冷却8小时；冷却开始后该槽不可撤销。Trade Ship Pack增加5格，面板按游戏实际容量显示。

规则来源：[Steam官方公告](https://store.steampowered.com/news/posts/?enddate=1782378165&feed=steam_community_announcements) · [Trade Ship Pack官方页面](https://store.steampowered.com/app/4876910/TBH_Task_Bar_Hero_Trade_Ship_Pack/)。

## 直连版功能

- 重写连接逻辑，直接连接游戏进程，按账号管理本机与 Sandboxie 实例。
- 增加各账号独立锁帧、隐藏与显示窗口；锁帧用于降低后台渲染开销，实际占用随机器与场景变化。
- 增加自动转入游戏内交易船和手动执行一轮；按价格区间或最高价优先选品，记录限时禁售期限并在解禁前跳过。
- 增加 Boss 与南瓜灯峡谷门票检测，按检测周期与门票数量设置挑战；地图跳转设有安全间隔。
- 定时开箱、定时全背包存仓；腐蚀按账号独立检查污染度与仓库占用，支持品类保护。
- 仓库图标卡片、数量合并、缓存报价与禁售期限展示。
- 统计页使用“掉落概率 / 掉落记录 / 珍品记录”三个标签页。品质概率排除灵魂石；超凡、天界、神圣、宇宙额外保存珍品记录。

## 功能页面

| 页面 | 内容 |
| --- | --- |
| 账号 | 进程与用户名、地图与交易船槽位冷却、本机与沙盒连接及各账号锁帧 |
| 概览 | 连接状态、自动化状态、常用入口 |
| 魔方 | 装备与材料合成、定时开箱、按账号检查并执行腐蚀 |
| 地图 | 瘟疫之地难度与层数、门票与 Boss、南瓜灯峡谷、地图安全间隔 |
| 仓库 | 自动存仓、自动交易船、图片卡片、报价与禁售时间 |
| 统计 | 近24小时和累计宝箱、品质概率、掉落明细、珍品记录 |
| 设置 | 连接策略、配置管理、启动及每12小时检测更新，可关闭自动检测 |
| 掉落预览 | 暂不可用 |

### 腐蚀和定时任务

后台任务按各自设置的检测周期运行。开箱按宝箱品种批量开启，一种完成后再处理下一种；自动存仓按设定分钟数将背包物品存入仓库，实际结果受仓库空间与游戏规则限制。向游戏提交的开箱、合成、腐蚀等操作使用安全间隔。

腐蚀条件逐个账号判断：达到设置的仓库占用比例，或污染度低于设置值时，由该账号执行腐蚀。可保护灵魂石、供奉材料、杰克入场券以及指定品质的圣物。请在运行前检查保护选项。

![腐蚀资源与规则](docs/images/04-corrosion.png)

### 地图和门票

瘟疫之地可设置难度、1至20层和检测间隔；Boss 关及南瓜灯峡谷运行期间按地图规则避让。门票检测读取当前地图与库存，满足条件后进入对应关卡。Boss 入场后由游戏持续战斗消耗门票。

![地图与挑战设置](docs/images/05-map.png)

### 仓库和交易船

仓库按物品显示图标、数量、品质及缓存报价；永久不可交易物品从仓库展示中隐藏。交易限时禁售的商品显示解禁时间，并在到期前跳过。报价支持手动查询与约一小时后台刷新；刷新失败时保留上次成功缓存。

交易船提供价格区间、最高价优先、检测间隔和“立即转入一轮”。每轮检查四个槽位，完成放入及确认上传流程。此功能作用于**游戏内交易船**，不执行 Steam 市场一键出售。市场报价仅供参考，网络、限流和数据源更新会影响查询结果。

![仓库图片卡片](docs/images/06-warehouse.png)

### 掉落统计

品质概率按“各品质有效掉落数量 ÷ 有效掉落总数 × 100%”计算。灵魂石与被污染的灵魂石保留在掉落记录中，详情表仅显示品质、物品、数量、最近地图与最近掉落时间；装备、首饰及材料合成产物不计入掉落统计。概率是已记录样本占比，不能视作官方掉率。

珍品记录额外保存超凡、天界、神圣、宇宙品质掉落。相同物品叠加数量，展示最近掉落时间与地图。珍品记录保存在本地独立文件，可在助手重启后恢复。

![品质概率标签页](docs/images/07-statistics.png)
![珍品记录标签页](docs/images/07c-rare-records.png)

## 安装与更新

1. 下载 Windows x64 ZIP，完整解压到可写文件夹。
2. 从 Steam 启动游戏，再运行 `TBH助手.exe`，在账号页连接或重新扫描。
3. 检查对应账号及各项规则，再点击“一键开启”。可使用“全部关闭”停止助手自动化。
4. 旧版用户先退出助手，再覆盖程序文件；保留自己的配置、历史与缓存文件。请备份旧目录。

v1.3.85 无需部署 BepInEx、Java 或观星插件。旧版曾安装的游戏插件不由本次压缩包自动清理；旧插件仍运行时应先停用旧助手，避免重复操作。

## 数据与范围

配置与历史位于助手目录，包括 `auto_synthesis_config.json`、`auto_synthesis_history.jsonl`、`auto_synthesis_rare_drops.jsonl` 以及 `cache`。发布包不包含个人配置、账号缓存和运行日志。截图中的用户名已打码。

Windows 10/11 x64；游戏更新可能改变进程接口。请遵守游戏和平台规则，自动化存在账号与物品操作风险。遇到异常先点“全部关闭”，反馈助手版本、游戏版本、复现步骤和脱敏日志。掉落预览当前暂不可用。

## 源码与构建范围

本次直连版维护脚本位于 `maintenance/direct-connect`，属于针对既有 Python 3.14 打包程序的维护补丁。仓库原有 `src/java`、`src/plugin` 与根目录 `build.ps1` 保留为历史插件版代码，不能用来构建 v1.3.85。详见 [构建说明](docs/BUILD.md)。

既有代码和第三方组件保留各自权利与许可，参见 [LICENSE](LICENSE) 和 [NOTICE](NOTICE.md)。

[GitHub 发布页](https://github.com/lyz1996/TBHHelper-1.4.3-compat/releases) · [支持页](https://ifdian.net/a/yumizhou)

by yumizhou
