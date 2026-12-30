import { useState } from "react";
import {
  Activity,
  CircleGauge,
  Clock3,
  FlaskConical,
  Gauge,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TimerReset,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@heroui/react";
import { useApp } from "../app-context";
import {
  FilterMatrixCard,
  countCategoryCells,
  countMatrixTotalCells,
} from "../components/FilterMatrixCard";
import {
  CardHeader,
  EmptyState,
  GlassCard,
  IconTile,
  InlineNotice,
  PageHeading,
  Pill,
  StatusDot,
} from "../components/primitives";
import { NumberInput, SettingSwitch, SwitchOnly } from "../components/controls";
import { cn } from "../lib/format";
import type { CorrosionRow } from "../types";

function triggerTone(row: CorrosionRow): "emerald" | "amber" | "slate" | "rose" | "violet" {
  if (row.tags.includes("error")) return "rose";
  if (row.tags.includes("triggered")) return "amber";
  if (row.tags.includes("ready")) return "emerald";
  if (row.tags.includes("waiting")) return "slate";
  return "violet";
}

function triggerLabel(row: CorrosionRow): string {
  if (row.result.includes("未启用")) return "自动腐蚀未启用";
  if (row.result.includes("达到")) return row.result.replace("达到：", "已达到 · ");
  return row.result;
}

export function CorrosionPage() {
  const { state, act } = useApp();
  const { config, corrosion } = state;
  const rows = corrosion.rows;
  const triggered = rows.filter((row) => row.tags.includes("triggered")).length;
  const warehouseTriggered = rows.some(
    (row) => row.tags.includes("triggered") && row.result.includes("仓库"),
  );
  const totalMatrixCells = countMatrixTotalCells(config.corrosionMatrix);
  const relicProtectConflict =
    countCategoryCells(config.corrosionMatrix?.relic) > 0 && config.corrosionProtectRelics;
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await act("corrosion.refresh", {}, { silent: true });
    setRefreshing(false);
  };

  return (
    <>
      <PageHeading
        eyebrow="Automation"
        title="自动腐蚀"
        subtitle="每个账号独立评估污染度与仓库占用；满足任意一项触发条件后，再逐件核验类别、品级、保护规则与报价缓存。"
        actions={
          <>
            <Pill
              tone={
                !config.autoCorrosion
                  ? "slate"
                  : totalMatrixCells === 0
                    ? "amber"
                    : "emerald"
              }
              dot
            >
              {!config.autoCorrosion
                ? "自动腐蚀已关闭"
                : totalMatrixCells === 0
                  ? "已开启 · 矩阵未勾选"
                  : "自动腐蚀运行中"}
            </Pill>
            <Pill tone={triggered > 0 ? "amber" : "slate"}>
              {triggered} 个账号达到条件
            </Pill>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-9 !rounded-[13px] text-[0.7rem]"
              isPending={refreshing}
              onPress={() => void refresh()}
            >
              <RefreshCw className="!size-3.5" />
              刷新账号资源
            </Button>
          </>
        }
      />

      <div className="stagger grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <GlassCard className="p-0">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <IconTile tone={config.autoCorrosion ? "emerald" : "slate"} className="size-10 !rounded-[13px]">
              <FlaskConical className="size-[17px]" />
            </IconTile>
            <div>
              <p className="text-[0.62rem] text-white/35">自动腐蚀</p>
              <p className="mt-0.5 text-[0.85rem] font-bold text-white/85">
                {config.autoCorrosion ? "运行中" : "已关闭"}
              </p>
            </div>
            <SwitchOnly
              label="自动腐蚀"
              checked={config.autoCorrosion}
              onChange={(value) => void act("config.set", { key: "autoCorrosion", value })}
            />
          </div>
        </GlassCard>
        <GlassCard className="p-0">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <IconTile tone="blue" className="size-10 !rounded-[13px]">
              <Clock3 className="size-[17px]" />
            </IconTile>
            <div>
              <p className="text-[0.62rem] text-white/35">检测间隔</p>
              <p className="metric-number mt-0.5 text-[1.02rem] font-extrabold text-white/85">
                {config.corrosionIntervalMinutes}
                <span className="ml-1 text-[0.6rem] font-medium text-white/35">分钟</span>
              </p>
            </div>
          </div>
        </GlassCard>
        <GlassCard className="p-0">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <IconTile tone="violet" className="size-10 !rounded-[13px]">
              <Gauge className="size-[17px]" />
            </IconTile>
            <div>
              <p className="text-[0.62rem] text-white/35">污染触发线</p>
              <p className="metric-number mt-0.5 text-[1.02rem] font-extrabold text-white/85">
                {config.corrosionPollutionThreshold > 0
                  ? `< ${config.corrosionPollutionThreshold}`
                  : "关闭"}
              </p>
            </div>
          </div>
        </GlassCard>
        <GlassCard className="p-0">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <IconTile tone="amber" className="size-10 !rounded-[13px]">
              <CircleGauge className="size-[17px]" />
            </IconTile>
            <div>
              <p className="text-[0.62rem] text-white/35">仓库占用触发线</p>
              <p className="metric-number mt-0.5 text-[1.02rem] font-extrabold text-white/85">
                ≥ {config.corrosionWarehouseThresholdPercent}%
              </p>
            </div>
          </div>
        </GlassCard>
      </div>

      {config.autoCorrosion && totalMatrixCells === 0 && (
        <div className="mt-3.5">
          <InlineNotice tone="warning">
            自动腐蚀已开启，但下方「腐蚀选品矩阵」当前未勾选任何等级与品级，因此不会腐蚀任何物品。请在矩阵中勾选需要腐蚀的格子，或点击「从游戏导入」。
          </InlineNotice>
        </div>
      )}

      {config.autoCorrosion &&
        totalMatrixCells > 0 &&
        warehouseTriggered &&
        !config.corrosionIncludeStash && (
          <div className="mt-3.5">
            <InlineNotice tone="info">
              当前账号已由「仓库占用」触发条件，但「仓库物品参与腐蚀」处于关闭状态，助手仅会扫描背包内物品；若希望清理仓库占用，请开启下方「仓库物品参与腐蚀」。
            </InlineNotice>
          </div>
        )}

      <GlassCard className="mt-3.5">
        <CardHeader
          title="账号资源监测"
          subtitle="按账号展示污染度、仓库占用与触发判断；每 30 秒自动刷新一次。"
          icon={<Activity className="size-[17px]" />}
          action={
            <div className="flex items-center gap-2">
              <StatusDot color="emerald" pulse />
              <span className="text-[0.63rem] text-white/35">实时采样</span>
            </div>
          }
        />
        <div className="px-4 pb-4 pt-3">
          {rows.length === 0 ? (
            <EmptyState
              icon={<TriangleAlert className="size-5" />}
              title="等待读取账号资源"
              description={corrosion.status || "连接游戏后会逐个账号读取污染度与仓库占用。"}
              className="!py-10"
            />
          ) : (
            <div className="table-shell thin-scroll overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/6 text-[0.6rem] font-bold uppercase tracking-[0.12em] text-white/30">
                    <th className="px-4 py-3">账号</th>
                    <th className="px-3 py-3 text-right">污染度</th>
                    <th className="px-3 py-3">污染触发线</th>
                    <th className="px-3 py-3">仓库占用</th>
                    <th className="px-3 py-3">占用触发线</th>
                    <th className="px-3 py-3">检测结果</th>
                    <th className="px-4 py-3 text-right">刷新时间</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr
                      key={`${row.account}-${index}`}
                      className="border-b border-white/[0.045] last:border-0 transition hover:bg-white/[0.025]"
                    >
                      <td className="px-4 py-3 text-[0.75rem] font-semibold text-white/78">
                        {row.account}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <span
                          className={cn(
                            "metric-number text-[0.85rem] font-bold",
                            row.pollution.includes("失败")
                              ? "text-rose-200/80"
                              : "text-violet-200/85",
                          )}
                        >
                          {row.pollution}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-[0.71rem] text-white/45">
                        {row.pollutionRule}
                      </td>
                      <td className="px-3 py-3 text-[0.71rem] text-white/60">
                        {row.warehouse}
                      </td>
                      <td className="px-3 py-3 text-[0.71rem] text-white/45">
                        {row.warehouseRule}
                      </td>
                      <td className="px-3 py-3">
                        <Pill tone={triggerTone(row)} dot>
                          {triggerLabel(row)}
                        </Pill>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[0.64rem] text-white/28">
                        {row.updated}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-[0.64rem] leading-relaxed text-white/34">{corrosion.status}</p>
        </div>
      </GlassCard>

      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)]">
        <GlassCard>
          <CardHeader
            title="触发与间隔设置"
            subtitle="污染度或仓库占用满足任一条件时，账号进入腐蚀流程。"
            icon={<TimerReset className="size-[17px]" />}
          />
          <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <SettingSwitch
                label="启用自动腐蚀"
                description="关闭后不会提交任何腐蚀请求。"
                checked={config.autoCorrosion}
                onChange={(value) => void act("config.set", { key: "autoCorrosion", value })}
              />
              <SettingSwitch
                label="仓库物品参与腐蚀"
                description="允许将仓库中的候选物品纳入腐蚀范围。"
                checked={config.corrosionIncludeStash}
                onChange={(value) =>
                  void act("config.set", { key: "corrosionIncludeStash", value })
                }
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <NumberInput
                label="检测间隔"
                hint="每次账号检查之间的最小间隔。"
                value={config.corrosionIntervalMinutes}
                min={1}
                max={1440}
                suffix="分钟"
                onChange={(value) =>
                  void act("config.set", { key: "corrosionIntervalMinutes", value })
                }
              />
              <NumberInput
                label="污染度低于"
                hint="0 表示关闭污染触发条件。"
                value={config.corrosionPollutionThreshold}
                min={0}
                max={1000000}
                onChange={(value) =>
                  void act("config.set", { key: "corrosionPollutionThreshold", value })
                }
              />
              <NumberInput
                label="仓库占用达到"
                hint="按仓库总容量计算的占用百分比。"
                value={config.corrosionWarehouseThresholdPercent}
                min={1}
                max={100}
                suffix="%"
                onChange={(value) =>
                  void act("config.set", {
                    key: "corrosionWarehouseThresholdPercent",
                    value,
                  })
                }
              />
              <NumberInput
                label="保护价格"
                hint="报价高于该金额（¥）时视为保护物品，0 关闭。"
                value={config.corrosionProtectPriceCny}
                min={0}
                step={0.01}
                suffix="¥"
                onChange={(value) =>
                  void act("config.set", { key: "corrosionProtectPriceCny", value })
                }
              />
            </div>
            <InlineNotice tone="warning">
              未命中报价缓存的物品会按保护规则跳过；价格保护要求价格缓存保持可用，可在仓库页手动刷新报价。
            </InlineNotice>
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="保护清单"
            subtitle="这些物品不会进入腐蚀候选，优先级高于类别规则。"
            icon={<ShieldCheck className="size-[17px]" />}
          />
          <div className="flex flex-col gap-2 px-4 pb-4 pt-3">
            <SettingSwitch
              label="跳过供奉材料"
              description="保护供奉相关材料与供奉硬币。"
              checked={config.corrosionProtectOffering}
              onChange={(value) =>
                void act("config.set", { key: "corrosionProtectOffering", value })
              }
            />
            <SettingSwitch
              label="跳过灵魂石"
              description="保护全部灵魂石、丰饶/镀金灵魂石、裂隙门票，以及空灵魂石与灵魂石碎片。"
              checked={config.corrosionProtectSoulstones}
              onChange={(value) =>
                void act("config.set", { key: "corrosionProtectSoulstones", value })
              }
            />
            <SettingSwitch
              label="保护圣物"
              description="保护圣物类物品，不让自动腐蚀消耗。"
              checked={config.corrosionProtectRelics}
              onChange={(value) =>
                void act("config.set", { key: "corrosionProtectRelics", value })
              }
            />
          </div>
        </GlassCard>
      </div>

      <div className="mt-3.5">
        <FilterMatrixCard
          mode="corrosion"
          title="腐蚀选品矩阵（等级 × 品级）"
          subtitle="与游戏 1.4.4「自动填充设置」逻辑一致，按类别、等级与品级精确勾选可腐蚀范围；上方「保护清单」与「保护价格」仍优先生效。"
          matrix={config.corrosionMatrix}
          notice={
            relicProtectConflict ? (
              <InlineNotice tone="warning">
                「保护清单」中的「保护圣物」已开启且优先级高于选品矩阵；如需腐蚀圣物，请先关闭「保护圣物」。
              </InlineNotice>
            ) : undefined
          }
        />
      </div>

      <div className="mt-3.5 flex items-center gap-2 rounded-[18px] border border-white/6 bg-white/[0.022] px-4 py-3 text-[0.65rem] leading-relaxed text-white/30">
        <Sparkles className="size-4 flex-none text-violet-200/50" />
          腐蚀完成后，助手会同步清理失效物品记录，避免背包出现红叉物品。
      </div>
    </>
  );
}
