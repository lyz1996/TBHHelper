import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock3,
  PackageOpen,
  ShieldCheck,
  Sparkles,
  TimerReset,
  Zap,
} from "lucide-react";
import { Button } from "@heroui/react";
import { useApp } from "../app-context";
import {
  CardHeader,
  GlassCard,
  IconTile,
  InlineNotice,
  PageHeading,
  Pill,
} from "../components/primitives";
import { NumberInput, SwitchOnly } from "../components/controls";
import { formatNumber } from "../lib/format";

const SUPPORTED_CHEST_GROUPS = [
  {
    title: "常规与首领宝箱",
    badge: "基础队列",
    items: ["普通宝箱", "首领宝箱", "章节首领宝箱"],
    hint: "支持普通地图与瘟疫之地宝箱，游戏隐藏或收起宝箱栏时仍可自动开启。",
  },
  {
    title: "1.4.3 副本与裂隙宝箱",
    badge: "优先清理",
    items: ["丰饶宝箱", "镀金宝箱", "闪耀裂隙宝箱", "璀璨裂隙宝箱"],
    hint: "优先于普通宝箱开启，避免副本宝箱达到 20 箱上限导致溢出；不可交易裂隙装备也会写入掉落统计。",
  },
] as const;

export function BoxesPage() {
  const { state, act, navigate } = useApp();
  const { config, stats } = state;

  return (
    <>
      <PageHeading
        eyebrow="Automation"
        title="自动开箱"
        subtitle="定时检测宝箱队列，按品种顺序批量开启并即时写入掉落统计。"
        actions={
          <Pill tone={config.autoOpenBoxes ? "emerald" : "slate"} dot>
            {config.autoOpenBoxes ? "自动开箱运行中" : "自动开箱已暂停"}
          </Pill>
        }
      />

      <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1.55fr)_minmax(310px,0.75fr)]">
        <GlassCard className="hero-sheen">
          <div className="flex flex-col gap-6 px-5 py-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <IconTile tone="violet" className="size-14 !rounded-[19px]">
                <PackageOpen className="size-6" />
              </IconTile>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold tracking-[-0.03em] text-white/94">
                    定时自动开箱
                  </h2>
                  <Pill tone={config.autoOpenBoxes ? "emerald" : "slate"} dot>
                    {config.autoOpenBoxes ? "已开启" : "已关闭"}
                  </Pill>
                </div>
                <p className="mt-2 max-w-[560px] text-[0.76rem] leading-relaxed text-white/45">
                  按宝箱品种依次开启，已支持普通/首领/章节首领宝箱以及丰饶、镀金、闪耀裂隙、璀璨裂隙宝箱；开箱结果（含裂隙不可交易装备）会立即计入掉落统计。
                </p>
                <div className="mt-4 flex flex-wrap items-end gap-4">
                  <div className="w-[150px]">
                    <NumberInput
                      label="开箱检测间隔"
                      value={config.autoBoxCheckIntervalMinutes}
                      min={1}
                      max={1440}
                      suffix="分钟"
                      onChange={(value) =>
                        void act("config.set", { key: "autoBoxCheckIntervalMinutes", value })
                      }
                    />
                  </div>
                  <div className="flex items-center gap-1.5 pb-2.5 text-[0.65rem] text-white/35">
                    <Clock3 className="size-3.5" />
                    每 {config.autoBoxCheckIntervalMinutes} 分钟扫描一次宝箱队列
                  </div>
                </div>
              </div>
            </div>
            <div className="flex flex-none items-center gap-3 sm:flex-col sm:items-end">
              <SwitchOnly
                label="自动开箱"
                checked={config.autoOpenBoxes}
                onChange={(value) =>
                  void act("config.set", { key: "autoOpenBoxes", value })
                }
              />
              <span className="text-[0.62rem] text-white/30">
                {config.autoOpenBoxes ? "点击关闭" : "点击开启"}
              </span>
            </div>
          </div>
          <div className="mx-5 mb-5 grid gap-2 border-t border-white/6 pt-4 sm:grid-cols-3">
            <div className="flex items-center gap-3">
              <div className="grid size-8 place-items-center rounded-[10px] border border-violet-300/15 bg-violet-400/[0.08] text-violet-200/80">
                <Sparkles className="size-4" />
              </div>
              <div>
                <p className="text-[0.62rem] text-white/33">近 24 小时</p>
                <p className="text-[0.84rem] font-bold text-white/82">
                  {formatNumber(stats.recentBoxes)}
                  <span className="ml-1 text-[0.6rem] font-medium text-white/32">箱</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="grid size-8 place-items-center rounded-[10px] border border-sky-300/15 bg-sky-400/[0.08] text-sky-200/80">
                <TimerReset className="size-4" />
              </div>
              <div>
                <p className="text-[0.62rem] text-white/33">累计开启</p>
                <p className="text-[0.84rem] font-bold text-white/82">
                  {formatNumber(stats.totalBoxes)}
                  <span className="ml-1 text-[0.6rem] font-medium text-white/32">箱</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="grid size-8 place-items-center rounded-[10px] border border-emerald-300/15 bg-emerald-400/[0.08] text-emerald-200/80">
                <CheckCircle2 className="size-4" />
              </div>
              <div>
                <p className="text-[0.62rem] text-white/33">已记录掉落</p>
                <p className="text-[0.84rem] font-bold text-white/82">
                  {formatNumber(stats.dropTotal)}
                  <span className="ml-1 text-[0.6rem] font-medium text-white/32">件有效样本</span>
                </p>
              </div>
            </div>
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="开箱流程"
            subtitle="助手按游戏原本的开箱流程逐个处理宝箱。"
            icon={<Zap className="size-[17px]" />}
          />
          <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
            {[
              ["01", "发现宝箱", "从实时库存读取全部 7 类宝箱品类与数量。"],
              ["02", "副本优先", "优先清理副本与裂隙宝箱，再批量开启普通与首领宝箱。"],
              ["03", "满包保护", "背包满时自动暂停并在运行日志给出提示，避免无效请求。"],
              ["04", "写入统计", "游戏确认消耗后自动进入宝箱与掉落统计，页面即时更新。"],
            ].map(([number, title, description]) => (
              <div key={number} className="flex items-start gap-3">
                <span className="mt-0.5 font-mono text-[0.62rem] font-semibold text-violet-200/55">
                  {number}
                </span>
                <div>
                  <p className="text-[0.74rem] font-semibold text-white/73">{title}</p>
                  <p className="mt-0.5 text-[0.64rem] leading-relaxed text-white/34">
                    {description}
                  </p>
                </div>
              </div>
            ))}
            <InlineNotice tone="info" className="mt-1">
              开箱结果只在游戏确认后写入统计；即使隐藏游戏窗口或收起宝箱栏，自动开箱也会正常持续运行。
            </InlineNotice>
          </div>
        </GlassCard>
      </div>

      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(310px,0.65fr)]">
        <GlassCard>
          <CardHeader
            title="支持的宝箱类型"
            subtitle="自动识别 1.4.3 全品类宝箱并按优先级排队开启。"
            icon={<Boxes className="size-[17px]" />}
            action={<Pill tone="violet">共 7 类宝箱</Pill>}
          />
          <div className="grid gap-3 px-4 pb-4 pt-3 sm:grid-cols-2">
            {SUPPORTED_CHEST_GROUPS.map((group) => (
              <div
                key={group.title}
                className="flex flex-col gap-2.5 rounded-[16px] border border-white/6 bg-white/[0.028] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[0.78rem] font-semibold text-white/84">{group.title}</p>
                  <Pill tone={group.badge === "优先清理" ? "emerald" : "slate"}>
                    {group.badge}
                  </Pill>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => (
                    <span
                      key={item}
                      className="rounded-full border border-white/8 bg-white/[0.04] px-2.5 py-0.5 text-[0.64rem] text-white/72"
                    >
                      {item}
                    </span>
                  ))}
                </div>
                <p className="text-[0.64rem] leading-relaxed text-white/36">{group.hint}</p>
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="核心链路"
            subtitle="自动开箱、合成、腐蚀与存仓协同运行。"
            icon={<ShieldCheck className="size-[17px]" />}
          />
          <div className="flex flex-col gap-2.5 px-4 pb-4 pt-3">
            <div className="grid gap-2">
              <Button
                variant="tertiary"
                className="hero-ghost !h-10 !justify-between !rounded-[14px] !px-3.5 !text-[0.72rem]"
                onPress={() => navigate("synthesis")}
              >
                <span className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-amber-300" />
                  自动合成
                </span>
                <ArrowRight className="!size-3.5" />
              </Button>
              <Button
                variant="tertiary"
                className="hero-ghost !h-10 !justify-between !rounded-[14px] !px-3.5 !text-[0.72rem]"
                onPress={() => navigate("corrosion")}
              >
                <span className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-violet-300" />
                  自动腐蚀
                </span>
                <ArrowRight className="!size-3.5" />
              </Button>
              <Button
                variant="tertiary"
                className="hero-ghost !h-10 !justify-between !rounded-[14px] !px-3.5 !text-[0.72rem]"
                onPress={() => navigate("warehouse")}
              >
                <span className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-emerald-300" />
                  自动存仓
                </span>
                <ArrowRight className="!size-3.5" />
              </Button>
              <Button
                variant="tertiary"
                className="hero-ghost !h-10 !justify-between !rounded-[14px] !px-3.5 !text-[0.72rem]"
                onPress={() => navigate("stats")}
              >
                <span className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-sky-300" />
                  数据统计
                </span>
                <ArrowRight className="!size-3.5" />
              </Button>
            </div>
            <div className="glass-inset p-3.5">
              <p className="text-[0.65rem] font-semibold text-white/55">运行提示</p>
              <p className="mt-1.5 text-[0.63rem] leading-relaxed text-white/33">
                自动开箱与自动腐蚀共用同一个游戏连接；腐蚀提交期间，开箱确认会等待当前操作完成，避免库存判断互相干扰。
              </p>
            </div>
          </div>
        </GlassCard>
      </div>
    </>
  );
}
