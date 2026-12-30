export type PageKey =
  | "overview"
  | "accounts"
  | "boxes"
  | "synthesis"
  | "corrosion"
  | "warehouse"
  | "stats"
  | "map"
  | "logs"
  | "settings"
  | "help";

export interface AccountSlot {
  text: string;
}

export interface Account {
  pid: number;
  label: string;
  boxName: string;
  sandboxed: boolean;
  username: string;
  connection: string;
  map: string;
  tradeSummary: string;
  tradeRule: string;
  slots: string[];
  hidden: boolean;
  frame: string;
  frameStatus: string;
}

export type FilterMatrixCategory = "equipment" | "accessory" | "material" | "relic";

export interface FilterMatrix {
  enabled: boolean;
  excludeUniqueGear: boolean;
  equipment: number[];
  accessory: number[];
  material: number[];
  relic: number[];
}

export interface GradeRule {
  enabled: boolean;
  maxGrade: string;
}

export interface ConfigState {
  autoAttach: boolean;
  autoRestartGame: boolean;
  autoStartHost: boolean;
  autoStartSandbox: boolean;
  autoStartSandboxBoxes: string[];
  restartHangSeconds: number;
  restartWaitSeconds: number;
  restartRetrySeconds: number;
  restartMaxAttempts: number;
  restartHideWindow: boolean;
  auditTasksOnStart: boolean;
  autoUpdateCheck: boolean;
  autoOpenBoxes: boolean;
  autoBoxCheckIntervalMinutes: number;
  autoDeposit: boolean;
  autoDepositIntervalMinutes: number;
  autoDepositMinGrade: number;
  mainEnabled: boolean;
  sameLevelSynthesis: boolean;
  synthesisIncludeStash: boolean;
  autoCorrosion: boolean;
  corrosionIncludeStash: boolean;
  corrosionProtectPriceCny: number;
  corrosionIntervalMinutes: number;
  corrosionWarehouseThresholdPercent: number;
  corrosionPollutionThreshold: number;
  corrosionProtectOffering: boolean;
  corrosionProtectSoulstones: boolean;
  corrosionProtectRelics: boolean;
  corrosionProtectJackTickets: boolean;
  autoTradeShip: boolean;
  autoTradeShipIntervalMinutes: number;
  autoTradeShipPriceMode: string;
  autoTradeShipMinPriceCny: number;
  autoTradeShipMaxPriceCny: number;
  autoBoss: boolean;
  autoBossContinuousBattle: boolean;
  autoHalloweenEvent: boolean;
  materialDungeonTier: string;
  goldDungeonTier: string;
  bossTicketCheckIntervalSeconds: number;
  mapSwitchMinimumIntervalSeconds: number;
  autoPlagueMap: boolean;
  autoPlagueDifficulty: string;
  autoPlagueStageNo: number;
  autoPlagueCheckIntervalSeconds: number;
  synthesisCategories: Record<"equipment" | "accessory" | "material", GradeRule>;
  corrosionRules: Record<string, GradeRule>;
  corrosionMatrix: FilterMatrix;
  synthesisMatrix: FilterMatrix;
  showDropPreview: boolean;
}

export interface CorrosionRow {
  account: string;
  pollution: string;
  pollutionRule: string;
  warehouse: string;
  warehouseRule: string;
  result: string;
  updated: string;
  tags: string[];
}

export interface WarehouseRow {
  itemId: number;
  grade: string;
  quantity: number;
  type: string;
  name: string;
  deferredQuantity: number;
  deferredUntil: number;
  priceText: string;
  priceValue: number | null;
}

export interface GradeRow {
  grade: string;
  count: number;
  probability: string;
}

export interface DropRow {
  grade: string;
  item: string;
  count: number;
  map: string;
  time: string;
}

export interface RareRow {
  grade: string;
  item: string;
  price: string;
  count: number;
  map: string;
  time: string;
}

export interface SeriesPoint {
  date: string;
  label: string;
  value: number;
}

export interface ChallengeOption {
  key: string;
  label: string;
  group: string;
  unit: string;
  default: number | null;
}

export interface ChallengeTarget {
  enabled: boolean;
  minCount: number;
}

export interface AppNotification {
  id: number;
  level: string;
  title: string;
  message: string;
  at: number;
}

export interface AppState {
  apiVersion: number;
  version: string;
  timestamp: number;
  uiPage: string;
  connected: boolean;
  connectionCount: number;
  licenseValid: boolean;
  gameWindowsHidden: boolean;
  nativeWindow: boolean;
  windowMaximized: boolean;
  status: string;
  autoState: string;
  corrosionSummary: string;
  footerStatus: string;
  updateStatus: string;
  accountCountLabel: string;
  accountEmptyMessage: string;
  accounts: Account[];
  config: ConfigState;
  synthesisGradeOptions: string[];
  corrosionGradeOptions: string[];
  corrosion: {
    status: string;
    rows: CorrosionRow[];
  };
  warehouse: {
    status: string;
    detail: string;
    accounts: string[];
    selectedAccount: string;
    search: string;
    grade: string;
    type: string;
    order: string;
    rows: WarehouseRow[];
  };
  stats: {
    recentBoxes: number;
    totalBoxes: number;
    dropTotal: number;
    rareTotal: number;
    gradeRows: GradeRow[];
    dropRows: DropRow[];
    rareRows: RareRow[];
    gradeStatus: string;
    dropStatus: string;
    rareStatus: string;
    series: {
      boxesByDay: SeriesPoint[];
      dropsByDay: SeriesPoint[];
    };
  };
  map: {
    challengeSummary: string;
    challengeOptions: ChallengeOption[];
    challengeTargets: Record<string, ChallengeTarget>;
  };
  itemRules: {
    synthesisIgnoreItemIds: string[];
    synthesisIgnoreItems: Array<{
      itemId: number;
      itemKey: string;
      name: string;
      grade: string;
      type: string;
    }>;
  };
  logs: string[];
  notifications: AppNotification[];
}

export interface ApiResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}
