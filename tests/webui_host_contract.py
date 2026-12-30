"""Contract checks for the HeroUI bridge without a running game or Tk window.

Run with Python 3.14:
    .workbuddy/tools/py3146/python.exe tests/webui_host_contract.py
"""
from __future__ import annotations

import importlib.util
import tempfile
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("tbh_webui_host", ROOT / "webui" / "host.py")
WEBHOST = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(WEBHOST)


class Var:
    def __init__(self, value):
        self.value = value

    def get(self):
        return self.value

    def set(self, value):
        self.value = value


class FakeTree:
    def __init__(self, rows=()):
        self.rows = {str(iid): (values, tags) for iid, values, tags in rows}

    def get_children(self):
        return list(self.rows)

    def item(self, iid, option):
        values, tags = self.rows[str(iid)]
        return values if option == "values" else tags


class FakeText:
    def __init__(self, text=""):
        self.text = text
        self.state = "disabled"

    def get(self, *_args):
        return self.text

    def cget(self, key):
        return self.state if key == "state" else None

    def configure(self, **kwargs):
        if "state" in kwargs:
            self.state = kwargs["state"]

    def delete(self, *_args):
        self.text = ""


class FakeCombo:
    def __init__(self, values):
        self.values = values

    def cget(self, key):
        return self.values if key == "values" else None


class FakeButton:
    def __init__(self):
        self.invoked = 0

    def invoke(self):
        self.invoked += 1


class FakeLabel:
    def __init__(self, text):
        self.text = text

    def cget(self, key):
        return self.text if key == "text" else None


class FakeBackend:
    def __init__(self, target):
        self.target = target

    def connected(self):
        return True

    def connection_count(self):
        return 1

    def target_snapshot(self):
        return [self.target]


