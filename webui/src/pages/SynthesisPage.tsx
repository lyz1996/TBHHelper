import { useState } from "react";
import { ArrowRight, BookmarkX, ShieldCheck, Zap } from "lucide-react";
import { Button } from "@heroui/react";
import { useApp } from "../app-context";
import { ItemRuleModal } from "../components/ItemRuleModal";
import {
  FilterMatrixCard,
  countMatrixActiveCategories,
  countMatrixTotalCells,
} from "../components/FilterMatrixCard";
import {
  CardHeader,
  GlassCard,
  IconTile,
  InlineNotice,
  PageHeading,
  Pill,
} from "../components/primitives";
import { SwitchOnly } from "../components/controls";

export function SynthesisPage() {
  const { state, act, navigate } = useApp();
  const { config } = state;
  const [ignoreOpen, setIgnoreOpen] = useState(false);
  const totalCells = countMatrixTotalCells(config.synthesisMatrix);
  const activeCategories = countMatrixActiveCategories(config.synthesisMatrix);

  return (
    <>
      <PageHeading
        eyebrow="Automation"
        title="自动合成"
        subtitle="采用与游戏 1.4.3「自动填充设置」一致的类别 × 等级段 × 品级矩阵，支持与游戏内魔方设置双向导入/同步。"
        actions={
          <>
            <Pill tone={config.mainEnabled ? "amber" : "slate"} dot>
              自动合成{config.mainEnabled ? "已启用" : "未启用"}
            </Pill>
            <Pill tone="violet">
              已选 {activeCategories} 类 · {totalCells} 格
            </Pill>
          </>
        }
      />

      <GlassCard className="hero-sheen mb-3.5">
        <div className="flex flex-col gap-5 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <IconTile tone="amber" className="size-14 !rounded-[19px]">
              <Zap className="size-6" />
            </IconTile>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold tracking-[-0.03em] text-white/94">
                  物品自动合成
                </h2>
                <Pill tone={config.mainEnabled ? "amber" : "slate"} dot>
                  {config.mainEnabled ? "已开启" : "已关闭"}
                </Pill>
              </div>
              <p className="mt-2 max-w-[640px] text-[0.76rem] leading-relaxed text-white/45">
                开启后由助手<strong className="text-white/78">全程后台脱手执行</strong>（直接调用 1.4.3 原生无 UI 批量合成接口，无需打开游戏魔方窗口）；勾选下方「装备 / 饰品 / 材料 / 圣物」矩阵即可生效，同时支持与游戏魔方双向导入/同步。
              </p>
            </div>
          </div>
          <div className="flex flex-none items-center gap-3 sm:flex-col sm:items-end">
            <SwitchOnly
              label="自动合成"
              checked={config.mainEnabled}
              onChange={(value) =>
                void act("config.set", { key: "mainEnabled", value })
              }
            />
            <span className="text-[0.62rem] text-white/30">
              {config.mainEnabled ? "点击关闭" : "点击开启"}
            </span>
          </div>
        </div>
      </GlassCard>

      <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(290px,0.55fr)]">
        <div className="flex flex-col gap-3.5">
          <FilterMatrixCard
            mode="synthesis"
            title="合成选品矩阵（等级段 × 品级）"
            subtitle="1:1 对齐游戏魔方「自动填充设置」：横轴 10 档品级、纵轴 9 个合成等级段，红叉代表该组合不可合成。"
            matrix={config.synthesisMatrix}
            showSameLevelOption
            sameLevelChecked={config.sameLevelSynthesis}
            onSameLevelChange={(value) =>
              void act("config.set", { key: "sameLevelSynthesis", value })
            }
            showIncludeStashOption
            includeStashChecked={config.synthesisIncludeStash}
            onIncludeStashChange={(value) =>
              void act("config.set", { key: "synthesisIncludeStash", value })
            }
            notice={
              <InlineNotice tone="info">
                执行优先级：自动开箱（独立周期）→ <strong>① 自动腐蚀</strong> → <strong>② 自动合成</strong>（本页，后台脱手批量执行；{config.synthesisIncludeStash ? "已开启仓库参与，同时扫描背包与仓库" : "默认仅扫描背包以保护仓库珍藏"}，跳过忽略清单）→ <strong>③ 自动存仓</strong>。建议把腐蚀矩阵设为低品级/低等级、合成矩阵设为中高品级胚子，两者错开互不抢货。
              </InlineNotice>
            }
          />
        </div>

        <GlassCard className="h-fit">
          <CardHeader
            title="忽略清单与关联入口"
            subtitle="管理不参与合成的特殊物品，或快速切换关联任务。"
            icon={<ShieldCheck className="size-[17px]" />}
          />
          <div className="flex flex-col gap-2.5 px-4 pb-4 pt-3">
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-10 !justify-between !rounded-[14px] !px-3.5 !text-[0.72rem]"
              onPress={() => setIgnoreOpen(true)}
            >
              <span className="flex items-center gap-2">
                <BookmarkX className="!size-4 text-violet-200/80" />
                合成忽略清单
              </span>
              <span className="rounded-full border border-violet-300/15 bg-violet-400/10 px-2 py-0.5 text-[0.6rem] text-violet-100/80">
                {state.itemRules.synthesisIgnoreItemIds.length} 项
              </span>
            </Button>

            <div className="my-1 border-t border-white/6" />

            <div className="grid gap-2">
              <Button
                variant="tertiary"
                className="hero-ghost !h-10 !justify-between !rounded-[14px] !px-3.5 !text-[0.72rem]"
                onPress={() => navigate("boxes")}
              >
                <span className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-violet-300" />
                  自动开箱
                </span>
                <ArrowRight className="!size-3.5" />
              </Button>
              <Button
                variant="tertiary"
                className="hero-ghost !h-10 !justify-between !rounded-[14px] !px-3.5 !text-[0.72rem]"
                onPress={() => navigate("corrosion")}
              >
                <span className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-sky-300" />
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
            </div>

            <div className="glass-inset p-3.5">
              <p className="text-[0.65rem] font-semibold text-white/55">双向同步说明</p>
              <p className="mt-1.5 text-[0.63rem] leading-relaxed text-white/33">
                「从游戏导入」会读取当前游戏账号魔方里的自动填充设置；「同步到游戏」会把本页矩阵及排除独特/同级设置直接写入并保存到游戏内魔方（多开时同步全部已连接账号）。
              </p>
            </div>
          </div>
        </GlassCard>
      </div>

      <ItemRuleModal open={ignoreOpen} onOpenChange={setIgnoreOpen} />
    </>
  );
}
