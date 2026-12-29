# 界面样式说明（HeroUI 浅色主题 · HeroUI Blue / Zinc）

自 **v1.4.3.10** 起，桌面助手 EXE 端界面采用 **HeroUI 浅色设计语言**（参考 [heroui.com](https://heroui.com) / [heroui.pro](https://heroui.pro)：HeroUI 蓝主色 `#006FEE` + Zinc 中性色 + 白卡片软圆角 + soft 底 chips + 蓝色焦点环）。**只改样式层**：`maintenance/direct-connect/ui_replacement.py` 的 `_configure_theme`（颜色 token + ttk 样式表 + 圆角/开关贴图）与 `_build_ui` 的视觉属性，以及包装入口 `.workbuddy/tools/reset_hook_entry_src.py` 里「重置数据」按钮的 4 个颜色；**事件绑定、回调、控件数量与层级、文字内容、字体字号、布局几何均未改动**。

> 技术前提：助手 EXE 是 Python 3.14 + tkinter/ttk（clam 主题）原生桌面界面，以字节码形式打包在 PyInstaller 单文件中，**不能直接引入 React 版 HeroUI 组件**；本方案是把 HeroUI 的设计系统（色彩、层级、状态、圆角、chip、焦点环）1:1 移植到 ttk 与 Canvas/PIL 绘制能力上。

## 设计原则

1. **三级明度替代阴影**：画布 zinc-100 `#F4F4F5` + 白卡片/侧栏/顶栏 `#FFFFFF` + 1px zinc-200 `#E4E4E7` hairline。tk 无投影，靠色差与细线分层；白＝抬起、灰＝下沉。
2. **HeroUI 蓝管动作与状态**：主操作（一键开启 / 连接 / 立即转入一轮 / 立即检测更新等）用实心蓝 `#006FEE` 白字；描边按钮（启动游戏 / 查询报价 / 刷新仓库等）白底 zinc-300 边 + hover 淡蓝边 + focus 蓝环；Ghost 按钮（GitHub 发布页 / 隐藏游戏窗口）透明底 hover zinc-100；`全部关闭`/`退出助手` 用 GhostDanger 红字；每屏实心蓝 ≤2 个。
3. **中性化文字**：主文字 zinc-900 `#18181B`、次文字 zinc-600 `#52525B`、弱文字 `#6B6B75`（白 / 画布 / 选中蓝三底都 ≥4.5:1）；KPI 大数用 `#18181B`，蓝色留给按钮、选中态、下划线与图表。
4. **soft 底 + 深字的状态语义**：成功 `#0E793C / #E8FAF0`、警告 `#8A4B08 / #FEF3D6`、危险 `#C20E4D / #FEE7EF`、信息 `#004493 / #E6F1FE`；腐蚀表等 tag 用 soft 底 chip，不再「只设前景」。
5. **形状分层**：卡片圆角 10px（四角 1:1 贴图 + 四边 1px 直边条，零拉伸开销）；开关为 PIL 超采样圆角轨道（开 `#006FEE` / 关 `#D4D4D8`）；导航选中为淡蓝底 + 3px 蓝条 + 深蓝粗体字；按钮/输入/chip 为直角（ttk 能力边界，靠 padding、浅底与 1px 描边区分）。
6. **焦点可见**：所有按钮显式 `focuscolor`（clam 默认是 1px 黑环）；outline 系按钮 focus 时为蓝环；开关焦点态 = 淡蓝底 `#E6F1FE` + 文字变蓝 `#005BC4`（双信号、行高不变）。

## 关键色值（token）

| 语义 | 值 | 用途 |
| --- | --- | --- |
| background / panel | `#F4F4F5` / `#FFFFFF` | 画布 / 卡片、侧栏、顶栏、页脚、表体 |
| panel_alt / field / hover | `#F4F4F5` | 卡内软面、输入填充、表头底、按钮 hover、仓库卡 hover |
| border / divider / border_strong | `#E4E4E7` / `#E4E4E7` / `#D4D4D8` | hairline / 分隔 / 输入与次要按钮描边 |
| text / muted / text_weak | `#18181B` / `#52525B` / `#6B6B75` | 三级文字（三底契约全过） |
| disabled / disabled_fg | `#A1A1AA` / `#8A8A93` | 禁用边框·图标 / 禁用文字 |
| primary / hover / pressed | `#006FEE` / `#005BC4` / `#004493` | 主按钮、focus 环、开关、下划线、插入光标 |
| primary_fg / primary_text | `#004493` / `#005BC4` | soft 底蓝字 / 白底小字蓝 |
| primary_soft / soft_alt / border | `#E6F1FE` / `#CCE3FD` / `#BFDBFE` | 选中行底·导航选中·chip 蓝底 / 更强 tint / 蓝系描边·开关 disabled_on |
| select_bg | `#E6F1FE` | 表格选中 / 日志选区 / Listbox 选区 |
| success / warning / danger | `#0E793C` / `#8A4B08` / `#C20E4D`（配 `*_soft` 浅底 `#E8FAF0` / `#FEF3D6` / `#FEE7EF`，`danger_soft_alt #FBD9E5` pressed） | 状态语义（文字安全深色；vivid `#17C964/#F5A524/#F31260` 仅图形） |
| secondary | `#7828C8` | HeroUI secondary 紫（备用） |

旧键（`ink*` / `accent*` / `cool*` / `success_border` / `warning_border` / `danger_border` 等）全部保留并映射到上面的新值，避免旧引用 `KeyError`；`colors` 共 61 键。

十档品质色（`GRADE_COLORS` 前景，白底 / 选中蓝底均 ≥4.6:1）：普通 `#52525B`、罕见 `#147A39`、稀有 `#1D4ED8`、传奇 `#B23A0A`、不朽 `#BE123C`、至宝 `#7E22CE`、超凡 `#BE185D`、天界 `#0E7490`、神圣 `#7A5D00`、宇宙 `#3730A3`；对应的 `GRADE_SLOT_COLORS` 软底为 `#F4F4F5 / #F0FDF4 / #EFF6FF / #FFF7ED / #FFF1F2 / #FAF5FF / #FDF2F8 / #ECFEFF / #FFFBEB / #EEF2FF`（`普通 = #F4F4F5` 与卡内软面同值）。

## 组件规则摘要

- **顶栏**：`Header.TFrame` 白底；`一键开启` = `Accent.TButton`（实心蓝 `#006FEE`、hover `#005BC4`、pressed `#004493`、focus 淡蓝内环 + 深蓝外环）；`启动游戏` = `Utility.TButton`（白底描边，hover 边 `#BFDBFE`，focus 蓝环）；`GitHub 发布页` / `隐藏游戏窗口` = `Ghost.TButton`（透明底 hover `#F4F4F5`）；`全部关闭` / `退出助手` = `GhostDanger.TButton`（红字 hover `#FEE7EF`）；`♥ 支持` = `Sponsor.TButton`（红字 + 透明 1px 描边承接 focus 蓝环，指向 https://ifdian.net/a/yumizhou）。
- **导航**：10 项图标 `#52525B`，选中行底 `#E6F1FE` + 左侧 3px `#006FEE` marker + 文字 `#004493` 加粗、图标变蓝；`select_page` 与初次构建两处颜色必须一致；行高/尺寸不动。
- **卡片**：`card()` 圆角 10px（四角贴图 + 1px 直边条，`box` 为 `tk.Frame` 无 highlight 环，`inside` padding 为原值 +1 以保持外框几何不变）；文案内边距 `(18,16)`（小卡 `(8,8)`/`(10,8)`）；标题下 1px 全宽 `#E4E4E7` 分隔线（总高 10px 不变）；卡片间距 16。kill switch：`card()` 内 `radius = 0` 回退直角 `tk.Frame(highlight)` 路径。
- **按钮家族**：clam `relief='flat'` 不绘制边框，所有可见描边按钮必须 `relief='solid'`；`style.map` **列表靠前优先**：背景 `disabled → pressed → active`，边框 `disabled → focus → pressed → active`。
- **表格**：三套 Treeview 表头底 `#F4F4F5` 字 `#52525B` bold；表体白；选中 `#E6F1FE`；`foreground=[]` 必须保留（否则品质 tag 会被选中底的实心色覆盖）。
- **开关**：`switch_specs` 单源——关 `#D4D4D8`/白、开 `#006FEE`/白、禁用关 `#E4E4E7`+`#F4F4F5`/白、禁用开 `#BFDBFE`/白；派生 9 档缩放图与托盘图随 `switch_specs` 自动生成；`TCheckbutton` focus 态淡蓝底 `#E6F1FE` + 字 `#005BC4`。
- **输入类**：`TEntry`/`TCombobox`/`TSpinbox` 填充 `#F4F4F5`、1px `#D4D4D8`、focus 边 `#006FEE`、蓝光标、箭头 `#52525B`。
- **仓库卡（Canvas）**：卡底 `#FFFFFF`、hover `fill=#F4F4F5`（**只改 fill，永不动 outline**）、选中 `fill=#E6F1FE` + 2px `#006FEE` 描边；品质描边混色基准取 `panel` token 的 RGB 通道而非字面 255；占位符 `#A1A1AA`。
- **日志**：Text 底 `#F4F4F5`、`Cascadia Mono 9`、行距 `spacing1=1 spacing2=3 spacing3=1`、选区 `#E6F1FE`、插入光标 `#006FEE`。
- **统计页**：tab 未选中 4 行全画布色、选中上 2 行画布色 + 下 2 行主色（128×4 图，下 2 行不可拉伸）；2px 主色下划线由 tab 图与 `padding=(0,8,0,0)` 共同承载（该间距不可动）；「重置数据」按钮 = danger-soft（底 `#FEE7EF`、字 `#C20E4D`、hover/active `#FBD9E5`），位于 `.workbuddy/tools/reset_hook_entry_src.py`，改动后必须重跑 `build_wrapper_entry.py` 重新注入。
- **页脚**：白底 `#52525B` 9pt，右侧版本号；长短状态串不得与版本号相撞。

## 维护约束

- 文件顶层只能保留 `main` / `_configure_theme` / `_build_ui` 三个函数（`build_ui_redesign.py` 只注入这三个顶层代码对象）；新增常量/辅助函数必须写在函数体内。
- **三底契约**：任何非禁用文字色必须同时通过白 `#FFFFFF` / 画布·软面 `#F4F4F5` / 选中蓝 `#E6F1FE` 三底 ≥4.5:1；`#006FEE` 只用于 ≥14pt bold 或图形；小字蓝用 `#005BC4`。
- **几何冻结**：不改字体字号、grid/pack 的 side/fill/expand/row/column、控件数量与顺序；不做 DPI 感知（不加 `SetProcessDpiAwareness` / `tk scaling`）；不做 9-slice 图像元素（实测会拖慢重绘：启动从 ~6s 变 ~64s）。
- `card()` 四角贴图的角外色是烘死的画布色 `#F4F4F5`，**`card()` 的父容器必须保持画布色**（`TFrame` / `scrollable_page` inner / `stats_tabs`）；不要把 `card()` 挂到白底或对话框里，否则四角露灰。
- 改样式后按 `docs/VERSIONS.md` 的流程递增版本并同步 `APP_VERSION`、PE 版本、tag 与 Release。
- 完整设计规范与体验核查清单留在开发工作区 `.workbuddy/tools/ui_spec_heroui.md`（r1.4）、`ui_ux_addendum_heroui.md`（v1.6）。
