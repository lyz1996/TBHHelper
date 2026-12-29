import {
  BookOpen,
  CircleAlert,
  Database,
  ExternalLink,
  EyeOff,
  FlaskConical,
  Heart,
  ListChecks,
  PackageOpen,
  ShieldAlert,
  Sparkles,
  Warehouse,
} from "lucide-react";
import { Button } from "@heroui/react";
import { useApp } from "../app-context";
import {
  CardHeader,
  GlassCard,
  InlineNotice,
  PageHeading,
  Pill,
} from "../components/primitives";

const RELEASE_URL = "https://github.com/lyz1996/TBHHelper-1.4.3-compat/releases/latest";
const SUPPORT_URL = "https://ifdian.net/a/yumizhou";

export function HelpPage() {
  const { state, act, navigate, preview } = useApp();
  const steps = [
    ["01", "连接游戏", "打开游戏后，在「账号」页点击「连接游戏」。", "accounts"],
    ["02", "配置核心任务", "在「自动开箱」「自动腐蚀」「仓库」页设置节奏与规则。", "boxes"],
    ["03", "一键开启", "点击右上角「一键开启」，助手会把设置应用到正在运行的游戏。", null],
    ["04", "查看结果", "在「数据统计」查看宝箱、掉落概率与珍品记录，在「运行日志」查看执行过程。", "stats"],
  ] as const;

  return (
    <>
      <PageHeading
        eyebrow="Guide"
        title="使用说明"
        subtitle="TBH 助手是运行在本机上的自动化工具：界面负责显示和设置，后台负责连接游戏并执行任务。"
        actions={
          <>
            <Pill tone="violet">v{state.version}</Pill>
            <Pill>{preview ? "界面预览" : "本地运行"}</Pill>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-9 !rounded-[13px] text-[0.7rem]"
              onPress={() => void act("open.link", { url: RELEASE_URL })}
            >
              <ExternalLink className="!size-3.5" />
              发布页
            </Button>
          </>
        }
      />

      <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <GlassCard>
          <CardHeader
            title="快速开始"
            subtitle="从启动游戏到查看统计，四步完成。"
            icon={<ListChecks className="size-[17px]" />}
          />
          <div className="grid gap-2 px-4 pb-4 pt-3 md:grid-cols-2">
            {steps.map(([number, title, description, page]) => (
              <div
                key={number}
                className="group rounded-[17px] border border-white/6 bg-white/[0.028] p-3.5 transition hover:border-violet-300/15 hover:bg-white/[0.045]"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[0.64rem] font-semibold text-violet-200/55">
                    {number}
                  </span>
                  <h3 className="text-[0.78rem] font-semibold text-white/78">{title}</h3>
                </div>
                <p className="mt-2 text-[0.66rem] leading-relaxed text-white/38">{description}</p>
                {page && (
                  <button
                    type="button"
                    className="mt-2.5 text-[0.62rem] font-semibold text-violet-200/65 transition hover:text-violet-100"
                    onClick={() => navigate(page)}
                  >
                    打开页面 →
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="mx-4 mb-4">
            <InlineNotice tone="info">
              界面关闭后助手仍可能驻留系统托盘；右键托盘图标可重新打开界面或退出。需要完全停止自动化时，请使用「全部关闭」或托盘退出。
            </InlineNotice>
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="已移除的功能"
            subtitle="新版客户端不再提供掉落预览（观星）。"
            icon={<EyeOff className="size-[17px]" />}
          />
          <div className="flex flex-col gap-2.5 px-4 pb-4 pt-3">
            <div className="rounded-[16px] border border-rose-300/12 bg-rose-400/[0.055] p-3.5">
              <div className="flex items-center gap-2 text-[0.73rem] font-semibold text-rose-50/80">
                <EyeOff className="size-4" />
                掉落预览 / 观星
              </div>
              <p className="mt-2 text-[0.64rem] leading-relaxed text-rose-50/40">
                相关导航、独立面板、托盘预览入口和配置恢复项已从可见客户端移除；启动时还会强制关闭该选项并清理旧配置，避免误开启。
              </p>
            </div>
            <p className="text-[0.64rem] leading-relaxed text-white/34">
              自动开箱、自动腐蚀、自动存仓与数据统计仍然保留；地图、合成与交易船设置也保留在新版界面中。
            </p>
          </div>
        </GlassCard>
      </div>

      <GlassCard className="mt-3.5">
        <CardHeader
          title="核心能力"
          subtitle="这些功能都在这台电脑上运行，界面负责显示状态和保存设置。"
          icon={<Sparkles className="size-[17px]" />}
        />
        <div className="grid gap-2.5 px-4 pb-4 pt-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            [
              PackageOpen,
              "自动开箱",
              "按品种批量开启宝箱；仅在游戏确认库存下降后记录消耗与掉落。",
              "boxes",
            ],
            [
              FlaskConical,
              "自动腐蚀",
              "逐账号评估污染度、仓库占用，按类别、品级、保护规则与报价缓存筛选。",
              "corrosion",
            ],
            [
              Warehouse,
              "自动存仓",
              "按固定间隔将背包物品逐件转入有空位的仓库，并展示报价与禁售状态。",
              "warehouse",
            ],
            [
              Database,
              "数据统计",
              "累计近 24 小时与历史宝箱、品质概率、掉落记录和珍品记录。",
              "stats",
            ],
          ].map(([Icon, title, description, page]) => {
            const Component = Icon as typeof PackageOpen;
            return (
              <button
                key={String(title)}
                type="button"
                onClick={() => navigate(page as never)}
                className="group rounded-[17px] border border-white/6 bg-white/[0.028] p-3.5 text-left transition hover:border-violet-300/15 hover:bg-white/[0.045]"
              >
                <div className="flex items-center gap-2">
                  <div className="grid size-8 place-items-center rounded-[10px] border border-white/8 bg-white/[0.04] text-violet-200/75">
                    <Component className="size-4" />
                  </div>
                  <h3 className="text-[0.76rem] font-semibold text-white/78">{String(title)}</h3>
                </div>
                <p className="mt-2.5 text-[0.63rem] leading-relaxed text-white/36">
                  {String(description)}
                </p>
              </button>
            );
          })}
        </div>
      </GlassCard>

      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-2">
        <GlassCard>
          <CardHeader
            title="数据与隐私"
            subtitle="配置、历史和缓存保存在本地助手目录。"
            icon={<Database className="size-[17px]" />}
          />
          <div className="flex flex-col gap-2 px-4 pb-4 pt-3">
            {[
              ["auto_synthesis_config.json", "界面与自动化配置"],
              ["auto_synthesis_history.jsonl", "宝箱与掉落历史"],
              ["auto_synthesis_rare_drops.jsonl", "珍品掉落记录"],
              ["cache/", "市场报价与交易船缓存"],
            ].map(([file, description]) => (
              <div
                key={file}
                className="flex items-center justify-between gap-3 rounded-[13px] border border-white/6 bg-white/[0.024] px-3 py-2.5"
              >
                <span className="truncate font-mono text-[0.65rem] text-violet-100/60">{file}</span>
                <span className="flex-none text-[0.61rem] text-white/30">{description}</span>
              </div>
            ))}
            <p className="mt-1 text-[0.63rem] leading-relaxed text-white/32">
              程序不会把账号信息或游戏库存上传到云端；发布页检查只读取公开的 Release 元数据。
            </p>
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="风险提示"
            subtitle="自动化操作存在账号与物品风险。"
            icon={<ShieldAlert className="size-[17px]" />}
          />
          <div className="flex flex-col gap-2.5 px-4 pb-4 pt-3">
            <InlineNotice tone="warning">
              自动化操作可能受到游戏规则或平台限制。请阅读相关规则并自行评估账号风险；程序不保证游戏服务端接受每项操作。
            </InlineNotice>
            <InlineNotice tone="danger">
              自动腐蚀会消耗背包或仓库物品，自动交易船会上传物品并触发 8 小时槽位冷却；请先核对保护清单、价格与筛选范围。
            </InlineNotice>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                size="sm"
                variant="tertiary"
                className="hero-ghost !h-9 !rounded-[12px] text-[0.67rem]"
                onPress={() => navigate("settings")}
              >
                <BookOpen className="!size-3.5" />
                打开设置
              </Button>
              <Button
                size="sm"
                variant="tertiary"
                className="hero-danger !h-9 !rounded-[12px] text-[0.67rem]"
                onPress={() => void act("open.link", { url: SUPPORT_URL })}
              >
                <Heart className="!size-3.5" />
                支持作者
              </Button>
            </div>
          </div>
        </GlassCard>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-[18px] border border-white/6 bg-white/[0.022] px-4 py-3 text-[0.63rem] text-white/28">
        <span className="flex items-center gap-2">
          <CircleAlert className="size-3.5" />
          请从可信渠道获取程序；本版本由 yumizhou 维护，原项目版权与 MIT 许可证保留。
        </span>
        <span>TBH 助手 · v{state.version}</span>
      </div>
    </>
  );
}
