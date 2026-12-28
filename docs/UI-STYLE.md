# 界面样式说明（白底黑金 · Obsidian & Amber）

自 **v1.4.3.9** 起，桌面助手 EXE 端采用「白底黑金」视觉体系。仅改 `maintenance/direct-connect/ui_replacement.py` 的 `_configure_theme`（ttk 样式表）与 `_build_ui` 的视觉属性，**事件绑定、变量、逻辑均未改动**。

## 设计原则

1. **画布分层替代阴影**：页面底 `#F4F6F8` 灰画布 + `#FFFFFF` 白卡片 + 1px `#E3E9F0` hairline；顶栏/侧栏纯白，靠色差与细线分层。
2. **黑管动作，金管状态**：主操作（一键开启/连接/查询报价/立即转入一轮/立即检测更新）用墨黑 `#12181F` + 白字 + 1px 金边；金色只用于 KPI 大字、卡片标题下 28×2 刻线、激活 tab 下划线、导航 marker、开关轨道与等宽数据，不刷大面积色块。
3. **中性化**：主文字 `#141B22`、次文字 `#566472`、弱文字 `#64717E`；冷色只保留 `#2C6E8F` 作为信息辅助，不再用蓝青当主强调。
4. **字重与字号克制**：标题 21/15、卡片标题 10、正文 9/10、微型标签 8；禁用字 `#8B96A3`，输入框描边 `#8C99A8`，选中行 `#EADFCB`。
5. **零成本形状**：卡片直角 + hairline；圆角只用已有的位图实现（开关、仓库物品卡）。

## 关键色值

| 语义 | 值 | 用途 |
| --- | --- | --- |
| canvas / panel | `#F4F6F8` / `#FFFFFF` | 页面底 / 卡片、侧栏、顶栏 |
| panel_alt / field | `#F7F9FB` | 卡内次底、输入、表格、日志底 |
| border / divider | `#E3E9F0` / `#EDF1F5` | 卡片描边 / 卡内分隔 |
| text / muted / text_weak | `#141B22` / `#566472` / `#64717E` | 三级文字 |
| ink / ink_hover / ink_pressed | `#12181F` / `#232E3A` / `#0A0F14` | 主按钮 |
| accent / accent_hover | `#A9620C` / `#8E5008` | 金色图形、大字（≥22 bold） |
| accent_text | `#8E5008` | 所有小字金、金色 hover |
| accent_soft / accent_soft_alt | `#FDF6EA` / `#F1E6D3` | 金色浅底 / 导航选中底 |
| select_bg | `#EADFCB` | 表格/日志/下拉选中行 |
| success / warning / danger | `#146C46` / `#8A5309` / `#B22B3A` | 状态语义（配 `*_soft` 浅底） |
| cool | `#2C6E8F` | 信息/待处理 |
| disabled | `#A7B1BD`（文字用 `#8B96A3`） | 禁用 |

十档品质色（白底文字 ≥5.1:1）：普通 `#5F6672`、罕见 `#3F6B2C`、稀有 `#2A4FA3`、传奇 `#8A4A12`、不朽 `#A3313A`、至宝 `#7038AE`、超凡 `#A82B60`、天界 `#1D6685`、神圣 `#6F5A16`、宇宙 `#255F8C`。

## 组件规则摘要

- **顶栏**：`Header.TFrame` 白底；`一键开启` 等主操作用 `Accent.TButton`（墨黑+金边）；`启动游戏` 保留 `Utility.TButton`（描边，与一键开启同命令需保留主次）；`全部关闭`/`退出助手` 用 `GhostDanger.TButton`（红字无底，hover 浅红底，聚焦金边）；`隐藏游戏窗口`/`GitHub 发布页` 用 `Ghost.TButton`；`♥ 支持` 用 `Sponsor.TButton`（红字文字链，指向 https://ifdian.net/a/yumizhou）。
- **导航**：10 项图标统一 `#4B5866`，选中行 `#F1E6D3` 底 + 左侧 3px 金 marker + 文案加粗；`select_page` 与初次构建两处颜色必须一致。
- **卡片**：内边距 `(18,16)`，标题 10 bold 下加 28×2 金色刻线；卡片间距 16。
- **表格**：表头底 `#F7F9FB` 字 `#4A5866` bold；表体白；选中 `#EADFCB`；腐蚀表状态 tag 只设前景色（不设背景，避免盖住选中行）。
- **开关**：关 `#C9D3DD`、开 `#8E5008`/`#A9620C`（见 `switch_specs`），白色旋钮；禁用态淡金。
- **日志**：保留 `#F7F9FB` 底 + `Cascadia Mono 9`，行距 `spacing1=1 spacing2=3 spacing3=1`。
- **统计页**：tab 选中白底 + 2px 金下划线；「重置数据」按钮浅金底 `#FDF6EA` + 棕金字 `#8E5008`。

## 维护约束

- 文件顶层只能保留 `main` / `_configure_theme` / `_build_ui` 三个函数（`build_ui_redesign.py` 只注入这三个顶层代码对象）。
- 改样式后按 `docs/VERSIONS.md` 的流程递增版本并同步 `APP_VERSION`、PE 版本、tag 与 Release。
- 详细设计规范（含 35 条体验核查清单）留在开发工作区 `.workbuddy/tools/ui_spec_obsidian_amber.md` 与 `ui_impl_addendum_v1439.md`。
