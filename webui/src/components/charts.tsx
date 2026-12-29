import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { GradeRow, SeriesPoint } from "../types";
import { formatNumber, gradeVisual } from "../lib/format";

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value?: number; name?: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">
        {label}
      </p>
      <p className="text-sm font-bold text-white">
        {formatNumber(Number(payload[0]?.value ?? 0))}
        <span className="ml-1 text-[10px] font-medium text-white/45">个宝箱</span>
      </p>
    </div>
  );
}

export function BoxTrendChart({
  data,
  height = 238,
}: {
  data: SeriesPoint[];
  height?: number;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: -16 }}>
          <defs>
            <linearGradient id="boxAreaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b7cff" stopOpacity={0.5} />
              <stop offset="55%" stopColor="#725cff" stopOpacity={0.16} />
              <stop offset="100%" stopColor="#725cff" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="boxLineGradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#a78bfa" />
              <stop offset="55%" stopColor="#7c9cff" />
              <stop offset="100%" stopColor="#67e8f9" />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="rgba(255,255,255,0.055)"
            strokeDasharray="3 7"
          />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            minTickGap={16}
            tick={{ fontSize: 10, fill: "rgba(224,228,248,0.38)" }}
            dy={8}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={46}
            allowDecimals={false}
            tick={{ fontSize: 10, fill: "rgba(224,228,248,0.32)" }}
          />
          <Tooltip
            cursor={{ stroke: "rgba(196,181,253,0.28)", strokeDasharray: "4 4" }}
            content={<ChartTooltip />}
          />
          <Area
            type="monotone"
            dataKey="value"
            name="宝箱"
            stroke="url(#boxLineGradient)"
            strokeWidth={2.5}
            fill="url(#boxAreaGradient)"
            activeDot={{ r: 4, strokeWidth: 3, stroke: "#111225", fill: "#c4b5fd" }}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DropTrendChart({
  data,
  height = 238,
}: {
  data: SeriesPoint[];
  height?: number;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: -16 }}>
          <defs>
            <linearGradient id="dropAreaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.32} />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="rgba(255,255,255,0.055)"
            strokeDasharray="3 7"
          />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            minTickGap={16}
            tick={{ fontSize: 10, fill: "rgba(224,228,248,0.38)" }}
            dy={8}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={46}
            allowDecimals={false}
            tick={{ fontSize: 10, fill: "rgba(224,228,248,0.32)" }}
          />
          <Tooltip
            cursor={{ stroke: "rgba(103,232,249,0.25)", strokeDasharray: "4 4" }}
            content={<ChartTooltip />}
          />
          <Area
            type="monotone"
            dataKey="value"
            name="掉落"
            stroke="#67e8f9"
            strokeWidth={2.2}
            fill="url(#dropAreaGradient)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 3, stroke: "#111225", fill: "#a5f3fc" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GradeDonut({
  rows,
  height = 238,
}: {
  rows: GradeRow[];
  height?: number;
}) {
  const data = rows.filter((row) => row.count > 0);
  const total = data.reduce((sum, row) => sum + row.count, 0);
  const displayRows = data.length
    ? data
    : [{ grade: "暂无数据", count: 1, probability: "0.00%" }];
  return (
    <div className="relative w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={displayRows}
            dataKey="count"
            nameKey="grade"
            innerRadius="64%"
            outerRadius="90%"
            paddingAngle={3}
            cornerRadius={6}
            stroke="transparent"
            startAngle={90}
            endAngle={-270}
            animationDuration={900}
          >
            {displayRows.map((row) => (
              <Cell
                key={row.grade}
                fill={data.length ? gradeVisual(row.grade).hex : "rgba(255,255,255,0.1)"}
              />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[0.6rem] font-bold uppercase tracking-[0.15em] text-white/35">
          有效样本
        </span>
        <span className="metric-number mt-1 text-[1.55rem] font-extrabold text-white/92">
          {formatNumber(total)}
        </span>
        <span className="mt-1 text-[0.6rem] text-white/35">件掉落</span>
      </div>
    </div>
  );
}

