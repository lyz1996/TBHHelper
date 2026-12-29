import type { ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  CircleAlert,
  Info,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Button, Card, Modal, Spinner } from "@heroui/react";
import { cn, gradeVisual } from "../lib/format";

export function AppMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className={cn("brand-mark", compact && "!h-9 !w-9 !rounded-xl")}>
        <span className={compact ? "text-[13px]" : undefined}>T</span>
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[1.03rem] font-extrabold tracking-[-0.035em] text-white">
              TBH
            </span>
            <span className="text-[0.88rem] font-semibold text-white/78">助手</span>
          </div>
          <p className="mt-0.5 text-[0.57rem] font-bold uppercase tracking-[0.2em] text-white/35">
            Autopilot Control
          </p>
        </div>
      )}
    </div>
  );
}

export function GlassCard({
  children,
  className,
  interactive = false,
}: {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
}) {
  return (
    <Card
      variant="transparent"
      className={cn(
        "glass-card !gap-0 !p-0",
        interactive && "glass-card--hover",
        className,
      )}
    >
      {children}
    </Card>
  );
}

export function CardHeader({
  title,
  subtitle,
  icon,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3 px-5 pt-5", className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <div className="mt-0.5 grid size-9 flex-none place-items-center rounded-[12px] border border-white/8 bg-white/[0.055] text-violet-200/90">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h2 className="text-[0.93rem] font-semibold tracking-[-0.02em] text-white/92">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 max-w-[62rem] text-[0.73rem] leading-relaxed text-white/42">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {action && <div className="flex flex-none items-center gap-2">{action}</div>}
    </div>
  );
}

export function IconTile({
  children,
  tone = "violet",
  className,
}: {
  children: ReactNode;
  tone?: "violet" | "blue" | "emerald" | "amber" | "rose" | "cyan" | "slate";
  className?: string;
}) {
  const toneClass: Record<string, string> = {
    violet: "from-violet-400/25 to-violet-500/5 text-violet-200 border-violet-300/20",
    blue: "from-sky-400/25 to-blue-500/5 text-sky-200 border-sky-300/20",
    emerald: "from-emerald-400/25 to-emerald-500/5 text-emerald-200 border-emerald-300/20",
    amber: "from-amber-300/25 to-orange-500/5 text-amber-100 border-amber-300/20",
    rose: "from-rose-400/25 to-pink-500/5 text-rose-200 border-rose-300/20",
    cyan: "from-cyan-300/25 to-sky-500/5 text-cyan-100 border-cyan-300/20",
    slate: "from-slate-300/15 to-slate-600/5 text-slate-200 border-slate-300/15",
  };
  return (
    <div
      className={cn(
        "relative grid size-11 flex-none place-items-center overflow-hidden rounded-[15px] border bg-gradient-to-br shadow-[0_12px_28px_-18px_rgba(0,0,0,0.8)]",
        toneClass[tone],
        className,
      )}
    >
      <span className="relative z-10">{children}</span>
    </div>
  );
}

export function PageHeading({
  eyebrow,
  title,
  subtitle,
  actions,
  right,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 pb-6 pt-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2.5">{eyebrow}</p>}
        <h1 className="text-gradient text-[1.85rem] font-extrabold leading-[1.12] tracking-[-0.045em] md:text-[2.2rem]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2.5 max-w-2xl text-[0.8rem] leading-relaxed text-white/45">{subtitle}</p>
        )}
      </div>
      {(actions || right) && (
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {right}
        </div>
      )}
    </div>
  );
}

export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("micro-label", className)}>{children}</p>;
}

