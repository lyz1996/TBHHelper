import { useEffect, useState } from "react";
import {
  Check,
  ChevronRight,
  Cpu,
  Eye,
  EyeOff,
  Gamepad2,
  Laptop,
  MapPin,
  MonitorPlay,
  RefreshCw,
  ScanLine,
  Ship,
  SlidersHorizontal,
  AppWindow,
  X,
} from "lucide-react";
import { Button, Modal, Spinner } from "@heroui/react";
import { useApp } from "../app-context";
import {
  CardHeader,
  EmptyState,
  GlassCard,
  IconTile,
  InlineNotice,
  PageHeading,
  Pill,
  SectionLabel,
  StatusDot,
} from "../components/primitives";
import {
  InlineSelect,
  SettingSwitch,
  SwitchOnly,
} from "../components/controls";
import { cn } from "../lib/format";
import type { Account } from "../types";

const FRAME_OPTIONS = ["读取当前", "不限", "10 FPS", "15 FPS", "30 FPS"];
const AVATAR_GRADIENTS = [
  "from-violet-500/35 to-indigo-500/10 text-violet-100",
  "from-sky-500/30 to-cyan-500/10 text-sky-100",
  "from-emerald-500/30 to-teal-500/10 text-emerald-100",
  "from-amber-500/30 to-orange-500/10 text-amber-100",
];

function slotTone(text: string): string {
  if (text.includes("CD")) return "border-rose-300/15 bg-rose-400/[0.075] text-rose-100/80";
  if (text.includes("占用")) return "border-amber-300/15 bg-amber-300/[0.075] text-amber-100/80";
  if (text.includes("确认中")) return "border-sky-300/15 bg-sky-400/[0.08] text-sky-100/80";
  if (text.includes("空闲")) return "border-emerald-300/15 bg-emerald-400/[0.065] text-emerald-100/75";
  return "border-white/7 bg-white/[0.035] text-white/40";
}

