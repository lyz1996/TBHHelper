import { useState } from "react";
import {
  BarChart3,
  Clock3,
  PackageOpen,
  RefreshCw,
  Sparkles,
  Table2,
  Trash2,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { Button, Table, Tabs } from "@heroui/react";
import { useApp } from "../app-context";
import { DropTrendChart, GradeDonut } from "../components/charts";
import {
  CardHeader,
  ConfirmModal,
  EmptyState,
  GlassCard,
  GradeBadge,
  PageHeading,
  Pill,
} from "../components/primitives";
import { formatNumber, gradeVisual, pct } from "../lib/format";

function StatCard({
  label,
  value,
  suffix,
  icon,
  tone,
  footer,
}: {
  label: string;
  value: number;
  suffix: string;
  icon: React.ReactNode;
  tone: string;
  footer: string;
}) {
  return (
    <GlassCard interactive className="p-0">
      <div className="flex items-start justify-between px-4 pb-4 pt-4">
        <div>
          <p className="text-[0.64rem] font-semibold text-white/38">{label}</p>
          <div className="mt-2.5 flex items-end gap-1">
            <span className="metric-number text-[1.5rem] font-extrabold text-white/92">
              {formatNumber(value)}
            </span>
            <span className="mb-0.5 text-[0.62rem] text-white/32">{suffix}</span>
          </div>
          <p className="mt-2 text-[0.6rem] text-white/28">{footer}</p>
        </div>
        <div
          className={`grid size-9 place-items-center rounded-[12px] border bg-gradient-to-br ${tone}`}
        >
          {icon}
        </div>
      </div>
    </GlassCard>
  );
}

export function StatsPage() {
  const { state, act, preview } = useApp();
  const { stats } = state;
  const [tab, setTab] = useState("probability");
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const total14 = stats.series.dropsByDay.reduce((sum, point) => sum + point.value, 0);

  const refresh = async () => {
    setRefreshing(true);
    await act("stats.refresh", {}, { silent: true });
    setRefreshing(false);
  };

  const reset = async () => {
    setResetting(true);
    const result = await act("stats.reset", {}, { silent: true });
    setResetting(false);
    if (result.ok) setResetOpen(false);
  };

  return (
    <>
      <PageHeading
        eyebrow="Statistics"
        title="数据统计"
        subtitle="仅统计游戏确认的宝箱消耗与掉落结果；概率为已记录样本占比，不等于官方掉率。"
        actions={
          <>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-9 !rounded-[13px] text-[0.7rem]"
              isPending={refreshing}
              onPress={() => void refresh()}
            >
              <RefreshCw className="!size-3.5" />
              刷新
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-danger !h-9 !rounded-[13px] text-[0.7rem]"
              onPress={() => setResetOpen(true)}
            >
              <Trash2 className="!size-3.5" />
              重置数据
            </Button>
          </>
        }
      />

      <div className="stagger grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="近 24 小时宝箱"
          value={stats.recentBoxes}
          suffix="个"
          icon={<PackageOpen className="size-[17px] text-violet-200" />}
          tone="from-violet-400/22 to-violet-500/5 border-violet-300/15"
          footer="最近 24 小时确认消耗"
        />
        <StatCard
          label="累计宝箱"
          value={stats.totalBoxes}
          suffix="个"
          icon={<Trophy className="size-[17px] text-amber-200" />}
          tone="from-amber-300/22 to-orange-500/5 border-amber-300/15"
          footer="全部历史确认记录"
        />
        <StatCard
          label="有效掉落总数"
          value={stats.dropTotal}
          suffix="件"
          icon={<Sparkles className="size-[17px] text-emerald-200" />}
          tone="from-emerald-400/22 to-teal-500/5 border-emerald-300/15"
          footer="已跳过灵魂石与未识别品质"
        />
        <StatCard
          label="珍品累计"
          value={stats.rareTotal}
          suffix="件"
          icon={<TrendingUp className="size-[17px] text-rose-200" />}
          tone="from-rose-400/22 to-pink-500/5 border-rose-300/15"
          footer="超凡 / 天界 / 神圣 / 宇宙"
        />
      </div>

      <Tabs
        className="mt-3.5 !gap-4"
        selectedKey={tab}
        onSelectionChange={(key) => setTab(String(key))}
      >
        <Tabs.ListContainer className="glass-control !w-fit !rounded-[14px] !p-0">
          <Tabs.List aria-label="统计视图" className="!p-1">
            <Tabs.Tab
              id="probability"
              className="!h-9 !whitespace-nowrap !rounded-[11px] !px-4 !text-[0.72rem] data-[selected=true]:!text-white"
            >
              <BarChart3 className="size-3.5" />
              掉落概率
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab
              id="drops"
              className="!h-9 !whitespace-nowrap !rounded-[11px] !px-4 !text-[0.72rem] data-[selected=true]:!text-white"
            >
              <Table2 className="size-3.5" />
              掉落记录
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab
              id="rare"
              className="!h-9 !whitespace-nowrap !rounded-[11px] !px-4 !text-[0.72rem] data-[selected=true]:!text-white"
            >
              <Sparkles className="size-3.5" />
              珍品记录
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>

        <Tabs.Panel id="probability" className="!pt-0">
          <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1.18fr)_minmax(0,0.82fr)]">
            <GlassCard>
              <CardHeader
                title="近 14 天掉落趋势"
                subtitle="按天汇总游戏确认的掉落数量。"
                icon={<TrendingUp className="size-[17px]" />}
                action={
                  <div className="flex items-center gap-2">
                    <Pill tone="sky">近 14 天</Pill>
                    <span className="metric-number text-[1rem] font-bold text-white/75">
                      {formatNumber(total14)}
                    </span>
                  </div>
                }
              />
              <div className="px-2 pb-3 pt-4 sm:px-4">
                <DropTrendChart data={stats.series.dropsByDay} height={224} />
              </div>
            </GlassCard>
            <GlassCard>
              <CardHeader
                title="品质分布"
                subtitle="各品质数量占有效掉落总数比例。"
                icon={<Sparkles className="size-[17px]" />}
              />
              <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-2 px-3 pb-4 pt-2">
                <GradeDonut rows={stats.gradeRows} height={206} />
                <div className="flex flex-col justify-center gap-1.5">
                  {[...stats.gradeRows]
                    .sort((left, right) => right.count - left.count)
                    .slice(0, 6)
                    .map((row) => {
                      const visual = gradeVisual(row.grade);
                      return (
                        <div key={row.grade} className="flex items-center gap-2 text-[0.63rem]">
                          <span
                            className="size-1.5 flex-none rounded-full"
                            style={{
                              backgroundColor: visual.hex,
                              boxShadow: `0 0 10px ${visual.hex}`,
                            }}
                          />
                          <span className="w-9 text-white/48">{row.grade}</span>
                          <span className="ml-auto font-semibold text-white/68">
                            {row.probability}
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>
            </GlassCard>
          </div>

          <GlassCard className="mt-3.5">
            <CardHeader
              title="掉落品质汇总与概率"
              subtitle="各品质数量 ÷ 有效掉落总数 × 100%；灵魂石（含被污染的灵魂石）与合成产物不计入。"
              icon={<BarChart3 className="size-[17px]" />}
            />
            <div className="px-4 pb-4 pt-3">
              <p className="mb-3 text-[0.65rem] text-white/35">{stats.gradeStatus}</p>
              <div className="table-shell overflow-hidden">
                <div className="grid grid-cols-[90px_minmax(0,1fr)_88px_82px] gap-3 border-b border-white/6 bg-white/[0.025] px-4 py-2.5 text-[0.6rem] font-bold uppercase tracking-[0.1em] text-white/30">
                  <span>品质</span>
                  <span>样本占比</span>
                  <span className="text-right">掉落数量</span>
                  <span className="text-right">概率</span>
                </div>
                {stats.gradeRows.length === 0 ? (
                  <p className="px-4 py-8 text-center text-[0.7rem] text-white/32">
                    等待游戏确认的掉落记录
                  </p>
                ) : (
                  stats.gradeRows.map((row) => {
                    const visual = gradeVisual(row.grade);
                    return (
                      <div
                        key={row.grade}
                        className="grid grid-cols-[90px_minmax(0,1fr)_88px_82px] items-center gap-3 border-b border-white/[0.04] px-4 py-2.6 last:border-0 transition hover:bg-white/[0.02]"
                      >
                        <GradeBadge grade={row.grade} className="w-fit" />
                        <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.055]">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{
                              width: `${Math.max(row.count > 0 ? 2 : 0, pct(row.count, stats.dropTotal))}%`,
                              background: `linear-gradient(90deg, ${visual.hex}88, ${visual.hex})`,
                              boxShadow: `0 0 14px ${visual.hex}55`,
                            }}
                          />
                        </div>
                        <span className="text-right font-mono text-[0.71rem] text-white/55">
                          {formatNumber(row.count)}
                        </span>
                        <span className="text-right font-mono text-[0.71rem] font-semibold text-white/75">
                          {row.probability}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </GlassCard>
        </Tabs.Panel>

        <Tabs.Panel id="drops" className="!pt-0">
          <GlassCard>
            <CardHeader
              title="掉落记录"
              subtitle="来自游戏确认的实际掉落；相同物品叠加数量，显示最近掉落时间与地图。灵魂石保留明细。"
              icon={<Table2 className="size-[17px]" />}
              action={<Pill>{stats.dropRows.length} 种物品</Pill>}
            />
            <div className="px-4 pb-4 pt-3">
              <p className="mb-3 text-[0.65rem] text-white/35">{stats.dropStatus}</p>
              {stats.dropRows.length === 0 ? (
                <EmptyState
                  icon={<Table2 className="size-5" />}
                  title="暂无掉落记录"
                  description="自动开箱成功后，掉落物品会按品质、数量、最近地图与时间汇总到这里。"
                  className="!py-12"
                />
              ) : (
                <div className="table-shell">
                  <Table>
                    <Table.ScrollContainer>
                      <Table.Content aria-label="掉落记录" className="min-w-[720px]">
                        <Table.Header>
                          <Table.Column isRowHeader>物品</Table.Column>
                          <Table.Column>品质</Table.Column>
                          <Table.Column>数量</Table.Column>
                          <Table.Column>最近地图</Table.Column>
                          <Table.Column>最近掉落</Table.Column>
                        </Table.Header>
                        <Table.Body>
                          {stats.dropRows.map((row, index) => (
                            <Table.Row key={`${row.item}-${row.grade}-${index}`}>
                              <Table.Cell>
                                <span className="font-semibold text-white/82">{row.item}</span>
                              </Table.Cell>
                              <Table.Cell>
                                <GradeBadge grade={row.grade} />
                              </Table.Cell>
                              <Table.Cell>
                                <span className="font-mono text-white/62">
                                  ×{formatNumber(row.count)}
                                </span>
                              </Table.Cell>
                              <Table.Cell>
                                <span className="text-white/48">{row.map || "未知地图"}</span>
                              </Table.Cell>
                              <Table.Cell>
                                <span className="font-mono text-[0.68rem] text-white/35">
                                  {row.time}
                                </span>
                              </Table.Cell>
                            </Table.Row>
                          ))}
                        </Table.Body>
                      </Table.Content>
                    </Table.ScrollContainer>
                  </Table>
                </div>
              )}
            </div>
          </GlassCard>
        </Tabs.Panel>

        <Tabs.Panel id="rare" className="!pt-0">
          <GlassCard>
            <CardHeader
              title="珍品掉落记录"
              subtitle="超凡、天界、神圣、宇宙掉落时额外保存；显示数量、地图、最近时间与本地参考报价缓存。"
              icon={<Sparkles className="size-[17px]" />}
              action={<Pill tone="rose">{stats.rareRows.length} 种珍品</Pill>}
            />
            <div className="px-4 pb-4 pt-3">
              <p className="mb-3 text-[0.65rem] text-white/35">{stats.rareStatus}</p>
              {stats.rareRows.length === 0 ? (
                <EmptyState
                  icon={<Sparkles className="size-5" />}
                  title="暂无珍品记录"
                  description="超凡及以上的掉落会保存在独立文件中，重启助手后仍可恢复。"
                  className="!py-12"
                />
              ) : (
                <div className="table-shell">
                  <Table>
                    <Table.ScrollContainer>
                      <Table.Content aria-label="珍品记录" className="min-w-[820px]">
                        <Table.Header>
                          <Table.Column isRowHeader>物品</Table.Column>
                          <Table.Column>品质</Table.Column>
                          <Table.Column>参考价格</Table.Column>
                          <Table.Column>数量</Table.Column>
                          <Table.Column>最近地图</Table.Column>
                          <Table.Column>最近掉落</Table.Column>
                        </Table.Header>
                        <Table.Body>
                          {stats.rareRows.map((row, index) => (
                            <Table.Row key={`${row.item}-${row.grade}-${index}`}>
                              <Table.Cell>
                                <span className="font-semibold text-white/82">{row.item}</span>
                              </Table.Cell>
                              <Table.Cell>
                                <GradeBadge grade={row.grade} />
                              </Table.Cell>
                              <Table.Cell>
                                <span className="font-mono text-emerald-100/70">{row.price}</span>
                              </Table.Cell>
                              <Table.Cell>
                                <span className="font-mono text-white/62">
                                  ×{formatNumber(row.count)}
                                </span>
                              </Table.Cell>
                              <Table.Cell>
                                <span className="text-white/48">{row.map || "未知地图"}</span>
                              </Table.Cell>
                              <Table.Cell>
                                <span className="font-mono text-[0.68rem] text-white/35">
                                  {row.time}
                                </span>
                              </Table.Cell>
                            </Table.Row>
                          ))}
                        </Table.Body>
                      </Table.Content>
                    </Table.ScrollContainer>
                  </Table>
                </div>
              )}
            </div>
          </GlassCard>
        </Tabs.Panel>
      </Tabs>

      <div className="mt-3.5 flex items-center gap-2 rounded-[18px] border border-white/6 bg-white/[0.022] px-4 py-3 text-[0.65rem] leading-relaxed text-white/30">
        <Clock3 className="size-4 flex-none text-sky-200/50" />
        统计记录保存在本地 jsonl 文件；重置数据会清空全部宝箱与掉落样本，且无法恢复。
        {preview && " 当前为演示数据。"}
      </div>

      <ConfirmModal
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="重置全部统计数据？"
        description="将清空全部宝箱数量、品质概率、掉落记录和珍品记录，并同时清空本地历史文件。此操作无法恢复，但不会影响自动开箱、自动腐蚀与自动存仓配置。"
        confirmText="清空全部数据"
        pending={resetting}
        onConfirm={reset}
      />
    </>
  );
}
