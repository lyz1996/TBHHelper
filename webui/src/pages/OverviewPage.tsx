import {
  Activity,
  ArrowUpRight,
  ChevronRight,
  FlaskConical,
  PackageOpen,
  Server,
  Sparkles,
  Trophy,
  UsersRound,
  Warehouse,
  Zap,
} from "lucide-react";
import { Button } from "@heroui/react";
import { useApp } from "../app-context";
import { BoxTrendChart, GradeDonut } from "../components/charts";
import { SwitchOnly } from "../components/controls";
import {
  countMatrixActiveCategories,
  countMatrixTotalCells,
} from "../components/FilterMatrixCard";
import {
  CardHeader,
  EmptyState,
  GlassCard,
  GradeBadge,
  IconTile,
  Pill,
  SectionLabel,
  StatusDot,
} from "../components/primitives";
import {
  formatNumber,
  gradeVisual,
  logTone,
  splitLogLine,
} from "../lib/format";

function MiniBars({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-10 items-end gap-0.5">
      {values.map((value, index) => (
        <span
          key={index}
          className="w-1 rounded-full bg-gradient-to-t from-violet-500/25 to-violet-300/75"
          style={{ height: `${Math.max(12, (value / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}

function KpiCard({
  label,
  value,
  suffix,
  icon,
  tone,
  footer,
  series,
}: {
  label: string;
  value: string;
  suffix?: string;
  icon: React.ReactNode;
  tone: "violet" | "blue" | "emerald" | "amber" | "rose" | "cyan";
  footer: React.ReactNode;
  series?: number[];
}) {
  return (
    <GlassCard interactive className="group p-0">
      <div className="flex items-start justify-between px-5 pt-4">
        <div>
          <p className="text-[0.67rem] font-semibold text-white/42">{label}</p>
          <div className="mt-3 flex items-end gap-1.5">
            <span className="metric-number text-[1.6rem] font-extrabold text-white/95">
              {value}
            </span>
            {suffix && (
              <span className="mb-0.5 text-[0.68rem] font-medium text-white/35">{suffix}</span>
            )}
          </div>
        </div>
        <IconTile tone={tone} className="size-9 !rounded-[12px]">
          {icon}
        </IconTile>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3 px-5 pb-4">
        <div className="flex min-w-0 items-center gap-2 text-[0.64rem] text-white/38">{footer}</div>
        {series && <MiniBars values={series} />}
      </div>
    </GlassCard>
  );
}

function ServiceCard({
  icon,
  title,
  description,
  enabled,
  detail,
  onToggle,
  onOpen,
  tone,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  enabled: boolean;
  detail: string;
  onToggle: (checked: boolean) => void;
  onOpen: () => void;
  tone: "violet" | "blue" | "emerald" | "amber";
}) {
  const handleCardClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as Element | null;
    if (target?.closest("[role='switch'], input, label, button, [data-card-switch='true']")) {
      return;
    }
    onOpen();
  };

  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as Element | null;
    if (target?.closest("[role='switch'], input, label, button, [data-card-switch='true']")) {
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  };

  return (
    <GlassCard interactive className="group p-0">
      <div
        role="button"
        tabIndex={0}
        aria-label={`进入${title}页面`}
        className="flex h-full cursor-pointer flex-col outline-none focus-visible:ring-2 focus-visible:ring-violet-400/50 focus-visible:rounded-[20px]"
        onClick={handleCardClick}
        onKeyDown={handleCardKeyDown}
      >
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <IconTile tone={tone} className="size-10 !rounded-[13px]">
            {icon}
          </IconTile>
          <div
            data-card-switch="true"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <SwitchOnly checked={enabled} onChange={onToggle} label={title} />
          </div>
        </div>
        <div className="px-4 pb-4 pt-3">
          <div className="flex items-center gap-2">
            <h3 className="text-[0.82rem] font-semibold text-white/86 transition group-hover:text-white">
              {title}
            </h3>
            <StatusDot color={enabled ? "emerald" : "slate"} />
            <ChevronRight className="ml-auto size-3.5 text-white/25 transition duration-200 group-hover:translate-x-0.5 group-hover:text-white/65" />
          </div>
          <p className="mt-1 text-[0.67rem] leading-relaxed text-white/37">{description}</p>
          <p className="mt-3 truncate text-[0.65rem] font-medium text-white/32">{detail}</p>
        </div>
      </div>
    </GlassCard>
  );
}

export function OverviewPage() {
  const { state, act, navigate } = useApp();
  const { stats, config, accounts } = state;
  const boxesSeries = stats.series.boxesByDay;
  const total14 = boxesSeries.reduce((sum, point) => sum + point.value, 0);
  const lastPoint = boxesSeries[boxesSeries.length - 1];
  const previousPoint = boxesSeries[boxesSeries.length - 2];
  const dailyDelta =
    previousPoint && previousPoint.value > 0 && lastPoint
      ? ((lastPoint.value - previousPoint.value) / previousPoint.value) * 100
      : null;
  const activeCount = [
    config.autoOpenBoxes,
    config.autoCorrosion,
    config.autoDeposit,
    config.autoTradeShip,
    config.mainEnabled,
    config.autoBoss,
    config.autoPlagueMap,
  ].filter(Boolean).length;
  const topGrades = [...stats.gradeRows]
    .sort((left, right) => right.count - left.count)
    .slice(0, 5);
  const recentLogs = [...state.logs].slice(-5).reverse();

  return (
    <>
      <div className="stagger grid gap-3.5 pt-5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="近 24 小时宝箱"
          value={formatNumber(stats.recentBoxes)}
          suffix="个"
          icon={<PackageOpen className="size-[17px]" />}
          tone="violet"
          series={boxesSeries.slice(-10).map((point) => point.value)}
          footer={
            <Pill
              tone={dailyDelta !== null && dailyDelta < 0 ? "rose" : "emerald"}
              className="!px-2 !py-0.5 !text-[0.6rem]"
            >
              <ArrowUpRight className="size-3" />
              {dailyDelta === null
                ? "实时采样"
                : `${dailyDelta >= 0 ? "+" : ""}${dailyDelta.toFixed(1)}% 较昨日`}
            </Pill>
          }
        />
        <KpiCard
          label="累计宝箱"
          value={formatNumber(stats.totalBoxes)}
          suffix="个"
          icon={<Trophy className="size-[17px]" />}
          tone="amber"
          series={boxesSeries.map((point) => point.value)}
          footer={
            <>
              <span className="font-semibold text-white/55">+{formatNumber(total14)}</span>
              <span>近 14 天</span>
            </>
          }
        />
        <KpiCard
          label="有效掉落总数"
          value={formatNumber(stats.dropTotal)}
          suffix="件"
          icon={<Sparkles className="size-[17px]" />}
          tone="emerald"
          series={stats.series.dropsByDay.slice(-10).map((point) => point.value)}
          footer={
            <>
              <span className="font-semibold text-white/55">{stats.rareTotal}</span>
              <span>件珍品 · 已跳过灵魂石</span>
            </>
          }
        />
        <KpiCard
          label="已连接账号"
          value={formatNumber(state.connectionCount)}
          suffix="个"
          icon={<UsersRound className="size-[17px]" />}
          tone="blue"
          footer={
            <>
              <StatusDot color={state.connected ? "emerald" : "slate"} />
              <span>{state.connected ? state.autoState : state.status}</span>
            </>
          }
        />
      </div>

      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,0.85fr)]">
        <GlassCard>
          <CardHeader
            title="开箱趋势"
            subtitle="按天汇总游戏确认的宝箱消耗结果，最近 14 天。"
            icon={<PackageOpen className="size-[17px]" />}
            action={
              <div className="flex items-center gap-2">
                <Pill tone="violet">近 14 天</Pill>
                <span className="metric-number text-[1.05rem] font-bold text-white/80">
                  {formatNumber(total14)}
                </span>
              </div>
            }
          />
          <div className="px-2 pb-3 pt-4 sm:px-4">
            <BoxTrendChart data={boxesSeries} />
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="掉落品质分布"
            subtitle="各品质有效数量占比。"
            icon={<Sparkles className="size-[17px]" />}
          />
          <div className="grid gap-2 px-4 pb-5 pt-2 sm:grid-cols-[1fr_0.82fr] xl:grid-cols-1 2xl:grid-cols-[1fr_0.86fr]">
            <GradeDonut rows={stats.gradeRows} height={210} />
            <div className="flex flex-col justify-center gap-2 px-1">
              {topGrades.map((row) => {
                const visual = gradeVisual(row.grade);
                return (
                  <div key={row.grade} className="flex items-center gap-2 text-[0.67rem]">
                    <span
                      className="donut-legend-dot"
                      style={{ backgroundColor: visual.hex, color: visual.hex }}
                    />
                    <span className="w-10 text-white/55">{row.grade}</span>
                    <span className="ml-auto font-semibold text-white/75">{row.probability}</span>
                    <span className="w-12 text-right text-white/32">{row.count}</span>
                  </div>
                );
              })}
              {topGrades.length === 0 && (
                <p className="text-center text-[0.68rem] text-white/35">等待第一件掉落</p>
              )}
            </div>
          </div>
        </GlassCard>
      </div>

      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-4">
        <ServiceCard
          icon={<PackageOpen className="size-[17px]" />}
          title="自动开箱"
          description="定时检测宝箱队列，按品种批量开启。"
          detail={`每 ${config.autoBoxCheckIntervalMinutes} 分钟检测 · 近 14 天 ${formatNumber(total14)} 箱`}
          enabled={config.autoOpenBoxes}
          tone="violet"
          onToggle={(value) => void act("config.set", { key: "autoOpenBoxes", value })}
          onOpen={() => navigate("boxes")}
        />
        <ServiceCard
          icon={<FlaskConical className="size-[17px]" />}
          title="自动腐蚀"
          description="按等级 × 品级矩阵逐账号评估污染与仓库占用。"
          detail={(() => {
            const cells = countMatrixTotalCells(config.corrosionMatrix);
            const cats = countMatrixActiveCategories(config.corrosionMatrix);
            return `每 ${config.corrosionIntervalMinutes} 分钟 · ${
              cells > 0 ? `矩阵 ${cats} 类 ${cells} 格` : "矩阵未勾选"
            } · 仓库 ≥${config.corrosionWarehouseThresholdPercent}%`;
          })()}
          enabled={config.autoCorrosion}
          tone="blue"
          onToggle={(value) => void act("config.set", { key: "autoCorrosion", value })}
          onOpen={() => navigate("corrosion")}
        />
        <ServiceCard
          icon={<Warehouse className="size-[17px]" />}
          title="自动存仓"
          description="按固定间隔与品级门槛将高价值物品转入仓库，避让腐蚀与合成。"
          detail={(() => {
            const labels: Record<number, string> = {
              0: "全部品级",
              3: "传奇+",
              4: "不朽+",
              5: "至宝+",
              6: "超凡+",
              7: "天界+",
            };
            const minLabel = labels[config.autoDepositMinGrade] ?? "传奇+";
            return `每 ${config.autoDepositIntervalMinutes} 分钟 · 装备${minLabel} · 支持材料仓 DLC`;
          })()}
          enabled={config.autoDeposit}
          tone="emerald"
          onToggle={(value) => void act("config.set", { key: "autoDeposit", value })}
          onOpen={() => navigate("warehouse")}
        />
        <ServiceCard
          icon={<Zap className="size-[17px]" />}
          title="自动合成"
          description="后台原生批量脱手合成，按等级段 × 品级矩阵精准选品。"
          detail={(() => {
            const cells = countMatrixTotalCells(config.synthesisMatrix);
            const cats = countMatrixActiveCategories(config.synthesisMatrix);
            return `${
              cells > 0 ? `矩阵 ${cats} 类 ${cells} 格` : "矩阵未勾选"
            } · ${config.synthesisIncludeStash ? "含仓库" : "仅背包"} · 同级${
              config.sameLevelSynthesis ? "开" : "关"
            }`;
          })()}
          enabled={config.mainEnabled}
          tone="amber"
          onToggle={(value) => void act("config.set", { key: "mainEnabled", value })}
          onOpen={() => navigate("synthesis")}
        />
      </div>

      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <GlassCard>
          <CardHeader
            title="正在管理的账号"
            subtitle="当前已连接的本机与多开游戏。"
            icon={<Server className="size-[17px]" />}
            action={
              <Button
                size="sm"
                variant="ghost"
                className="!h-8 !px-2.5 text-[0.67rem] text-violet-200/70"
                onPress={() => navigate("accounts")}
              >
                管理账号
                <ChevronRight className="!size-3.5" />
              </Button>
            }
          />
          <div className="flex flex-col gap-2 px-4 pb-4 pt-3">
            {accounts.length === 0 ? (
              <EmptyState
                icon={<Server className="size-5" />}
                title="还没有连接游戏"
                description="打开游戏后，到「账号」页点击「连接游戏」。"
                action={
                  <Button
                    size="sm"
                    className="hero-ghost"
                    variant="tertiary"
                    onPress={() => navigate("accounts")}
                  >
                    前往账号
                  </Button>
                }
                className="!border-white/7 !py-8"
              />
            ) : (
              accounts.slice(0, 4).map((account) => (
                <div
                  key={account.pid}
                  className="flex items-center gap-3 rounded-[16px] border border-white/6 bg-white/[0.028] px-3 py-2.5"
                >
                  <div className="relative grid size-9 flex-none place-items-center rounded-[12px] border border-white/8 bg-gradient-to-br from-violet-400/20 to-blue-500/10 text-[0.65rem] font-extrabold text-white/75">
                    {account.username.slice(0, 2).toUpperCase()}
                    <StatusDot
                      color="emerald"
                      className="absolute -bottom-0.5 -right-0.5 border-2 border-[#12142a]"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="truncate text-[0.77rem] font-semibold text-white/82">
                      {account.username}
                    </span>
                    <p className="mt-0.5 truncate text-[0.64rem] text-white/35">
                      {account.map || "等待读取地图"} · {account.tradeSummary || "交易船读取中"}
                    </p>
                  </div>
                  <ChevronRight className="size-4 flex-none text-white/18" />
                </div>
              ))
            )}
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="最近动态"
            subtitle={`${activeCount} 项任务已开启 · 自动刷新`}
            icon={<Activity className="size-[17px]" />}
            action={
              <Button
                size="sm"
                variant="ghost"
                className="!h-8 !px-2.5 text-[0.67rem] text-violet-200/70"
                onPress={() => navigate("logs")}
              >
                全部日志
                <ChevronRight className="!size-3.5" />
              </Button>
            }
          />
          <div className="px-4 pb-4 pt-3">
            {recentLogs.length === 0 ? (
              <EmptyState
                icon={<Activity className="size-5" />}
                title="暂无运行记录"
                description="连接游戏后，开箱、腐蚀与存仓结果会显示在这里。"
                className="!py-8"
              />
            ) : (
              <div className="glass-inset flex flex-col gap-0.5 p-2">
                {recentLogs.map((line, index) => {
                  const { time, text } = splitLogLine(line);
                  return (
                    <div
                      key={`${index}-${line.slice(0, 24)}`}
                      className="flex items-start gap-2.5 rounded-[10px] px-2 py-2 transition hover:bg-white/[0.035]"
                    >
                      <span className="mt-0.5 w-11 flex-none font-mono text-[0.6rem] text-white/28">
                        {time || "--:--:--"}
                      </span>
                      <span className={`line-clamp-2 text-[0.7rem] leading-relaxed ${logTone(text)}`}>
                        {text}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </GlassCard>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-white/6 bg-white/[0.025] px-5 py-3.5 text-[0.67rem] text-white/32">
        <span className="flex items-center gap-2">
          <StatusDot color="violet" />
          已支持自动开箱、自动腐蚀、自动存仓、数据统计与新版副本/裂隙门票自动化。
        </span>
        <span className="font-mono">TBH 助手</span>
      </div>
    </>
  );
}
