import type { ComponentType } from "react";
import {
  BarChart3,
  BookOpen,
  Boxes,
  ChartNoAxesCombined,
  CircleHelp,
  FlaskConical,
  LayoutDashboard,
  MapPinned,
  PackageOpen,
  ScrollText,
  Settings2,
  UsersRound,
  Warehouse,
  X,
  Zap,
} from "lucide-react";
import { useApp } from "../app-context";
import type { PageKey } from "../types";
import { AppMark, StatusDot } from "./primitives";
import { cn } from "../lib/format";
import { Button } from "@heroui/react";

interface NavEntry {
  key: PageKey;
  label: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: string;
}

function SidebarPanel({
  onNavigate,
  onClose,
}: {
  onNavigate: (page: PageKey) => void;
  onClose?: () => void;
}) {
  const { state, page } = useApp();
  const mainEntries: NavEntry[] = [
    { key: "overview", label: "总览", icon: LayoutDashboard },
    {
      key: "accounts",
      label: "账号",
      icon: UsersRound,
      badge: state.accounts.length ? String(state.accounts.length) : undefined,
    },
    { key: "boxes", label: "自动开箱", icon: PackageOpen },
    { key: "synthesis", label: "自动合成", icon: Zap },
    { key: "corrosion", label: "自动腐蚀", icon: FlaskConical },
    { key: "warehouse", label: "仓库", icon: Warehouse },
    { key: "stats", label: "数据统计", icon: ChartNoAxesCombined },
  ];
  const systemEntries: NavEntry[] = [
    { key: "map", label: "地图与门票", icon: MapPinned },
    { key: "logs", label: "运行日志", icon: ScrollText },
    { key: "settings", label: "设置", icon: Settings2 },
    { key: "help", label: "使用说明", icon: CircleHelp },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between px-4 pb-4 pt-5">
        <AppMark />
        {onClose && (
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label="关闭导航"
            className="icon-button lg:hidden"
            onPress={onClose}
          >
            <X className="size-4" />
          </Button>
        )}
      </div>

      <nav className="thin-scroll min-h-0 flex-1 overflow-y-auto px-3">
        <p className="micro-label px-2 pb-2 pt-1">Workspace</p>
        <div className="flex flex-col gap-1">
          {mainEntries.map((entry) => (
            <button
              key={entry.key}
              type="button"
              data-active={page === entry.key}
              className="nav-item"
              onClick={() => onNavigate(entry.key)}
            >
              <span className="nav-item__icon">
                <entry.icon className="size-[15px]" strokeWidth={1.9} />
              </span>
              <span className="truncate">{entry.label}</span>
              {entry.key === "boxes" && state.config.autoOpenBoxes && (
                <StatusDot color="emerald" className="ml-auto" />
              )}
              {entry.key === "synthesis" && state.config.mainEnabled && (
                <StatusDot color="amber" className="ml-auto" />
              )}
              {entry.key === "corrosion" && state.config.autoCorrosion && (
                <StatusDot color="violet" className="ml-auto" />
              )}
              {entry.key === "warehouse" && state.config.autoDeposit && (
                <StatusDot color="sky" className="ml-auto" />
              )}
              {entry.badge && <span className="nav-badge">{entry.badge}</span>}
            </button>
          ))}
        </div>

        <p className="micro-label px-2 pb-2 pt-6">Operations</p>
        <div className="flex flex-col gap-1">
          {systemEntries.map((entry) => (
            <button
              key={entry.key}
              type="button"
              data-active={page === entry.key}
              className="nav-item"
              onClick={() => onNavigate(entry.key)}
            >
              <span className="nav-item__icon">
                <entry.icon className="size-[15px]" strokeWidth={1.9} />
              </span>
              <span className="truncate">{entry.label}</span>
            </button>
          ))}
        </div>
      </nav>

      <div className="mt-4 px-4">
        <div className="glass-inset relative overflow-hidden p-3">
          <div className="absolute -right-8 -top-10 size-24 rounded-full bg-violet-500/20 blur-2xl" />
          <div className="relative flex items-center gap-2">
            <StatusDot color={state.connected ? "emerald" : "slate"} pulse={state.connected} />
            <span className="text-[0.67rem] font-bold uppercase tracking-[0.12em] text-white/55">
              {state.connected ? "游戏已连接" : "等待连接"}
            </span>
          </div>
          <p className="relative mt-1.5 line-clamp-2 text-[0.65rem] leading-relaxed text-white/35">
            {state.footerStatus}
          </p>
          <div className="relative mt-3 flex items-center justify-between border-t border-white/6 pt-2">
            <span className="font-mono text-[0.6rem] text-white/32">v{state.version}</span>
            <span className="flex items-center gap-1 text-[0.59rem] font-semibold text-white/32">
              <Boxes className="size-3" />
              TBH
            </span>
          </div>
        </div>
      </div>
      <div className="px-5 pb-3 pt-3">
        <p className="flex items-center justify-between text-[0.6rem] text-white/28">
          <span>TBH 助手 · 本地自动化</span>
          <span className="inline-flex items-center gap-1">
            <BarChart3 className="size-3" />
            本地运行
          </span>
        </p>
      </div>
    </div>
  );
}

export function Sidebar({
  mobileOpen,
  onMobileClose,
}: {
  mobileOpen: boolean;
  onMobileClose: () => void;
}) {
  const { navigate } = useApp();
  const go = (page: PageKey) => {
    navigate(page);
    onMobileClose();
  };
  return (
    <>
      <aside className="sidebar-glass hidden h-full w-[248px] flex-none lg:block">
        <SidebarPanel onNavigate={go} />
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="关闭导航遮罩"
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            onClick={onMobileClose}
          />
          <aside className="sidebar-glass relative z-10 h-full w-[min(86vw,290px)] shadow-[24px_0_80px_rgba(0,0,0,0.6)]">
            <SidebarPanel onNavigate={go} onClose={onMobileClose} />
          </aside>
        </div>
      )}
    </>
  );
}
