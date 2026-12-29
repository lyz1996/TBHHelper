import { useState } from "react";
import {
  ArrowRight,
  BookmarkX,
  CheckCircle2,
  Clock3,
  Info,
  Layers3,
  PackageOpen,
  ShieldCheck,
  Sparkles,
  TimerReset,
  Zap,
} from "lucide-react";
import { Button } from "@heroui/react";
import { useApp } from "../app-context";
import { ItemRuleModal } from "../components/ItemRuleModal";
import {
  CardHeader,
  GlassCard,
  IconTile,
  InlineNotice,
  PageHeading,
  Pill,
  SectionLabel,
} from "../components/primitives";
import {
  InlineSelect,
  NumberInput,
  SettingSwitch,
  SwitchOnly,
} from "../components/controls";
import { formatNumber } from "../lib/format";

const SYNTHESIS_CATEGORIES = [
  { key: "equipment", label: "装备", hint: "武器、防具与通用装备" },
  { key: "accessory", label: "首饰", hint: "戒指、项链与饰品" },
  { key: "material", label: "材料", hint: "素材、精粹与合成材料" },
] as const;

export function BoxesPage() {
  const { state, act, navigate } = useApp();
  const { config, stats } = state;
  const [ignoreOpen, setIgnoreOpen] = useState(false);
  const enabledCategories = SYNTHESIS_CATEGORIES.filter(
    (category) => config.synthesisCategories[category.key].enabled,
  ).length;

  return (
    <>
      <PageHeading
        eyebrow="Automation"
        title="自动开箱"
        subtitle="按品种顺序打开宝箱；在同一套自动化流程里，也可以开启按类别与品级上限执行的物品合成。"
        actions={
          <>
            <Pill tone={config.autoOpenBoxes ? "emerald" : "slate"} dot>
              {config.autoOpenBoxes ? "自动开箱运行中" : "自动开箱已暂停"}
            </Pill>
            <Pill tone={config.mainEnabled ? "violet" : "slate"} dot>
              自动合成{config.mainEnabled ? "已启用" : "未启用"}
            </Pill>
          </>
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
              ["01", "发现宝箱", "从实时库存读取宝箱品类与数量。"],
              ["02", "逐个开启", "一种完成后切换到下一种，避免相互抢占。"],
              ["03", "确认消耗", "以库存数量下降作为开箱完成依据。"],
              ["04", "写入统计", "成功事件进入宝箱与掉落记录，页面即时更新。"],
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
              开箱结果只在游戏确认后写入统计；与游戏自带连续开箱交错时，数量确认可能多等一次扫描。
            </InlineNotice>
          </div>
        </GlassCard>
      </div>

      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(310px,0.65fr)]">
        <GlassCard>
          <CardHeader
            title="自动合成设置"
            subtitle="合成按类别和品级上限执行；未满足条件的物品保持不变。"
            icon={<Layers3 className="size-[17px]" />}
            action={<Pill tone="violet">{enabledCategories} 个类别已启用</Pill>}
          />
          <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <SettingSwitch
                label="启用自动合成"
                description="类别开关与品级上限同时满足时才会合成。"
                checked={config.mainEnabled}
                onChange={(value) =>
                  void act("config.set", { key: "mainEnabled", value })
                }
              />
              <SettingSwitch
                label="同等级合成"
                description="仅使用相同等级的装备或材料进行合成。"
                checked={config.sameLevelSynthesis}
                onChange={(value) =>
                  void act("config.set", { key: "sameLevelSynthesis", value })
                }
              />
            </div>
            <div className="thin-scroll flex flex-col gap-2">
              {SYNTHESIS_CATEGORIES.map((category) => {
                const rule = config.synthesisCategories[category.key];
                return (
                  <div
                    key={category.key}
                    className="flex flex-col gap-3 rounded-[16px] border border-white/6 bg-white/[0.028] px-3.5 py-3 transition hover:border-white/10 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <SwitchOnly
                        label={`${category.label}合成`}
                        checked={rule.enabled}
                        onChange={(value) =>
                          void act("synthesis.category.set", {
                            category: category.key,
                            enabled: value,
                          })
                        }
                      />
                      <div className="min-w-0">
                        <p className="text-[0.77rem] font-semibold text-white/80">
                          {category.label}
                        </p>
                        <p className="mt-0.5 truncate text-[0.62rem] text-white/32">
                          {category.hint}
                        </p>
                      </div>
                    </div>
                    <div className="w-full sm:w-[170px]">
                      <SectionLabel className="mb-1.5">最高合成品级</SectionLabel>
                      <InlineSelect
                        label={`${category.label}最高合成品级`}
                        value={rule.maxGrade}
                        options={
                          rule.maxGrade &&
                          !state.synthesisGradeOptions.includes(rule.maxGrade)
                            ? [rule.maxGrade, ...state.synthesisGradeOptions]
                            : state.synthesisGradeOptions
                        }
                        compact
                        disabled={
                          state.synthesisGradeOptions.length === 0 ||
                          rule.maxGrade === "无可合成品级"
                        }
                        onChange={(value) =>
                          void act("synthesis.category.set", {
                            category: category.key,
                            maxGrade: value,
                          })
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-2 rounded-[14px] border border-white/6 bg-white/[0.025] px-3 py-2.5 text-[0.64rem] text-white/35">
              <Info className="size-4 flex-none text-sky-200/60" />
              每个类别使用独立的品级上限；关闭自动合成后，合成配置仍会保留。
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
              <Button
                size="sm"
                variant="tertiary"
                className="hero-ghost !h-8 !rounded-[11px] !px-2.5 text-[0.65rem]"
                onPress={() => setIgnoreOpen(true)}
              >
                <BookmarkX className="!size-3.5" />
                合成忽略清单
                {state.itemRules.synthesisIgnoreItemIds.length > 0 && (
                  <span className="ml-0.5 rounded-full border border-violet-300/15 bg-violet-400/10 px-1.5 text-[0.58rem] text-violet-100/75">
                    {state.itemRules.synthesisIgnoreItemIds.length}
                  </span>
                )}
              </Button>
              <span className="text-[0.62rem] text-white/28">
                忽略的物品不会进入自动合成候选。
              </span>
            </div>
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="核心链路"
            subtitle="自动开箱、腐蚀与存仓可同时运行。"
            icon={<ShieldCheck className="size-[17px]" />}
          />
          <div className="flex flex-col gap-2.5 px-4 pb-4 pt-3">
            <div className="grid gap-2">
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

      <ItemRuleModal open={ignoreOpen} onOpenChange={setIgnoreOpen} />
    </>
  );
}
