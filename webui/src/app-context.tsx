import { createContext, useContext } from "react";
import type { ApiResult, AppState, PageKey } from "./types";

export type ToastLevel = "info" | "success" | "warning" | "error";

export interface AppContextValue {
  state: AppState;
  page: PageKey;
  preview: boolean;
  loading: boolean;
  connectionError: string | null;
  busy: number;
  act: (
    action: string,
    payload?: Record<string, unknown>,
    options?: { silent?: boolean; successTitle?: string },
  ) => Promise<ApiResult<unknown>>;
  refresh: () => Promise<void>;
  navigate: (page: PageKey) => void;
  notify: (level: ToastLevel, title: string, message?: string) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) {
    throw new Error("useApp must be used inside AppContext");
  }
  return value;
}

