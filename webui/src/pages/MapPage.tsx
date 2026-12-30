import { useEffect, useState } from "react";
import {
  Clock3,
  Compass,
  DoorOpen,
  MapPinned,
  Navigation,
  Save,
  ShieldAlert,
  Sparkles,
  Tickets,
} from "lucide-react";
import { Button, Modal } from "@heroui/react";
import { useApp } from "../app-context";
import {
  CardHeader,
  GlassCard,
  InlineNotice,
  PageHeading,
  Pill,
  StatusDot,
} from "../components/primitives";
import {
  InlineSelect,
  NumberInput,
  SettingSwitch,
  SwitchOnly,
} from "../components/controls";
import { cn } from "../lib/format";
import type { ChallengeTarget } from "../types";

export function MapPage() {
  const { state, act, navigate } = useApp();
  const { config, map, accounts } = state;
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [rules, setRules] = useState<Record<string, ChallengeTarget>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (challengeOpen) {
      setRules(
        Object.fromEntries(
          Object.entries(map.challengeTargets).map(([key, value]) => [key, { ...value }]),
        ),
      );
    }
  }, [challengeOpen, map.challengeTargets]);

  const setRule = (key: string, patch: Partial<ChallengeTarget>) => {
    setRules((current) => ({
      ...current,
      [key]: { ...(current[key] ?? { enabled: false, minCount: 1 }), ...patch },
    }));
  };

  const saveRules = async () => {
    setSaving(true);
    const result = await act(
      "challenge.save",
      {
        rules: Object.fromEntries(
          map.challengeOptions.map((option) => [
            option.key,
            rules[option.key] ?? { enabled: false, minCount: option.default ?? 1 },
          ]),
        ),
      },
      { silent: true, successTitle: "门票挑战规则已保存" },
    );
    setSaving(false);
    if (result.ok) setChallengeOpen(false);
  };

  const CHALLENGE_GROUPS = [
    {
      key: "boss",
      title: "Boss 关卡",
      shortTitle: "Boss",
      hint: "普通与污染灵魂石（可交易与不可交易合并计数）",
    },
    {
      key: "material",
      title: "丰饶副本（材料）",
      shortTitle: "丰饶",
      hint: "丰饶灵魂石（合并计数）；自动开箱已接入丰饶宝箱",
    },
    {
      key: "gold",
      title: "镀金副本（金币）",
      shortTitle: "镀金",
      hint: "镀金灵魂石（合并计数）；自动开箱已接入镀金宝箱",
    },
    {
      key: "shiningRift",
      title: "闪耀裂隙",
      shortTitle: "闪耀裂隙",
      hint: "地图内裂隙入口，自动进入当前可进最高等级；宝箱与装备掉落均记录",
    },
    {
      key: "radiantRift",
      title: "璀璨裂隙",
      shortTitle: "璀璨裂隙",
      hint: "地图内高阶裂隙入口，自动进入当前可进最高等级；宝箱与装备掉落均记录",
    },
  ] as const;

  const groupedOptions = CHALLENGE_GROUPS.map((group) => {
    const options = map.challengeOptions.filter((option) => option.group === group.key);
    const enabledCount = options.filter(
      (option) => map.challengeTargets[option.key]?.enabled === true,
    ).length;
    return { ...group, options, enabledCount };
  }).filter((group) => group.options.length > 0);

  const setGroupEnabled = (groupKey: string, enabled: boolean) => {
    const targets = map.challengeOptions.filter((option) => option.group === groupKey);
    setRules((current) => {
      const next = { ...current };
      for (const option of targets) {
        const existing = next[option.key] ?? { enabled: false, minCount: option.default ?? 1 };
        next[option.key] = { ...existing, enabled };
      }
      return next;
    });
  };

  return (
    <>
      <PageHeading
        eyebrow="Stages"
        title="地图与门票"
        subtitle="支持普通/污染 Boss、丰饶、镀金、闪耀裂隙与璀璨裂隙；满足门票条件时会优先进图，挑战期间不会切图打断战斗。"
        actions={
          <>
            <Pill tone={config.autoBoss ? "emerald" : "slate"} dot>
              门票挑战{config.autoBoss ? "已启用" : "未启用"}
            </Pill>
            <Pill tone={config.autoPlagueMap ? "emerald" : "slate"} dot>
              瘟疫之地{config.autoPlagueMap ? "自动前往" : "未启用"}
            </Pill>
          </>
        }
      />

      <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)]">
        <GlassCard>
          <CardHeader
            title="门票挑战与副本入口"
            subtitle="背包/仓库内同类门票（含可交易与不可交易）合并超过门槛后自动进图，默认优先当前可进的最高等级。"
            icon={<Tickets className="size-[17px]" />}
            action={
              <Button
                size="sm"
                variant="tertiary"
                className="hero-ghost !h-8 !rounded-[11px] !px-2.5 text-[0.65rem]"
                onPress={() => setChallengeOpen(true)}
              >
                <Compass className="!size-3.5" />
                编辑门票规则
              </Button>
            }
          />
          <div className="flex flex-col gap-2.5 px-4 pb-4 pt-3">
            <SettingSwitch
              label="自动挑战门票关卡"
              description="开启后按规则自动挑战 Boss、丰饶、镀金、闪耀裂隙与璀璨裂隙，副本宝箱自动接入开箱。"
              checked={config.autoBoss}
              onChange={(value) => void act("config.set", { key: "autoBoss", value })}
            />
            <SettingSwitch
              label="开启连战（自动重试）"
              description="同步开启游戏内 Boss「持有灵魂石时自动重试」与丰饶/镀金「资源圣所自动重试」；开启后进图会连续自动重开直到灵魂石/门票耗尽或宝箱满。"
              checked={config.autoBossContinuousBattle}
              onChange={(value) =>
                void act("config.set", { key: "autoBossContinuousBattle", value })
              }
            />
            <div className="rounded-[15px] border border-white/6 bg-white/[0.028] px-3.5 py-3">
              <p className="text-[0.65rem] font-semibold text-white/48">当前已启用目标</p>
              {groupedOptions.length ? (
                <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {groupedOptions.map((group) => (
                    <div
                      key={group.key}
                      className="flex items-center justify-between rounded-[10px] border border-white/6 bg-white/[0.02] px-2.5 py-1.5"
                    >
                      <span className="text-[0.66rem] text-white/65">{group.shortTitle}</span>
                      <span
                        className={cn(
                          "font-mono text-[0.64rem] font-semibold",
                          group.enabledCount > 0 ? "text-emerald-300/85" : "text-white/30",
                        )}
                      >
                        {group.enabledCount}/{group.options.length}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-[0.74rem] text-white/68">尚未配置挑战目标</p>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <span className="form-field__label mb-1.5 block">丰饶进入阶段</span>
                <InlineSelect
                  label="丰饶进入阶段"
                  value={config.materialDungeonTier || "最高可进"}
                  options={["最高可进", "1 阶段", "2 阶段", "3 阶段"]}
                  onChange={(value) =>
                    void act("config.set", { key: "materialDungeonTier", value })
                  }
                />
              </div>
              <div>
                <span className="form-field__label mb-1.5 block">镀金进入阶段</span>
                <InlineSelect
                  label="镀金进入阶段"
                  value={config.goldDungeonTier || "最高可进"}
                  options={["最高可进", "1 阶段", "2 阶段", "3 阶段"]}
                  onChange={(value) =>
                    void act("config.set", { key: "goldDungeonTier", value })
                  }
                />
              </div>
              <NumberInput
                label="检查门票间隔"
                hint="最低可设为 6 秒。"
                value={config.bossTicketCheckIntervalSeconds}
                min={6}
                max={86400}
                suffix="秒"
                onChange={(value) =>
                  void act("config.set", { key: "bossTicketCheckIntervalSeconds", value })
                }
              />
              <NumberInput
                label="切换地图间隔"
                hint="两次切换地图之间至少等待的时间。"
                value={config.mapSwitchMinimumIntervalSeconds}
                min={2}
                max={3600}
                suffix="秒"
                onChange={(value) =>
                  void act("config.set", { key: "mapSwitchMinimumIntervalSeconds", value })
                }
              />
            </div>
            <InlineNotice tone="info">
              空灵魂石与灵魂石碎片属于制作材料，不作为进图门票；正在挑战门票关卡时不会切换地图。
            </InlineNotice>
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="瘟疫之地自动前往"
            subtitle="按设定间隔检查地图；正在挑战 Boss 时不会打断。"
            icon={<MapPinned className="size-[17px]" />}
            action={
              <Pill tone={config.autoPlagueMap ? "emerald" : "slate"} dot>
                {config.autoPlagueMap ? "已启用" : "已关闭"}
              </Pill>
            }
          />
          <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
            <SettingSwitch
              label="启用自动前往瘟疫之地"
              description="按设定难度与层数检查并切换关卡。"
              checked={config.autoPlagueMap}
              onChange={(value) => void act("config.set", { key: "autoPlagueMap", value })}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <span className="form-field__label mb-1.5 block">难度</span>
                <InlineSelect
                  label="瘟疫之地难度"
                  value={config.autoPlagueDifficulty}
                  options={["噩梦", "地狱", "折磨"]}
                  onChange={(value) =>
                    void act("config.set", { key: "autoPlagueDifficulty", value })
                  }
                />
              </div>
              <NumberInput
                label="目标层数"
                value={config.autoPlagueStageNo}
                min={1}
                max={20}
                onChange={(value) => void act("config.set", { key: "autoPlagueStageNo", value })}
              />
              <NumberInput
                label="地图检测间隔"
                hint="最低可设为 6 秒。"
                value={config.autoPlagueCheckIntervalSeconds}
                min={6}
                max={86400}
                suffix="秒"
                onChange={(value) =>
                  void act("config.set", { key: "autoPlagueCheckIntervalSeconds", value })
                }
              />
              <div className="flex flex-col justify-end">
                <div className="glass-soft flex items-center gap-2 px-3.5 py-3">
                  <Clock3 className="size-4 text-sky-200/70" />
                  <div>
                    <p className="text-[0.6rem] text-white/32">目标关卡</p>
                    <p className="text-[0.72rem] font-semibold text-white/72">
                      瘟疫之地 · {config.autoPlagueDifficulty} {config.autoPlagueStageNo} 层
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <InlineNotice tone="warning">
              切图之间会等待设定的间隔；如果正在挑战 Boss，会等挑战结束后再切换。
            </InlineNotice>
          </div>
        </GlassCard>
      </div>

      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <GlassCard>
          <CardHeader
            title="游戏当前地图"
            subtitle="每个账号单独读取当前关卡，约每 15 秒刷新一次。"
            icon={<Navigation className="size-[17px]" />}
            action={
              <Button
                size="sm"
                variant="ghost"
                className="!h-8 !px-2.5 text-[0.67rem] text-violet-200/70"
                onPress={() => navigate("accounts")}
              >
                账号页
              </Button>
            }
          />
          <div className="flex flex-col gap-2 px-4 pb-4 pt-3">
            {accounts.length === 0 ? (
              <p className="rounded-[15px] border border-white/6 bg-white/[0.02] px-3.5 py-5 text-center text-[0.68rem] text-white/32">
                连接游戏后可以查看每个账号当前所在的关卡。
              </p>
            ) : (
              accounts.map((account) => (
                <div
                  key={account.pid}
                  className="flex items-center gap-3 rounded-[15px] border border-white/6 bg-white/[0.028] px-3.5 py-2.5"
                >
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-30" />
                    <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.73rem] font-semibold text-white/75">
                      {account.username}
                    </p>
                    <p className="mt-0.5 truncate text-[0.63rem] text-white/35">
                      {account.map || "等待读取当前关卡"}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </GlassCard>

        <GlassCard>
          <CardHeader
            title="巡查策略"
            subtitle="助手什么时候切图、什么时候先打 Boss。"
            icon={<ShieldAlert className="size-[17px]" />}
          />
          <div className="flex flex-col gap-2.5 px-4 pb-4 pt-3">
            {[
              ["01", "门票优先", "满足条件时先进入门票关卡。"],
              ["02", "Boss 期间不切图", "正在挑战 Boss 时不切换地图。"],
              ["03", "切换间隔", "两次地图切换之间保持设定的等待时间。"],
              ["04", "账号独立", "每个账号分别读取地图和门票，不会互相影响。"],
            ].map(([index, title, description]) => (
              <div key={index} className="flex items-start gap-3">
                <span className="mt-0.5 font-mono text-[0.61rem] font-semibold text-violet-200/55">
                  {index}
                </span>
                <div>
                  <p className="text-[0.72rem] font-semibold text-white/70">{title}</p>
                  <p className="mt-0.5 text-[0.63rem] leading-relaxed text-white/32">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      <Modal.Backdrop isOpen={challengeOpen} onOpenChange={setChallengeOpen}>
        <Modal.Container>
          <Modal.Dialog className="modal__dialog sm:max-w-[700px]">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Icon className="bg-amber-300/12 text-amber-100">
                <Tickets className="size-5" />
              </Modal.Icon>
              <Modal.Heading className="text-white">编辑门票规则</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p className="text-xs leading-relaxed text-white/45">
                打开想挑战的关卡并设置保留门槛；背包与仓库内同类门票（可交易与不可交易合并计算）超过该数量时自动进图，默认优先进入当前可进的最高等级。
              </p>
              <div className="thin-scroll mt-4 max-h-[460px] space-y-5 overflow-y-auto pr-1">
                {groupedOptions.map((group) => (
                  <div key={group.key}>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[0.77rem] font-semibold text-white/78">{group.title}</p>
                        <p className="mt-0.5 text-[0.62rem] text-white/32">{group.hint}</p>
                      </div>
                      <div className="flex flex-none items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="!h-7 !px-2 text-[0.62rem] text-emerald-200/75"
                          onPress={() => setGroupEnabled(group.key, true)}
                        >
                          全开
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="!h-7 !px-2 text-[0.62rem] text-white/45"
                          onPress={() => setGroupEnabled(group.key, false)}
                        >
                          全关
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {group.options.map((option) => {
                        const rule = rules[option.key] ?? {
                          enabled: false,
                          minCount: option.default ?? 1,
                        };
                        return (
                          <div
                            key={option.key}
                            className={cn(
                              "flex items-center gap-2 rounded-[14px] border px-3 py-2.5 transition",
                              rule.enabled
                                ? "border-violet-300/20 bg-violet-400/[0.07]"
                                : "border-white/6 bg-white/[0.022]",
                            )}
                          >
                            <SwitchOnly
                              label={`${option.label}挑战`}
                              checked={rule.enabled}
                              onChange={(value) => setRule(option.key, { enabled: value })}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[0.71rem] font-semibold text-white/72">
                                {option.label}
                              </p>
                              <p className="text-[0.58rem] text-white/28">单位：{option.unit}</p>
                            </div>
                            <div className="w-[82px]">
                              <NumberInput
                                value={rule.minCount}
                                min={1}
                                max={999999}
                                onChange={(value) => setRule(option.key, { minCount: value })}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </Modal.Body>
            <Modal.Footer className="flex justify-end gap-2">
              <Button
                variant="tertiary"
                className="hero-ghost"
                onPress={() => setChallengeOpen(false)}
              >
                取消
              </Button>
              <Button
                className="hero-cta"
                isPending={saving}
                onPress={() => void saveRules()}
              >
                <Save className="size-4" />
                保存设置
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      <div className="mt-3.5 flex items-center gap-2 rounded-[18px] border border-white/6 bg-white/[0.022] px-4 py-3 text-[0.65rem] leading-relaxed text-white/30">
        <Sparkles className="size-4 flex-none text-violet-200/50" />
        关卡信息会自动读取；切换地图和消耗门票仍由游戏自己处理。
      </div>
    </>
  );
}
