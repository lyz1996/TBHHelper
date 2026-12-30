import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  Clock3,
  Coins,
  Gem,
  Info,
  PackageCheck,
  RefreshCw,
  Search,
  Ship,
  Sparkles,
  Warehouse,
} from "lucide-react";
import { Button, Input, Modal, Tabs } from "@heroui/react";
import { useApp } from "../app-context";
import { PREVIEW_MODE } from "../api";
import {
  CardHeader,
  EmptyState,
  GlassCard,
  GradeBadge,
  InlineNotice,
  PageHeading,
  Pill,
  SectionLabel,
} from "../components/primitives";
import {
  InlineSelect,
  NumberInput,
  SettingSwitch,
} from "../components/controls";
import { formatBeijingDate, formatNumber, gradeVisual } from "../lib/format";
import type { WarehouseRow } from "../types";

const GRADES = ["全部品质", "普通", "罕见", "稀有", "传说", "不朽", "至宝", "超凡", "天界", "神圣", "宇宙"];
const TYPES = ["全部类型", "装备", "材料"];
const ORDERS = ["品质降序", "价格降序", "数量降序", "名称"];

function ItemArt({
  row,
  large = false,
}: {
  row: WarehouseRow;
  large?: boolean;
}) {
  const visual = gradeVisual(row.grade);
  const [failed, setFailed] = useState(false);
  const src = `/api/icon/${row.itemId}.png?token=${encodeURIComponent(
    new URLSearchParams(window.location.search).get("token") ?? "",
  )}`;
  return (
    <div
      className="relative grid place-items-center overflow-hidden rounded-[14px] border"
      style={
        {
          width: large ? 88 : 62,
          height: large ? 88 : 62,
          borderColor: `${visual.hex}2e`,
          background: `radial-gradient(circle at 50% 35%, ${visual.soft}, rgba(255,255,255,0.025) 72%)`,
        } as CSSProperties
      }
    >
      {PREVIEW_MODE || failed ? (
        <Gem
          className="opacity-80"
          style={{ color: visual.hex, width: large ? 38 : 27, height: large ? 38 : 27 }}
          strokeWidth={1.5}
        />
      ) : (
        <img
          src={src}
          alt={row.name}
          draggable={false}
          className="object-contain [image-rendering:pixelated]"
          style={{ width: large ? 66 : 46, height: large ? 66 : 46 }}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

function ItemCard({ row, onOpen }: { row: WarehouseRow; onOpen: () => void }) {
  const visual = gradeVisual(row.grade);
  return (
    <button type="button" onClick={onOpen} className="item-card" style={{ color: visual.hex }}>
      <div className="absolute left-1/2 top-3 -translate-x-1/2 text-[0.66rem] font-bold text-white/55">
        {row.priceText}
      </div>
      <div className="mt-5">
        <ItemArt row={row} />
      </div>
      <div className="mt-3 flex w-full items-center justify-between px-1">
        <span className="text-[0.64rem] font-bold text-white/60">×{formatNumber(row.quantity)}</span>
        {row.deferredQuantity > 0 && (
          <span className="rounded-full border border-rose-300/20 bg-rose-400/10 px-1.5 py-0.5 text-[0.54rem] font-semibold text-rose-100/80">
            禁售 {row.deferredQuantity}
          </span>
        )}
      </div>
      <p
        className="mt-2 line-clamp-2 min-h-[2.25rem] text-center text-[0.68rem] font-semibold leading-snug"
        style={{ color: visual.hex }}
      >
        {row.name}
      </p>
      <span className="mt-1.5 text-[0.55rem] font-medium uppercase tracking-[0.12em] text-white/25">
        {row.type || "物品"}
      </span>
    </button>
  );
}

const DEPOSIT_MIN_GRADE_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 0, label: "全部品级" },
  { value: 3, label: "传奇及以上" },
  { value: 4, label: "不朽及以上" },
  { value: 5, label: "至宝及以上" },
  { value: 6, label: "超凡及以上" },
  { value: 7, label: "天界及以上" },
];

export function WarehousePage() {
  const { state, act, preview } = useApp();
  const { config, warehouse } = state;
  const [tab, setTab] = useState("items");
  const [search, setSearch] = useState(warehouse.search);
  const [detail, setDetail] = useState<WarehouseRow | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [pricing, setPricing] = useState(false);
  const [tradeBusy, setTradeBusy] = useState(false);
  const searchFocused = useRef(false);

  useEffect(() => {
    if (!searchFocused.current) setSearch(warehouse.search);
  }, [warehouse.search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (search !== warehouse.search) {
        void act("warehouse.filter", { name: "search", value: search });
      }
    }, 420);
    return () => window.clearTimeout(timer);
  }, [search, warehouse.search, act]);

  const accountOptions = useMemo(
    () =>
      Array.from(
        new Set(["全部账号", ...warehouse.accounts, warehouse.selectedAccount].filter(Boolean)),
      ),
    [warehouse.accounts, warehouse.selectedAccount],
  );

  const refreshWarehouse = async () => {
    setRefreshing(true);
    await act("warehouse.refresh", {}, { silent: true });
    setRefreshing(false);
  };

  const queryPrices = async () => {
    setPricing(true);
    await act("warehouse.prices", {}, { silent: true });
    setPricing(false);
  };

  const manualTrade = async () => {
    setTradeBusy(true);
    await act("warehouse.tradeShipOnce", {}, { silent: true });
    setTradeBusy(false);
  };

  return (
    <>
      <PageHeading
        eyebrow="Inventory"
        title="仓库"
        subtitle="自动存仓按设定间隔将背包物品逐件转入仓库；可交易物品会结合缓存报价与限时禁售状态展示。"
        actions={
          <>
            <Pill>
              已显示 {warehouse.rows.length} 种物品
            </Pill>
            {config.autoDeposit && <Pill tone="emerald" dot>自动存仓运行中</Pill>}
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-9 !rounded-[13px] text-[0.7rem]"
              isPending={refreshing}
              onPress={() => void refreshWarehouse()}
            >
              <RefreshCw className="!size-3.5" />
              刷新仓库
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-9 !rounded-[13px] text-[0.7rem]"
              isPending={pricing}
              onPress={() => void queryPrices()}
            >
              <Coins className="!size-3.5" />
              查询报价
            </Button>
          </>
        }
      />

      <Tabs
        className="!gap-4"
        selectedKey={tab}
        onSelectionChange={(key) => setTab(String(key))}
      >
        <Tabs.ListContainer className="glass-control !w-fit !rounded-[14px] !p-0">
          <Tabs.List aria-label="仓库视图" className="!p-1">
            <Tabs.Tab
              id="items"
              className="!h-9 !whitespace-nowrap !rounded-[11px] !px-4 !text-[0.72rem] data-[selected=true]:!text-white"
            >
              <Warehouse className="size-3.5" />
              仓库物品
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab
              id="trade"
              className="!h-9 !whitespace-nowrap !rounded-[11px] !px-4 !text-[0.72rem] data-[selected=true]:!text-white"
            >
              <Ship className="size-3.5" />
              游戏交易船
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>

        <Tabs.Panel id="items" className="!pt-0">
          <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(310px,0.55fr)]">
            <GlassCard>
              <CardHeader
                title="自动存仓"
                subtitle="将背包中不再参与合成的物品按间隔转入仓库；自动识别材料仓库与扩展仓库页 DLC。"
                icon={<PackageCheck className="size-[17px]" />}
                action={
                  <div className="flex items-center gap-2">
                    <span className="text-[0.62rem] text-white/32">状态</span>
                    <Pill tone={config.autoDeposit ? "emerald" : "slate"} dot>
                      {config.autoDeposit ? "开启" : "关闭"}
                    </Pill>
                  </div>
                }
              />
              <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
                <SettingSwitch
                  label="自动存放背包物品"
                  description="执行优先级最低（腐蚀 > 合成 > 存仓）：按设定间隔搬运背包物品，主动避让待腐蚀与待合成物品，并按下方最低品级门槛过滤低品级装备/饰品；拥有材料仓库 DLC 时材料优先存入材料仓库，其余严格仅存入已解锁的普通仓库页。"
                  checked={config.autoDeposit}
                  onChange={(value) => void act("config.set", { key: "autoDeposit", value })}
                />
                <div className="grid gap-3 sm:grid-cols-[150px_190px_minmax(0,1fr)] sm:items-end">
                  <NumberInput
                    label="存仓间隔"
                    value={config.autoDepositIntervalMinutes}
                    min={1}
                    max={1440}
                    suffix="分钟"
                    onChange={(value) =>
                      void act("config.set", { key: "autoDepositIntervalMinutes", value })
                    }
                  />
                  <InlineSelect
                    label="装备/饰品最低存仓品级"
                    value={
                      (
                        DEPOSIT_MIN_GRADE_OPTIONS.find(
                          (item) => item.value === config.autoDepositMinGrade,
                        ) ?? DEPOSIT_MIN_GRADE_OPTIONS[1]
                      ).label
                    }
                    options={DEPOSIT_MIN_GRADE_OPTIONS.map((item) => item.label)}
                    onChange={(label) => {
                      const picked = DEPOSIT_MIN_GRADE_OPTIONS.find((item) => item.label === label);
                      if (picked) {
                        void act("config.set", { key: "autoDepositMinGrade", value: picked.value });
                      }
                    }}
                  />
                  <p className="pb-2 text-[0.64rem] leading-relaxed text-white/36">
                    每 {config.autoDepositIntervalMinutes} 分钟存仓一次；低于门槛的装备/饰品留在背包等腐蚀或合成，不占仓库格（材料/圣物/门票不受此门槛限制）。
                  </p>
                </div>
              </div>
            </GlassCard>

            <GlassCard>
              <CardHeader
                title="仓库概览"
                subtitle="来自服务器实时库存的可交易视图。"
                icon={<Coins className="size-[17px]" />}
              />
              <div className="flex flex-col gap-2 px-4 pb-4 pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="glass-soft p-3">
                    <p className="text-[0.6rem] text-white/32">筛选中物品</p>
                    <p className="metric-number mt-1 text-[1.2rem] font-extrabold text-white/85">
                      {warehouse.rows.length}
                      <span className="ml-1 text-[0.58rem] font-medium text-white/32">种</span>
                    </p>
                  </div>
                  <div className="glass-soft p-3">
                    <p className="text-[0.6rem] text-white/32">限时禁售</p>
                    <p className="metric-number mt-1 text-[1.2rem] font-extrabold text-rose-100/80">
                      {warehouse.rows.reduce((sum, row) => sum + row.deferredQuantity, 0)}
                      <span className="ml-1 text-[0.58rem] font-medium text-white/32">件</span>
                    </p>
                  </div>
                </div>
                <p className="text-[0.64rem] leading-relaxed text-white/34">
                  {warehouse.status || "连接游戏后读取仓库物品"}
                </p>
                <div className="mt-1 flex items-start gap-2 rounded-[14px] border border-white/6 bg-white/[0.025] px-3 py-2.5 text-[0.62rem] leading-relaxed text-white/32">
                  <Info className="mt-0.5 size-3.5 flex-none text-sky-200/55" />
                  永久不可交易物品会在展示时隐藏；报价与交易船共用缓存，查询失败会保留上次成功结果。
                </div>
              </div>
            </GlassCard>
          </div>

          <GlassCard className="mt-3.5">
            <CardHeader
              title="仓库物品与市场价"
              subtitle="可交易与限时禁售物品分卡展示；解禁时间为北京时间。"
              icon={<Warehouse className="size-[17px]" />}
              action={<span className="text-[0.62rem] text-white/30">{formatNumber(warehouse.rows.length)} 张卡片</span>}
            />
            <div className="px-4 pb-4 pt-3">
              <div className="grid gap-2 lg:grid-cols-[minmax(180px,1fr)_150px_142px_118px_134px]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-white/28" />
                  <Input
                    aria-label="搜索仓库物品"
                    value={search}
                    placeholder="搜索物品名称或编号"
                    className="glass-control !h-10 w-full !pl-9 !text-[0.73rem]"
                    onFocus={() => {
                      searchFocused.current = true;
                    }}
                    onBlur={() => {
                      searchFocused.current = false;
                    }}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
                <InlineSelect
                  label="账号筛选"
                  value={
                    accountOptions.includes(warehouse.selectedAccount)
                      ? warehouse.selectedAccount
                      : "全部账号"
                  }
                  options={accountOptions}
                  onChange={(value) =>
                    void act("warehouse.filter", { name: "account", value })
                  }
                />
                <InlineSelect
                  label="品质筛选"
                  value={warehouse.grade}
                  options={GRADES}
                  onChange={(value) => void act("warehouse.filter", { name: "grade", value })}
                />
                <InlineSelect
                  label="类型筛选"
                  value={warehouse.type}
                  options={TYPES}
                  onChange={(value) => void act("warehouse.filter", { name: "type", value })}
                />
                <InlineSelect
                  label="排序"
                  value={warehouse.order}
                  options={ORDERS}
                  onChange={(value) => void act("warehouse.filter", { name: "order", value })}
                />
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="line-clamp-1 text-[0.64rem] text-white/32">
                  {warehouse.detail || "点击物品查看完整名称、品质、数量与当前缓存报价"}
                </p>
                <span className="hidden flex-none items-center gap-1.5 text-[0.6rem] text-white/26 sm:flex">
                  <Clock3 className="size-3.5" />
                  报价按小时刷新
                </span>
              </div>
              {warehouse.rows.length === 0 ? (
                <EmptyState
                  icon={<Warehouse className="size-5" />}
                  title="当前筛选下没有仓库物品"
                  description="连接游戏并刷新仓库，或调整账号、品质与类型筛选条件。"
                  className="mt-4 !py-12"
                />
              ) : (
                <div className="thin-scroll mt-4 max-h-[620px] overflow-y-auto pr-1">
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6">
                    {warehouse.rows.map((row, index) => (
                      <ItemCard
                        key={`${row.itemId}-${row.grade}-${row.deferredUntil}-${index}`}
                        row={row}
                        onOpen={() => setDetail(row)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </GlassCard>
        </Tabs.Panel>

        <Tabs.Panel id="trade" className="!pt-0">
          <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
            <GlassCard>
              <CardHeader
                title="自动转入游戏交易船"
                subtitle="读取缓存报价并挑选符合条件的物品，放入游戏内交易船槽位；不执行 Steam 市场一键出售。"
                icon={<Ship className="size-[17px]" />}
                action={
                  <Pill tone={config.autoTradeShip ? "emerald" : "slate"} dot>
                    {config.autoTradeShip ? "运行中" : "已关闭"}
                  </Pill>
                }
              />
              <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
                <SettingSwitch
                  label="自动转入游戏交易船"
                  description="按规则筛选仓库物品并在冷却结束后重试。"
                  checked={config.autoTradeShip}
                  onChange={(value) => void act("config.set", { key: "autoTradeShip", value })}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <NumberInput
                    label="自动检测间隔"
                    value={config.autoTradeShipIntervalMinutes}
                    min={1}
                    max={1440}
                    suffix="分钟"
                    onChange={(value) =>
                      void act("config.set", { key: "autoTradeShipIntervalMinutes", value })
                    }
                  />
                  <div>
                    <SectionLabel className="mb-1.5">筛选规则</SectionLabel>
                    <InlineSelect
                      label="筛选规则"
                      value={config.autoTradeShipPriceMode}
                      options={["价格区间", "最高价优先"]}
                      onChange={(value) =>
                        void act("config.set", { key: "autoTradeShipPriceMode", value })
                      }
                    />
                  </div>
                  <NumberInput
                    label="最低价格"
                    value={config.autoTradeShipMinPriceCny}
                    min={0}
                    step={0.01}
                    suffix="¥"
                    onChange={(value) =>
                      void act("config.set", { key: "autoTradeShipMinPriceCny", value })
                    }
                  />
                  <NumberInput
                    label="最高价格"
                    hint="0 表示不限"
                    value={config.autoTradeShipMaxPriceCny}
                    min={0}
                    step={0.01}
                    suffix="¥"
                    onChange={(value) =>
                      void act("config.set", { key: "autoTradeShipMaxPriceCny", value })
                    }
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[15px] border border-white/6 bg-white/[0.028] px-3.5 py-3">
                  <p className="max-w-[520px] text-[0.65rem] leading-relaxed text-white/35">
                    区间模式按最低 / 最高价筛选；最高价优先模式按报价从高到低排列，仍可设置最低价。冷却或暂不可交易物品会跳过并在后续检测中重试。
                  </p>
                  <Button
                    size="sm"
                    className="hero-cta !h-9 !flex-none !rounded-[13px] text-[0.68rem]"
                    isPending={tradeBusy}
                    onPress={() => void manualTrade()}
                  >
                    立即转入一轮
                  </Button>
                </div>
              </div>
            </GlassCard>

            <GlassCard>
              <CardHeader
                title="交易船执行说明"
                subtitle="槽位冷却和限时禁售会按账号、物品分别记录。"
                icon={<Sparkles className="size-[17px]" />}
              />
              <div className="flex flex-col gap-2.5 px-4 pb-4 pt-3">
                <InlineNotice tone="info">
                  基础 4 格，Trade Ship Pack 可增加 5 格；上传后槽位冷却 8 小时，冷却开始后无法取消。
                </InlineNotice>
                <div className="glass-inset p-3.5">
                  <div className="flex items-center gap-2 text-[0.7rem] font-semibold text-white/68">
                    <Clock3 className="size-4 text-amber-200/70" />
                    限时禁售
                  </div>
                  <p className="mt-1.5 text-[0.64rem] leading-relaxed text-white/34">
                    游戏提示限时禁售时自动确认关闭，并按账号 / 物品记录解禁时间；到期前跳过，到期后恢复候选。
                  </p>
                </div>
                <div className="glass-inset p-3.5">
                  <div className="flex items-center gap-2 text-[0.7rem] font-semibold text-white/68">
                    <Coins className="size-4 text-emerald-200/70" />
                    报价缓存
                  </div>
                  <p className="mt-1.5 text-[0.64rem] leading-relaxed text-white/34">
                    自动交易与自动腐蚀共用同一份价格缓存；报价查询失败时保留上次成功结果，不会把未定价物品当作可交易候选。
                  </p>
                </div>
                {preview && (
                  <p className="text-[0.61rem] text-white/25">
                    当前为界面预览，交易船数据为演示内容。
                  </p>
                )}
              </div>
            </GlassCard>
          </div>
        </Tabs.Panel>
      </Tabs>

      <Modal.Backdrop isOpen={detail !== null} onOpenChange={(open) => !open && setDetail(null)}>
        <Modal.Container>
          <Modal.Dialog className="modal__dialog sm:max-w-[430px]">
            <Modal.CloseTrigger />
            {detail && (
              <>
                <Modal.Header>
                  <Modal.Icon className="bg-violet-400/12 text-violet-200">
                    <Warehouse className="size-5" />
                  </Modal.Icon>
                  <Modal.Heading className="text-white">{detail.name}</Modal.Heading>
                </Modal.Header>
                <Modal.Body>
                  <div className="flex items-center gap-4">
                    <ItemArt row={detail} large />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <GradeBadge grade={detail.grade} />
                        <Pill className="!px-2 !py-0.5 !text-[0.58rem]">
                          {detail.type || "物品"}
                        </Pill>
                      </div>
                      <p className="mt-2 text-[0.7rem] text-white/45">
                        物品编号 <span className="font-mono text-white/65">{detail.itemId}</span>
                      </p>
                      <p className="mt-1 text-[0.7rem] text-white/45">
                        当前数量 <span className="font-semibold text-white/80">{formatNumber(detail.quantity)}</span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <div className="glass-soft p-3">
                      <p className="text-[0.6rem] text-white/32">缓存报价</p>
                      <p className="mt-1 text-[0.85rem] font-bold text-white/82">
                        {detail.priceText}
                      </p>
                    </div>
                    <div className="glass-soft p-3">
                      <p className="text-[0.6rem] text-white/32">限时禁售</p>
                      <p className="mt-1 text-[0.85rem] font-bold text-white/82">
                        {detail.deferredQuantity > 0 ? `${detail.deferredQuantity} 件` : "无"}
                      </p>
                    </div>
                  </div>
                  {detail.deferredUntil > 0 && (
                    <InlineNotice tone="warning" className="mt-3">
                      最晚解禁时间：{formatBeijingDate(detail.deferredUntil)}（北京时间）
                    </InlineNotice>
                  )}
                </Modal.Body>
              </>
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
