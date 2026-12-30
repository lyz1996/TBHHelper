import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@heroui/react";
import { fetchState, postAction, PREVIEW_MODE } from "./api";
import { AppContext, type AppContextValue, type ToastLevel } from "./app-context";
import { previewState } from "./demo";
import type { ApiResult, AppState, PageKey } from "./types";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import {
  AppMark,
  ConnectionBanner,
  LoadingScreen,
  PreviewBanner,
  ToastCard,
} from "./components/primitives";
import { OverviewPage } from "./pages/OverviewPage";
import { AccountsPage } from "./pages/AccountsPage";
import { BoxesPage } from "./pages/BoxesPage";
import { SynthesisPage } from "./pages/SynthesisPage";
import { CorrosionPage } from "./pages/CorrosionPage";
import { WarehousePage } from "./pages/WarehousePage";
import { StatsPage } from "./pages/StatsPage";
import { MapPage } from "./pages/MapPage";
import { LogsPage } from "./pages/LogsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { HelpPage } from "./pages/HelpPage";

const VALID_PAGES: PageKey[] = [
  "overview",
  "accounts",
  "boxes",
  "synthesis",
  "corrosion",
  "warehouse",
  "stats",
  "map",
  "logs",
  "settings",
  "help",
];

interface ToastItem {
  id: number;
  level: ToastLevel;
  title: string;
  message?: string;
}

