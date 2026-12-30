import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckSquare,
  Download,
  Eraser,
  Grid2x2,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@heroui/react";
import { useApp } from "../app-context";
import type { FilterMatrix, FilterMatrixCategory } from "../types";
import { CardHeader, GlassCard, Pill } from "./primitives";
import { SettingSwitch } from "./controls";
import { cn } from "../lib/format";

export const MATRIX_GRADES = [
  { bit: 0, label: "普通", swatch: "#6b7280", border: "rgba(156,163,175,0.45)" },
  { bit: 1, label: "罕见", swatch: "#22c55e", border: "rgba(74,222,128,0.5)" },
  { bit: 2, label: "稀有", swatch: "#3b82f6", border: "rgba(96,165,250,0.5)" },
  { bit: 3, label: "传奇", swatch: "#f97316", border: "rgba(251,146,60,0.5)" },
  { bit: 4, label: "不朽", swatch: "#ef4444", border: "rgba(248,113,113,0.5)" },
  { bit: 5, label: "至宝", swatch: "#a855f7", border: "rgba(192,132,252,0.55)" },
  { bit: 6, label: "超凡", swatch: "#ec4899", border: "rgba(244,114,182,0.55)" },
  { bit: 7, label: "天界", swatch: "#38bdf8", border: "rgba(56,189,248,0.55)" },
  { bit: 8, label: "神圣", swatch: "#fde047", border: "rgba(253,224,71,0.55)" },
  { bit: 9, label: "宇宙", swatch: "linear-gradient(135deg,#4f46e5,#ec4899,#f59e0b)", border: "rgba(244,114,182,0.65)" },
] as const;

interface MatrixSpec {
  rows: Record<FilterMatrixCategory, string[]>;
  valid: Record<FilterMatrixCategory, number[]>;
  recommended: Record<FilterMatrixCategory, number[]>;
}

const MATERIAL_ROWS = ["宝石 / 装饰", "雕文 / 铭刻", "铭文卷轴", "制作材料"];
const RELIC_ROWS = ["圣物", "圣物箱"];

export const CORROSION_MATRIX_SPEC: MatrixSpec = {
  rows: {
    equipment: ["1 级", "5 级", "10 级", "15 级", "20 级", "30 级", "40 级", "50 级", "65 级", "80 级", "90 级"],
    accessory: ["1 级", "5 级", "10 级", "15 级", "20 级", "30 级", "40 级", "50 级", "65 级", "80 级", "90 级"],
    material: MATERIAL_ROWS,
    relic: RELIC_ROWS,
  },
  valid: {
    equipment: [31, 31, 31, 63, 127, 255, 511, 1023, 1023, 1023, 1023],
    accessory: [30, 30, 30, 62, 126, 254, 510, 1022, 1022, 1022, 1022],
    material: [1023, 1023, 1023, 1023],
    relic: [1023, 1023],
  },
  recommended: {
    equipment: [1, 1, 3, 7, 15, 15, 15, 31, 31, 31, 31],
    accessory: [0, 0, 2, 6, 14, 14, 14, 30, 30, 30, 30],
    material: [3, 3, 0, 3],
    relic: [0, 0],
  },
};

export const SYNTHESIS_MATRIX_SPEC: MatrixSpec = {
  rows: {
    equipment: ["1~10", "10~20", "15~30", "20~40", "30~50", "40~65", "50~65", "65~80", "80~90"],
    accessory: ["1~10", "10~20", "15~30", "20~40", "30~50", "40~65", "50~65", "65~80", "80~90"],
    material: MATERIAL_ROWS,
    relic: RELIC_ROWS,
  },
  valid: {
    equipment: [15, 31, 63, 127, 255, 511, 511, 511, 511],
    accessory: [14, 30, 62, 126, 254, 510, 510, 510, 510],
    material: [511, 511, 0, 511],
    relic: [511, 511],
  },
  recommended: {
    equipment: [1, 3, 7, 15, 15, 15, 31, 31, 31],
    accessory: [0, 2, 6, 14, 14, 14, 30, 30, 30],
    material: [3, 3, 0, 3],
    relic: [0, 0],
  },
};