export function StatusDot({
  color = "emerald",
  pulse = false,
  className,
}: {
  color?: "emerald" | "rose" | "amber" | "violet" | "slate" | "sky";
  pulse?: boolean;
  className?: string;
}) {
  const colors: Record<string, string> = {
    emerald: "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]",
    rose: "bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.8)]",
    amber: "bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.7)]",
    violet: "bg-violet-300 shadow-[0_0_10px_rgba(196,181,253,0.8)]",
    slate: "bg-slate-400",
    sky: "bg-sky-300 shadow-[0_0_10px_rgba(125,211,252,0.8)]",
  };
  return (
    <span
      className={cn(
        "inline-block size-1.5 flex-none rounded-full",
        colors[color],
        pulse && "animate-pulse",
        className,
      )}
    />
  );
}

export function Pill({
  children,
  tone = "slate",
  className,
  dot = false,
}: {
  children: ReactNode;
  tone?: "slate" | "emerald" | "rose" | "amber" | "violet" | "sky";
  className?: string;
  dot?: boolean;
}) {
  const tones: Record<string, string> = {
    slate: "border-white/8 bg-white/[0.045] text-white/55",
    emerald: "border-emerald-300/15 bg-emerald-400/[0.09] text-emerald-100/85",
    rose: "border-rose-300/15 bg-rose-400/[0.09] text-rose-100/85",
    amber: "border-amber-300/15 bg-amber-300/[0.09] text-amber-100/85",
    violet: "border-violet-300/18 bg-violet-400/[0.11] text-violet-100/85",
    sky: "border-sky-300/15 bg-sky-400/[0.09] text-sky-100/85",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.65rem] font-semibold whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      {dot && (
        <StatusDot
          color={
            tone === "slate"
              ? "slate"
              : tone === "amber"
                ? "amber"
                : tone === "rose"
                  ? "rose"
                  : tone === "violet"
                    ? "violet"
                    : tone === "sky"
                      ? "sky"
                      : "emerald"
          }
        />
      )}
      {children}
    </span>
  );
}

export function GradeBadge({
  grade,
  className,
  small = false,
}: {
  grade: string;
  className?: string;
  small?: boolean;
}) {
  const visual = gradeVisual(grade);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 font-semibold whitespace-nowrap",
        small ? "text-[0.61rem]" : "text-[0.66rem]",
        className,
      )}
      style={{
        color: visual.hex,
        backgroundColor: visual.soft,
        borderColor: `${visual.hex}33`,
      }}
    >
      {grade}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[18px] border border-dashed border-white/10 bg-white/[0.02] px-5 py-10 text-center",
        className,
      )}
    >
      <div className="mb-3 grid size-12 place-items-center rounded-2xl border border-white/8 bg-white/[0.045] text-white/45">
        {icon ?? <Sparkles className="size-5" />}
      </div>
      <p className="text-sm font-semibold text-white/80">{title}</p>
      {description && (
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-white/38">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  confirmText = "确认",
  cancelText = "取消",
  tone = "danger",
  onConfirm,
  pending = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  tone?: "danger" | "primary";
  onConfirm: () => void | Promise<void>;
  pending?: boolean;
}) {
  const Icon = tone === "danger" ? ShieldAlert : Info;
  return (
    <Modal.Backdrop isOpen={open} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="modal__dialog sm:max-w-[420px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Icon
              className={cn(
                tone === "danger"
                  ? "bg-rose-400/12 text-rose-200"
                  : "bg-violet-400/12 text-violet-200",
              )}
            >
              <Icon className="size-5" />
            </Modal.Icon>
            <Modal.Heading className="text-white">{title}</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="text-sm leading-relaxed text-white/55">{description}</Modal.Body>
          <Modal.Footer className="mt-2 flex justify-end gap-2">
            <Button variant="tertiary" className="hero-ghost" onPress={() => onOpenChange(false)}>
              {cancelText}
            </Button>
            <Button
              variant={tone === "danger" ? "danger" : "primary"}
              className={tone === "danger" ? "hero-danger" : "hero-cta"}
              isPending={pending}
              onPress={() => void onConfirm()}
            >
              {confirmText}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

export function LoadingScreen() {
  return (
    <div className="loading-screen">
      <div className="flex flex-col items-center">
        <div className="relative">
          <div className="pulse-ring absolute -inset-5 rounded-[26px] bg-violet-500/20 blur-2xl" />
          <AppMark />
        </div>
        <div className="mt-7 flex items-center gap-2 text-xs font-medium text-white/45">
          <Spinner size="sm" color="accent" />
          正在载入控制中心
        </div>
      </div>
    </div>
  );
}

export function ConnectionBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mx-4 mt-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/15 bg-amber-300/[0.07] px-4 py-2.5 text-xs text-amber-50/80 md:mx-7">
      <div className="flex items-center gap-2">
        <AlertTriangle className="size-4 text-amber-200" />
        <span>与助手的连接中断：{message}</span>
      </div>
      <Button size="sm" variant="tertiary" className="hero-ghost" onPress={onRetry}>
        重新连接
      </Button>
    </div>
  );
}