function initialPage(): PageKey {
  const hash = window.location.hash.replace(/^#\/?/, "").split("?")[0];
  return (VALID_PAGES as string[]).includes(hash) ? (hash as PageKey) : "overview";
}

function applyPreviewAction(
  previous: AppState,
  action: string,
  payload: Record<string, unknown>,
): AppState {
  if (action === "config.set") {
    const key = String(payload.key ?? "");
    if (key && key in previous.config) {
      return {
        ...previous,
        config: { ...previous.config, [key]: payload.value },
      };
    }
  }
  if (action === "synthesis.category.set") {
    const category = String(payload.category ?? "");
    if (category) {
      const current = previous.config.synthesisCategories;
      const target = category as keyof typeof current;
      return {
        ...previous,
        config: {
          ...previous.config,
          synthesisCategories: {
            ...current,
            [target]: {
              enabled:
                "enabled" in payload
                  ? Boolean(payload.enabled)
                  : current[target]?.enabled ?? false,
              maxGrade:
                "maxGrade" in payload
                  ? String(payload.maxGrade)
                  : current[target]?.maxGrade ?? "",
            },
          },
        },
      };
    }
  }
  if (action === "matrix.save") {
    const target = String(payload.target ?? "");
    const matrix = payload.matrix as AppState["config"]["corrosionMatrix"] | undefined;
    if (matrix && typeof matrix === "object") {
      if (target === "corrosion") {
        return { ...previous, config: { ...previous.config, corrosionMatrix: matrix } };
      }
      if (target === "synthesis") {
        return { ...previous, config: { ...previous.config, synthesisMatrix: matrix } };
      }
    }
  }
  if (action === "corrosion.rule.set") {
    const category = String(payload.category ?? "");
    if (category) {
      const current = previous.config.corrosionRules[category] ?? {
        enabled: false,
        maxGrade: "",
      };
      return {
        ...previous,
        config: {
          ...previous.config,
          corrosionRules: {
            ...previous.config.corrosionRules,
            [category]: {
              enabled:
                "enabled" in payload ? Boolean(payload.enabled) : current.enabled,
              maxGrade:
                "maxGrade" in payload ? String(payload.maxGrade) : current.maxGrade,
            },
          },
        },
      };
    }
  }
  if (action === "warehouse.filter") {
    const name = String(payload.name ?? "");
    const value = String(payload.value ?? "");
    const mapping: Record<string, keyof AppState["warehouse"]> = {
      account: "selectedAccount",
      search: "search",
      grade: "grade",
      type: "type",
      order: "order",
    };
    const key = mapping[name];
    if (key) {
      return {
        ...previous,
        warehouse: { ...previous.warehouse, [key]: value },
      };
    }
  }
  if (action === "challenge.save") {
    const rules = payload.rules;
    if (rules && typeof rules === "object") {
      return {
        ...previous,
        map: {
          ...previous.map,
          challengeTargets: rules as AppState["map"]["challengeTargets"],
        },
      };
    }
  }
  if (action === "itemRule.save") {
    const rawIds = Array.isArray(payload.itemIds) ? payload.itemIds : [];
    const ids = Array.from(
      new Set(
        rawIds
          .map((value) => String(value))
          .filter((value) => /^\d+$/.test(value)),
      ),
    );
    const lookup = new Map(
      previous.itemRules.synthesisIgnoreItems.map((item) => [item.itemKey, item]),
    );
    const warehouseLookup = new Map(
      previous.warehouse.rows.map((row) => [String(row.itemId), row]),
    );
    return {
      ...previous,
      itemRules: {
        synthesisIgnoreItemIds: ids,
        synthesisIgnoreItems: ids.map(
          (id) =>
            lookup.get(id) ??
            (() => {
              const row = warehouseLookup.get(id);
              return {
                itemId: Number(id),
                itemKey: id,
                name: row?.name ?? `物品编号 ${id}`,
                grade: row?.grade ?? "",
                type: row?.type ?? "",
              };
            })(),
        ),
      },
    };
  }
  if (action === "stats.reset") {
    return {
      ...previous,
      stats: {
        ...previous.stats,
        recentBoxes: 0,
        totalBoxes: 0,
        dropTotal: 0,
        rareTotal: 0,
        gradeRows: previous.stats.gradeRows.map((row) => ({
          ...row,
          count: 0,
          probability: "0.00%",
        })),
        dropRows: [],
        rareRows: [],
        gradeStatus: "有效掉落总数：0 件",
        dropStatus: "等待游戏掉落数据",
        rareStatus: "珍品累计 0 件",
        series: {
          boxesByDay: previous.stats.series.boxesByDay.map((point) => ({
            ...point,
            value: 0,
          })),
          dropsByDay: previous.stats.series.dropsByDay.map((point) => ({
            ...point,
            value: 0,
          })),
        },
      },
    };
  }
  return previous;
}

export default function App() {
  const preview = PREVIEW_MODE;
  const [page, setPage] = useState<PageKey>(initialPage);
  const [state, setState] = useState<AppState | null>(() =>
    preview ? previewState(initialPage()) : null,
  );
  const [loading, setLoading] = useState(!preview);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const pageRef = useRef(page);
  pageRef.current = page;
  const toastSequence = useRef(0);
  const seenNotifications = useRef<Set<number> | null>(null);
  const ready = state !== null;

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback(
    (level: ToastLevel, title: string, message?: string) => {
      const id = ++toastSequence.current;
      setToasts((current) => [...current, { id, level, title, message }].slice(-5));
      window.setTimeout(() => dismissToast(id), 5200);
    },
    [dismissToast],
  );

  const lastStateSigRef = useRef<string>("");

  const applyFetchedState = useCallback((next: AppState) => {
    const { timestamp: _ts, ...comparable } = next;
    const sig = JSON.stringify(comparable);
    if (sig === lastStateSigRef.current) return;
    lastStateSigRef.current = sig;
    setState(next);
  }, []);

  const refresh = useCallback(async () => {
    if (preview) {
      setState((previous) =>
        previous
          ? { ...previous, uiPage: pageRef.current, timestamp: Date.now() / 1000 }
          : previous,
      );
      return;
    }
    const result = await fetchState();
    if (result.ok && result.data) {
      applyFetchedState(result.data);
      setConnectionError(null);
    } else {
      setConnectionError(result.error || "助手后台暂不可用");
    }
    setLoading(false);
  }, [preview, applyFetchedState]);

  useEffect(() => {
    if (preview) return;
    let disposed = false;
    let inFlight = false;
    const tick = async (force = false) => {
      if (disposed || inFlight) return;
      if (!force && document.hidden) return;
      inFlight = true;
      try {
        const result = await fetchState();
        if (disposed) return;
        if (result.ok && result.data) {
          applyFetchedState(result.data);
          setConnectionError(null);
          setLoading(false);
        } else {
          setConnectionError(result.error || "助手后台暂不可用");
          setLoading(false);
        }
      } finally {
        inFlight = false;
      }
    };
    const onVisibilityChange = () => {
      if (!document.hidden) void tick(true);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    void tick(true);
    const timer = window.setInterval(() => void tick(false), 2000);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.clearInterval(timer);
    };
  }, [preview, applyFetchedState]);

  useEffect(() => {
    if (!preview && ready) {
      void postAction("page.enter", { page });
    }
  }, [page, preview, ready]);

  useEffect(() => {
    if (preview) {
      setState((previous) =>
        previous ? { ...previous, uiPage: page } : previous,
      );
    }
    const base = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState(null, "", `${base}#/${page}`);
  }, [page, preview]);

  useEffect(() => {
    if (!state) return;
    const notes = state.notifications ?? [];
    if (seenNotifications.current === null) {
      seenNotifications.current = new Set(notes.map((note) => note.id));
      return;
    }
    for (const note of notes) {
      if (seenNotifications.current.has(note.id)) continue;
      seenNotifications.current.add(note.id);
      const level: ToastLevel =
        note.level === "error"
          ? "error"
          : note.level === "warning"
            ? "warning"
            : "info";
      notify(level, note.title || "TBH 助手", note.message);
    }
  }, [state, notify]);

  const act = useCallback<AppContextValue["act"]>(
    async (action, payload = {}, options = {}) => {
      if (preview) {
        const changesState = [
          "config.set",
          "synthesis.category.set",
          "corrosion.rule.set",
          "warehouse.filter",
          "challenge.save",
          "stats.reset",
          "itemRule.save",
        ].includes(action);
        if (changesState) {
          setState((previous) =>
            previous ? applyPreviewAction(previous, action, payload) : previous,
          );
          if (action === "stats.reset") {
            notify("success", "统计数据已重置（演示）");
          }
          return { ok: true, data: {} };
        }
        notify(
          "info",
          "界面预览",
          "当前使用演示数据。请从桌面客户端打开以执行真实操作。",
        );
        return { ok: true, data: {} };
      }
      setBusy((value) => value + 1);
      let result: ApiResult<unknown>;
      try {
        result = await postAction(action, payload);
      } catch (error) {
        result = {
          ok: false,
          error: error instanceof Error ? error.message : "操作失败",
        };
      } finally {
        setBusy((value) => Math.max(0, value - 1));
      }
      if (!result.ok) {
        notify("error", "操作未完成", result.error || "助手没有返回结果");
      } else if (options.successTitle) {
        notify("success", options.successTitle);
      }
      void refresh();
      return result;
    },
    [notify, preview, refresh],
  );

  const navigate = useCallback((next: PageKey) => {
    setPage(next);
    window.scrollTo({ top: 0 });
  }, []);

  const contextValue = useMemo<AppContextValue | null>(
    () =>
      state
        ? {
            state,
            page,
            preview,
            loading,
            connectionError,
            busy,
            act,
            refresh,
            navigate,
            notify,
          }
        : null,
    [
      state,
      page,
      preview,
      loading,
      connectionError,
      busy,
      act,
      refresh,
      navigate,
      notify,
    ],
  );

  if (!state || !contextValue) {
    if (!preview && !loading && connectionError) {
      return (
        <div className="loading-screen px-6">
          <div className="glass-card flex max-w-md flex-col items-center !rounded-[28px] px-8 py-10 text-center">
            <AppMark />
            <h1 className="mt-6 text-lg font-bold text-white/90">无法连接助手</h1>
            <p className="mt-2 text-xs leading-relaxed text-white/45">
              {connectionError}。请确认 TBH 助手仍在运行，然后重试。
            </p>
            <Button
              className="hero-cta mt-6"
              onPress={() => {
                setLoading(true);
                void refresh();
              }}
            >
              <RefreshCw className="size-4" />
              重新连接
            </Button>
          </div>
        </div>
      );
    }
    return <LoadingScreen />;
  }

  const renderPage = () => {
    switch (page) {
      case "accounts":
        return <AccountsPage />;
      case "boxes":
        return <BoxesPage />;
      case "synthesis":
        return <SynthesisPage />;
      case "corrosion":
        return <CorrosionPage />;
      case "warehouse":
        return <WarehousePage />;
      case "stats":
        return <StatsPage />;
      case "map":
        return <MapPage />;
      case "logs":
        return <LogsPage />;
      case "settings":
        return <SettingsPage />;
      case "help":
        return <HelpPage />;
      case "overview":
      default:
        return <OverviewPage />;
    }
  };

  const roundedWindow = state.nativeWindow && !state.windowMaximized;

  return (
    <AppContext.Provider value={contextValue}>
      <div className={roundedWindow ? "app-background app-background--rounded" : "app-background"}>
        <span className="ambient-orb ambient-orb--pink" />
        <span className="ambient-orb ambient-orb--violet" />
        <span className="ambient-orb ambient-orb--cyan" />
        <div className={roundedWindow ? "app-frame app-frame--rounded" : "app-frame"}>
          <Sidebar mobileOpen={mobileNavOpen} onMobileClose={() => setMobileNavOpen(false)} />
          <div className="flex min-w-0 flex-1 flex-col">
            <Topbar onMenu={() => setMobileNavOpen(true)} />
            {connectionError && (
              <ConnectionBanner
                message={connectionError}
                onRetry={() => {
                  void refresh();
                }}
              />
            )}
            {preview && <PreviewBanner />}
            <main className="page-scroll flex-1">
              <div
                key={page}
                className="fade-in mx-auto w-full max-w-[1460px] px-4 pb-12 pt-0 md:px-7"
              >
                {renderPage()}
              </div>
            </main>
          </div>
        </div>
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-[90] flex -translate-x-1/2 flex-col items-center gap-2.5">
          {toasts.map((toast) => (
            <ToastCard
              key={toast.id}
              level={toast.level}
              title={toast.title}
              message={toast.message}
              onClose={() => dismissToast(toast.id)}
            />
          ))}
        </div>
      </div>
    </AppContext.Provider>
  );
}