const TABS: Array<{ key: FilterMatrixCategory; label: string }> = [
  { key: "equipment", label: "装备" },
  { key: "accessory", label: "饰品" },
  { key: "material", label: "材料" },
  { key: "relic", label: "圣物" },
];

export function countCategoryCells(masks: number[] | undefined): number {
  if (!Array.isArray(masks)) return 0;
  let total = 0;
  for (const raw of masks) {
    let v = raw | 0;
    while (v > 0) {
      total += v & 1;
      v >>= 1;
    }
  }
  return total;
}

export function countMatrixTotalCells(matrix: FilterMatrix | undefined): number {
  if (!matrix) return 0;
  return (
    countCategoryCells(matrix.equipment) +
    countCategoryCells(matrix.accessory) +
    countCategoryCells(matrix.material) +
    countCategoryCells(matrix.relic)
  );
}

export function countMatrixActiveCategories(matrix: FilterMatrix | undefined): number {
  if (!matrix) return 0;
  return TABS.filter((tab) => countCategoryCells(matrix[tab.key]) > 0).length;
}

export function FilterMatrixCard({
  mode,
  title,
  subtitle,
  matrix,
  showSameLevelOption = false,
  sameLevelChecked = false,
  onSameLevelChange,
  showIncludeStashOption = false,
  includeStashChecked = false,
  onIncludeStashChange,
  notice,
}: {
  mode: "corrosion" | "synthesis";
  title: string;
  subtitle: string;
  matrix: FilterMatrix;
  showSameLevelOption?: boolean;
  sameLevelChecked?: boolean;
  onSameLevelChange?: (checked: boolean) => void;
  showIncludeStashOption?: boolean;
  includeStashChecked?: boolean;
  onIncludeStashChange?: (checked: boolean) => void;
  notice?: React.ReactNode;
}) {
  const { state, act, notify } = useApp();
  const spec = mode === "corrosion" ? CORROSION_MATRIX_SPEC : SYNTHESIS_MATRIX_SPEC;
  const [tab, setTab] = useState<FilterMatrixCategory>("equipment");
  const [draft, setDraft] = useState<FilterMatrix>(matrix);
  const [importing, setImporting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Prevent periodic /api/state polls from overwriting optimistic clicks with
  // stale server snapshots (which caused cells to flicker off and back on).
  const matrixSignature = useMemo(() => JSON.stringify(matrix), [matrix]);
  const lastServerSigRef = useRef<string>(matrixSignature);
  const pendingDraftRef = useRef<FilterMatrix | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const inFlightRef = useRef<number>(0);
  const muteSyncUntilRef = useRef<number>(0);

  useEffect(() => {
    if (matrixSignature === lastServerSigRef.current) return;
    lastServerSigRef.current = matrixSignature;
    if (
      pendingDraftRef.current !== null ||
      inFlightRef.current > 0 ||
      Date.now() < muteSyncUntilRef.current
    ) {
      return;
    }
    setDraft(matrix);
  }, [matrix, matrixSignature]);

  const flushSave = useCallback(
    async (payload: FilterMatrix) => {
      inFlightRef.current += 1;
      muteSyncUntilRef.current = Date.now() + 1800;
      try {
        await act("matrix.save", { target: mode, matrix: payload }, { silent: true });
      } finally {
        inFlightRef.current = Math.max(0, inFlightRef.current - 1);
        muteSyncUntilRef.current = Date.now() + 1200;
      }
    },
    [act, mode],
  );

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (pendingDraftRef.current !== null) {
        const latest = pendingDraftRef.current;
        pendingDraftRef.current = null;
        void act("matrix.save", { target: mode, matrix: latest }, { silent: true });
      }
    };
  }, [act, mode]);

  const commit = (next: FilterMatrix) => {
    setDraft(next);
    pendingDraftRef.current = next;
    muteSyncUntilRef.current = Date.now() + 2000;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      const latest = pendingDraftRef.current;
      pendingDraftRef.current = null;
      if (latest) void flushSave(latest);
    }, 240);
  };

  const rows = spec.rows[tab];
  const validMasks = spec.valid[tab];
  const currentMasks = draft[tab] ?? validMasks.map(() => 0);

  const toggleCell = (rowIndex: number, gradeBit: number) => {
    const validMask = validMasks[rowIndex] ?? 0;
    const bit = 1 << gradeBit;
    if ((validMask & bit) === 0) return;
    const nextRows = currentMasks.slice();
    while (nextRows.length < validMasks.length) nextRows.push(0);
    nextRows[rowIndex] = (nextRows[rowIndex] ^ bit) & validMask;
    commit({ ...draft, enabled: true, [tab]: nextRows });
  };

  const toggleRow = (rowIndex: number) => {
    const validMask = validMasks[rowIndex] ?? 0;
    if (validMask === 0) return;
    const nextRows = currentMasks.slice();
    while (nextRows.length < validMasks.length) nextRows.push(0);
    const allChecked = (nextRows[rowIndex] & validMask) === validMask;
    nextRows[rowIndex] = allChecked ? 0 : validMask;
    commit({ ...draft, enabled: true, [tab]: nextRows });
  };

  const toggleCol = (gradeBit: number) => {
    const bit = 1 << gradeBit;
    const validRowIndices = validMasks
      .map((vm, idx) => ((vm & bit) !== 0 ? idx : -1))
      .filter((idx) => idx >= 0);
    if (validRowIndices.length === 0) return;
    const nextRows = currentMasks.slice();
    while (nextRows.length < validMasks.length) nextRows.push(0);
    const allChecked = validRowIndices.every((idx) => (nextRows[idx] & bit) !== 0);
    for (const idx of validRowIndices) {
      nextRows[idx] = allChecked ? nextRows[idx] & ~bit : (nextRows[idx] | bit) & validMasks[idx];
    }
    commit({ ...draft, enabled: true, [tab]: nextRows });
  };

  const selectAllTab = () => {
    commit({ ...draft, enabled: true, [tab]: validMasks.slice() });
  };

  const clearTab = () => {
    commit({ ...draft, enabled: true, [tab]: validMasks.map(() => 0) });
  };

  const resetRecommended = () => {
    commit({
      enabled: true,
      excludeUniqueGear: true,
      equipment: spec.recommended.equipment.slice(),
      accessory: spec.recommended.accessory.slice(),
      material: spec.recommended.material.slice(),
      relic: spec.recommended.relic.slice(),
    });
    notify("success", "已恢复默认推荐矩阵");
  };

  const importFromGame = async () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    pendingDraftRef.current = null;
    muteSyncUntilRef.current = 0;
    setImporting(true);
    const res = await act("matrix.importFromGame", { target: mode }, { silent: true });
    setImporting(false);
    if (res.ok) {
      const importedMatrix = (res.data as { matrices?: Record<string, FilterMatrix> } | undefined)
        ?.matrices?.[mode];
      if (importedMatrix) {
        lastServerSigRef.current = JSON.stringify(importedMatrix);
        setDraft(importedMatrix);
      }
      notify(
        "success",
        "已从游戏导入",
        `已读取当前游戏内「自动填充设置」并应用到${mode === "corrosion" ? "自动腐蚀" : "自动合成"}矩阵。`,
      );
    } else {
      notify("error", "导入失败", res.error || "请先连接运行中的游戏。");
    }
  };

  const syncToGame = async () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (pendingDraftRef.current !== null) {
      const latest = pendingDraftRef.current;
      pendingDraftRef.current = null;
      await flushSave(latest);
    }
    setSyncing(true);
    const res = await act("matrix.syncToGame", { target: mode }, { silent: true });
    setSyncing(false);
    if (res.ok) {
      notify(
        "success",
        "已同步到游戏魔方",
        `已将当前${mode === "corrosion" ? "腐蚀" : "合成"}矩阵写入游戏内「自动填充设置」。`,
      );
    } else {
      notify("error", "同步失败", res.error || "请先连接运行中的游戏。");
    }
  };

  const totalCells = countMatrixTotalCells(draft);
  const activeTabs = countMatrixActiveCategories(draft);

  return (
    <GlassCard>
      <CardHeader
        title={title}
        subtitle={subtitle}
        icon={<Grid2x2 className="size-[17px]" />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={totalCells === 0 ? "amber" : "violet"}>
              已选 {activeTabs} 类 · {totalCells} 格
            </Pill>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-8 !rounded-[11px] !px-2.5 text-[0.65rem]"
              isPending={importing}
              isDisabled={!state.connected && !importing}
              onPress={() => void importFromGame()}
            >
              <Download className="!size-3.5" />
              从游戏导入
            </Button>
            <Button
              size="sm"
              variant="tertiary"
              className="hero-ghost !h-8 !rounded-[11px] !px-2.5 text-[0.65rem]"
              isPending={syncing}
              isDisabled={!state.connected && !syncing}
              onPress={() => void syncToGame()}
            >
              <Upload className="!size-3.5" />
              同步到游戏
            </Button>
          </div>
        }
      />

      {notice && <div className="px-4 pt-3">{notice}</div>}

      <div className="px-4 pb-4 pt-3">
        {/* Category tabs + quick actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex flex-wrap gap-1.5 rounded-[14px] border border-white/8 bg-white/[0.03] p-1">
            {TABS.map((item) => {
              const cells = countCategoryCells(draft[item.key]);
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[0.72rem] font-semibold transition",
                    active
                      ? "bg-gradient-to-r from-violet-500/35 to-indigo-500/30 text-white shadow-[inset_0_0_0_1px_rgba(196,181,253,0.32)]"
                      : "text-white/50 hover:bg-white/[0.04] hover:text-white/80",
                  )}
                >
                  <span>{item.label}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 font-mono text-[0.58rem]",
                      cells > 0
                        ? active
                          ? "bg-emerald-400/20 text-emerald-200"
                          : "bg-white/8 text-white/60"
                        : "bg-white/5 text-white/28",
                    )}
                  >
                    {cells}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              className="!h-7 !rounded-[9px] !px-2 text-[0.63rem] text-white/55 hover:text-white"
              onPress={selectAllTab}
            >
              <CheckSquare className="!size-3" />
              全选当前页
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="!h-7 !rounded-[9px] !px-2 text-[0.63rem] text-white/55 hover:text-white"
              onPress={clearTab}
            >
              <Eraser className="!size-3" />
              清空当前页
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="!h-7 !rounded-[9px] !px-2 text-[0.63rem] text-white/45 hover:text-white"
              onPress={resetRecommended}
            >
              <RotateCcw className="!size-3" />
              恢复推荐
            </Button>
          </div>
        </div>

        {/* Matrix grid */}
        <div className="thin-scroll mt-3 overflow-x-auto rounded-[16px] border border-white/8 bg-[#0b0d17]/75 p-2.5">
          <table className="w-full min-w-[660px] border-separate border-spacing-1.5">
            <thead>
              <tr>
                <th className="w-[96px] rounded-[10px] border border-white/6 bg-white/[0.03] px-2.5 py-2 text-center text-[0.64rem] font-semibold text-white/45">
                  {tab === "material" || tab === "relic" ? "分类" : "等级"}
                </th>
                {MATRIX_GRADES.map((grade) => {
                  const colBit = 1 << grade.bit;
                  const validCount = validMasks.filter((vm) => (vm & colBit) !== 0).length;
                  const checkedCount = validMasks.filter(
                    (vm, idx) => (vm & colBit) !== 0 && ((currentMasks[idx] ?? 0) & colBit) !== 0,
                  ).length;
                  const allCol = validCount > 0 && checkedCount === validCount;
                  return (
                    <th key={grade.bit} className="p-0">
                      <button
                        type="button"
                        disabled={validCount === 0}
                        title={
                          validCount === 0
                            ? `${grade.label}在当前分类不可用`
                            : `点击整列${allCol ? "取消" : "全选"}「${grade.label}」`
                        }
                        onClick={() => toggleCol(grade.bit)}
                        className={cn(
                          "group flex w-full flex-col items-center justify-center gap-1 rounded-[10px] border px-1 py-1.5 transition",
                          validCount === 0
                            ? "cursor-not-allowed border-white/[0.04] bg-white/[0.015] opacity-40"
                            : allCol
                              ? "cursor-pointer border-emerald-400/35 bg-emerald-500/[0.08]"
                              : "cursor-pointer border-white/[0.06] bg-white/[0.025] hover:border-white/15 hover:bg-white/[0.05]",
                        )}
                      >
                        <span
                          className="block size-4 rounded-[5px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)]"
                          style={{
                            background: grade.swatch,
                            border: `1px solid ${grade.border}`,
                          }}
                        />
                        <span className="text-[0.58rem] font-semibold text-white/62 group-hover:text-white">
                          {grade.label}
                        </span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((rowLabel, rowIndex) => {
                const validMask = validMasks[rowIndex] ?? 0;
                const rowMask = (currentMasks[rowIndex] ?? 0) & validMask;
                const allRow = validMask > 0 && rowMask === validMask;
                return (
                  <tr key={rowLabel}>
                    <td className="p-0">
                      <button
                        type="button"
                        disabled={validMask === 0}
                        title={
                          validMask === 0
                            ? `${rowLabel}当前不可用`
                            : `点击整行${allRow ? "取消" : "全选"}「${rowLabel}」`
                        }
                        onClick={() => toggleRow(rowIndex)}
                        className={cn(
                          "flex h-9 w-full items-center justify-center rounded-[10px] border px-2 font-mono text-[0.68rem] font-semibold transition",
                          validMask === 0
                            ? "cursor-not-allowed border-white/[0.04] bg-white/[0.015] text-white/25"
                            : allRow
                              ? "cursor-pointer border-amber-400/35 bg-amber-500/15 text-amber-100"
                              : "cursor-pointer border-white/[0.07] bg-white/[0.035] text-white/75 hover:border-white/18 hover:bg-white/[0.07] hover:text-white",
                        )}
                      >
                        {rowLabel}
                      </button>
                    </td>
                    {MATRIX_GRADES.map((grade) => {
                      const bit = 1 << grade.bit;
                      const isValid = (validMask & bit) !== 0;
                      const isChecked = isValid && (rowMask & bit) !== 0;
                      return (
                        <td key={grade.bit} className="p-0 text-center">
                          {isValid ? (
                            <button
                              type="button"
                              aria-label={`${rowLabel} ${grade.label}`}
                              aria-pressed={isChecked}
                              onClick={() => toggleCell(rowIndex, grade.bit)}
                              className={cn(
                                "grid h-9 w-full place-items-center rounded-[10px] border transition duration-150",
                                isChecked
                                  ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_-4px_rgba(52,211,153,0.7)] hover:bg-emerald-500/28"
                                  : "border-white/[0.06] bg-white/[0.025] text-transparent hover:border-white/20 hover:bg-white/[0.06]",
                              )}
                            >
                              <Check className="size-4" strokeWidth={2.75} />
                            </button>
                          ) : (
                            <div
                              title="游戏规则不支持该等级与品级组合"
                              className="grid h-9 w-full cursor-not-allowed place-items-center rounded-[10px] border border-rose-500/10 bg-rose-500/[0.03] text-rose-500/55"
                            >
                              <X className="size-3.5" strokeWidth={2.5} />
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-2 px-1 text-center text-[0.63rem] text-white/38">
            点击任意行头或品质列头可整行/整列一键切换；执行时按游戏规则优先处理<span className="text-white/65">低品级、高等级</span>物品。
          </p>
        </div>

        {/* Footer switches */}
        <div
          className={cn(
            "mt-3 grid gap-2",
            showSameLevelOption && showIncludeStashOption
              ? "sm:grid-cols-2 lg:grid-cols-3"
              : showSameLevelOption || showIncludeStashOption
                ? "sm:grid-cols-2"
                : "sm:grid-cols-1",
          )}
        >
          <SettingSwitch
            label="排除独特装备"
            description="保护带独特词条（Unique）的稀有装备，不被选入自动处理。"
            checked={draft.excludeUniqueGear}
            onChange={(value) => commit({ ...draft, enabled: true, excludeUniqueGear: value })}
          />
          {showSameLevelOption && onSameLevelChange && (
            <SettingSwitch
              label="仅合成同等级物品"
              description="仅使用相同等级的装备或材料进行合成。"
              checked={sameLevelChecked}
              onChange={onSameLevelChange}
            />
          )}
          {showIncludeStashOption && onIncludeStashChange && (
            <SettingSwitch
              label="仓库物品参与合成"
              description="默认仅合成背包内物品；开启后会同时扫描 7 页仓库与材料仓库。"
              checked={includeStashChecked}
              onChange={onIncludeStashChange}
            />
          )}
        </div>
      </div>
    </GlassCard>
  );
}
