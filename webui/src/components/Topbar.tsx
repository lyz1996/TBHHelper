import {
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Github,
  Heart,
  Menu,
  Minus,
  MoreHorizontal,
  Play,
  Power,
  ScrollText,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { Button, Dropdown } from "@heroui/react";
import { startWindowDrag } from "../api";
import { useApp } from "../app-context";
import { pageMeta } from "../lib/format";
import { ConfirmModal, StatusDot } from "./primitives";

const RELEASE_URL = "https://github.com/lyz1996/TBHHelper-1.4.3-compat/releases/latest";
const SUPPORT_URL = "https://ifdian.net/a/yumizhou";
const INTERACTIVE_SELECTOR =
  "button, a, input, select, textarea, [role='button'], [role='switch'], [role='tab'], [role='combobox'], [role='menuitem']";

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { state, page, act, preview, busy, notify, navigate } = useApp();
  const meta = pageMeta(page);
  const [stopOpen, setStopOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [pending, setPending] = useState<"stop" | "exit" | null>(null);
  const [starting, setStarting] = useState<"start" | "game" | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
  } | null>(null);

  const isInteractiveTarget = (target: EventTarget | null) =>
    target instanceof Element && Boolean(target.closest(INTERACTIVE_SELECTOR));

  const handleTitlebarPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (
      !state.nativeWindow ||
      event.button !== 0 ||
      event.pointerType !== "mouse" ||
      isInteractiveTarget(event.target)
    ) {
      return;
    }
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is an enhancement; normal pointer events still work.
    }
  };

  const handleTitlebarPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if ((event.buttons & 1) !== 1) {
      dragRef.current = null;
      return;
    }
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) return;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore a capture that was already released.
    }
    startWindowDrag();
  };

  const handleTitlebarPointerEnd = (event: ReactPointerEvent<HTMLElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore a capture that was already released.
    }
  };

  const toggleMaximize = async () => {
    if (!state.nativeWindow) return;
    await act("window.toggleMaximize", {}, { silent: true });
  };

  const handleTitlebarDoubleClick = (event: ReactMouseEvent<HTMLElement>) => {
    if (!state.nativeWindow || isInteractiveTarget(event.target)) return;
    void toggleMaximize();
  };

  const start = async (kind: "start" | "game") => {
    setStarting(kind);
    await act(kind === "start" ? "top.start" : "top.startGame", {}, { silent: true });
    setStarting(null);
  };

  const stopAll = async () => {
    setPending("stop");
    const result = await act("top.stopAll", {}, { silent: true });
    setPending(null);
    if (result.ok) {
      setStopOpen(false);
      notify("success", "自动化已全部关闭");
    }
  };

  const exitApp = async () => {
    setPending("exit");
    const result = await act("top.exit", {}, { silent: true });
    setPending(null);
    if (result.ok) {
      setExitOpen(false);
    }
  };

  return (
    <>
      <header
        className="flex h-[70px] flex-none select-none items-center justify-between gap-3 border-b border-white/[0.065] px-4 md:px-7"
        onPointerDown={handleTitlebarPointerDown}
        onPointerMove={handleTitlebarPointerMove}
        onPointerUp={handleTitlebarPointerEnd}
        onPointerCancel={handleTitlebarPointerEnd}
        onLostPointerCapture={() => {
          dragRef.current = null;
        }}
        onDoubleClick={handleTitlebarDoubleClick}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Button
            isIconOnly
            variant="ghost"
            aria-label="打开导航"
            className="icon-button lg:hidden"
            onPress={onMenu}
          >
            <Menu className="size-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-white/32">
              <span>Control Center</span>
              <span className="text-white/15">/</span>
              <span className="truncate text-white/45">{meta.title}</span>
            </div>
            <div className="mt-1 flex items-center gap-2.5">
              <span className="relative flex items-center">
                <StatusDot
                  color={state.connected ? "emerald" : "slate"}
                  pulse={state.connected}
                />
              </span>
              <span className="truncate text-[0.72rem] font-medium text-white/50">
                {state.connected
                  ? `${state.connectionCount} 个账号在线 · ${state.autoState}`
                  : state.status}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-none items-center gap-2">
          <div className="hidden items-center gap-1.5 xl:flex">
            <Button
              isIconOnly
              variant="ghost"
              aria-label="GitHub 发布页"
              className="icon-button"
              onPress={() => void act("open.link", { url: RELEASE_URL })}
            >
              <Github className="size-[16px]" />
            </Button>
            <Button
              isIconOnly
              variant="ghost"
              aria-label="支持作者"
              className="icon-button"
              onPress={() => void act("open.link", { url: SUPPORT_URL })}
            >
              <Heart className="size-[16px]" />
            </Button>
          </div>
          <div className="mx-1 hidden h-6 w-px bg-white/8 xl:block" />
          <Button
            variant="tertiary"
            size="sm"
            aria-label="启动游戏"
            className="hero-ghost hidden !h-9 !rounded-[13px] !px-3 text-[0.72rem] md:flex"
            onPress={() => void start("game")}
            isDisabled={busy > 0 || starting !== null}
            isPending={starting === "game"}
          >
            <Play className="!size-3.5" />
            <span className="hidden xl:inline">启动游戏</span>
          </Button>
          <Button
            size="sm"
            className="hero-cta !h-9 !rounded-[13px] !px-3.5 text-[0.72rem] font-semibold"
            onPress={() => void start("start")}
            isDisabled={busy > 0 || starting !== null}
            isPending={starting === "start"}
          >
            <Sparkles className="!size-3.5" />
            一键开启
          </Button>
          <Dropdown>
            <Button
              isIconOnly
              variant="ghost"
              aria-label="更多操作"
              className="icon-button"
            >
              <MoreHorizontal className="size-[17px]" />
            </Button>
            <Dropdown.Popover className="select__popover !min-w-[190px] !p-1.5">
              <Dropdown.Menu
                onAction={(key) => {
                  if (preview) {
                    notify("info", "界面预览", "演示模式不会执行真实操作。");
                    return;
                  }
                  if (key === "stop") setStopOpen(true);
                  if (key === "windows") void act("top.toggleWindows", {}, { silent: false });
                  if (key === "logs") navigate("logs");
                  if (key === "exit") setExitOpen(true);
                  if (key === "github") void act("open.link", { url: RELEASE_URL });
                }}
              >
                <Dropdown.Item id="stop" textValue="全部关闭" className="!rounded-xl !text-rose-200/85">
                  <Square className="size-4" />
                  全部关闭
                </Dropdown.Item>
                <Dropdown.Item id="windows" textValue="切换游戏窗口">
                  {state.gameWindowsHidden ? (
                    <Eye className="size-4" />
                  ) : (
                    <EyeOff className="size-4" />
                  )}
                  {state.gameWindowsHidden ? "显示游戏窗口" : "隐藏游戏窗口"}
                </Dropdown.Item>
                <Dropdown.Item id="logs" textValue="打开运行日志">
                  <ScrollText className="size-4" />
                  打开运行日志
                </Dropdown.Item>
                <Dropdown.Item id="github" textValue="GitHub 发布页">
                  <ExternalLink className="size-4" />
                  GitHub 发布页
                </Dropdown.Item>
                <Dropdown.Item id="exit" textValue="退出助手" className="!mt-1 !rounded-xl !text-rose-200/85">
                  <Power className="size-4" />
                  退出助手
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
          {state.nativeWindow && (
            <div className="ml-1 hidden flex-none items-center gap-0.5 border-l border-white/8 pl-2 sm:flex">
              <button
                type="button"
                title="最小化"
                aria-label="最小化窗口"
                className="window-control"
                onClick={() => void act("window.minimize", {}, { silent: true })}
              >
                <Minus className="size-[14px]" />
              </button>
              <button
                type="button"
                title={state.windowMaximized ? "还原" : "最大化"}
                aria-label={state.windowMaximized ? "还原窗口" : "最大化窗口"}
                className="window-control"
                onClick={() => void toggleMaximize()}
              >
                {state.windowMaximized ? (
                  <Copy className="size-[13px]" />
                ) : (
                  <Square className="size-[12px]" />
                )}
              </button>
              <button
                type="button"
                title="关闭窗口（后台继续运行）"
                aria-label="关闭窗口到托盘"
                className="window-control window-control--close"
                onClick={() => void act("window.close", {}, { silent: true })}
              >
                <X className="size-[15px]" />
              </button>
            </div>
          )}
        </div>
      </header>

      <ConfirmModal
        open={stopOpen}
        onOpenChange={setStopOpen}
        title="关闭全部自动化？"
        description="将停用自动开箱、自动腐蚀、自动存仓、合成、门票挑战和交易船规则。当前连接会保留，之后可以再次点击「一键开启」恢复。"
        confirmText="全部关闭"
        pending={pending === "stop"}
        onConfirm={stopAll}
      />
      <ConfirmModal
        open={exitOpen}
        onOpenChange={setExitOpen}
        title="退出 TBH 助手？"
        description="退出后，所有后台自动化、连接和统计记录轮询都会停止。已保存的配置和历史记录会保留。"
        confirmText="退出助手"
        pending={pending === "exit"}
        onConfirm={exitApp}
      />
    </>
  );
}