function AccountCard({
  account,
  index,
  onDetail,
}: {
  account: Account;
  index: number;
  onDetail: (account: Account) => void;
}) {
  const { act } = useApp();
  const [frame, setFrame] = useState(account.frame || "读取当前");
  const [pending, setPending] = useState<"frame" | "window" | null>(null);

  useEffect(() => {
    if (account.frame) setFrame(account.frame);
  }, [account.frame]);

  const applyFrame = async () => {
    setPending("frame");
    await act("accounts.frame", { pid: account.pid, mode: frame });
    setPending(null);
  };

  const toggleWindow = async () => {
    setPending("window");
    await act("accounts.toggleWindow", { pid: account.pid });
    setPending(null);
  };

  return (
    <GlassCard interactive className="p-0">
      <div className="flex items-start gap-3 px-4 pt-4">
        <div
          className={cn(
            "relative grid size-12 flex-none place-items-center rounded-[16px] border border-white/10 bg-gradient-to-br text-[0.8rem] font-extrabold",
            AVATAR_GRADIENTS[index % AVATAR_GRADIENTS.length],
          )}
        >
          {account.username.slice(0, 2).toUpperCase()}
          <span className="absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full border-2 border-[#111224] bg-emerald-400">
            <StatusDot color="emerald" className="!size-1" />
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-[0.89rem] font-semibold text-white/90">
              {account.username}
            </h3>
            <Pill tone={account.sandboxed ? "violet" : "sky"} className="!px-2 !py-0.5 !text-[0.57rem]">
              {account.sandboxed ? "多开" : "本机"}
            </Pill>
          </div>
          <p className="mt-1.5 flex items-center gap-1.5 text-[0.66rem] text-white/36">
            <Gamepad2 className="size-3.5" />
            {account.label} · {account.connection}
          </p>
        </div>
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          aria-label="查看游戏信息"
          className="icon-button !size-8 !min-w-8 !rounded-[11px]"
          onPress={() => onDetail(account)}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>

      <div className="mt-4 grid gap-2.5 px-4 sm:grid-cols-2">
        <div className="rounded-[15px] border border-white/6 bg-white/[0.028] px-3 py-2.5">
          <div className="flex items-center gap-2 text-[0.62rem] font-medium text-white/34">
            <MapPin className="size-3.5" />
            当前地图
          </div>
          <p className="mt-1 truncate text-[0.75rem] font-semibold text-white/78">
            {account.map || "等待读取地图"}
          </p>
        </div>
        <div className="rounded-[15px] border border-white/6 bg-white/[0.028] px-3 py-2.5">
          <div className="flex items-center gap-2 text-[0.62rem] font-medium text-white/34">
            <Ship className="size-3.5" />
            游戏交易船
          </div>
          <p className="mt-1 truncate text-[0.75rem] font-semibold text-white/78">
            {account.tradeSummary || "等待读取交易船"}
          </p>
        </div>
      </div>

      <div className="px-4 pt-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[0.62rem] font-semibold text-white/34">交易船槽位</span>
          <span className="text-[0.6rem] text-white/25">8 小时冷却</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {account.slots.length === 0 ? (
            <span className="rounded-full border border-white/7 bg-white/[0.03] px-2.5 py-1 text-[0.6rem] text-white/35">
              等待槽位初始化
            </span>
          ) : (
            account.slots.map((slot, slotIndex) => (
              <span
                key={`${slotIndex}-${slot}`}
                className={cn(
                  "rounded-full border px-2 py-1 text-[0.59rem] font-medium",
                  slotTone(slot),
                )}
              >
                {slot}
              </span>
            ))
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-white/6 px-4 py-3.5">
        <div className="min-w-[136px] flex-1">
          <SectionLabel className="mb-1.5">帧率限制</SectionLabel>
          <div className="flex items-center gap-1.5">
            <div className="w-[118px]">
              <InlineSelect
                label="帧率限制"
                value={FRAME_OPTIONS.includes(frame) ? frame : "读取当前"}
                options={FRAME_OPTIONS}
                onChange={setFrame}
                compact
              />
            </div>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-9 !rounded-[12px] !px-2.5 text-[0.65rem]"
              isPending={pending === "frame"}
              isDisabled={pending !== null}
              onPress={() => void applyFrame()}
            >
              {frame === "读取当前" ? "读取" : "锁帧"}
            </Button>
          </div>
          <p className="mt-1.5 truncate text-[0.59rem] text-white/30">
            {account.frameStatus || "等待读取帧率"}
          </p>
        </div>
        <Button
          size="sm"
          variant="tertiary"
          className="hero-ghost !h-9 !rounded-[12px] !px-3 text-[0.66rem]"
          isPending={pending === "window"}
          isDisabled={pending !== null}
          onPress={() => void toggleWindow()}
        >
          {account.hidden ? <Eye className="!size-3.5" /> : <EyeOff className="!size-3.5" />}
          {account.hidden ? "显示窗口" : "隐藏窗口"}
        </Button>
      </div>
    </GlassCard>
  );
}

export function AccountsPage() {
  const { state, act, preview } = useApp();
  const [detail, setDetail] = useState<Account | null>(null);
  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [sandboxLoading, setSandboxLoading] = useState(false);
  const [sandboxSaving, setSandboxSaving] = useState(false);
  const [sandboxBoxes, setSandboxBoxes] = useState<string[]>([]);
  const [sandboxSelected, setSandboxSelected] = useState<string[]>([]);
  const [sandboxError, setSandboxError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const { config } = state;

  const openSandbox = async () => {
    setSandboxOpen(true);
    setSandboxError("");
    setSandboxLoading(true);
    const result = await act("accounts.sandbox.options", {}, { silent: true });
    if (result.ok) {
      const data = (result.data ?? {}) as { boxes?: string[]; selected?: string[] };
      setSandboxBoxes(data.boxes ?? []);
      setSandboxSelected(data.selected ?? []);
    } else if (!preview) {
      setSandboxError(result.error || "读取多开窗口失败");
    }
    setSandboxLoading(false);
  };

  const saveSandbox = async () => {
    setSandboxSaving(true);
    const result = await act(
      "accounts.sandbox.save",
      { boxes: sandboxSelected },
      { silent: true, successTitle: "多开窗口设置已保存" },
    );
    setSandboxSaving(false);
    if (result.ok) setSandboxOpen(false);
    else if (!preview) setSandboxError(result.error || "保存失败");
  };

  const toggleBox = (box: string) => {
    setSandboxSelected((current) =>
      current.includes(box) ? current.filter((value) => value !== box) : [...current, box],
    );
  };

  const refreshAccounts = async () => {
    setRefreshing(true);
    await act("accounts.refresh", {}, { silent: true });
    setRefreshing(false);
  };

  const policyCards = [
    {
      key: "autoAttach",
      label: "自动连接已经打开的游戏",
      description: "发现本机或多开游戏后，助手会自动连接。",
    },
    {
      key: "autoRestartGame",
      label: "游戏闪退或卡住时自动重启",
      description: "检测到游戏闪退或没有响应时，自动重新打开。",
    },
    {
      key: "autoStartHost",
      label: "一键开启时同时启动本机游戏",
      description: "点击「一键开启」时，同时启动本机游戏。",
    },
    {
      key: "autoStartSandbox",
      label: "一键开启时同时启动多开游戏",
      description: config.autoStartSandboxBoxes.length
        ? `已选择 ${config.autoStartSandboxBoxes.length} 个多开窗口`
        : "还没有选择多开窗口。",
    },
  ] as const;

  return (
    <>
      <PageHeading
        eyebrow="Accounts"
        title="账号与连接"
        subtitle="本机游戏和多开游戏都可以连接；每个账号分别读取地图、交易船和帧率。"
        actions={
          <>
            <Pill tone="violet">{state.connectionCount} 个账号</Pill>
            <Pill>
              {state.accounts.filter((account) => account.sandboxed).length} 个多开
            </Pill>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-9 !rounded-[13px] text-[0.7rem]"
              isPending={refreshing}
              onPress={() => void refreshAccounts()}
            >
              <RefreshCw className="!size-3.5" />
              刷新游戏
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-9 !rounded-[13px] text-[0.7rem]"
              onPress={() => void openSandbox()}
            >
              <SlidersHorizontal className="!size-3.5" />
              选择多开
            </Button>
            <Button
              size="sm"
              className="hero-cta !h-9 !rounded-[13px] text-[0.7rem]"
              onPress={() => void act("accounts.connect")}
            >
              <ScanLine className="!size-3.5" />
              连接游戏
            </Button>
          </>
        }
      />

      {state.accounts.length === 0 ? (
        <GlassCard>
          <EmptyState
            icon={<MonitorPlay className="size-6" />}
            title="还没有连接游戏"
            description="请先打开游戏，然后点击「连接游戏」。本机和多开游戏都可以连接。"
            action={
              <Button
                className="hero-cta"
                onPress={() => void act("accounts.connect")}
                isPending={preview ? false : undefined}
              >
                <ScanLine className="size-4" />
                连接游戏
              </Button>
            }
            className="!border-white/8 !py-16"
          />
        </GlassCard>
      ) : (
        <div className="stagger grid gap-3.5 xl:grid-cols-2">
          {state.accounts.map((account, index) => (
            <AccountCard
              key={account.pid}
              account={account}
              index={index}
              onDetail={setDetail}
            />
          ))}
        </div>
      )}

      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <GlassCard>
          <CardHeader
            title="启动与连接"
            subtitle="决定助手怎样连接和启动游戏。"
            icon={<Cpu className="size-[17px]" />}
          />
          <div className="grid gap-2 px-4 pb-4 pt-3 sm:grid-cols-2">
            {policyCards.map((item) => (
              <SettingSwitch
                key={item.key}
                label={item.label}
                description={item.description}
                checked={config[item.key]}
                onChange={(value) => void act("config.set", { key: item.key, value })}
              />
            ))}
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="小提示"
            subtitle="关于本机游戏和多开游戏。"
            icon={<AppWindow className="size-[17px]" />}
          />
          <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
            <InlineNotice tone="info">
              帧率和显示设置只影响对应的游戏窗口，有些情况下读取会慢一点。
            </InlineNotice>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="glass-soft p-3">
                <div className="flex items-center gap-2 text-[0.7rem] font-semibold text-white/70">
                  <Laptop className="size-4 text-sky-200/80" />
                  本机游戏
                </div>
                <p className="mt-1.5 text-[0.64rem] leading-relaxed text-white/35">
                  连接正在运行的游戏，可以单独隐藏或显示窗口。
                </p>
              </div>
              <div className="glass-soft p-3">
                <div className="flex items-center gap-2 text-[0.7rem] font-semibold text-white/70">
                  <MonitorPlay className="size-4 text-violet-200/80" />
                  多开游戏
                </div>
                <p className="mt-1.5 text-[0.64rem] leading-relaxed text-white/35">
                  每个多开窗口互相独立，可以分别隐藏或设置帧率。
                </p>
              </div>
            </div>
            {!state.connected && (
              <InlineNotice tone="warning">
                还没有连接游戏。打开游戏后，上面的设置才会生效。
              </InlineNotice>
            )}
          </div>
        </GlassCard>
      </div>

      <Modal.Backdrop isOpen={sandboxOpen} onOpenChange={setSandboxOpen}>
        <Modal.Container>
          <Modal.Dialog className="modal__dialog sm:max-w-[480px]">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Icon className="bg-violet-400/12 text-violet-200">
                <MonitorPlay className="size-5" />
              </Modal.Icon>
              <Modal.Heading className="text-white">选择要一起启动的多开窗口</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p className="text-xs leading-relaxed text-white/48">
                勾选的多开窗口会在点击「一键开启」或启动游戏时一起打开。
              </p>
              {sandboxError && (
                <InlineNotice tone="danger" className="mt-3">
                  {sandboxError}
                </InlineNotice>
              )}
              <div className="mt-4">
                {sandboxLoading ? (
                  <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/7 bg-white/[0.025] py-8 text-xs text-white/45">
                    <Spinner size="sm" color="accent" />
                    正在查找多开窗口…
                  </div>
                ) : sandboxBoxes.length === 0 ? (
                  <InlineNotice tone="warning">
                    没有找到可用的多开窗口。请先打开多开工具中的游戏窗口。
                  </InlineNotice>
                ) : (
                  <div className="thin-scroll flex max-h-[280px] flex-col gap-2 overflow-y-auto pr-1">
                    {sandboxBoxes.map((box) => {
                      const selected = sandboxSelected.includes(box);
                      return (
                        <button
                          key={box}
                          type="button"
                          onClick={() => toggleBox(box)}
                          className={cn(
                            "flex items-center gap-3 rounded-[15px] border px-3.5 py-3 text-left transition",
                            selected
                              ? "border-violet-300/25 bg-violet-400/[0.1]"
                              : "border-white/7 bg-white/[0.025] hover:border-white/12",
                          )}
                        >
                          <span
                            className={cn(
                              "grid size-5 flex-none place-items-center rounded-md border text-transparent transition",
                              selected
                                ? "border-violet-300/60 bg-violet-400 text-white"
                                : "border-white/15",
                            )}
                          >
                            <Check className="size-3.5" />
                          </span>
                          <span className="text-[0.78rem] font-semibold text-white/82">
                            多开窗口 · {box}
                          </span>
                          <span className="ml-auto text-[0.62rem] text-white/28">
                            {selected ? "会一起启动" : "未选择"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </Modal.Body>
            <Modal.Footer className="flex justify-end gap-2">
              <Button
                variant="tertiary"
                className="hero-ghost"
                onPress={() => setSandboxOpen(false)}
              >
                取消
              </Button>
              <Button
                className="hero-cta"
                isPending={sandboxSaving}
                isDisabled={sandboxLoading}
                onPress={() => void saveSandbox()}
              >
                保存选择
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      <Modal.Backdrop isOpen={detail !== null} onOpenChange={(open) => !open && setDetail(null)}>
        <Modal.Container>
          <Modal.Dialog className="modal__dialog sm:max-w-[520px]">
            <Modal.CloseTrigger />
            {detail && (
              <>
                <Modal.Header>
                  <Modal.Icon className="bg-violet-400/12 text-violet-200">
                    <Gamepad2 className="size-5" />
                  </Modal.Icon>
                  <Modal.Heading className="text-white">{detail.username}</Modal.Heading>
                </Modal.Header>
                <Modal.Body>
                  <div className="grid gap-2 text-[0.73rem] sm:grid-cols-2">
                    <div className="glass-soft p-3">
                      <span className="text-[0.6rem] text-white/35">游戏类型</span>
                      <p className="mt-1 font-semibold text-white/78">
                        {detail.sandboxed ? "多开窗口" : "本机游戏"}
                      </p>
                    </div>
                    <div className="glass-soft p-3">
                      <span className="text-[0.6rem] text-white/35">窗口编号</span>
                      <p className="mt-1 font-mono font-semibold text-white/78">{detail.pid}</p>
                    </div>
                    <div className="glass-soft p-3">
                      <span className="text-[0.6rem] text-white/35">当前地图</span>
                      <p className="mt-1 font-semibold text-white/78">
                        {detail.map || "等待进入关卡"}
                      </p>
                    </div>
                    <div className="glass-soft p-3">
                      <span className="text-[0.6rem] text-white/35">帧率</span>
                      <p className="mt-1 font-semibold text-white/78">
                        {detail.frameStatus || detail.frame || "读取中"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 glass-soft p-3">
                    <div className="flex items-center gap-2 text-[0.7rem] font-semibold text-white/75">
                      <Ship className="size-4 text-sky-200/75" />
                      交易船槽位
                    </div>
                    <p className="mt-1 text-[0.65rem] text-white/35">
                      {detail.tradeSummary || "等待读取交易船"} · {detail.tradeRule}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {detail.slots.map((slot, index) => (
                        <span
                          key={index}
                          className={cn(
                            "rounded-full border px-2 py-1 text-[0.62rem]",
                            slotTone(slot),
                          )}
                        >
                          {slot}
                        </span>
                      ))}
                    </div>
                  </div>
                </Modal.Body>
              </>
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
