import { useState } from "react";
import {
  ArrowUpCircle,
  Cog,
  ExternalLink,
  FileCog,
  FolderOpen,
  Heart,
  Info,
  MonitorCog,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@heroui/react";
import { useApp } from "../app-context";
import {
  CardHeader,
  ConfirmModal,
  GlassCard,
  InlineNotice,
  PageHeading,
  Pill,
} from "../components/primitives";
import {
  NumberInput,
  SettingSwitch,
} from "../components/controls";

const RELEASE_URL = "https://github.com/lyz1996/TBHHelper-1.4.3-compat/releases/latest";
const SUPPORT_URL = "https://ifdian.net/a/yumizhou";

export function SettingsPage() {
  const { state, act, navigate, preview } = useApp();
  const { config } = state;
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [checking, setChecking] = useState(false);

  const resetConfig = async () => {
    setResetting(true);
    const result = await act("config.reset", {}, { silent: true, successTitle: "已恢复默认配置" });
    setResetting(false);
    if (result.ok) setResetOpen(false);
  };

  const reloadConfig = async () => {
    setReloading(true);
    await act("config.reload", {}, { silent: true, successTitle: "已重新加载配置文件" });
    setReloading(false);
  };

  const checkUpdate = async () => {
    setChecking(true);
    await act("update.check", {}, { silent: true });
    setChecking(false);
  };

  return (
    <>
      <PageHeading
        eyebrow="Preferences"
        title="设置"
        subtitle="启动与连接、异常重启保护、本地设置与版本更新；所有改动会自动保存。"
        actions={
          <>
            <Pill>
              配置自动保存
            </Pill>
            <Pill tone="violet">v{state.version}</Pill>
          </>
        }
      />

      <div className="grid gap-3.5 xl:grid-cols-2">
        <GlassCard>
          <CardHeader
            title="启动与连接"
            subtitle="决定是否自动连接和启动游戏。"
            icon={<Cog className="size-[17px]" />}
          />
          <div className="flex flex-col gap-2 px-4 pb-4 pt-3">
            <SettingSwitch
              label="自动连接已经打开的游戏"
              description="发现本机或多开游戏后，助手会自动连接。"
              checked={config.autoAttach}
              onChange={(value) => void act("config.set", { key: "autoAttach", value })}
            />
            <SettingSwitch
              label="游戏闪退或卡住时自动重启"
              description="检测到游戏闪退或无响应时，自动重新打开。"
              checked={config.autoRestartGame}
              onChange={(value) => void act("config.set", { key: "autoRestartGame", value })}
            />
            <SettingSwitch
              label="一键开启时同时启动本机游戏"
              description="点击「一键开启」时，同时启动本机游戏。"
              checked={config.autoStartHost}
              onChange={(value) => void act("config.set", { key: "autoStartHost", value })}
            />
            <SettingSwitch
              label="一键开启时同时启动多开游戏"
              description={
                config.autoStartSandboxBoxes.length
                  ? `已选择 ${config.autoStartSandboxBoxes.length} 个多开窗口`
                  : "还没有选择多开窗口。"
              }
              checked={config.autoStartSandbox}
              onChange={(value) => void act("config.set", { key: "autoStartSandbox", value })}
            />
            <div className="flex items-center justify-between rounded-[15px] border border-white/6 bg-white/[0.028] px-3.5 py-2.5">
              <span className="text-[0.65rem] text-white/35">需要调整一起启动的多开窗口？</span>
              <Button
                size="sm"
                variant="tertiary"
                className="hero-ghost !h-8 !rounded-[11px] !px-2.5 text-[0.64rem]"
                onPress={() => navigate("accounts")}
              >
                前往账号页
              </Button>
            </div>
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="重启保护"
            subtitle="游戏闪退、窗口无响应时的等待与重试设置。"
            icon={<ShieldCheck className="size-[17px]" />}
          />
          <div className="grid gap-3 px-4 pb-4 pt-3 sm:grid-cols-2">
            <NumberInput
              label="无响应判定"
              hint="游戏窗口多久没有反应就视为卡住。"
              value={config.restartHangSeconds}
              min={5}
              max={600}
              suffix="秒"
              onChange={(value) => void act("config.set", { key: "restartHangSeconds", value })}
            />
            <NumberInput
              label="重启前等待"
              hint="游戏退出后等多久再重新打开。"
              value={config.restartWaitSeconds}
              min={0}
              max={600}
              suffix="秒"
              onChange={(value) => void act("config.set", { key: "restartWaitSeconds", value })}
            />
            <NumberInput
              label="重试间隔"
              hint="一次重启失败后的等待时间。"
              value={config.restartRetrySeconds}
              min={5}
              max={3600}
              suffix="秒"
              onChange={(value) => void act("config.set", { key: "restartRetrySeconds", value })}
            />
            <NumberInput
              label="最多启动次数"
              hint="单个游戏达到次数后停止重试。"
              value={config.restartMaxAttempts}
              min={1}
              max={20}
              suffix="次"
              onChange={(value) => void act("config.set", { key: "restartMaxAttempts", value })}
            />
            <div className="flex flex-col gap-2 sm:col-span-2">
              <SettingSwitch
                label="游戏启动后自动隐藏窗口"
                description="新打开或重启后的游戏窗口会自动隐藏，仍可在账号页恢复。"
                checked={config.restartHideWindow}
                onChange={(value) => void act("config.set", { key: "restartHideWindow", value })}
              />
              <SettingSwitch
                label="连接游戏后立即应用当前设置"
                description="连接或重启游戏后，马上同步当前的自动化设置。"
                checked={config.auditTasksOnStart}
                onChange={(value) => void act("config.set", { key: "auditTasksOnStart", value })}
              />
            </div>
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="设置文件"
            subtitle="查看、重新读取或恢复默认设置；设置文件保存在本机助手目录。"
            icon={<FileCog className="size-[17px]" />}
          />
          <div className="flex flex-wrap items-center gap-2 px-4 pb-4 pt-3">
            <Button
              variant="tertiary"
              className="hero-ghost !h-9 !rounded-[12px] !px-3 text-[0.67rem]"
              onPress={() => void act("config.open", {}, { silent: true })}
            >
              <FolderOpen className="!size-3.5" />
              打开设置文件
            </Button>
            <Button
              variant="tertiary"
              className="hero-ghost !h-9 !rounded-[12px] !px-3 text-[0.67rem]"
              isPending={reloading}
              onPress={() => void reloadConfig()}
            >
              <RotateCcw className="!size-3.5" />
              重新读取
            </Button>
            <Button
              variant="tertiary"
              className="hero-danger !h-9 !rounded-[12px] !px-3 text-[0.67rem]"
              onPress={() => setResetOpen(true)}
            >
              <TriangleAlert className="!size-3.5" />
              恢复默认设置
            </Button>
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="版本更新"
            subtitle="会定期检查是否有新版本；更新前始终由你确认。"
            icon={<ArrowUpCircle className="size-[17px]" />}
            action={
              <Pill tone={state.updateStatus.includes("最新") ? "emerald" : "slate"}>
                {state.updateStatus.includes("最新") ? "已是最新" : "等待检测"}
              </Pill>
            }
          />
          <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
            <SettingSwitch
              label="自动检测新版本"
              description="每 12 小时检查一次新版本，不会自动下载或替换程序。"
              checked={config.autoUpdateCheck}
              onChange={(value) => void act("config.set", { key: "autoUpdateCheck", value })}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                className="hero-cta !h-9 !rounded-[12px] !px-3.5 text-[0.67rem]"
                isPending={checking}
                onPress={() => void checkUpdate()}
              >
                <Sparkles className="!size-3.5" />
                立即检测更新
              </Button>
              <Button
                variant="tertiary"
                className="hero-ghost !h-9 !rounded-[12px] !px-3 text-[0.67rem]"
                onPress={() => void act("open.link", { url: RELEASE_URL })}
              >
                <ExternalLink className="!size-3.5" />
                打开发布页
              </Button>
            </div>
            <div className="rounded-[15px] border border-white/6 bg-white/[0.028] px-3.5 py-3 text-[0.66rem] leading-relaxed text-white/42">
              {state.updateStatus}
            </div>
          </div>
        </GlassCard>
      </div>

      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <GlassCard>
          <CardHeader
            title="关于本版本"
            subtitle="界面和自动化都在这台电脑上运行，设置和记录只保存在本机。"
            icon={<MonitorCog className="size-[17px]" />}
          />
          <div className="grid gap-2 px-4 pb-4 pt-3 sm:grid-cols-3">
            <div className="glass-soft p-3">
              <span className="text-[0.59rem] uppercase tracking-[0.12em] text-white/30">运行方式</span>
              <p className="mt-1 text-[0.72rem] font-semibold text-white/70">本地运行</p>
              <p className="mt-0.5 text-[0.6rem] text-white/30">设置和记录只保存在本机</p>
            </div>
            <div className="glass-soft p-3">
              <span className="text-[0.59rem] uppercase tracking-[0.12em] text-white/30">自动化</span>
              <p className="mt-1 text-[0.72rem] font-semibold text-white/70">开箱 · 腐蚀 · 存仓</p>
              <p className="mt-0.5 text-[0.6rem] text-white/30">数据统计与运行日志</p>
            </div>
            <div className="glass-soft p-3">
              <span className="text-[0.59rem] uppercase tracking-[0.12em] text-white/30">版本</span>
              <p className="mt-1 font-mono text-[0.72rem] font-semibold text-white/70">
                v{state.version}
              </p>
              <p className="mt-0.5 text-[0.6rem] text-white/30">Windows x64</p>
            </div>
          </div>
          <div className="px-4 pb-4">
            <InlineNotice tone="info">
              掉落预览（观星）已从界面移除，旧设置里的开启状态也会自动关闭。
            </InlineNotice>
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="支持与反馈"
            subtitle="项目由 yumizhou 维护；原作者的署名保留在许可证与说明中。"
            icon={<Heart className="size-[17px]" />}
          />
          <div className="flex flex-wrap items-center gap-2 px-4 pb-4 pt-3">
            <Button
              variant="tertiary"
              className="hero-ghost !h-9 !rounded-[12px] !px-3 text-[0.67rem]"
              onPress={() => void act("open.link", { url: RELEASE_URL })}
            >
              <ExternalLink className="!size-3.5" />
              GitHub Releases
            </Button>
            <Button
              variant="tertiary"
              className="hero-danger !h-9 !rounded-[12px] !px-3 text-[0.67rem]"
              onPress={() => void act("open.link", { url: SUPPORT_URL })}
            >
              <Heart className="!size-3.5" />
              支持作者
            </Button>
            <span className="ml-auto flex items-center gap-1.5 text-[0.62rem] text-white/28">
              <Info className="size-3.5" />
              {preview ? "界面预览模式" : "本地运行 · 无云端同步"}
            </span>
          </div>
        </GlassCard>
      </div>

      <ConfirmModal
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="恢复默认配置？"
        description="所有自动化功能会恢复为默认关闭状态，启动与连接、腐蚀规则、仓库保护和界面选项也会回到初始值。该操作不会删除历史统计与珍品记录。"
        confirmText="恢复默认"
        pending={resetting}
        onConfirm={resetConfig}
      />
    </>
  );
}
