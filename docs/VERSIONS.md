# 版本维护台账

本仓库自 **v1.4.3.8** 起由 **yumizhou** 独立维护版本号，不再沿用上游 `buguniaoOVO/TBHHelper` 的 `v1.3.85` 及 `v1.4.3-compat` 兼容标签。

## 版本号规则

- 格式：`v1.4.3.N`，其中 `1.4.3` 表示所适配的游戏版本，第四位 `N` 为本仓库维护序号，每次发布实质更新递增 1。
- 同步位置（发布时必须全部一致）：
  1. `maintenance/direct-connect/build_feature_update.py` 的 `BUILD_VERSION`（写入 `APP_VERSION` 与 PE 的 FileVersion / ProductVersion）；
  2. Git tag `v1.4.3.N` 与 GitHub Release / Gitee 发行版的标签；
  3. `README.md`、`docs/QUICKSTART.md` 中的当前版本与下载链接；
  4. `maintenance/direct-connect/auto_synthesis_frida.js` 的 `SCRIPT_BUILD_TAG`（格式 `YYYYMMDD-build143-compatN`，仅在 Frida 脚本变更时递增，用于核对 EXE 内嵌脚本）；
  5. `docs/VERSIONS.md` 本表新增一行。
- 自动更新检测读取 `https://github.com/lyz1996/TBHHelper-1.4.3-compat/releases.atom`，只识别 `v?[0-9]+(.[0-9]+){1,3}` 形式的标签，因此标签必须是纯数字点分，不能带 `-compat` 等后缀。
- 上游 `v1.3.85`、历史 `docs/RELEASE-v1.3.xx.md` 与旧标签 `v1.4.3-compat` 保留为历史记录，不参与版本比较。

## 版本历史

| 版本 | 日期 | 对应构建标签 | 主要内容 |
| --- | --- | --- | --- |
| v1.4.3.10 | 2026-12-28 | `20261228-build143-compat8` | 界面样式重构为 **HeroUI 浅色主题（HeroUI Blue / Zinc）**：zinc-100 画布 + 白卡 + 1px `#E4E4E7` hairline + 10px 圆角（路线 C：四角 1:1 贴图 + 1px 直边条，启动 7s、30 卡 0.9s；路线 A 遮罩双线、路线 B 9-slice 启动 64s 均实测淘汰）；主按钮实心蓝 `#006FEE`（hover `#005BC4` / pressed `#004493`），描边/Utility 按钮 `relief=solid` + 蓝 hover 边 + 蓝 focus 环，`style.map` 改 first-match（修复 pressed 从未显示），Ghost/GhostDanger/Sponsor 焦点统一，`TCheckbutton` 焦点淡蓝底+蓝字；KPI `#18181B`；导航 `#E6F1FE` 底 + 3px 蓝条；开关蓝轨道；表格/日志/统计 tab 蓝下划线；「重置数据」danger-soft；10 档品质色按白底/选中蓝底重校；仅改 `ui_replacement.py` 样式层与 `reset_hook_entry_src.py` 4 个颜色（重注入），事件/逻辑未动；`APP_VERSION`=PE=tag=`1.4.3.10` |
| v1.4.3.9 | 2026-12-28 | `20261228-build143-compat8` | 界面样式重构「白底黑金 · Obsidian & Amber」：灰画布+白卡片+hairline 分层、墨黑主按钮+金边、金刻线与金 KPI、Ghost/GhostDanger 顶栏按钮分级、金轨道开关、token 化全部硬编码色、选中行 `#EADFCB` / 导航选中底 `#F1E6D3`、状态 tag 去背景、重置按钮配色同步；仅改 `ui_replacement.py` 样式层，事件/逻辑未动；`APP_VERSION`=PE=tag=`1.4.3.9` |
| v1.4.3.8 | 2026-12-28 | `20261228-build143-compat8` | compat1~7 全部适配（版本守卫、服务器腐蚀链路、原生开箱、统计/掉落明细、活动记录、启动摘要、无效物品清理），新增：`zt.zn` 嵌套类关卡桥接修复掉落记录/账号页地图名；wiki 数据接口重建 1.4.3 物品名称表（7567 条，新增 457）并迁移历史记录名称/品级；统计页「重置数据」按钮；作者署名更换为 yumizhou、支持页改为 `https://ifdian.net/a/yumizhou`、更新源改到本仓库 Release |

## 维护者

- 维护：yumizhou · GitHub [lyz1996](https://github.com/lyz1996) · Gitee [Lyz515524127](https://gitee.com/Lyz515524127)
- 支持页：https://ifdian.net/a/yumizhou
- 原项目：由阿丸AWan 维护的 [buguniaoOVO/TBHHelper](https://github.com/buguniaoOVO/TBHHelper) v1.3.85，LICENSE / NOTICE 中的原版权声明完整保留。
