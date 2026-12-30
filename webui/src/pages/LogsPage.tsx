import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  FolderOpen,
  ScrollText,
  Search,
  TerminalSquare,
  Trash2,
} from "lucide-react";
import { Button, Input } from "@heroui/react";
import { useApp } from "../app-context";
import {
  CardHeader,
  EmptyState,
  GlassCard,
  PageHeading,
  Pill,
  SectionLabel,
} from "../components/primitives";
import { SwitchOnly } from "../components/controls";
import { cn, logTone, splitLogLine } from "../lib/format";

const FILTERS = [
  { id: "all", label: "全部" },
  { id: "box", label: "自动开箱" },
  { id: "synthesis", label: "自动合成" },
  { id: "corrosion", label: "自动腐蚀" },
  { id: "warehouse", label: "自动存仓" },
  { id: "error", label: "异常" },
] as const;

type FilterId = (typeof FILTERS)[number]["id"];

export function LogsPage() {
  const { state, act, notify } = useApp();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterId>("all");
  const [autoScroll, setAutoScroll] = useState(true);
  const [copied, setCopied] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const lines = state.logs;

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return lines
      .map((line, index) => ({ line, index, ...splitLogLine(line) }))
      .filter((entry) => {
        if (needle && !entry.line.toLowerCase().includes(needle)) return false;
        if (filter === "box") return entry.line.includes("自动开箱");
        if (filter === "synthesis") return entry.line.includes("自动合成");
        if (filter === "corrosion") return entry.line.includes("自动腐蚀");
        if (filter === "warehouse") return entry.line.includes("自动存仓");
        if (filter === "error") {
          return /(失败|错误|异常|error|failed|timeout|超时)/i.test(entry.line);
        }
        return true;
      });
  }, [lines, query, filter]);

  useEffect(() => {
    if (autoScroll && scroller.current) {
      scroller.current.scrollTop = scroller.current.scrollHeight;
    }
  }, [filtered, autoScroll]);

  const copyLogs = async () => {
    try {
      await navigator.clipboard.writeText(filtered.map((entry) => entry.line).join("\n"));
      setCopied(true);
      notify("success", "已复制当前日志");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      notify("error", "复制失败", "当前环境不允许访问剪贴板。");
    }
  };

  const clearLogs = async () => {
    const res = await act("logs.clear", {}, { silent: true });
    if (res.ok) {
      notify("success", "已清理运行日志", "已清空当前活动记录面板，本地诊断日志文件不受影响。");
    } else {
      notify("error", "清理失败", res.error || "请稍后重试。");
    }
  };

  return (
    <>
      <PageHeading
        eyebrow="Activity"
        title="运行日志"
        subtitle="连接、自动开箱、自动腐蚀、自动存仓和挑战任务的实时记录；日志同时会写入本地诊断目录。"
        actions={
          <>
            <Pill>
              {lines.length} 行记录
            </Pill>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-9 !rounded-[13px] text-[0.7rem]"
              onPress={() => void act("logs.openFolder", {}, { silent: true })}
            >
              <FolderOpen className="!size-3.5" />
              打开日志目录
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-9 !rounded-[13px] text-[0.7rem]"
              onPress={() => void act("logs.openDiagnostics", {}, { silent: true })}
            >
              <FileText className="!size-3.5" />
              诊断日志目录
            </Button>
          </>
        }
      />

      <GlassCard>
        <CardHeader
          title="活动记录"
          subtitle="日志按时间顺序保留最近 500 行；页面每秒刷新一次。"
          icon={<TerminalSquare className="size-[17px]" />}
          action={
            <div className="flex items-center gap-2">
              <span className="hidden text-[0.62rem] text-white/30 sm:inline">自动滚动</span>
              <SwitchOnly
                label="自动滚动日志"
                checked={autoScroll}
                onChange={setAutoScroll}
              />
            </div>
          }
        />
        <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-white/28" />
              <Input
                aria-label="搜索日志"
                value={query}
                placeholder="搜索日志内容…"
                className="glass-control !h-10 w-full !pl-9 !text-[0.73rem]"
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <div className="flex flex-none flex-wrap items-center gap-1">
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={cn(
                    "h-8 rounded-full border px-3 text-[0.64rem] font-semibold transition",
                    filter === item.id
                      ? "border-violet-300/25 bg-violet-400/[0.14] text-violet-50"
                      : "border-white/7 bg-white/[0.03] text-white/38 hover:border-white/12 hover:text-white/60",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-9 !flex-none !rounded-[12px] !px-3 text-[0.66rem]"
              onPress={() => void copyLogs()}
            >
              {copied ? <Check className="!size-3.5" /> : <Copy className="!size-3.5" />}
              {copied ? "已复制" : "复制日志"}
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-9 !flex-none !rounded-[12px] !px-3 text-[0.66rem] hover:!border-rose-400/35 hover:!text-rose-200"
              isDisabled={lines.length === 0}
              onPress={() => void clearLogs()}
            >
              <Trash2 className="!size-3.5" />
              清理记录
            </Button>
          </div>

          <div className="glass-inset overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/6 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-[0.62rem] text-white/30">
                <ScrollText className="size-3.5" />
                <span>活动记录</span>
                <span className="text-white/14">/</span>
                <span>筛选后显示 {filtered.length} 行</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_9px_rgba(52,211,153,0.8)]" />
                <span className="text-[0.6rem] text-white/28">实时</span>
              </div>
            </div>
            <div
              ref={scroller}
              className="log-console thin-scroll h-[calc(100vh-360px)] min-h-[360px] overflow-y-auto px-2 py-2"
            >
              {filtered.length === 0 ? (
                <EmptyState
                  icon={<ScrollText className="size-5" />}
                  title={lines.length === 0 ? "暂时没有日志" : "没有匹配的日志"}
                  description={
                    lines.length === 0
                      ? "连接游戏并执行一次自动化后，结果会显示在这里。"
                      : "尝试调整搜索关键词或筛选条件。"
                  }
                  className="!mx-2 !my-5"
                />
              ) : (
                filtered.map((entry) => (
                  <div key={entry.index} className="log-line">
                    <span className="log-line__number">{String(entry.index + 1).padStart(3, "0")}</span>
                    <span className={cn("min-w-0 break-words", logTone(entry.text))}>
                      {entry.time && (
                        <span className="mr-2 text-white/25">[{entry.time}]</span>
                      )}
                      {entry.text}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-[0.62rem] text-white/28">
              <Download className="size-3.5" />
              诊断日志保存在 <span className="font-mono text-white/40">%LOCALAPPDATA%\TBH-Auto-Synthesis\logs</span>
            </div>
            <span className="text-[0.62rem] text-white/25">
              当前版本 v{state.version} · 共 {filtered.length} / {lines.length} 行
            </span>
          </div>
        </div>
      </GlassCard>
    </>
  );
}