class FakeApp:
    def __init__(self, history_path):
        self.calls = []
        self.after_calls = []
        self.log_lines = []
        self.history_records = [
            {
                "kind": "box",
                "eventId": "box-1",
                "confirmedAt": int(time.time() * 1000) - 2000,
                "consumedCount": 3,
                "produced": [],
            },
            {
                "kind": "box-loot",
                "eventId": "loot-1",
                "confirmedAt": int(time.time() * 1000) - 1000,
                "consumedCount": 0,
                "produced": [{"itemId": 121005, "grade": "罕见", "count": 2}],
            },
        ]
        self.history_ids = {"box-1", "loot-1"}
        self.rare_drop_records = []
        self._rare_drop_ids = set()
        self._rare_drop_sources = set()
        self._rare_drop_pending = {}
        self._rare_drop_retry_after = 0.0
        self.cfg = {
            "autoStartSandboxBoxes": ["BoxA"],
            "autoBossMinStones": 1,
            "challengeTargets": {
                "boss": {"enabled": True, "minCount": 3},
                "canyon": {"enabled": False, "minCount": 1},
            },
            "synthesisIgnoreItemIds": ["121005"],
        }
        self.license_valid = True
        self._ui_game_windows_hidden = False
        self.backend = FakeBackend({
            "pid": 1234,
            "label": "Test Game",
            "boxName": "",
            "sandboxed": False,
        })
        self._account_identity_by_pid = {1234: {"displayName": "Tester"}}
        self._account_map_vars = {1234: Var("地图：测试关卡")}
        self._account_trade_summary_vars = {1234: Var("交易船 4 格 · 已用 1")}
        self._account_trade_rule_vars = {1234: Var("基础 4 格")}
        self._account_trade_slot_labels = {1234: [FakeLabel("1 空闲"), FakeLabel("2 占用")]}
        self._account_frame_vars = {1234: Var("30 FPS")}
        self._account_frame_status_vars = {1234: Var("Unity：30 FPS")}
        self._ui_hidden_game_windows = {}
        self._warehouse_card_rows = [{
            "itemId": 121005,
            "grade": "罕见",
            "quantity": 2,
            "type": "材料",
            "name": "蝎子毒刺",
            "deferredQuantity": 0,
            "deferredUntil": 0,
            "priceText": "¥0.21",
            "priceValue": 0.21,
        }]
        self.log_text = FakeText("[12:00:00] 测试日志\n[12:00:01] [自动腐蚀] 腐蚀完成")
        self.stat_value_vars = {"24小时宝箱": Var("7"), "累计宝箱": Var("42")}
        self.warehouse_account_combo = FakeCombo(("全部账号", "Test Game"))
        self._ui_warehouse_last_refresh = time.time()
        self.manual_trade_ship_button = FakeButton()
        self.drop_grade_tree = FakeTree([
            ("q0", ("普通", "3", "50.00%"), ()),
            ("q1", ("罕见", "2", "33.33%"), ()),
            ("q2", ("稀有", "1", "16.67%"), ()),
        ])
        self.drop_records_tree = FakeTree([
            ("d0", ("罕见", "蝎子毒刺", "2", "测试关卡", "今天"), ()),
        ])
        self.rare_drop_tree = FakeTree([
            ("r0", ("超凡", "虚空回响", "¥8.60", "1", "测试关卡", "今天"), ()),
        ])
        self.corrosion_accounts_tree = FakeTree([
            ("c0", ("Test Game", "262", "< 300", "11 / 100 · 11.0%", "≥ 26%", "等待触发", "12:00"), ("ready",)),
        ])
        self.corrosion_category_enabled_vars = {
            "equipment": Var(True), "material": Var(True), "relic": Var(False), "accessory": Var(False),
        }
        self.corrosion_category_grade_vars = {
            "equipment": Var("稀有及以下"), "material": Var("罕见及以下"),
            "relic": Var("关闭"), "accessory": Var("稀有及以下"),
        }
        for name, value in {
            "auto_attach_var": False,
            "auto_restart_game_var": False,
            "auto_start_host_var": True,
            "auto_start_sandbox_var": False,
            "restart_hang_seconds_var": "45",
            "restart_wait_seconds_var": "10",
            "restart_retry_seconds_var": "60",
            "restart_max_attempts_var": "3",
            "restart_hide_window_var": False,
            "audit_tasks_on_start_var": True,
            "auto_update_check_var": True,
            "auto_open_boxes_var": True,
            "auto_box_interval_var": "1",
            "auto_deposit_unsynthable_var": True,
            "auto_deposit_interval_var": "10",
            "auto_deposit_min_grade_var": "3",
            "main_enabled_var": False,
            "same_level_synthesis_var": True,
            "synthesis_stash_var": False,
            "auto_corrosion_var": True,
            "corrosion_stash_var": True,
            "corrosion_protect_price_var": "1.5",
            "corrosion_interval_var": "5",
            "corrosion_warehouse_threshold_var": "26",
            "corrosion_pollution_threshold_var": "300",
            "corrosion_protect_offering_var": True,
            "corrosion_protect_soulstones_var": True,
            "corrosion_protect_relics_var": True,
            "corrosion_protect_jack_var": True,
            "auto_trade_ship_var": False,
            "auto_trade_ship_interval_var": "1",
            "auto_trade_ship_price_mode_var": "价格区间",
            "auto_trade_ship_min_price_var": "1",
            "auto_trade_ship_max_price_var": "0",
            "auto_boss_var": False,
            "auto_boss_continuous_battle_var": False,
            "auto_halloween_event_var": False,
            "material_dungeon_tier_var": "最高可进",
            "gold_dungeon_tier_var": "最高可进",
            "ticket_check_interval_var": "60",
            "map_switch_interval_var": "10",
            "auto_plague_map_var": False,
            "auto_plague_difficulty_var": "折磨",
            "auto_plague_stage_var": "1",
            "auto_plague_interval_var": "60",
            "equipment_var": True,
            "equipment_grade_var": "稀有及以下",
            "accessory_var": True,
            "accessory_grade_var": "稀有及以下",
            "material_var": False,
            "material_grade_var": "罕见及以下",
            "status_var": "运行中",
            "auto_state_var": "自动化已运行",
            "corrosion_summary_var": "已启用",
            "footer_status_var": "就绪",
            "update_status_var": "已是最新版本",
            "account_count_var": "已连接 1 个账号",
            "account_empty_var": "",
            "corrosion_status_var": "已连接",
            "warehouse_status_var": "仓库已就绪",
            "warehouse_detail_var": "悬停查看详情",
            "warehouse_account_var": "全部账号",
            "warehouse_search_var": "",
            "warehouse_grade_var": "全部品质",
            "warehouse_type_var": "全部类型",
            "warehouse_order_var": "品质降序",
            "drop_grade_status_var": "有效掉落总数：6 件",
            "drop_records_status_var": "已记录 6 件掉落",
            "rare_drop_status_var": "珍品累计 1 件",
            "challenge_summary_var": "Boss 1 项 · 峡谷 1 项",
        }.items():
            setattr(self, name, Var(value))

    def _record(self, name):
        self.calls.append(name)

    def after(self, delay, callback=None):
        self.after_calls.append((delay, callback))

    def apply_runtime_config(self):
        self._record("apply_runtime_config")

    def on_rule_changed(self):
        self._record("on_rule_changed")

    def on_auto_attach_changed(self):
        self._record("on_auto_attach_changed")

    def on_auto_restart_changed(self):
        self._record("on_auto_restart_changed")

    def on_auto_start_options_changed(self):
        self._record("on_auto_start_options_changed")

    def set_auto_update_check(self, enabled):
        self._record("set_auto_update_check:" + str(enabled))

    def update_challenge_config(self, rules):
        self.cfg["challengeTargets"] = rules
        self._record("update_challenge_config")

    def update_item_id_rule(self, key, ids, label):
        self.cfg[key] = list(ids)
        self._record("update_item_id_rule:" + str(key))

    def save_sandbox_startup_boxes(self, boxes):
        self.cfg["autoStartSandboxBoxes"] = list(boxes)
        self._record("save_sandbox_startup_boxes")

    def attach_async(self):
        self._record("attach_async")

    def refresh_account_cards(self):
        self._record("refresh_account_cards")

    def _ui_select_page(self, page):
        self.calls.append("select:" + str(page))

    def _ui_request_account_dashboard(self, *args, **kwargs):
        self._record("request_account_dashboard")

    def _ui_request_process_frame_limit(self, pid, apply):
        self.calls.append(f"frame:{pid}:{apply}")

    def _ui_toggle_process_windows(self, pid):
        self.calls.append(f"toggle_window:{pid}")

    def _ui_refresh_warehouse(self, force):
        self.calls.append(f"refresh_warehouse:{force}")

    def _ui_render_warehouse(self):
        self._record("render_warehouse")

    def _ui_refresh_drop_statistics(self, force):
        self._record("refresh_stats")

    def _ui_start_automation(self):
        self._record("start_automation")

    def begin_auto_start(self):
        self._record("begin_auto_start")

    def _ui_stop_all(self):
        self._record("stop_all")

    def _ui_toggle_game_windows(self):
        self._record("toggle_game_windows")

    def thread_log(self, message):
        self.log_lines.append(message)

    def open_log_dir(self):
        self._record("open_log_dir")

    def open_diagnostic_log_folder(self):
        self._record("open_diagnostic_log_folder")

    def open_config_file(self):
        self._record("open_config_file")

    def reload_config(self):
        self._record("reload_config")

    def reset_default_config(self):
        self._record("reset_default_config")

    def check_github_update(self, manual):
        self._record("check_update:" + str(manual))