export function PreviewBanner() {
  return (
    <div className="mx-4 mt-2 flex items-center gap-2 rounded-2xl border border-sky-300/15 bg-sky-300/[0.055] px-4 py-2.5 text-[0.72rem] text-sky-50/70 md:mx-7">
      <Info className="size-4 flex-none text-sky-200/80" />
      界面预览模式：当前展示的是演示数据，操作不会发送给游戏。
    </div>
  );
}

export function ToastCard({
  level,
  title,
  message,
  onClose,
}: {
  level: "info" | "success" | "warning" | "error";
  title: string;
  message?: string;
  onClose: () => void;
}) {
  const config = {
    info: { icon: Info, className: "text-sky-200 border-sky-300/20 bg-sky-400/[0.08]" },
    success: { icon: Check, className: "text-emerald-200 border-emerald-300/20 bg-emerald-400/[0.08]" },
    warning: { icon: AlertTriangle, className: "text-amber-100 border-amber-300/20 bg-amber-300/[0.08]" },
    error: { icon: CircleAlert, className: "text-rose-100 border-rose-300/20 bg-rose-400/[0.08]" },
  }[level];
  const Icon = config.icon;
  return (
    <div className="pointer-events-auto flex w-[min(360px,calc(100vw-24px))] items-start gap-3 rounded-2xl border border-white/10 bg-[#111222]/95 p-3.5 shadow-[0_26px_70px_-20px_rgba(0,0,0,0.95)] backdrop-blur-2xl">
      <div className={cn("grid size-9 flex-none place-items-center rounded-xl border", config.className)}>
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[0.8rem] font-semibold text-white/90">{title}</p>
        {message && (
          <p className="mt-0.5 line-clamp-3 text-[0.7rem] leading-relaxed text-white/48">
            {message}
          </p>
        )}
      </div>
      <button
        type="button"
        aria-label="关闭通知"
        className="grid size-6 flex-none place-items-center rounded-lg text-white/35 transition hover:bg-white/6 hover:text-white/70"
        onClick={onClose}
      >
        ×
      </button>
    </div>
  );
}

export function KbdHint({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-5 items-center rounded-md border border-white/10 bg-white/[0.05] px-1.5 font-mono text-[0.6rem] text-white/45">
      {children}
    </span>
  );
}

export function InlineNotice({
  children,
  tone = "info",
  className,
}: {
  children: ReactNode;
  tone?: "info" | "warning" | "danger" | "success";
  className?: string;
}) {
  const config = {
    info: { cls: "border-sky-300/15 bg-sky-300/[0.055] text-sky-50/70", icon: Info },
    warning: { cls: "border-amber-300/15 bg-amber-300/[0.06] text-amber-50/75", icon: AlertTriangle },
    danger: { cls: "border-rose-300/15 bg-rose-400/[0.065] text-rose-50/78", icon: CircleAlert },
    success: { cls: "border-emerald-300/15 bg-emerald-400/[0.06] text-emerald-50/75", icon: Check },
  }[tone];
  const Icon = config.icon;
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-[0.72rem] leading-relaxed",
        config.cls,
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 flex-none opacity-80" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
