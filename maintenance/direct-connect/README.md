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
