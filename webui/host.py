"""Local HTTP bridge between the frozen Tk controller and the HeroUI shell.

The original controller contains the complete automation implementation in
Python bytecode.  This module deliberately does not re-implement any of it:
it runs inside the controller process, exposes a small JSON API and drives the
existing Tk variables / callbacks on the Tk main thread.  The Tk window itself
stays withdrawn; the visible client is the React + HeroUI bundle in dist/.
"""
from __future__ import annotations

import json
import mimetypes
import os
import queue
import re
import secrets
import socket
import subprocess
import sys
import threading
import time
import traceback
import ctypes
from ctypes import wintypes
from datetime import datetime, timedelta
from pathlib import Path
from urllib.parse import parse_qs, urlparse


PAGE_TO_HIDDEN = {
    "overview": "overview",
    "accounts": "accounts",
    "boxes": "magic",
    "synthesis": "magic",
    "corrosion": "magic",
    "warehouse": "warehouse",
    "stats": "stats",
    "map": "map",
    "logs": "logs",
    "settings": "settings",
    "help": "help",
}

CORROSION_MATRIX_VALID = {
    "equipment": [31, 31, 31, 63, 127, 255, 511, 1023, 1023, 1023, 1023],
    "accessory": [30, 30, 30, 62, 126, 254, 510, 1022, 1022, 1022, 1022],
    "material": [1023, 1023, 1023, 1023],
    "relic": [1023, 1023],
}

SYNTHESIS_MATRIX_VALID = {
    "equipment": [15, 31, 63, 127, 255, 511, 511, 511, 511],
    "accessory": [14, 30, 62, 126, 254, 510, 510, 510, 510],
    "material": [511, 511, 0, 511],
    "relic": [511, 511],
}


def _normalize_filter_matrix(raw, valid_spec):
    if not isinstance(raw, dict):
        return None
    out = {
        "enabled": raw.get("enabled") is not False,
        "excludeUniqueGear": raw.get("excludeUniqueGear") is not False,
    }
    for cat, valid_rows in valid_spec.items():
        src = raw.get(cat) if isinstance(raw.get(cat), list) else []
        rows = []
        for idx, valid_mask in enumerate(valid_rows):
            val = _safe_int(src[idx], 0) if idx < len(src) else 0
            if val < 0:
                val = 0
            rows.append(val & valid_mask)
        out[cat] = rows
    return out


def _matrix_from_legacy_rules(rules, grade_label_to_val, valid_spec, default_exclude_unique=True):
    out = {
        "enabled": True,
        "excludeUniqueGear": bool(default_exclude_unique),
    }
    for cat, valid_rows in valid_spec.items():
        rule = rules.get(cat) if isinstance(rules, dict) and isinstance(rules.get(cat), dict) else {}
        if rule.get("enabled") is True:
            raw_grade = rule.get("maxGrade", "")
            if isinstance(raw_grade, int):
                max_g = max(0, min(9, raw_grade))
            else:
                max_g = _safe_int(grade_label_to_val.get(str(raw_grade)), 0)
                if max_g == 0 and str(raw_grade):
                    upper = str(raw_grade).split("～")[-1].removesuffix("及以下")
                    names = ["普通", "罕见", "稀有", "传奇", "不朽", "至宝", "超凡", "天界", "神圣", "宇宙"]
                    if upper in names:
                        max_g = names.index(upper)
            grade_mask = (1 << (max_g + 1)) - 1
            out[cat] = [grade_mask & vm for vm in valid_rows]
        else:
            out[cat] = [0 for _ in valid_rows]
    return out


def _highest_bit_index(masks):
    best = -1
    for m in masks or []:
        v = _safe_int(m, 0)
        for g in range(9, -1, -1):
            if v & (1 << g):
                if g > best:
                    best = g
                break
    return best

CONFIG_SPECS = {
    # Connection / startup
    "autoAttach": ("auto_attach_var", "switch", "on_auto_attach_changed"),
    "autoRestartGame": ("auto_restart_game_var", "switch", "on_auto_restart_changed"),
    "autoStartHost": ("auto_start_host_var", "switch", "on_auto_start_options_changed"),
    "autoStartSandbox": ("auto_start_sandbox_var", "switch", "on_auto_start_options_changed"),
    "restartHangSeconds": ("restart_hang_seconds_var", "number", "on_rule_changed", 5, 600),
    "restartWaitSeconds": ("restart_wait_seconds_var", "number", "on_rule_changed", 0, 600),
    "restartRetrySeconds": ("restart_retry_seconds_var", "number", "on_rule_changed", 5, 3600),
    "restartMaxAttempts": ("restart_max_attempts_var", "number", "on_rule_changed", 1, 20),
    "restartHideWindow": ("restart_hide_window_var", "switch", "on_rule_changed"),
    "auditTasksOnStart": ("audit_tasks_on_start_var", "switch", "on_rule_changed"),
    "autoUpdateCheck": ("auto_update_check_var", "switch", "set_auto_update_check"),
    # Boxes / deposit
    "autoOpenBoxes": ("auto_open_boxes_var", "switch", "apply_runtime_config"),
    "autoBoxCheckIntervalMinutes": ("auto_box_interval_var", "number", "on_rule_changed", 1, 1440),
    "autoDeposit": ("auto_deposit_unsynthable_var", "switch", "apply_runtime_config"),
    "autoDepositIntervalMinutes": ("auto_deposit_interval_var", "number", "on_rule_changed", 1, 1440),
    "autoDepositMinGrade": ("auto_deposit_min_grade_var", "number", "on_rule_changed", 0, 9),
    # Synthesis
    "mainEnabled": ("main_enabled_var", "switch", "apply_runtime_config"),
    "sameLevelSynthesis": ("same_level_synthesis_var", "switch", "on_rule_changed"),
    "synthesisIncludeStash": ("synthesis_stash_var", "switch", "on_rule_changed"),
    # Corrosion
    "autoCorrosion": ("auto_corrosion_var", "switch", "apply_runtime_config", None, None, "refresh_corrosion"),
    "corrosionIncludeStash": ("corrosion_stash_var", "switch", "on_rule_changed"),
    "corrosionProtectPriceCny": ("corrosion_protect_price_var", "number", "on_rule_changed", 0, None),
    "corrosionIntervalMinutes": ("corrosion_interval_var", "number", "on_rule_changed", 1, 1440),
    "corrosionWarehouseThresholdPercent": ("corrosion_warehouse_threshold_var", "number", "on_rule_changed", 1, 100),
    "corrosionPollutionThreshold": ("corrosion_pollution_threshold_var", "number", "on_rule_changed", 0, 1000000),
    "corrosionProtectOffering": ("corrosion_protect_offering_var", "switch", "on_rule_changed"),
    "corrosionProtectSoulstones": ("corrosion_protect_soulstones_var", "switch", "on_rule_changed"),
    "corrosionProtectRelics": ("corrosion_protect_relics_var", "switch", "on_rule_changed"),
    "corrosionProtectJackTickets": ("corrosion_protect_jack_var", "switch", "on_rule_changed"),
    # Trade ship
    "autoTradeShip": ("auto_trade_ship_var", "switch", "apply_runtime_config"),
    "autoTradeShipIntervalMinutes": ("auto_trade_ship_interval_var", "number", "on_rule_changed", 1, 1440),
    "autoTradeShipMinPriceCny": ("auto_trade_ship_min_price_var", "number", "on_rule_changed", 0, None),
    "autoTradeShipMaxPriceCny": ("auto_trade_ship_max_price_var", "number", "on_rule_changed", 0, None),
    # Map / tickets
    "autoBoss": ("auto_boss_var", "switch", "apply_runtime_config"),
    "autoBossContinuousBattle": ("auto_boss_continuous_battle_var", "switch", "apply_runtime_config"),
    "autoHalloweenEvent": ("auto_halloween_event_var", "switch", "apply_runtime_config"),
    "bossTicketCheckIntervalSeconds": ("ticket_check_interval_var", "number", "on_rule_changed", 6, 86400),
    "mapSwitchMinimumIntervalSeconds": ("map_switch_interval_var", "number", "on_rule_changed", 2, 3600),
    "autoPlagueMap": ("auto_plague_map_var", "switch", "apply_runtime_config"),
    "autoPlagueStageNo": ("auto_plague_stage_var", "number", "on_rule_changed", 1, 20),
    "autoPlagueCheckIntervalSeconds": ("auto_plague_interval_var", "number", "on_rule_changed", 6, 86400),
}

CHOICE_SPECS = {
    "autoTradeShipPriceMode": ("auto_trade_ship_price_mode_var", "choice", "on_rule_changed",
                               ("价格区间", "最高价优先")),
    "autoPlagueDifficulty": ("auto_plague_difficulty_var", "choice", "on_rule_changed",
                             ("噩梦", "地狱", "折磨")),
    "materialDungeonTier": ("material_dungeon_tier_var", "choice", "on_rule_changed",
                            ("最高可进", "1 阶段", "2 阶段", "3 阶段")),
    "goldDungeonTier": ("gold_dungeon_tier_var", "choice", "on_rule_changed",
                        ("最高可进", "1 阶段", "2 阶段", "3 阶段")),
}

MAX_ACTION_BODY = 1024 * 1024
MAX_LOG_LINES = 500


def _as_bool(value):
    return value is True


def _safe_int(value, fallback=0):
    try:
        return int(value)
    except (TypeError, ValueError, OverflowError):
        return fallback


def _safe_float(value, fallback=0.0):
    try:
        number = float(value)
        if number != number or number in (float("inf"), float("-inf")):
            return fallback
        return number
    except (TypeError, ValueError, OverflowError):
        return fallback


def _fmt_number(value):
    number = _safe_float(value, 0.0)
    if number == int(number):
        return str(int(number))
    return f"{number:.6f}".rstrip("0").rstrip(".")


_PLAIN_UI_TEXT = (
    ("自动启动游戏", "启动游戏"),
    ("自动启动沙盒", "启动多开游戏"),
    ("请先选择宿主机和/或沙盒。", "还没有设置要启动的游戏。请到「账号」页的「启动与连接」中开启要启动的游戏。"),
    ("请先选择宿主和/或沙盒。", "还没有设置要启动的游戏。请到「账号」页的「启动与连接」中开启要启动的游戏。"),
    ("请先选择宿主和/或沙盒", "还没有设置要启动的游戏。请到「账号」页的「启动与连接」中开启要启动的游戏。"),
    ("自动重启游戏已开启：各实例独立监测库存与进程状态；宿主机实例通过 Steam 重启，Sandboxie 实例在原沙盒内重启。",
     "自动重启游戏已开启：每个游戏窗口会单独检查；本机游戏会通过 Steam 重新打开，多开游戏会在原多开窗口内重新打开。"),
    ("未检测到可用的 Sandboxie 沙盒。", "没有找到可用的多开窗口。"),
    ("Sandboxie-Plus", "多开工具"),
    ("Sandboxie worker", "多开窗口"),
    ("Sandboxie 沙盒", "多开窗口"),
    ("Sandboxie 实例", "多开游戏"),
    ("Sandboxie", "多开"),
    ("宿主机实例", "本机游戏"),
    ("宿主机", "本机"),
    ("沙盒实例", "多开窗口"),
    ("沙盒", "多开"),
    ("Frida 进程", "游戏"),
    ("Frida", ""),
    ("游戏进程", "游戏"),
    ("游戏实例", "游戏"),
    ("实例", "游戏"),
    ("进程", "游戏"),
    ("控制器", "助手"),
)


