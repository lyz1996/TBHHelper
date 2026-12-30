export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

export const GRADE_PALETTE: Record<string, { hex: string; soft: string }> = {
  普通: { hex: "#9aa3b8", soft: "rgba(154, 163, 184, 0.13)" },
  罕见: { hex: "#34d399", soft: "rgba(52, 211, 153, 0.13)" },
  稀有: { hex: "#60a5fa", soft: "rgba(96, 165, 250, 0.14)" },
  传说: { hex: "#fb923c", soft: "rgba(251, 146, 60, 0.14)" },
  传奇: { hex: "#fb923c", soft: "rgba(251, 146, 60, 0.14)" },
  不朽: { hex: "#fb7185", soft: "rgba(251, 113, 133, 0.14)" },
  至宝: { hex: "#c084fc", soft: "rgba(192, 132, 252, 0.15)" },
  超凡: { hex: "#f472b6", soft: "rgba(244, 114, 182, 0.15)" },
  天界: { hex: "#22d3ee", soft: "rgba(34, 211, 238, 0.14)" },
  神圣: { hex: "#facc15", soft: "rgba(250, 204, 21, 0.14)" },
  宇宙: { hex: "#818cf8", soft: "rgba(129, 140, 248, 0.16)" },
  未知: { hex: "#7c839a", soft: "rgba(124, 131, 154, 0.12)" },
};

export function gradeVisual(grade: string) {
  const normalized = grade === "传奇" ? "传说" : grade;
  return GRADE_PALETTE[normalized] ?? GRADE_PALETTE["未知"];
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("zh-CN").format(Math.max(0, Math.round(value)));
}

export function formatPercent(value: number, digits = 0): string {
  if (!Number.isFinite(value) || value <= 0) return "0%";
  return `${value.toFixed(digits)}%`;
}

export function formatBeijingDate(stamp: number): string {
  if (!stamp) return "—";
  const date = new Date(stamp + 8 * 3600 * 1000);
  const part = (value: number) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}-${part(date.getUTCMonth() + 1)}-${part(
    date.getUTCDate(),
  )} ${part(date.getUTCHours())}:${part(date.getUTCMinutes())}`;
}

export function pageMeta(page: string): { title: string; subtitle: string } {
  switch (page) {
    case "accounts":
      return { title: "账号与连接", subtitle: "本机游戏和多开游戏，统一连接与查看" };
    case "boxes":
      return { title: "自动开箱", subtitle: "按宝箱品种批量开启，确认后即时写入掉落统计" };
    case "synthesis":
      return { title: "自动合成", subtitle: "按类别与品级上限管理物品合成规则与忽略清单" };
    case "corrosion":
      return { title: "自动腐蚀", subtitle: "按账号评估污染度与仓库占用，逐项核验腐蚀规则" };
    case "warehouse":
      return { title: "仓库", subtitle: "自动存仓、物品报价与游戏内交易船" };
    case "stats":
      return { title: "数据统计", subtitle: "宝箱与掉落数据汇总，仅展示游戏确认的结果" };
    case "map":
      return { title: "地图与门票", subtitle: "门票挑战、瘟疫之地自动前往与地图切换间隔" };
    case "logs":
      return { title: "运行日志", subtitle: "连接、开箱、腐蚀、存仓与统计数据记录" };
    case "settings":
      return { title: "设置", subtitle: "启动与连接、重启保护、配置与版本更新" };
    case "help":
      return { title: "使用说明", subtitle: "快速开始、核心能力与风险提示" };
    case "overview":
    default:
      return { title: "总览", subtitle: "连接状态、自动化任务与核心运行指标" };
  }
}

export function logTone(line: string): string {
  if (/(失败|错误|异常|error|failed|timeout|超时)/i.test(line)) return "text-rose-300/90";
  if (/(成功|完成|已启动|已连接|连接完成|已保存)/.test(line)) return "text-emerald-200/85";
  if (line.includes("[自动腐蚀]")) return "text-violet-200/90";
  if (line.includes("[自动开箱]")) return "text-sky-200/90";
  if (line.includes("[自动存仓]")) return "text-teal-200/90";
  return "text-slate-300/75";
}

export function splitLogLine(line: string): { time: string; text: string } {
  const match = line.match(/^\[(\d{2}:\d{2}:\d{2})\]\s?(.*)$/);
  if (match) return { time: match[1], text: match[2] };
  return { time: "", text: line };
}

export function relativeTime(timestampMs: number): string {
  if (!timestampMs) return "";
  const delta = Date.now() - timestampMs;
  if (delta < 0) return "刚刚";
  const minutes = Math.floor(delta / 60000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  return `${Math.floor(hours / 24)} 天前`;
}

export function clampNumber(value: number, min?: number, max?: number): number {
  let result = value;
  if (typeof min === "number") result = Math.max(min, result);
  if (typeof max === "number") result = Math.min(max, result);
  return result;
}

export function pct(value: number, total: number): number {
  if (!total) return 0;
  return Math.max(0, Math.min(100, (value / total) * 100));
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;
}