def normalize_challenge_targets(value, legacy):
    defaults = {"boss": 1, "canyon": 1}
    result = {}
    for key in ("boss", "canyon"):
        row = (value or {}).get(key, {}) if isinstance(value, dict) else {}
        result[key] = {
            "enabled": row.get("enabled") is True,
            "minCount": max(defaults[key], int(row.get("minCount") or defaults[key])),
        }
    return result


class HostContractTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.history_path = Path(self.temp.name) / "auto_synthesis_history.jsonl"
        self.history_path.write_text('{"kind":"box"}\n', encoding="utf-8")
        self.rare_path = self.history_path.with_name("auto_synthesis_rare_drops.jsonl")
        self.rare_path.write_text('{"kind":"rare-loot"}\n', encoding="utf-8")
        self.app = FakeApp(self.history_path)
        self.controller = {
            "APP_VERSION": "1.4.3.11-test",
            "BUNDLE_DIR": ROOT,
            "HISTORY_PATH": self.history_path,
            "GRADE_VALUE_TO_LABEL": {
                0: "普通及以下", 1: "罕见及以下", 2: "稀有及以下", 3: "传奇及以下",
                4: "不朽及以下", 5: "至宝及以下", 6: "超凡及以下", 7: "天界及以下",
                8: "神圣及以下",
            },
            "CORROSION_GRADE_LABEL_TO_VALUE": {
                "关闭": 0, "普通及以下": 1, "罕见及以下": 2, "稀有及以下": 3,
                "传奇及以下": 4, "不朽及以下": 5, "至宝及以下": 6, "超凡及以下": 7,
                "天界及以下": 8, "神圣及以下": 9, "宇宙及以下": 10,
            },
            "CHALLENGE_TARGET_OPTIONS": (
                ("boss", "Boss", "boss", "颗", None),
                ("canyon", "峡谷", "canyon", "张", 1),
            ),
            "normalize_challenge_targets": normalize_challenge_targets,
            "normalize_item_ids": lambda values: sorted({str(v) for v in values if str(v).isdigit()}),
            "ITEM_CATALOG": {
                "121005": {"zh": "蝎子毒刺", "gradeZh": "罕见", "type": "材料"},
                "302171": {"zh": "次元之剑", "gradeZh": "稀有", "type": "装备"},
            },
            "discover_sandboxie_boxes": lambda: ["BoxA", "BoxB"],
            "file_log": lambda *args, **kwargs: None,
        }
        self.host = WEBHOST.WebHost(self.app, ROOT / "webui", self.controller)

    def tearDown(self):
        self.temp.cleanup()

    def test_state_snapshot_contains_core_data(self):
        self.host._update_state(force=True)
        state = self.host._state
        self.assertEqual(state["version"], "1.4.3.11-test")
        self.assertTrue(state["connected"])
        self.assertEqual(state["accounts"][0]["username"], "Tester")
        self.assertEqual(state["accounts"][0]["label"], "本机游戏")
        self.assertEqual(state["accounts"][0]["connection"], "已连接")
        self.assertEqual(state["accounts"][0]["map"], "测试关卡")
        self.assertEqual(state["accounts"][0]["slots"], ["1 空闲", "2 占用"])
        self.assertEqual(state["stats"]["recentBoxes"], 7)
        self.assertEqual(state["stats"]["totalBoxes"], 42)
        self.assertEqual(state["stats"]["dropTotal"], 6)
        self.assertTrue(state["config"]["autoOpenBoxes"])
        self.assertTrue(state["config"]["autoCorrosion"])
        self.assertTrue(state["config"]["corrosionProtectRelics"])
        self.assertEqual(state["config"]["synthesisCategories"]["equipment"]["maxGrade"], "稀有及以下")
        self.assertEqual(state["warehouse"]["rows"][0]["name"], "蝎子毒刺")
        self.assertEqual(state["itemRules"]["synthesisIgnoreItemIds"], ["121005"])
        self.assertEqual(state["itemRules"]["synthesisIgnoreItems"][0]["name"], "蝎子毒刺")
        self.assertEqual(state["synthesisGradeOptions"][0], "普通及以下")
        self.assertEqual(len(state["map"]["challengeOptions"]), 2)

    def test_notifications_are_rewritten_for_players(self):
        self.controller["_tbh_web_notifications"] = [
            {
                "level": "info",
                "title": "自动启动游戏",
                "message": "请先选择宿主机和/或沙盒。",
            }
        ]
        self.host._update_state(force=True)
        note = self.host._state["notifications"][-1]
        self.assertEqual(note["title"], "启动游戏")
        self.assertIn("启动与连接", note["message"])
        self.assertNotIn("宿主机", note["message"])
        self.assertNotIn("沙盒", note["message"])

    def test_config_switch_and_number_run_original_callbacks(self):
        self.host._handle_action("config.set", {"key": "autoOpenBoxes", "value": False})
        self.assertFalse(self.app.auto_open_boxes_var.get())
        self.assertIn("apply_runtime_config", self.app.calls)
        self.host._handle_action("config.set", {"key": "corrosionProtectRelics", "value": False})
        self.assertFalse(self.app.corrosion_protect_relics_var.get())
        self.assertIn("on_rule_changed", self.app.calls)
        self.host._handle_action("config.set", {"key": "autoBoxCheckIntervalMinutes", "value": 2})
        self.assertEqual(self.app.auto_box_interval_var.get(), "2")
        self.assertIn("on_rule_changed", self.app.calls)
        self.host._handle_action("config.set", {"key": "autoTradeShipPriceMode", "value": "最高价优先"})
        self.assertEqual(self.app.auto_trade_ship_price_mode_var.get(), "最高价优先")
        self.host._handle_action("config.set", {"key": "materialDungeonTier", "value": "3 阶段"})
        self.assertEqual(self.app.material_dungeon_tier_var.get(), "3 阶段")
        self.host._handle_action("config.set", {"key": "goldDungeonTier", "value": "2 阶段"})
        self.assertEqual(self.app.gold_dungeon_tier_var.get(), "2 阶段")
        self.host._handle_action("config.set", {"key": "autoBossContinuousBattle", "value": True})
        self.assertTrue(self.app.auto_boss_continuous_battle_var.get())
        self.host._handle_action("config.set", {"key": "bossTicketCheckIntervalSeconds", "value": 15})
        self.assertEqual(self.app.ticket_check_interval_var.get(), "15")
        self.host._handle_action("config.set", {"key": "bossTicketCheckIntervalSeconds", "value": 2})
        self.assertEqual(self.app.ticket_check_interval_var.get(), "6")
        self.host._handle_action("config.set", {"key": "autoPlagueCheckIntervalSeconds", "value": 20})
        self.assertEqual(self.app.auto_plague_interval_var.get(), "20")
        self.host._handle_action("config.set", {"key": "autoPlagueCheckIntervalSeconds", "value": 1})
        self.assertEqual(self.app.auto_plague_interval_var.get(), "6")

    def test_category_rules_and_item_ignore(self):
        self.host._handle_action(
            "synthesis.category.set",
            {"category": "equipment", "enabled": False, "maxGrade": "传奇及以下"},
        )
        self.assertFalse(self.app.equipment_var.get())
        self.assertEqual(self.app.equipment_grade_var.get(), "传奇及以下")
        self.host._handle_action(
            "corrosion.rule.set",
            {"category": "equipment", "enabled": False, "maxGrade": "普通及以下"},
        )
        self.assertFalse(self.app.corrosion_category_enabled_vars["equipment"].get())
        self.assertEqual(self.app.corrosion_category_grade_vars["equipment"].get(), "普通及以下")
        result = self.host._handle_action("catalog.search", {"query": "毒刺"})
        self.assertEqual(result["items"][0]["name"], "蝎子毒刺")
        saved = self.host._handle_action(
            "itemRule.save", {"key": "synthesisIgnoreItemIds", "itemIds": ["121005", "302171"]},
        )
        self.assertEqual(saved["count"], 2)
        self.assertEqual(self.app.cfg["synthesisIgnoreItemIds"], ["121005", "302171"])
        self.assertIn("update_item_id_rule:synthesisIgnoreItemIds", self.app.calls)

    def test_challenge_sandbox_and_page_actions(self):
        self.host._handle_action(
            "challenge.save",
            {"rules": {"boss": {"enabled": True, "minCount": 4}, "canyon": {"enabled": False, "minCount": 1}}},
        )
        self.assertEqual(self.app.cfg["challengeTargets"]["boss"]["minCount"], 4)
        self.assertTrue(self.app.calls.__contains__("update_challenge_config"))
        options = self.host._handle_action("accounts.sandbox.options", {})
        self.assertEqual(options["boxes"], ["BoxA", "BoxB"])
        self.host._handle_action("accounts.sandbox.save", {"boxes": ["BoxB"]})
        self.assertEqual(self.app.cfg["autoStartSandboxBoxes"], ["BoxB"])
        self.host._handle_action("page.enter", {"page": "synthesis"})
        self.assertIn("select:magic", self.app.calls)
        self.host._handle_action("page.enter", {"page": "warehouse"})
        self.assertIn("select:warehouse", self.app.calls)
        self.assertTrue(any(str(call).startswith("refresh_warehouse:") for call in self.app.calls))

    def test_account_controls(self):
        self.host._handle_action("accounts.connect", {})
        self.host._handle_action("accounts.frame", {"pid": 1234, "mode": "10 FPS"})
        self.assertEqual(self.app._account_frame_vars[1234].get(), "10 FPS")
        self.assertIn("frame:1234:True", self.app.calls)
        self.host._handle_action("accounts.toggleWindow", {"pid": 1234})
        self.assertIn("toggle_window:1234", self.app.calls)
        self.host._handle_action("warehouse.tradeShipOnce", {})
        self.assertEqual(self.app.manual_trade_ship_button.invoked, 1)

    def test_topbar_actions_and_update_check(self):
        self.host._handle_action("top.start", {})
        self.host._handle_action("top.startGame", {})
        self.host._handle_action("top.stopAll", {})
        self.host._handle_action("top.toggleWindows", {})
        self.host._handle_action("update.check", {})
        self.assertIn("start_automation", self.app.calls)
        self.assertIn("begin_auto_start", self.app.calls)
        self.assertIn("stop_all", self.app.calls)
        self.assertIn("toggle_game_windows", self.app.calls)
        self.assertIn("check_update:True", self.app.calls)
        self.host._handle_action("logs.openFolder", {})
        self.host._handle_action("logs.openDiagnostics", {})
        self.host._handle_action("config.open", {})
        self.host._handle_action("config.reload", {})
        self.host._handle_action("config.reset", {})
        self.assertIn("open_log_dir", self.app.calls)
        self.assertIn("open_diagnostic_log_folder", self.app.calls)
        self.assertIn("open_config_file", self.app.calls)
        self.assertIn("reload_config", self.app.calls)
        self.assertIn("reset_default_config", self.app.calls)

    def test_statistics_reset_clears_memory_and_files(self):
        result = self.host._handle_action("stats.reset", {})
        self.assertEqual(result["clearedFiles"], 2)
        self.assertEqual(self.app.history_records, [])
        self.assertEqual(self.app.rare_drop_records, [])
        self.assertEqual(self.history_path.read_text(encoding="utf-8"), "")
        self.assertEqual(self.rare_path.read_text(encoding="utf-8"), "")
        self.assertIn("refresh_stats", self.app.calls)
        self.assertTrue(self.app.log_lines)

    def test_synthesis_grade_options_sync_with_auto_corrosion(self):
        names = ["普通", "罕见", "稀有", "传奇", "不朽", "至宝", "超凡", "天界", "神圣"]

        def fake_synth_options(corr_enabled, corr_max):
            minimum = (int(corr_max) + 1) if corr_enabled else 0
            out = []
            for v, name in enumerate(names):
                if v < minimum:
                    continue
                if minimum == 0:
                    out.append((name + "及以下", v))
                elif v == minimum:
                    out.append((name, v))
                else:
                    out.append((f"{names[minimum]}～{name}", v))
            return out

        def fake_synth_value(label, default=8):
            upper = str(label).split("～")[-1].removesuffix("及以下")
            return names.index(upper) if upper in names else default

        self.host.controller["CORROSION_GRADE_LABEL_TO_VALUE"] = {
            f"{name}及以下": idx for idx, name in enumerate(names)
        }
        self.host.controller["synthesis_grade_options"] = fake_synth_options
        self.host.controller["synthesis_grade_value"] = fake_synth_value
        self.app.corrosion_grade_var = Var("普通及以下")
        self.app.auto_corrosion_var.set(True)
        opts_on = self.host._synthesis_grade_options()
        self.assertEqual(opts_on[0], "罕见")
        self.assertIn("罕见～不朽", opts_on)
        self.assertIn("罕见～神圣", opts_on)
        # Selecting either range label or base label persists cleanly
        self.host._handle_action("synthesis.category.set", {"category": "equipment", "maxGrade": "罕见～不朽"})
        self.assertEqual(self.app.equipment_grade_var.get(), "罕见～不朽")
        self.host._handle_action("synthesis.category.set", {"category": "accessory", "maxGrade": "传奇及以下"})
        self.assertEqual(self.app.accessory_grade_var.get(), "罕见～传奇")
        # Turning corrosion off switches options back to "...及以下"
        self.app.auto_corrosion_var.set(False)
        opts_off = self.host._synthesis_grade_options()
        self.assertEqual(opts_off[0], "普通及以下")
        self.assertIn("不朽及以下", opts_off)

    def test_filter_matrix_save_import_and_sync(self):
        import json
        # Legacy rules seamlessly derive default matrices
        cfg = self.host._build_state()["config"]
        self.assertIn("corrosionMatrix", cfg)
        self.assertIn("synthesisMatrix", cfg)
        self.assertEqual(len(cfg["corrosionMatrix"]["equipment"]), 11)
        self.assertEqual(len(cfg["synthesisMatrix"]["equipment"]), 9)
        # Save corrosion matrix strips invalid red-X bits (row 0 valid=31)
        res = self.host._handle_action(
            "matrix.save",
            {
                "target": "corrosion",
                "matrix": {
                    "enabled": True,
                    "excludeUniqueGear": True,
                    "equipment": [1023, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                    "accessory": [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                    "material": [3, 0, 0, 0],
                    "relic": [0, 0],
                },
            },
        )
        self.assertEqual(res["matrix"]["equipment"][0], 31)
        # Accessory has no common grade (bit 0 invalid)
        self.assertEqual(res["matrix"]["accessory"][0], 0)
        self.assertTrue(self.app.corrosion_category_enabled_vars["equipment"].get())
        self.assertFalse(self.app.corrosion_category_enabled_vars["accessory"].get())
        # Import from game via backend rpc_all
        rpc_calls = []

        def fake_rpc_all(method, *args):
            rpc_calls.append((method, args))
            if method == "readcubefillfilters":
                return (
                    {
                        1234: json.dumps(
                            {
                                "ok": True,
                                "sameLevelSynthesis": True,
                                "corrosion": {
                                    "enabled": True,
                                    "excludeUniqueGear": True,
                                    "equipment": [1, 1, 3, 7, 15, 15, 15, 31, 31, 31, 31],
                                    "accessory": [0, 0, 2, 6, 14, 14, 14, 30, 30, 30, 30],
                                    "material": [3, 3, 0, 3],
                                    "relic": [0, 0],
                                },
                                "synthesis": {
                                    "enabled": True,
                                    "excludeUniqueGear": True,
                                    "equipment": [1, 3, 7, 15, 15, 15, 31, 31, 31],
                                    "accessory": [0, 2, 6, 14, 14, 14, 30, 30, 30],
                                    "material": [3, 3, 0, 3],
                                    "relic": [0, 0],
                                },
                            }
                        )
                    },
                    {},
                )
            if method == "synccubefillfilters":
                return ({1234: json.dumps({"ok": True, "saved": True})}, {})
            return ({}, {})

        self.app.backend.rpc_all = fake_rpc_all
        imp = self.host._handle_action("matrix.importFromGame", {"target": "both"})
        self.assertTrue(imp["imported"])
        self.assertTrue(self.app.same_level_synthesis_var.get())
        self.assertEqual(self.app.cfg["corrosionMatrix"]["equipment"][-1], 31)
        synced = self.host._handle_action("matrix.syncToGame", {"target": "synthesis"})
        self.assertTrue(synced["synced"])
        self.assertEqual(synced["count"], 1)
        self.assertTrue(any(name == "synccubefillfilters" for name, _ in rpc_calls))

    def test_logs_clear_and_synthesis_include_stash_switch(self):
        self.host._update_state(force=True)
        self.assertFalse(self.host._state["config"]["synthesisIncludeStash"])
        self.assertEqual(self.host._state["config"]["autoDepositMinGrade"], 3)
        self.host._handle_action("config.set", {"key": "autoDepositMinGrade", "value": 4})
        self.assertEqual(self.app.auto_deposit_min_grade_var.get(), "4")
        # Legacy config without saved synthesisMatrix must auto-persist derived matrix with relics disabled ([0, 0])
        self.assertIsInstance(self.app.cfg.get("synthesisMatrix"), dict)
        self.assertEqual(self.app.cfg["synthesisMatrix"]["relic"], [0, 0])
        self.assertEqual(len(self.host._state["logs"]), 2)
        self.host._handle_action("config.set", {"key": "synthesisIncludeStash", "value": True})
        self.assertTrue(self.app.synthesis_stash_var.get())
        self.host._update_state(force=True)
        self.assertTrue(self.host._state["config"]["synthesisIncludeStash"])
        cleared = self.host._handle_action("logs.clear", {})
        self.assertTrue(cleared["cleared"])
        self.assertEqual(self.app.log_text.state, "disabled")
        self.host._update_state(force=True)
        self.assertEqual(self.host._state["logs"], [])

    def test_unknown_actions_and_settings_rejected(self):
        with self.assertRaises(ValueError):
            self.host._handle_action("config.set", {"key": "notARealSetting", "value": True})
        with self.assertRaises(ValueError):
            self.host._handle_action("config.set", {"key": "autoTradeShipPriceMode", "value": "bad"})
        with self.assertRaises(ValueError):
            self.host._handle_action("itemRule.save", {"key": "extraDepositItemIds", "itemIds": []})
        with self.assertRaises(ValueError):
            self.host._handle_action("unknown.action", {})


if __name__ == "__main__":
    unittest.main(verbosity=2)