def _plain_ui_text(value):
    text = str(value or "")
    for old, new in _PLAIN_UI_TEXT:
        text = text.replace(old, new)
    return text


class WebHost:
    def __init__(self, app, webui_dir, controller):
        self.app = app
        self.webui_dir = Path(webui_dir)
        self.dist_dir = self.webui_dir / "dist"
        self.controller = controller
        self.version = str(controller.get("APP_VERSION") or "unknown")
        self.token = os.environ.get("TBH_WEBUI_TOKEN") or secrets.token_urlsafe(32)
        self._no_browser = os.environ.get("TBH_WEBUI_NO_BROWSER") == "1"
        self.actions = queue.Queue()
        self._state_lock = threading.Lock()
        self._state = {}
        self._state_built_at = 0.0
        self._notifications = []
        self._notification_seq = 0
        self._web_page = "overview"
        self._server = None
        self._server_thread = None
        self._pump_after = None
        self._tray = None
        self._tray_thread = None
        self._stop_event = threading.Event()
        self._browser_opened = False
        self._browser_launch_lock = threading.Lock()
        self._edge_process = None
        self._client_kind = None
        self._shell_wait_attempts = 0
        self._styled_web_window = None
        self._last_window_probe = 0.0
        self._web_window_seen = 0.0
        self._tray_ok = False
        self._native_window = self._has_client_shell() or self._find_edge() is not None
        self._normal_window_rect = None
        self._window_was_minimized = False
        self._window_was_maximized = False
        self._window_drag_busy = False
        self._open_requested = threading.Event()

    # ------------------------------------------------------------------ boot
    def start(self):
        try:
            host = "127.0.0.1"
            server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            server.bind((host, 0))
            server.listen(96)
            self._server = server
            port = server.getsockname()[1]
            self._server_thread = threading.Thread(
                target=self._serve, name="TBH-HeroUI-HTTP", daemon=True
            )
            self._server_thread.start()
            self._port = port
            self._url = f"http://{host}:{port}/?token={self.token}"
            self._update_state(force=True)
            self._pump()
            self.app.after(350, lambda: self.open_browser(prefer_existing=False))
            self.app.after(1800, self._start_tray)
            self._log("webui", "started", {"port": port, "version": self.version})
        except Exception as exc:
            self._log("webui", "start-failed", {"error": str(exc)})
            raise

    def _serve(self):
        server = self._server
        while not self._stop_event.is_set():
            try:
                connection, _address = server.accept()
            except OSError:
                break
            threading.Thread(
                target=self._serve_connection,
                args=(connection,),
                name="TBH-HeroUI-HTTP-Conn",
                daemon=True,
            ).start()

    def _serve_connection(self, connection):
        try:
            connection.settimeout(15)
            request = b""
            while b"\r\n\r\n" not in request:
                chunk = connection.recv(65536)
                if not chunk:
                    return
                request += chunk
                if len(request) > 131072:
                    self._send_http(connection, 431, {}, b"")
                    return
            head, rest = request.split(b"\r\n\r\n", 1)
            lines = head.decode("iso-8859-1", "replace").split("\r\n")
            if not lines or not lines[0]:
                return
            parts = lines[0].split(" ")
            if len(parts) < 2:
                return
            method, target = parts[0].upper(), parts[1]
            headers = {}
            for line in lines[1:]:
                if ":" in line:
                    key, value = line.split(":", 1)
                    headers[key.strip().lower()] = value.strip()
            parsed = urlparse(target)
            path = parsed.path
            query = parse_qs(parsed.query)
            length = _safe_int(headers.get("content-length"), 0)
            body = rest
            if length > 0:
                while len(body) < length:
                    chunk = connection.recv(min(65536, length - len(body)))
                    if not chunk:
                        break
                    body += chunk
                body = body[:length]
            self._dispatch(
                connection, method, path, query, headers, body,
                head_only=method == "HEAD",
            )
        except (BrokenPipeError, ConnectionResetError, socket.timeout, OSError):
            return
        except Exception as exc:
            self._log("webui", "http-connection-error", {"error": str(exc)})
            try:
                self._send_http(connection, 500, {}, b"")
            except Exception:
                pass
        finally:
            try:
                connection.close()
            except Exception:
                pass

    def _log(self, kind, message, payload=None):
        try:
            logger = self.controller.get("file_log")
            if callable(logger):
                logger(kind, message, payload or {})
        except Exception:
            pass
        try:
            base = os.environ.get("LOCALAPPDATA") or os.path.expanduser("~")
            folder = Path(base) / "TBH-Auto-Synthesis" / "logs"
            folder.mkdir(parents=True, exist_ok=True)
            with (folder / "webui.log").open("a", encoding="utf-8") as stream:
                stream.write(
                    time.strftime("%Y-%m-%d %H:%M:%S ")
                    + str(message)
                    + (" " + json.dumps(payload, ensure_ascii=False) if payload else "")
                    + "\n"
                )
        except Exception:
            pass

    # -------------------------------------------------------------- tray / UI
    def _start_tray(self):
        if self._tray_thread is not None:
            return
        try:
            import pystray
            from PIL import Image

            icon_path = Path(self.controller.get("BUNDLE_DIR") or self.webui_dir) / "app_icon.ico"
            if not icon_path.is_file():
                icon_path = self.webui_dir.parent / "resources" / "imgs" / "tbh-helper-pixel.ico"
            icon_image = Image.open(icon_path).convert("RGBA")

            def on_open(_icon, _item):
                self._open_requested.set()

            def on_exit(_icon, _item):
                try:
                    self.app.after(0, self.request_exit)
                except Exception:
                    pass

            menu = pystray.Menu(
                pystray.MenuItem("打开 TBH 助手", on_open, default=True),
                pystray.MenuItem("退出助手", on_exit),
            )
            self._tray = pystray.Icon("TBHHelperHeroUI", icon_image, "TBH 助手", menu)

            def run_tray():
                try:
                    self._tray.run()
                except Exception as error:
                    self._tray_ok = False
                    self._log("webui", "tray-run-failed", {"error": str(error)})

            self._tray_thread = threading.Thread(
                target=run_tray, name="TBH-HeroUI-Tray", daemon=True
            )
            self._tray_thread.start()
            self._tray_ok = True
            self._log("webui", "tray-started", {})
        except Exception as exc:
            self._tray = None
            self._tray_ok = False
            self._log("webui", "tray-failed", {"error": str(exc)})

    def _find_edge(self):
        candidates = []
        for root in (
            os.environ.get("ProgramFiles(x86)"),
            os.environ.get("ProgramFiles"),
            os.environ.get("LOCALAPPDATA"),
        ):
            if root:
                candidates.append(Path(root) / "Microsoft" / "Edge" / "Application" / "msedge.exe")
        for candidate in candidates:
            if candidate.is_file():
                return candidate
        return None

    def _shell_path(self):
        return self.webui_dir / "shell" / "TBHWebShell.exe"

    def _has_client_shell(self):
        try:
            return self._shell_path().is_file()
        except Exception:
            return False

    def _client_geometry(self):
        screen_w = screen_h = 0
        try:
            user32 = ctypes.WinDLL("user32")
            screen_w = int(user32.GetSystemMetrics(0))
            screen_h = int(user32.GetSystemMetrics(1))
        except Exception:
            pass
        if not screen_w or not screen_h:
            screen_w, screen_h = 1600, 1000
        width = max(1100, min(1516, screen_w - 80))
        height = max(720, min(989, screen_h - 80))
        left = max(0, (screen_w - width) // 2)
        top = max(0, (screen_h - height) // 2)
        return left, top, width, height

    def _launch_shell(self):
        shell = self._shell_path()
        if not shell.is_file():
            return False
        base = os.environ.get("LOCALAPPDATA") or os.path.expanduser("~")
        profile = Path(base) / "TBH-Auto-Synthesis" / "web-ui" / "webview2"
        profile.mkdir(parents=True, exist_ok=True)
        left, top, width, height = self._client_geometry()
        icon = Path(self.controller.get("BUNDLE_DIR") or self.webui_dir) / "app_icon.ico"
        command = [
            str(shell),
            self._url,
            str(left),
            str(top),
            str(width),
            str(height),
            str(profile),
            str(icon),
        ]
        self._edge_process = subprocess.Popen(
            command,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            close_fds=True,
        )
        self._client_kind = "shell"
        self._web_window_seen = 0.0
        self._shell_wait_attempts = 0
        try:
            self.app.after(4000, self._check_client_launch)
        except Exception:
            pass
        return True

    def _check_client_launch(self):
        if self._stop_event.is_set() or self._no_browser or self._client_kind != "shell":
            return
        process = self._edge_process
        if process is None:
            return
        code = process.poll()
        if code is not None:
            if code != 0 and not self._stop_event.is_set():
                self._log("webui", "shell-exited", {"code": code})
                self._client_kind = "edge"
                self._web_window_seen = 0.0
                try:
                    self._launch_edge()
                except Exception as exc:
                    self._log("webui", "shell-fallback-failed", {"error": str(exc)})
            return
        if not self._web_window_seen:
            self._shell_wait_attempts += 1
            if self._shell_wait_attempts > 8:
                self._log("webui", "shell-wait-timeout", {"pid": getattr(process, "pid", 0)})
                self._client_kind = "edge"
                self._web_window_seen = 0.0
                try:
                    process.terminate()
                except Exception:
                    pass
                try:
                    self._launch_edge()
                except Exception as exc:
                    self._log("webui", "shell-fallback-failed", {"error": str(exc)})
                return
            try:
                self.app.after(1500, self._check_client_launch)
            except Exception:
                pass
            return
        try:
            self.app.after(5000, self._check_client_launch)
        except Exception:
            pass

    def _find_web_window(self):
        try:
            user32 = ctypes.WinDLL("user32", use_last_error=True)
            user32.IsWindowVisible.argtypes = [wintypes.HWND]
            user32.IsWindowVisible.restype = ctypes.c_bool
            user32.GetWindowTextLengthW.argtypes = [wintypes.HWND]
            user32.GetWindowTextLengthW.restype = ctypes.c_int
            user32.GetWindowTextW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
            user32.GetWindowTextW.restype = ctypes.c_int
            user32.ShowWindow.argtypes = [wintypes.HWND, ctypes.c_int]
            user32.ShowWindow.restype = ctypes.c_bool
            user32.SetForegroundWindow.argtypes = [wintypes.HWND]
            user32.SetForegroundWindow.restype = ctypes.c_bool
            user32.IsIconic.argtypes = [wintypes.HWND]
            user32.IsIconic.restype = ctypes.c_bool
            titles = []
            callback_type = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)

            def visit(hwnd, _lparam):
                if not user32.IsWindowVisible(hwnd):
                    return True
                length = user32.GetWindowTextLengthW(hwnd)
                if length <= 0 or length > 300:
                    return True
                buffer = ctypes.create_unicode_buffer(length + 1)
                user32.GetWindowTextW(hwnd, buffer, length + 1)
                title = buffer.value
                if "TBH" in title and "控制中心" in title:
                    titles.append((hwnd, title))
                return True

            user32.EnumWindows(callback_type(visit), 0)
            if not titles:
                return None
            hwnd = titles[0][0]
            if user32.IsIconic(hwnd):
                self._window_was_minimized = True
                user32.ShowWindow(hwnd, 9)  # SW_RESTORE
            user32.SetForegroundWindow(hwnd)
            return hwnd
        except Exception:
            return None

    def _close_web_window(self):
        try:
            user32 = ctypes.WinDLL("user32", use_last_error=True)
            user32.IsWindowVisible.argtypes = [wintypes.HWND]
            user32.IsWindowVisible.restype = ctypes.c_bool
            user32.GetWindowTextLengthW.argtypes = [wintypes.HWND]
            user32.GetWindowTextLengthW.restype = ctypes.c_int
            user32.GetWindowTextW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
            user32.GetWindowTextW.restype = ctypes.c_int
            user32.PostMessageW.argtypes = [wintypes.HWND, ctypes.c_uint, wintypes.WPARAM, wintypes.LPARAM]
            user32.PostMessageW.restype = ctypes.c_bool
            callback_type = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)

            def visit(hwnd, _lparam):
                length = user32.GetWindowTextLengthW(hwnd)
                if length <= 0 or length > 300:
                    return True
                buffer = ctypes.create_unicode_buffer(length + 1)
                user32.GetWindowTextW(hwnd, buffer, length + 1)
                if "TBH" in buffer.value and "控制中心" in buffer.value:
                    user32.PostMessageW(hwnd, 0x0010, 0, 0)  # WM_CLOSE
                return True

            user32.EnumWindows(callback_type(visit), 0)
        except Exception:
            pass

    def _launch_edge(self):
        edge = self._find_edge()
        if edge is None:
            os.startfile(self._url)
            return
        base = os.environ.get("LOCALAPPDATA") or os.path.expanduser("~")
        profile = Path(base) / "TBH-Auto-Synthesis" / "web-ui" / "edge-profile"
        profile.mkdir(parents=True, exist_ok=True)
        left, top, width, height = self._client_geometry()
        command = [
            str(edge),
            f"--app={self._url}",
            f"--user-data-dir={profile}",
            f"--window-size={width},{height}",
            f"--window-position={left},{top}",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-sync",
            "--disable-background-networking",
            "--force-dark-mode",
            "--disable-features=msEdgeOnRamp,msEdgeFirstRunExperience",
        ]
        self._edge_process = subprocess.Popen(
            command,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            close_fds=True,
        )
        self._client_kind = "edge"

    def open_browser(self, prefer_existing=True):
        with self._browser_launch_lock:
            if self._stop_event.is_set():
                return
            if self._no_browser:
                return
            try:
                if prefer_existing and self._find_web_window() is not None:
                    return
                if not self._launch_shell():
                    self._launch_edge()
            except Exception as exc:
                self._log("webui", "browser-open-failed", {"error": str(exc)})
                try:
                    os.startfile(self._url)
                except Exception:
                    pass
        self._browser_opened = True

    def _find_web_handle(self):
        try:
            user32 = ctypes.WinDLL("user32", use_last_error=True)
            user32.IsWindowVisible.argtypes = [wintypes.HWND]
            user32.IsWindowVisible.restype = ctypes.c_bool
            user32.GetWindowTextLengthW.argtypes = [wintypes.HWND]
            user32.GetWindowTextLengthW.restype = ctypes.c_int
            user32.GetWindowTextW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
            user32.GetWindowTextW.restype = ctypes.c_int
            found = []
            callback_type = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)

            def visit(hwnd, _lparam):
                if not user32.IsWindowVisible(hwnd):
                    return True
                length = user32.GetWindowTextLengthW(hwnd)
                if length <= 0 or length > 300:
                    return True
                buffer = ctypes.create_unicode_buffer(length + 1)
                user32.GetWindowTextW(hwnd, buffer, length + 1)
                if "TBH" in buffer.value and "控制中心" in buffer.value:
                    found.append(int(hwnd))
                    return False
                return True

            user32.EnumWindows(callback_type(visit), 0)
            return found[0] if found else None
        except Exception:
            return None

    def _style_web_window(self):
        now = time.monotonic()
        if now - self._last_window_probe < 1.2:
            return
        self._last_window_probe = now
        hwnd = self._find_web_handle()
        if hwnd:
            self._web_window_seen = now
            self._sync_window_normal_rect(hwnd)
            self._remove_web_caption(hwnd)
        elif self._web_window_seen and not self._tray_ok and now - self._web_window_seen > 5:
            # With no tray to restore the window, closing Edge must not leave
            # an invisible controller process behind.
            self._web_window_seen = 0.0
            try:
                self.app.after(0, self.request_exit)
            except Exception:
                pass
            return
        if not hwnd or hwnd == self._styled_web_window:
            return
        try:
            dwmapi = ctypes.WinDLL("dwmapi")
            dwmapi.DwmSetWindowAttribute.argtypes = [
                wintypes.HWND, wintypes.DWORD, ctypes.c_void_p, wintypes.DWORD
            ]
            dwmapi.DwmSetWindowAttribute.restype = ctypes.c_long
            for attribute, value in (
                (20, 1),          # DWMWA_USE_IMMERSIVE_DARK_MODE
                (33, 2),          # DWMWA_WINDOW_CORNER_PREFERENCE: round
                (35, 0x001B0E0C), # DWMWA_CAPTION_COLOR (COLORREF: BGR)
                (36, 0x00FFF5F3), # DWMWA_TEXT_COLOR
                (34, 0x00442B2A), # DWMWA_BORDER_COLOR
            ):
                data = ctypes.c_int(value)
                dwmapi.DwmSetWindowAttribute(hwnd, attribute, ctypes.byref(data), ctypes.sizeof(data))
            self._styled_web_window = hwnd
        except Exception:
            pass

    def _remove_web_caption(self, hwnd):
        """Turn the Edge app window into a frameless window.

        Edge's --app window has a native caption/title bar, which stays white
        on systems where DWM dark-mode title bars are not honored.  Removing
        WS_CAPTION keeps the resize frame while letting the page own the whole
        client area; window controls live in the web UI.
        """
        try:
            user32 = ctypes.WinDLL("user32", use_last_error=True)
            get_long = user32.GetWindowLongPtrW
            set_long = user32.SetWindowLongPtrW
            get_long.argtypes = [wintypes.HWND, ctypes.c_int]
            get_long.restype = ctypes.c_ssize_t
            set_long.argtypes = [wintypes.HWND, ctypes.c_int, ctypes.c_ssize_t]
            set_long.restype = ctypes.c_ssize_t
            user32.SetWindowPos.argtypes = [
                wintypes.HWND, wintypes.HWND, ctypes.c_int, ctypes.c_int,
                ctypes.c_int, ctypes.c_int, ctypes.c_uint,
            ]
            user32.SetWindowPos.restype = ctypes.c_bool
            gwl_style = -16
            ws_caption = 0x00C00000
            ws_thickframe = 0x00040000
            style = get_long(hwnd, gwl_style)
            if style & ws_caption:
                set_long(hwnd, gwl_style, (style & ~ws_caption) | ws_thickframe)
                user32.SetWindowPos(
                    hwnd, 0, 0, 0, 0, 0,
                    0x0002 | 0x0001 | 0x0004 | 0x0010 | 0x0020,
                )
        except Exception:
            pass

    def _web_window_state(self):
        if not self._native_window:
            return False, False
        hwnd = self._find_web_handle()
        if not hwnd:
            return True, False
        try:
            user32 = ctypes.WinDLL("user32", use_last_error=True)
            user32.IsZoomed.argtypes = [wintypes.HWND]
            user32.IsZoomed.restype = ctypes.c_bool
            user32.GetWindowRect.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]
            user32.GetWindowRect.restype = ctypes.c_bool
            user32.SetWindowPos.argtypes = [
                wintypes.HWND, wintypes.HWND, ctypes.c_int, ctypes.c_int,
                ctypes.c_int, ctypes.c_int, ctypes.c_uint,
            ]
            user32.SetWindowPos.restype = ctypes.c_bool
            return True, bool(user32.IsZoomed(hwnd))
        except Exception:
            return True, False

    def _sync_window_normal_rect(self, hwnd):
        """Keep a borderless WinForms window from drifting in size on restore.

        The shell removes its native caption after the form has already chosen
        restore bounds, so WinForms restores it a caption-height taller after
        minimize/maximize.  Remember the real normal bounds and reapply them
        when the window comes back to the normal state.
        """
        if self._window_drag_busy:
            return
        try:
            user32 = ctypes.WinDLL("user32", use_last_error=True)
            user32.IsIconic.argtypes = [wintypes.HWND]
            user32.IsIconic.restype = ctypes.c_bool
            user32.IsZoomed.argtypes = [wintypes.HWND]
            user32.IsZoomed.restype = ctypes.c_bool
            user32.GetWindowRect.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]
            user32.GetWindowRect.restype = ctypes.c_bool
            user32.SetWindowPos.argtypes = [
                wintypes.HWND, wintypes.HWND, ctypes.c_int, ctypes.c_int,
                ctypes.c_int, ctypes.c_int, ctypes.c_uint,
            ]
            user32.SetWindowPos.restype = ctypes.c_bool
            if user32.IsIconic(hwnd):
                self._window_was_minimized = True
                return
            if user32.IsZoomed(hwnd):
                self._window_was_maximized = True
                return
            restored = self._window_was_minimized or self._window_was_maximized
            if restored and self._normal_window_rect:
                left, top, width, height = self._normal_window_rect
                user32.SetWindowPos(hwnd, 0, left, top, width, height, 0x0004 | 0x0010)
            rect = wintypes.RECT()
            if user32.GetWindowRect(hwnd, ctypes.byref(rect)):
                width = rect.right - rect.left
                height = rect.bottom - rect.top
                if width > 0 and height > 0:
                    self._normal_window_rect = (rect.left, rect.top, width, height)
            self._window_was_minimized = False
            self._window_was_maximized = False
        except Exception:
            pass

    def _drag_web_window(self):
        """Move the visible client window while the pointer is held down.

        This runs in the HTTP connection thread, so a long drag never blocks
        the Tk controller loop.  The web UI starts it only after the pointer
        has moved past a small threshold from the top bar; Windows' global
        mouse state decides when the drag ends.
        """
        if not self._native_window:
            return
        debug = os.environ.get("TBH_WEBUI_DEBUG") == "1"
        hwnd = self._find_web_handle()
        if not hwnd:
            if debug:
                self._log("webui", "drag-window-missing", {})
            return
        self._window_drag_busy = True
        try:
            user32 = ctypes.WinDLL("user32", use_last_error=True)
            user32.GetCursorPos.argtypes = [ctypes.POINTER(wintypes.POINT)]
            user32.GetCursorPos.restype = ctypes.c_bool
            user32.GetAsyncKeyState.argtypes = [ctypes.c_int]
            user32.GetAsyncKeyState.restype = ctypes.c_short
            user32.GetWindowRect.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]
            user32.GetWindowRect.restype = ctypes.c_bool
            user32.SetWindowPos.argtypes = [
                wintypes.HWND, wintypes.HWND, ctypes.c_int, ctypes.c_int,
                ctypes.c_int, ctypes.c_int, ctypes.c_uint,
            ]
            user32.SetWindowPos.restype = ctypes.c_bool
            user32.IsZoomed.argtypes = [wintypes.HWND]
            user32.IsZoomed.restype = ctypes.c_bool
            user32.ShowWindow.argtypes = [wintypes.HWND, ctypes.c_int]
            user32.ShowWindow.restype = ctypes.c_bool
            flags = 0x0001 | 0x0004 | 0x0010  # NOSIZE | NOZORDER | NOACTIVATE
            point = wintypes.POINT()
            if not user32.GetCursorPos(ctypes.byref(point)):
                return
            original_rect = wintypes.RECT()
            user32.GetWindowRect(hwnd, ctypes.byref(original_rect))
            if user32.IsZoomed(hwnd):
                saved = self._normal_window_rect
                old_width = max(1, original_rect.right - original_rect.left)
                old_height = max(1, original_rect.bottom - original_rect.top)
                if saved:
                    width, height = saved[2], saved[3]
                else:
                    restored_rect = wintypes.RECT()
                    user32.ShowWindow(hwnd, 9)  # SW_RESTORE
                    user32.GetWindowRect(hwnd, ctypes.byref(restored_rect))
                    width = max(1, restored_rect.right - restored_rect.left)
                    height = max(1, restored_rect.bottom - restored_rect.top)
                if user32.IsZoomed(hwnd):
                    user32.ShowWindow(hwnd, 9)  # SW_RESTORE
                ratio_x = (point.x - original_rect.left) / old_width
                ratio_y = (point.y - original_rect.top) / old_height
                new_left = int(point.x - ratio_x * width)
                new_top = max(0, int(point.y - ratio_y * height))
                user32.SetWindowPos(hwnd, 0, new_left, new_top, width, height, 0x0004 | 0x0010)
                self._window_was_maximized = False
                self._window_was_minimized = False
                self._normal_window_rect = (new_left, new_top, width, height)
                start_left, start_top = new_left, new_top
            else:
                start_left, start_top = original_rect.left, original_rect.top
            start = point
            current_rect = wintypes.RECT()
            user32.GetWindowRect(hwnd, ctypes.byref(current_rect))
            if debug:
                self._log("webui", "drag-start", {
                    "hwnd": int(hwnd),
                    "key": int(user32.GetAsyncKeyState(0x01)),
                    "cursor": [start.x, start.y],
                    "rect": [
                        current_rect.left, current_rect.top,
                        current_rect.right, current_rect.bottom,
                    ],
                })
            while user32.GetAsyncKeyState(0x01) & 0x8000:
                current = wintypes.POINT()
                if not user32.GetCursorPos(ctypes.byref(current)):
                    break
                target_left = start_left + (current.x - start.x)
                target_top = start_top + (current.y - start.y)
                user32.SetWindowPos(hwnd, 0, target_left, target_top, 0, 0, flags)
                time.sleep(0.012)
            if debug:
                self._log("webui", "drag-end", {
                    "cursor": [start.x, start.y],
                    "rect": [start_left, start_top],
                })
        except Exception as exc:
            if debug:
                self._log("webui", "drag-error", {"error": repr(exc)})
        finally:
            self._window_drag_busy = False

    def request_exit(self):
        self._stop_event.set()
        self._close_web_window()
        try:
            if self._tray is not None:
                self._tray.stop()
        except Exception:
            pass
        try:
            if self._server is not None:
                self._server.close()
        except Exception:
            pass
        try:
            self.app.on_close()
        except Exception:
            try:
                self.app.destroy()
            except Exception:
                pass

    # ------------------------------------------------------------------ pump
    def _pump(self):
        self._pump_after = None
        if self._stop_event.is_set():
            return
        if self._open_requested.is_set():
            self._open_requested.clear()
            try:
                self.open_browser()
            except Exception as exc:
                self._log("webui", "reopen-failed", {"error": str(exc)})
        handled = 0
        try:
            while True:
                try:
                    request = self.actions.get_nowait()
                except queue.Empty:
                    break
                self._handle_request(request)
                handled += 1
            if handled:
                self._update_state(force=True)
            elif time.monotonic() - self._state_built_at >= 0.55:
                self._update_state(force=False)
            if not self._no_browser:
                self._style_web_window()
        except Exception as exc:
            self._log("webui", "pump-error", {"error": str(exc), "trace": traceback.format_exc()[-1200:]})
        try:
            self._pump_after = self.app.after(80, self._pump)
        except Exception:
            pass

    def _handle_request(self, request):
        try:
            result = self._handle_action(request["action"], request.get("payload") or {})
            request["result"] = {"ok": True, "data": result if result is not None else {}}
        except Exception as exc:
            self._log("webui", "action-failed", {
                "action": request.get("action"),
                "error": str(exc),
                "trace": traceback.format_exc()[-1200:],
            })
            request["result"] = {"ok": False, "error": str(exc) or "操作失败"}
        finally:
            request["event"].set()

    def submit_action(self, action, payload, timeout=30.0):
        request = {
            "action": action,
            "payload": payload,
            "event": threading.Event(),
            "result": None,
        }
        self.actions.put(request)
        if not request["event"].wait(timeout):
            return {"ok": False, "error": "控制器响应超时，请稍后重试"}
        return request["result"] or {"ok": False, "error": "控制器没有返回结果"}

    # ----------------------------------------------------------------- state
    def _var(self, name, default=""):
        variable = getattr(self.app, name, None)
        if variable is None:
            return default
        try:
            return variable.get()
        except Exception:
            return default

    def _var_bool(self, name, default=False):
        return bool(self._var(name, default))

    def _var_int(self, name, default=0):
        return _safe_int(self._var(name, default), default)

    def _var_float(self, name, default=0.0):
        return _safe_float(self._var(name, default), default)

    def _tree_rows(self, name):
        tree = getattr(self.app, name, None)
        if tree is None:
            return []
        try:
            rows = []
            for iid in tree.get_children():
                values = tree.item(iid, "values")
                tags = tree.item(iid, "tags") or ()
                rows.append({
                    "iid": str(iid),
                    "values": [str(value) for value in values],
                    "tags": [str(tag) for tag in tags],
                })
            return rows
        except Exception:
            return []

    def _accounts(self):
        app = self.app
        backend = getattr(app, "backend", None)
        rows = []
        if backend is not None:
            try:
                targets = list(backend.target_snapshot())
            except Exception:
                targets = []
            for target in targets:
                if not isinstance(target, dict):
                    continue
                pid = _safe_int(target.get("pid"), 0)
                if pid <= 0:
                    continue
                identity = (getattr(app, "_account_identity_by_pid", {}) or {}).get(pid) or {}
                username = str(identity.get("displayName") or "待读取")
                if not username:
                    username = "待读取"
                map_value = str(self._var_for_map("_account_map_vars", pid) or "")
                trade_value = str(self._var_for_map("_account_trade_summary_vars", pid) or "")
                rule_value = str(self._var_for_map("_account_trade_rule_vars", pid) or "")
                slot_labels = []
                for label in (getattr(app, "_account_trade_slot_labels", {}) or {}).get(pid, []) or []:
                    try:
                        slot_labels.append(str(label.cget("text")))
                    except Exception:
                        slot_labels.append("")
                frame_var = (getattr(app, "_account_frame_vars", {}) or {}).get(pid)
                frame_status_var = (getattr(app, "_account_frame_status_vars", {}) or {}).get(pid)
                frame_value = ""
                frame_status = ""
                try:
                    frame_value = str(frame_var.get()) if frame_var is not None else ""
                except Exception:
                    pass
                try:
                    frame_status = str(frame_status_var.get()) if frame_status_var is not None else ""
                except Exception:
                    pass
                rows.append({
                    "pid": pid,
                    "label": "多开窗口" if target.get("sandboxed") else "本机游戏",
                    "boxName": str(target.get("boxName") or ""),
                    "sandboxed": bool(target.get("sandboxed")),
                    "username": username,
                    "connection": "已连接",
                    "map": map_value.replace("地图：", "", 1),
                    "tradeSummary": trade_value.replace("交易船：", "", 1),
                    "tradeRule": rule_value,
                    "slots": slot_labels,
                    "hidden": pid in (getattr(app, "_ui_hidden_game_windows", {}) or {}),
                    "frame": frame_value,
                    "frameStatus": frame_status,
                })
        return rows

    def _friendly_account_name(self, raw, account_rows):
        text = _plain_ui_text(raw)
        match = re.search(r"(\d+)\s*$", text)
        if not match:
            return text
        pid = int(match.group(1))
        for account in account_rows:
            if _safe_int(account.get("pid"), 0) != pid:
                continue
            username = str(account.get("username") or "").strip()
            if username and username != "待读取":
                return username
            label = str(account.get("label") or "").strip()
            return label or ("游戏 " + str(pid))
        return "游戏 " + str(pid)

    def _var_for_map(self, mapping_name, pid):
        variable = (getattr(self.app, mapping_name, {}) or {}).get(pid)
        if variable is None:
            return ""
        try:
            return variable.get()
        except Exception:
            return ""

    def _config(self):
        def category_map(enabled_map_name, grade_map_name):
            result = {}
            enabled_map = getattr(self.app, enabled_map_name, {}) or {}
            grade_map = getattr(self.app, grade_map_name, {}) or {}
            for key, variable in enabled_map.items():
                grade_variable = grade_map.get(key)
                try:
                    grade = str(grade_variable.get()) if grade_variable is not None else ""
                except Exception:
                    grade = ""
                try:
                    enabled = bool(variable.get())
                except Exception:
                    enabled = False
                result[str(key)] = {"enabled": enabled, "maxGrade": grade}
            return result

        return {
            "autoAttach": self._var_bool("auto_attach_var"),
            "autoRestartGame": self._var_bool("auto_restart_game_var"),
            "autoStartHost": self._var_bool("auto_start_host_var"),
            "autoStartSandbox": self._var_bool("auto_start_sandbox_var"),
            "autoStartSandboxBoxes": list((getattr(self.app, "cfg", {}) or {}).get("autoStartSandboxBoxes") or []),
            "restartHangSeconds": self._var_int("restart_hang_seconds_var", 45),
            "restartWaitSeconds": self._var_int("restart_wait_seconds_var", 10),
            "restartRetrySeconds": self._var_int("restart_retry_seconds_var", 60),
            "restartMaxAttempts": self._var_int("restart_max_attempts_var", 3),
            "restartHideWindow": self._var_bool("restart_hide_window_var"),
            "auditTasksOnStart": self._var_bool("audit_tasks_on_start_var", True),
            "autoUpdateCheck": self._var_bool("auto_update_check_var", True),
            "autoOpenBoxes": self._var_bool("auto_open_boxes_var"),
            "autoBoxCheckIntervalMinutes": self._var_int("auto_box_interval_var", 1),
            "autoDeposit": self._var_bool("auto_deposit_unsynthable_var"),
            "autoDepositIntervalMinutes": self._var_int("auto_deposit_interval_var", 10),
            "autoDepositMinGrade": self._var_int("auto_deposit_min_grade_var", 3),
            "mainEnabled": self._var_bool("main_enabled_var"),
            "sameLevelSynthesis": self._var_bool("same_level_synthesis_var"),
            "synthesisIncludeStash": self._var_bool("synthesis_stash_var"),
            "autoCorrosion": self._var_bool("auto_corrosion_var"),
            "corrosionIncludeStash": self._var_bool("corrosion_stash_var"),
            "corrosionProtectPriceCny": self._var_float("corrosion_protect_price_var", 0.0),
            "corrosionIntervalMinutes": self._var_int("corrosion_interval_var", 5),
            "corrosionWarehouseThresholdPercent": self._var_int("corrosion_warehouse_threshold_var", 50),
            "corrosionPollutionThreshold": self._var_int("corrosion_pollution_threshold_var", 300),
            "corrosionProtectOffering": self._var_bool("corrosion_protect_offering_var", True),
            "corrosionProtectSoulstones": self._var_bool("corrosion_protect_soulstones_var", True),
            "corrosionProtectRelics": self._var_bool("corrosion_protect_relics_var", True),
            "corrosionProtectJackTickets": self._var_bool("corrosion_protect_jack_var", True),
            "autoTradeShip": self._var_bool("auto_trade_ship_var"),
            "autoTradeShipIntervalMinutes": self._var_int("auto_trade_ship_interval_var", 1),
            "autoTradeShipPriceMode": self._var("auto_trade_ship_price_mode_var", "价格区间"),
            "autoTradeShipMinPriceCny": self._var_float("auto_trade_ship_min_price_var", 1.0),
            "autoTradeShipMaxPriceCny": self._var_float("auto_trade_ship_max_price_var", 0.0),
            "autoBoss": self._var_bool("auto_boss_var"),
            "autoBossContinuousBattle": self._var_bool("auto_boss_continuous_battle_var"),
            "autoHalloweenEvent": self._var_bool("auto_halloween_event_var"),
            "materialDungeonTier": self._var("material_dungeon_tier_var", "最高可进"),
            "goldDungeonTier": self._var("gold_dungeon_tier_var", "最高可进"),
            "bossTicketCheckIntervalSeconds": max(6, self._var_int("ticket_check_interval_var", 60)),
            "mapSwitchMinimumIntervalSeconds": self._var_int("map_switch_interval_var", 10),
            "autoPlagueMap": self._var_bool("auto_plague_map_var"),
            "autoPlagueDifficulty": self._var("auto_plague_difficulty_var", "折磨"),
            "autoPlagueStageNo": self._var_int("auto_plague_stage_var", 1),
            "autoPlagueCheckIntervalSeconds": max(6, self._var_int("auto_plague_interval_var", 60)),
            "synthesisCategories": {
                "equipment": {"enabled": self._var_bool("equipment_var"), "maxGrade": self._var("equipment_grade_var", "")},
                "accessory": {"enabled": self._var_bool("accessory_var"), "maxGrade": self._var("accessory_grade_var", "")},
                "material": {"enabled": self._var_bool("material_var"), "maxGrade": self._var("material_grade_var", "")},
            },
            "corrosionRules": category_map("corrosion_category_enabled_vars", "corrosion_category_grade_vars"),
            "corrosionMatrix": self._effective_corrosion_matrix(),
            "synthesisMatrix": self._effective_synthesis_matrix(),
            "showDropPreview": False,
        }

    def _effective_corrosion_matrix(self):
        cfg = getattr(self.app, "cfg", None)
        saved = cfg.get("corrosionMatrix") if isinstance(cfg, dict) else None
        norm = _normalize_filter_matrix(saved, CORROSION_MATRIX_VALID)
        if norm is not None:
            return norm
        corr_map = self.controller.get("CORROSION_GRADE_LABEL_TO_VALUE") or {}
        rules = {}
        enabled_vars = getattr(self.app, "corrosion_category_enabled_vars", {}) or {}
        grade_vars = getattr(self.app, "corrosion_category_grade_vars", {}) or {}
        for key, var in enabled_vars.items():
            try:
                en = bool(var.get())
            except Exception:
                en = False
            try:
                gr = str(grade_vars[key].get()) if key in grade_vars else ""
            except Exception:
                gr = ""
            rules[key] = {"enabled": en, "maxGrade": gr}
        derived = _matrix_from_legacy_rules(rules, corr_map, CORROSION_MATRIX_VALID, True)
        if isinstance(cfg, dict):
            cfg["corrosionMatrix"] = derived
        return derived

    def _effective_synthesis_matrix(self):
        cfg = getattr(self.app, "cfg", None)
        saved = cfg.get("synthesisMatrix") if isinstance(cfg, dict) else None
        norm = _normalize_filter_matrix(saved, SYNTHESIS_MATRIX_VALID)
        if norm is not None:
            return norm
        rules = {
            "equipment": {"enabled": self._var_bool("equipment_var"), "maxGrade": self._var("equipment_grade_var", "")},
            "accessory": {"enabled": self._var_bool("accessory_var"), "maxGrade": self._var("accessory_grade_var", "")},
            "material": {"enabled": self._var_bool("material_var"), "maxGrade": self._var("material_grade_var", "")},
            "relic": {"enabled": False, "maxGrade": ""},
        }
        derived = _matrix_from_legacy_rules(rules, {}, SYNTHESIS_MATRIX_VALID, True)
        if isinstance(cfg, dict):
            cfg["synthesisMatrix"] = derived
        return derived

    def _apply_matrix_to_controller(self, target, matrix):
        app = self.app
        if not isinstance(getattr(app, "cfg", None), dict):
            app.cfg = {}
        if target == "corrosion":
            norm = _normalize_filter_matrix(matrix, CORROSION_MATRIX_VALID)
            if norm is None:
                raise ValueError("腐蚀矩阵格式无效")
            app.cfg["corrosionMatrix"] = norm
            enabled_vars = getattr(app, "corrosion_category_enabled_vars", {}) or {}
            grade_vars = getattr(app, "corrosion_category_grade_vars", {}) or {}
            val_to_label = self.controller.get("CORROSION_GRADE_VALUE_TO_LABEL") or {}
            for cat in ("equipment", "accessory", "material", "relic"):
                top = _highest_bit_index(norm.get(cat))
                if cat in enabled_vars:
                    enabled_vars[cat].set(top >= 0)
                if top >= 0 and cat in grade_vars and top in val_to_label:
                    grade_vars[cat].set(val_to_label[top])
            return norm
        if target == "synthesis":
            norm = _normalize_filter_matrix(matrix, SYNTHESIS_MATRIX_VALID)
            if norm is None:
                raise ValueError("合成矩阵格式无效")
            app.cfg["synthesisMatrix"] = norm
            cat_vars = {"equipment": "equipment_var", "accessory": "accessory_var", "material": "material_var"}
            grade_vars = {"equipment": "equipment_grade_var", "accessory": "accessory_grade_var", "material": "material_grade_var"}
            names = ["普通", "罕见", "稀有", "传奇", "不朽", "至宝", "超凡", "天界", "神圣"]
            for cat, vname in cat_vars.items():
                top = _highest_bit_index(norm.get(cat))
                var = getattr(app, vname, None)
                if var is not None:
                    var.set(top >= 0)
                gvar = getattr(app, grade_vars[cat], None)
                if top >= 0 and top < len(names) and gvar is not None:
                    opts = self._synthesis_grade_options()
                    chosen = None
                    val_fn = self.controller.get("synthesis_grade_value")
                    if callable(val_fn) and opts:
                        for opt in opts:
                            try:
                                if val_fn(opt, -1) == top:
                                    chosen = opt
                                    break
                            except Exception:
                                pass
                    if chosen is None:
                        chosen = names[top] + "及以下"
                    gvar.set(chosen)
            return norm
        raise ValueError("未知矩阵目标")

    def _synthesis_grade_options(self):
        fn = self.controller.get("synthesis_grade_options")
        if callable(fn):
            try:
                corr_enabled = self._var_bool("auto_corrosion_var")
                corr_map = self.controller.get("CORROSION_GRADE_LABEL_TO_VALUE") or {}
                corr_label = self._var("corrosion_grade_var", "")
                corr_val = corr_map.get(corr_label, 0)
                pairs = fn(corr_enabled, corr_val)
                if pairs:
                    return [str(label) for label, _ in pairs]
            except Exception:
                pass
        boxes = getattr(self.app, "synthesis_grade_boxes", None) or []
        if boxes:
            try:
                first = boxes[0]
                widget = first[1] if isinstance(first, (tuple, list)) and len(first) >= 2 else first
                values = widget.cget("values")
                if isinstance(values, str):
                    values = values.split()
                parsed = [str(value) for value in values if str(value)]
                if parsed:
                    return parsed
            except Exception:
                pass
        mapping = self.controller.get("GRADE_VALUE_TO_LABEL")
        if isinstance(mapping, dict) and mapping:
            try:
                return [str(mapping[key]) for key in sorted(mapping)]
            except Exception:
                pass
        return []

    def _corrosion_grade_options(self):
        try:
            return [str(key) for key in self.controller.get("CORROSION_GRADE_LABEL_TO_VALUE", {}).keys()]
        except Exception:
            return []

    def _challenge_targets(self):
        cfg = getattr(self.app, "cfg", {}) or {}
        options = []
        try:
            raw_options = self.controller.get("CHALLENGE_TARGET_OPTIONS") or ()
            for key, label, group, unit, default in raw_options:
                options.append({
                    "key": str(key),
                    "label": str(label),
                    "group": str(group),
                    "unit": str(unit),
                    "default": default,
                })
        except Exception:
            pass
        try:
            normalize = self.controller.get("normalize_challenge_targets")
            targets = normalize(cfg.get("challengeTargets"), cfg.get("autoBossMinStones", 1)) if callable(normalize) else {}
        except Exception:
            targets = {}
        return options, {
            str(key): {
                "enabled": bool(value.get("enabled")) if isinstance(value, dict) else False,
                "minCount": _safe_int(value.get("minCount") if isinstance(value, dict) else 0, 0),
            }
            for key, value in (targets or {}).items()
        }

    def _series(self):
        now = datetime.now()
        days = [(now.date() - timedelta(days=offset)) for offset in range(13, -1, -1)]
        buckets = {day.isoformat(): {"date": day.isoformat(), "label": day.strftime("%m/%d"), "boxes": 0, "drops": 0} for day in days}
        for record in getattr(self.app, "history_records", []) or []:
            if not isinstance(record, dict):
                continue
            stamp_ms = _safe_int(record.get("confirmedAt"), 0)
            if stamp_ms:
                day = datetime.fromtimestamp(stamp_ms / 1000).date().isoformat()
            else:
                raw = str(record.get("time") or "")
                day = raw[:10] if len(raw) >= 10 else ""
            bucket = buckets.get(day)
            if bucket is None:
                continue
            if record.get("kind") == "box":
                bucket["boxes"] += max(1, _safe_int(record.get("consumedCount"), 1))
            elif record.get("kind") == "box-loot":
                count = 0
                for item in record.get("produced") or []:
                    if isinstance(item, dict):
                        count += max(0, _safe_int(item.get("count"), 1))
                bucket["drops"] += count
        series = [buckets[day.isoformat()] for day in days]
        return {
            "boxesByDay": [{"date": row["date"], "label": row["label"], "value": row["boxes"]} for row in series],
            "dropsByDay": [{"date": row["date"], "label": row["label"], "value": row["drops"]} for row in series],
        }

    def _logs(self):
        widget = getattr(self.app, "log_text", None)
        if widget is None:
            return []
        try:
            text = widget.get("1.0", "end-1c")
            return [line for line in text.splitlines() if line.strip()][-MAX_LOG_LINES:]
        except Exception:
            return []

    def _clear_logs(self):
        widget = getattr(self.app, "log_text", None)
        if widget is not None:
            prev_state = None
            try:
                if hasattr(widget, "cget"):
                    prev_state = widget.cget("state")
                if hasattr(widget, "configure") and prev_state == "disabled":
                    widget.configure(state="normal")
            except Exception:
                prev_state = None
            try:
                if hasattr(widget, "delete"):
                    widget.delete("1.0", "end")
            finally:
                try:
                    if hasattr(widget, "configure") and prev_state == "disabled":
                        widget.configure(state="disabled")
                except Exception:
                    pass
        return {"cleared": True}

    def _item_catalog(self):
        catalog = self.controller.get("ITEM_CATALOG")
        return catalog if isinstance(catalog, dict) else {}

    def _catalog_item(self, item_id):
        row = self._item_catalog().get(str(item_id))
        if not isinstance(row, dict):
            return None
        return {
            "itemId": _safe_int(item_id, 0),
            "itemKey": str(item_id),
            "name": str(row.get("zh") or row.get("en") or ("物品编号 " + str(item_id))),
            "grade": str(row.get("gradeZh") or row.get("grade") or ""),
            "type": str(row.get("type") or row.get("gearType") or ""),
        }

    def _item_rule_state(self):
        cfg = getattr(self.app, "cfg", {}) or {}
        raw_ids = cfg.get("synthesisIgnoreItemIds") or []
        ids = []
        for value in raw_ids:
            text = str(value).strip()
            if text.isdigit() and text not in ids:
                ids.append(text)
        items = []
        for item_id in ids:
            entry = self._catalog_item(item_id)
            if entry is None:
                entry = {
                    "itemId": _safe_int(item_id, 0),
                    "itemKey": item_id,
                    "name": "物品编号 " + item_id,
                    "grade": "",
                    "type": "",
                }
            items.append(entry)
        return {"synthesisIgnoreItemIds": ids, "synthesisIgnoreItems": items}

    def _drain_notifications(self):
        sink = self.controller.get("_tbh_web_notifications")
        if not isinstance(sink, list):
            return
        while True:
            try:
                item = sink.pop(0)
            except IndexError:
                break
            except Exception:
                break
            if not isinstance(item, dict):
                continue
            self._notification_seq += 1
            self._notifications.append({
                "id": self._notification_seq,
                "level": str(item.get("level") or "info"),
                "title": _plain_ui_text(item.get("title") or "TBH 助手"),
                "message": _plain_ui_text(item.get("message") or ""),
                "at": time.time(),
            })
        if len(self._notifications) > 40:
            self._notifications = self._notifications[-40:]

    def _build_state(self):
        self._drain_notifications()
        app = self.app
        backend = getattr(app, "backend", None)
        connected = False
        connection_count = 0
        if backend is not None:
            try:
                connected = bool(backend.connected())
            except Exception:
                connected = False
            try:
                connection_count = _safe_int(backend.connection_count(), 0)
            except Exception:
                connection_count = 0
        native_window, window_maximized = self._web_window_state()
        challenge_options, challenge_targets = self._challenge_targets()
        grade_rows = []
        for row in self._tree_rows("drop_grade_tree"):
            values = row["values"]
            if len(values) >= 3:
                grade_rows.append({
                    "grade": values[0],
                    "count": _safe_int(values[1], 0),
                    "probability": values[2],
                })
        drop_rows = []
        for row in self._tree_rows("drop_records_tree"):
            values = row["values"]
            if len(values) >= 5:
                drop_rows.append({
                    "grade": values[0],
                    "item": values[1],
                    "count": _safe_int(values[2], 0),
                    "map": values[3],
                    "time": values[4],
                })
        rare_rows = []
        for row in self._tree_rows("rare_drop_tree"):
            values = row["values"]
            if len(values) >= 6:
                rare_rows.append({
                    "grade": values[0],
                    "item": values[1],
                    "price": values[2],
                    "count": _safe_int(values[3], 0),
                    "map": values[4],
                    "time": values[5],
                })
        account_rows = self._accounts()
        corrosion_rows = []
        for row in self._tree_rows("corrosion_accounts_tree"):
            values = row["values"]
            if len(values) >= 7:
                corrosion_rows.append({
                    "account": self._friendly_account_name(values[0], account_rows),
                    "pollution": values[1],
                    "pollutionRule": values[2],
                    "warehouse": values[3],
                    "warehouseRule": values[4],
                    "result": values[5],
                    "updated": values[6],
                    "tags": row["tags"],
                })
        warehouse_rows = []
        for row in getattr(app, "_warehouse_card_rows", []) or []:
            if not isinstance(row, dict):
                continue
            warehouse_rows.append({
                "itemId": _safe_int(row.get("itemId"), 0),
                "grade": str(row.get("grade") or ""),
                "quantity": _safe_int(row.get("quantity"), 0),
                "type": str(row.get("type") or ""),
                "name": str(row.get("name") or ""),
                "deferredQuantity": _safe_int(row.get("deferredQuantity"), 0),
                "deferredUntil": _safe_int(row.get("deferredUntil"), 0),
                "priceText": str(row.get("priceText") or ""),
                "priceValue": row.get("priceValue") if isinstance(row.get("priceValue"), (int, float)) else None,
            })
        stats_values = getattr(app, "stat_value_vars", {}) or {}
        recent_boxes = _safe_int(
            stats_values.get("24小时宝箱").get() if stats_values.get("24小时宝箱") is not None else 0, 0
        )
        total_boxes = _safe_int(
            stats_values.get("累计宝箱").get() if stats_values.get("累计宝箱") is not None else 0, 0
        )
        drop_total = sum(row["count"] for row in grade_rows)
        rare_total = sum(row["count"] for row in rare_rows)
        return {
            "apiVersion": 1,
            "version": self.version,
            "timestamp": time.time(),
            "uiPage": self._web_page,
            "connected": connected,
            "connectionCount": connection_count,
            "licenseValid": bool(getattr(app, "license_valid", False)),
            "gameWindowsHidden": bool(getattr(app, "_ui_game_windows_hidden", False)),
            "nativeWindow": native_window,
            "windowMaximized": window_maximized,
            "status": _plain_ui_text(self._var("status_var", "等待游戏连接")),
            "autoState": _plain_ui_text(self._var("auto_state_var", "自动化已停止")),
            "corrosionSummary": str(self._var("corrosion_summary_var", "未启用")),
            "footerStatus": _plain_ui_text(self._var("footer_status_var", "就绪")),
            "updateStatus": str(self._var("update_status_var", "尚未检测")),
            "accountCountLabel": _plain_ui_text(self._var("account_count_var", "")),
            "accountEmptyMessage": _plain_ui_text(self._var("account_empty_var", "")),
            "accounts": account_rows,
            "config": self._config(),
            "synthesisGradeOptions": self._synthesis_grade_options(),
            "corrosionGradeOptions": self._corrosion_grade_options(),
            "corrosion": {
                "status": str(self._var("corrosion_status_var", "")),
                "rows": corrosion_rows,
            },
            "warehouse": {
                "status": str(self._var("warehouse_status_var", "")),
                "detail": str(self._var("warehouse_detail_var", "")),
                "accounts": list((getattr(getattr(app, "warehouse_account_combo", None), "cget", lambda _k: ())("values") or ())),
                "selectedAccount": str(self._var("warehouse_account_var", "全部账号")),
                "search": str(self._var("warehouse_search_var", "")),
                "grade": str(self._var("warehouse_grade_var", "全部品质")),
                "type": str(self._var("warehouse_type_var", "全部类型")),
                "order": str(self._var("warehouse_order_var", "品质降序")),
                "rows": warehouse_rows,
            },
            "stats": {
                "recentBoxes": recent_boxes,
                "totalBoxes": total_boxes,
                "dropTotal": drop_total,
                "rareTotal": rare_total,
                "gradeRows": grade_rows,
                "dropRows": drop_rows,
                "rareRows": rare_rows,
                "gradeStatus": str(self._var("drop_grade_status_var", "")),
                "dropStatus": str(self._var("drop_records_status_var", "")),
                "rareStatus": str(self._var("rare_drop_status_var", "")),
                "series": self._series(),
            },
            "map": {
                "challengeSummary": _plain_ui_text(self._var("challenge_summary_var", "")),
                "challengeOptions": challenge_options,
                "challengeTargets": challenge_targets,
            },
            "itemRules": self._item_rule_state(),
            "logs": self._logs(),
            "notifications": list(self._notifications),
        }

    def _update_state(self, force=False):
        now = time.monotonic()
        if not force and self._state and now - self._state_built_at < 0.5:
            return
        try:
            state = self._build_state()
        except Exception as exc:
            self._log("webui", "state-failed", {"error": str(exc), "trace": traceback.format_exc()[-1200:]})
            state = dict(self._state)
            state["timestamp"] = time.time()
        with self._state_lock:
            self._state = state
        self._state_built_at = now

    # --------------------------------------------------------------- actions
    def _require_var(self, name):
        variable = getattr(self.app, name, None)
        if variable is None:
            raise ValueError("当前控制器没有提供这项设置")
        return variable

    def _invoke_button_by_text(self, text):
        app = self.app
        stack = [app]
        while stack:
            widget = stack.pop(0)
            try:
                stack.extend(widget.winfo_children())
                if str(widget.cget("text")).strip() == text:
                    if str(widget.cget("state")) != "disabled":
                        widget.invoke()
                        return True
            except Exception:
                continue
        return False

    def _handle_config_set(self, key, value):
        spec = CONFIG_SPECS.get(key)
        if spec is None:
            if key in CHOICE_SPECS:
                spec = CHOICE_SPECS[key]
            else:
                raise ValueError("未知设置项：" + str(key))
        variable = self._require_var(spec[0])
        kind = spec[1]
        if kind == "switch":
            variable.set(bool(value))
        elif kind == "number":
            minimum, maximum = spec[3], spec[4]
            if spec[0] in ("corrosion_warehouse_threshold_var",):
                number = _safe_int(value, -1)
            elif spec[0] in ("corrosion_protect_price_var", "auto_trade_ship_min_price_var", "auto_trade_ship_max_price_var"):
                number = _safe_float(value, -1.0)
                if number < 0:
                    raise ValueError("数值不能小于 0")
            else:
                number = _safe_int(value, -1)
            if number < 0:
                raise ValueError("请输入有效数值")
            if minimum is not None and number < minimum:
                number = minimum
            if maximum is not None and number > maximum:
                number = maximum
            variable.set(_fmt_number(number) if isinstance(number, float) else str(number))
        elif kind == "choice":
            text = str(value)
            if text not in spec[3]:
                raise ValueError("不支持的选项")
            variable.set(text)
        else:
            variable.set(str(value))
        callback_name = spec[2]
        callback = getattr(self.app, callback_name, None)
        if callback_name == "set_auto_update_check":
            callback = getattr(self.app, "set_auto_update_check", None)
            if callable(callback):
                callback(bool(value))
        elif callable(callback):
            callback()
        if len(spec) > 5 and spec[5] == "refresh_corrosion":
            try:
                self._invoke_button_by_text("刷新账号资源")
            except Exception:
                pass
        return {"key": key, "value": value}

    def _handle_action(self, action, payload):
        app = self.app
        if action == "page.enter":
            page = str(payload.get("page") or "overview")
            self._web_page = page
            hidden = PAGE_TO_HIDDEN.get(page)
            if hidden and hasattr(app, "_ui_select_page"):
                app._ui_select_page(hidden)
                if page == "accounts" and hasattr(app, "_ui_request_account_dashboard"):
                    app._ui_request_account_dashboard(True, manual=True)
                elif page == "warehouse" and getattr(app, "_ui_warehouse_last_refresh", 0) and hasattr(app, "_ui_refresh_warehouse"):
                    app._ui_refresh_warehouse(False)
                elif page == "stats" and hasattr(app, "_ui_refresh_drop_statistics"):
                    app._ui_refresh_drop_statistics(False)
            return {"page": page}
        if action == "config.set":
            return self._handle_config_set(str(payload.get("key") or ""), payload.get("value"))
        if action == "synthesis.category.set":
            category = str(payload.get("category") or "")
            enabled_vars = {
                "equipment": "equipment_var",
                "accessory": "accessory_var",
                "material": "material_var",
            }
            grade_vars = {
                "equipment": "equipment_grade_var",
                "accessory": "accessory_grade_var",
                "material": "material_grade_var",
            }
            if category not in enabled_vars:
                raise ValueError("未知合成类别")
            if "enabled" in payload:
                self._require_var(enabled_vars[category]).set(bool(payload.get("enabled")))
            if "maxGrade" in payload:
                grade = str(payload.get("maxGrade") or "")
                options = self._synthesis_grade_options()
                if options and grade not in options:
                    val_fn = self.controller.get("synthesis_grade_value")
                    mapped = None
                    if callable(val_fn):
                        try:
                            target_val = val_fn(grade, -1)
                            if target_val >= 0:
                                for opt in options:
                                    if val_fn(opt, -1) == target_val:
                                        mapped = opt
                                        break
                        except Exception:
                            mapped = None
                    if mapped is None:
                        raise ValueError("未知合成品级")
                    grade = mapped
                self._require_var(grade_vars[category]).set(grade)
            callback = getattr(app, "on_rule_changed", None)
            if callable(callback):
                callback()
            return {"category": category}
        if action == "corrosion.rule.set":
            category = str(payload.get("category") or "")
            enabled_vars = getattr(app, "corrosion_category_enabled_vars", {}) or {}
            grade_vars = getattr(app, "corrosion_category_grade_vars", {}) or {}
            if category not in enabled_vars:
                raise ValueError("未知腐蚀类别")
            if "enabled" in payload:
                enabled_vars[category].set(bool(payload.get("enabled")))
            if "maxGrade" in payload:
                grade = str(payload.get("maxGrade") or "")
                options = self._corrosion_grade_options()
                if options and grade not in options:
                    raise ValueError("未知腐蚀品级")
                grade_vars[category].set(grade)
            callback = getattr(app, "on_rule_changed", None)
            if callable(callback):
                callback()
            return {"category": category}
        if action == "matrix.save":
            target = str(payload.get("target") or "")
            matrix = payload.get("matrix")
            if target not in ("corrosion", "synthesis") or not isinstance(matrix, dict):
                raise ValueError("矩阵设置参数无效")
            saved = self._apply_matrix_to_controller(target, matrix)
            callback = getattr(app, "on_rule_changed", None)
            if callable(callback):
                callback()
            return {"target": target, "matrix": saved}
        if action == "matrix.importFromGame":
            target = str(payload.get("target") or "both")
            if target not in ("corrosion", "synthesis", "both"):
                raise ValueError("无效的导入目标")
            backend = getattr(app, "backend", None)
            if backend is None or not getattr(backend, "connected", lambda: False)():
                raise ValueError("请先连接运行中的游戏，再从游戏导入自动填充设置")
            results, rpc_errors = backend.rpc_all("readcubefillfilters")
            parsed = None
            for _pid, raw in (results or {}).items():
                try:
                    obj = json.loads(raw) if isinstance(raw, str) else raw
                except Exception:
                    continue
                if isinstance(obj, dict) and obj.get("ok"):
                    parsed = obj
                    break
            if not parsed:
                err_msg = ""
                if isinstance(rpc_errors, dict) and rpc_errors:
                    err_msg = str(next(iter(rpc_errors.values())))
                raise ValueError("读取游戏自动填充设置失败" + (f"：{err_msg}" if err_msg else ""))
            imported = {}
            if target in ("corrosion", "both") and isinstance(parsed.get("corrosion"), dict):
                imported["corrosion"] = self._apply_matrix_to_controller("corrosion", parsed["corrosion"])
            if target in ("synthesis", "both") and isinstance(parsed.get("synthesis"), dict):
                imported["synthesis"] = self._apply_matrix_to_controller("synthesis", parsed["synthesis"])
                same_lv = parsed.get("sameLevelSynthesis")
                if isinstance(same_lv, bool) and getattr(app, "same_level_synthesis_var", None) is not None:
                    app.same_level_synthesis_var.set(same_lv)
            callback = getattr(app, "on_rule_changed", None)
            if callable(callback):
                callback()
            return {"imported": True, "target": target, "matrices": imported}
        if action == "matrix.syncToGame":
            target = str(payload.get("target") or "synthesis")
            if target not in ("corrosion", "synthesis", "both"):
                raise ValueError("无效的同步目标")
            backend = getattr(app, "backend", None)
            if backend is None or not getattr(backend, "connected", lambda: False)():
                raise ValueError("请先连接运行中的游戏，再同步到游戏魔方")
            sync_payload = {}
            if target in ("synthesis", "both"):
                sync_payload["synthesis"] = self._effective_synthesis_matrix()
                sync_payload["sameLevelSynthesis"] = self._var_bool("same_level_synthesis_var")
            if target in ("corrosion", "both"):
                sync_payload["corrosion"] = self._effective_corrosion_matrix()
            results, rpc_errors = backend.rpc_all("synccubefillfilters", json.dumps(sync_payload, ensure_ascii=False))
            synced_count = 0
            for _pid, raw in (results or {}).items():
                try:
                    obj = json.loads(raw) if isinstance(raw, str) else raw
                    if isinstance(obj, dict) and obj.get("ok"):
                        synced_count += 1
                except Exception:
                    pass
            if synced_count <= 0:
                err_msg = ""
                if isinstance(rpc_errors, dict) and rpc_errors:
                    err_msg = str(next(iter(rpc_errors.values())))
                raise ValueError("同步到游戏魔方失败" + (f"：{err_msg}" if err_msg else ""))
            return {"synced": True, "count": synced_count}
        if action == "challenge.save":
            rules = payload.get("rules")
            if not isinstance(rules, dict):
                raise ValueError("挑战设置格式无效")
            callback = getattr(app, "update_challenge_config", None)
            if not callable(callback):
                raise ValueError("当前控制器不支持挑战设置")
            callback(rules)
            return {"saved": True}
        if action == "accounts.connect":
            if hasattr(app, "attach_async"):
                app.attach_async()
            return {"requested": True}
        if action == "accounts.refresh":
            if hasattr(app, "refresh_account_cards"):
                app.refresh_account_cards()
            if hasattr(app, "_ui_request_account_dashboard"):
                app._ui_request_account_dashboard(True, manual=True)
            return {"requested": True}
        if action == "accounts.toggleWindow":
            pid = _safe_int(payload.get("pid"), 0)
            if pid <= 0:
                raise ValueError("找不到这个游戏窗口")
            if hasattr(app, "_ui_toggle_process_windows"):
                app._ui_toggle_process_windows(pid)
            return {"pid": pid}
        if action == "accounts.frame":
            pid = _safe_int(payload.get("pid"), 0)
            mode = str(payload.get("mode") or "读取当前")
            if pid <= 0 or mode not in ("读取当前", "不限", "10 FPS", "15 FPS", "30 FPS"):
                raise ValueError("无效的锁帧设置")
            variable = (getattr(app, "_account_frame_vars", {}) or {}).get(pid)
            if variable is not None:
                variable.set(mode)
            if hasattr(app, "_ui_request_process_frame_limit"):
                app._ui_request_process_frame_limit(pid, mode != "读取当前")
            return {"pid": pid, "mode": mode}
        if action == "accounts.sandbox.options":
            discover = self.controller.get("discover_sandboxie_boxes")
            boxes = []
            if callable(discover):
                try:
                    discovered = discover()
                    boxes = [str(value) for value in discovered or []]
                except Exception as exc:
                    raise ValueError("读取多开窗口失败：" + str(exc)) from exc
            selected = (getattr(app, "cfg", {}) or {}).get("autoStartSandboxBoxes") or []
            return {"boxes": boxes, "selected": [str(value) for value in selected]}
        if action == "accounts.sandbox.save":
            boxes = payload.get("boxes") or []
            if not isinstance(boxes, list):
                raise ValueError("多开窗口列表无效")
            callback = getattr(app, "save_sandbox_startup_boxes", None)
            if callable(callback):
                callback([str(value) for value in boxes])
            return {"boxes": boxes}
        if action == "account.dashboard":
            if hasattr(app, "_ui_request_account_dashboard"):
                app._ui_request_account_dashboard(True, manual=True)
            return {"requested": True}
        if action == "corrosion.refresh":
            if not self._invoke_button_by_text("刷新账号资源"):
                if hasattr(app, "after"):
                    app.after(200, lambda: self._invoke_button_by_text("刷新账号资源"))
            return {"requested": True}
        if action == "warehouse.refresh":
            if hasattr(app, "_ui_refresh_warehouse"):
                app._ui_refresh_warehouse(True)
            return {"requested": True}
        if action == "warehouse.prices":
            if not self._invoke_button_by_text("查询报价") and hasattr(app, "_ui_refresh_warehouse"):
                app._ui_refresh_warehouse(True)
            return {"requested": True}
        if action == "warehouse.filter":
            filter_name = str(payload.get("name") or "")
            value = str(payload.get("value") or "")
            self._require_var("warehouse_" + filter_name + "_var").set(value)
            if filter_name == "account" and hasattr(app, "_ui_refresh_warehouse"):
                app._ui_refresh_warehouse(False)
            elif hasattr(app, "_ui_render_warehouse"):
                app._ui_render_warehouse()
            return {"filter": filter_name, "value": value}
        if action == "warehouse.tradeShipOnce":
            button = getattr(app, "manual_trade_ship_button", None)
            if button is not None:
                button.invoke()
            return {"requested": True}
        if action == "catalog.search":
            query = str(payload.get("query") or "").strip().lower()
            if not query:
                return {"items": []}
            catalog = self._item_catalog()
            matches = []
            for key, row in catalog.items():
                if not isinstance(row, dict):
                    continue
                name = str(row.get("zh") or row.get("en") or "")
                haystack = name.lower()
                if query not in haystack and query not in str(key):
                    continue
                entry = self._catalog_item(key)
                if entry is not None:
                    matches.append(entry)
                if len(matches) >= 160:
                    break
            matches.sort(key=lambda row: (
                0 if row["name"].lower().startswith(query) else 1,
                len(row["name"]),
                row["name"],
            ))
            return {"items": matches[:40]}
        if action == "itemRule.save":
            key = str(payload.get("key") or "")
            if key != "synthesisIgnoreItemIds":
                raise ValueError("不支持的物品规则")
            raw_ids = payload.get("itemIds")
            if not isinstance(raw_ids, list):
                raise ValueError("物品规则格式无效")
            ids = []
            for value in raw_ids:
                text = str(value).strip()
                if text.isdigit() and text != "0" and len(text) <= 20 and text not in ids:
                    ids.append(text)
            ids = sorted(ids, key=lambda value: (len(value), value))[:500]
            callback = getattr(app, "update_item_id_rule", None)
            if not callable(callback):
                raise ValueError("当前控制器不支持物品规则")
            callback(key, ids, "合成忽略")
            return {"count": len(ids)}
        if action == "stats.reset":
            return self._reset_statistics()
        if action == "stats.refresh":
            if hasattr(app, "_ui_refresh_drop_statistics"):
                app._ui_refresh_drop_statistics(True)
            return {"requested": True}
        if action == "logs.clear":
            return self._clear_logs()
        if action == "logs.openFolder":
            callback = getattr(app, "open_log_dir", None)
            if callable(callback):
                callback()
            return {"opened": True}
        if action == "logs.openDiagnostics":
            callback = getattr(app, "open_diagnostic_log_folder", None)
            if callable(callback):
                callback()
            return {"opened": True}
        if action == "config.open":
            callback = getattr(app, "open_config_file", None)
            if callable(callback):
                callback()
            return {"opened": True}
        if action == "config.reload":
            callback = getattr(app, "reload_config", None)
            if callable(callback):
                callback()
            return {"reloaded": True}
        if action == "config.reset":
            callback = getattr(app, "reset_default_config", None)
            if callable(callback):
                callback()
            return {"reset": True}
        if action == "update.check":
            callback = getattr(app, "check_github_update", None)
            if callable(callback):
                callback(manual=True)
                return {"requested": True}
            raise ValueError("当前控制器不支持版本检测")
        if action == "open.link":
            url = str(payload.get("url") or "")
            if not url.startswith(("https://", "http://")):
                raise ValueError("无效的链接")
            opener = getattr(app, "_open_external_link", None)
            if callable(opener):
                opener(url)
            else:
                os.startfile(url)
            return {"opened": True}
        if action == "top.start":
            callback = getattr(app, "_ui_start_automation", None)
            if callable(callback):
                callback()
            else:
                button = getattr(app, "auto_start_button", None)
                if button is not None:
                    button.invoke()
            return {"started": True}
        if action == "top.startGame":
            callback = getattr(app, "begin_auto_start", None)
            if callable(callback):
                callback()
            return {"started": True}
        if action == "top.stopAll":
            callback = getattr(app, "_ui_stop_all", None)
            if callable(callback):
                callback()
            return {"stopped": True}
        if action == "top.toggleWindows":
            callback = getattr(app, "_ui_toggle_game_windows", None)
            if callable(callback):
                callback()
            return {"toggled": True}
        if action in ("window.minimize", "window.toggleMaximize", "window.close"):
            if not self._native_window:
                raise ValueError("当前不是桌面应用窗口")
            hwnd = self._find_web_handle()
            if not hwnd:
                raise ValueError("未找到客户端窗口")
            user32 = ctypes.WinDLL("user32", use_last_error=True)
            user32.ShowWindow.argtypes = [wintypes.HWND, ctypes.c_int]
            user32.ShowWindow.restype = ctypes.c_bool
            user32.IsZoomed.argtypes = [wintypes.HWND]
            user32.IsZoomed.restype = ctypes.c_bool
            user32.GetWindowRect.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]
            user32.GetWindowRect.restype = ctypes.c_bool
            user32.SetWindowPos.argtypes = [
                wintypes.HWND, wintypes.HWND, ctypes.c_int, ctypes.c_int,
                ctypes.c_int, ctypes.c_int, ctypes.c_uint,
            ]
            user32.SetWindowPos.restype = ctypes.c_bool
            if action == "window.minimize":
                self._window_was_minimized = True
                user32.ShowWindow(hwnd, 6)  # SW_MINIMIZE
                return {"minimized": True}
            if action == "window.toggleMaximize":
                maximized = bool(user32.IsZoomed(hwnd))
                if maximized:
                    user32.ShowWindow(hwnd, 9)  # SW_RESTORE
                    saved = self._normal_window_rect
                    if saved:
                        user32.SetWindowPos(
                            hwnd, 0, saved[0], saved[1], saved[2], saved[3],
                            0x0004 | 0x0010,
                        )
                else:
                    rect = wintypes.RECT()
                    if user32.GetWindowRect(hwnd, ctypes.byref(rect)):
                        width = rect.right - rect.left
                        height = rect.bottom - rect.top
                        if width > 0 and height > 0:
                            self._normal_window_rect = (rect.left, rect.top, width, height)
                    user32.ShowWindow(hwnd, 3)  # SW_MAXIMIZE
                    self._window_was_maximized = True
                return {"maximized": not maximized}
            user32.PostMessageW.argtypes = [wintypes.HWND, ctypes.c_uint, wintypes.WPARAM, wintypes.LPARAM]
            user32.PostMessageW.restype = ctypes.c_bool
            user32.PostMessageW(hwnd, 0x0010, 0, 0)  # WM_CLOSE
            return {"closed": True}
        if action == "top.exit":
            self.app.after(120, self.request_exit)
            return {"exiting": True}
        raise ValueError("未知操作：" + str(action))

    def _reset_statistics(self):
        app = self.app
        for name in (
            "history_records", "history_ids", "rare_drop_records",
            "_rare_drop_ids", "_rare_drop_sources", "_rare_drop_pending",
        ):
            value = getattr(app, name, None)
            try:
                if isinstance(value, (list, dict, set)):
                    value.clear()
                elif value is not None:
                    setattr(app, name, None)
            except Exception:
                pass
        try:
            app._rare_drop_retry_after = 0.0
        except Exception:
            pass
        cleared_files = 0
        history_path = self.controller.get("HISTORY_PATH")
        paths = []
        if history_path is not None:
            path = Path(history_path)
            paths.extend((path, path.with_name("auto_synthesis_rare_drops.jsonl")))
        for path in paths:
            try:
                if path.exists():
                    path.write_text("", encoding="utf-8")
                    cleared_files += 1
            except OSError:
                pass
        try:
            refresh = getattr(app, "_ui_refresh_drop_statistics", None)
            if callable(refresh):
                refresh(True)
        except Exception:
            pass
        try:
            app.thread_log("统计数据已通过桌面界面重置，历史记录已清空。")
        except Exception:
            pass
        return {"clearedFiles": cleared_files}

    # --------------------------------------------------------------- server
    def _send_http(self, connection, status, headers, body, head_only=False):
        reasons = {
            200: "OK",
            400: "Bad Request",
            403: "Forbidden",
            404: "Not Found",
            405: "Method Not Allowed",
            413: "Payload Too Large",
            431: "Request Header Fields Too Large",
            500: "Internal Server Error",
        }
        lines = [f"HTTP/1.0 {status} {reasons.get(status, 'OK')}"]
        merged = dict(headers)
        merged.setdefault("Content-Length", str(len(body)))
        merged.setdefault("Connection", "close")
        merged.setdefault("X-Content-Type-Options", "nosniff")
        for key, value in merged.items():
            lines.append(f"{key}: {value}")
        packet = ("\r\n".join(lines) + "\r\n\r\n").encode("iso-8859-1", "replace")
        if not head_only:
            packet += body
        try:
            connection.sendall(packet)
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass

    def _send_json(self, connection, status, payload, head_only=False):
        body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self._send_http(
            connection,
            status,
            {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "no-store",
            },
            body,
            head_only=head_only,
        )

    def _send_file(self, connection, path, cache=False, head_only=False):
        try:
            body = path.read_bytes()
        except OSError:
            self._send_json(connection, 404, {"ok": False, "error": "not found"}, head_only=head_only)
            return
        content_type = mimetypes.guess_type(str(path))[0] or "application/octet-stream"
        self._send_http(
            connection,
            200,
            {
                "Content-Type": content_type,
                "Cache-Control": "public, max-age=31536000, immutable" if cache else "no-cache",
            },
            body,
            head_only=head_only,
        )

    def _authorized(self, query, headers):
        supplied = headers.get("x-tbh-token") or (query.get("token") or [""])[0]
        return secrets.compare_digest(str(supplied), self.token)

    def _dispatch(self, connection, method, path, query, headers, body, head_only=False):
        if method == "POST":
            if path not in ("/api/action", "/api/window/drag"):
                self._send_json(connection, 404, {"ok": False, "error": "not found"}, head_only=head_only)
                return
            if not self._authorized(query, headers):
                self._send_json(connection, 403, {"ok": False, "error": "forbidden"}, head_only=head_only)
                return
            if path == "/api/window/drag":
                if os.environ.get("TBH_WEBUI_DEBUG") == "1":
                    self._log("webui", "drag-request", {})
                self._drag_web_window()
                self._send_json(connection, 200, {"ok": True}, head_only=head_only)
                return
            if not body or len(body) > MAX_ACTION_BODY:
                self._send_json(connection, 400, {"ok": False, "error": "invalid request body"}, head_only=head_only)
                return
            try:
                payload = json.loads(body.decode("utf-8"))
            except Exception:
                self._send_json(connection, 400, {"ok": False, "error": "invalid json"}, head_only=head_only)
                return
            if not isinstance(payload, dict):
                self._send_json(connection, 400, {"ok": False, "error": "invalid json"}, head_only=head_only)
                return
            action = str(payload.get("action") or "")
            if not action:
                self._send_json(connection, 400, {"ok": False, "error": "missing action"}, head_only=head_only)
                return
            result = self.submit_action(action, payload.get("payload") or {})
            self._send_json(connection, 200 if result.get("ok") else 400, result, head_only=head_only)
            return
        if method not in ("GET", "HEAD"):
            self._send_json(connection, 405, {"ok": False, "error": "method not allowed"}, head_only=head_only)
            return
        if path == "/api/health":
            self._send_json(connection, 200, {"ok": True, "version": self.version}, head_only=head_only)
            return
        if path == "/api/state":
            if not self._authorized(query, headers):
                self._send_json(connection, 403, {"ok": False, "error": "forbidden"}, head_only=head_only)
                return
            with self._state_lock:
                state = self._state
            self._send_json(connection, 200, {"ok": True, "state": state}, head_only=head_only)
            return
        if path.startswith("/api/icon/"):
            if not self._authorized(query, headers):
                self._send_json(connection, 403, {"ok": False, "error": "forbidden"}, head_only=head_only)
                return
            raw_id = path.rsplit("/", 1)[-1].split(".", 1)[0]
            if not raw_id.isdigit():
                self._send_json(connection, 404, {"ok": False, "error": "not found"}, head_only=head_only)
                return
            try:
                icon_path = self.controller.get("item_icon_path")
                icon = Path(icon_path(int(raw_id))) if callable(icon_path) else None
            except Exception:
                icon = None
            if icon is None or not icon.is_file():
                self._send_json(connection, 404, {"ok": False, "error": "icon not found"}, head_only=head_only)
                return
            self._send_file(connection, icon, cache=True, head_only=head_only)
            return
        if path in ("/", "/index.html"):
            self._send_file(connection, self.dist_dir / "index.html", head_only=head_only)
            return
        relative = path.lstrip("/")
        candidate = (self.dist_dir / relative).resolve()
        root = self.dist_dir.resolve()
        if root not in candidate.parents and candidate != root:
            self._send_json(connection, 404, {"ok": False, "error": "not found"}, head_only=head_only)
            return
        if candidate.is_file():
            self._send_file(connection, candidate, cache="/assets/" in path, head_only=head_only)
            return
        self._send_json(connection, 404, {"ok": False, "error": "not found"}, head_only=head_only)


def install(app, webui_dir, controller, fallback=None):
    host = WebHost(app, webui_dir, controller)
    app._web_shell = host

    def start_host():
        try:
            host.start()
        except Exception as exc:
            host._log("webui", "start-exception", {"error": str(exc)})
            try:
                host._stop_event.set()
                if host._tray is not None:
                    host._tray.stop()
            except Exception:
                pass
            if callable(fallback):
                fallback(str(exc))

    app.after(150, start_host)
    return host
