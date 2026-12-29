import type { ApiResult, AppState } from "./types";

const params = new URLSearchParams(window.location.search);
const token = params.get("token")?.trim() || "";

export const PREVIEW_MODE = params.get("demo") === "1" || !token;

export function apiToken(): string {
  return token;
}

export function iconUrl(itemId: number): string {
  return `/api/icon/${encodeURIComponent(String(itemId))}.png?token=${encodeURIComponent(token)}`;
}

async function parseResponse<T>(response: Response): Promise<ApiResult<T>> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const error =
      payload && typeof payload === "object" && "error" in payload
        ? String((payload as { error?: unknown }).error ?? "")
        : "";
    return { ok: false, error: error || `请求失败（HTTP ${response.status}）` };
  }
  if (payload && typeof payload === "object") {
    return payload as ApiResult<T>;
  }
  return { ok: false, error: "助手没有返回有效数据" };
}

export async function fetchState(): Promise<ApiResult<AppState>> {
  try {
    const response = await fetch("/api/state", {
      headers: { "X-TBH-Token": token },
      cache: "no-store",
    });
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const message =
        payload && typeof payload === "object" && "error" in payload
          ? String((payload as { error?: unknown }).error ?? "")
          : "";
      return { ok: false, error: message || `请求失败（HTTP ${response.status}）` };
    }
    const envelope = payload as { ok?: boolean; error?: string; state?: AppState } | null;
    if (!envelope?.ok) {
      return { ok: false, error: envelope?.error || "助手返回了错误" };
    }
    const state = envelope.state;
    if (!state) return { ok: false, error: "助手没有返回界面数据" };
    return { ok: true, data: state };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "无法连接助手" };
  }
}

export async function postAction(
  action: string,
  payload: Record<string, unknown> = {},
): Promise<ApiResult<unknown>> {
  try {
    const response = await fetch("/api/action", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-TBH-Token": token,
      },
      body: JSON.stringify({ action, payload }),
    });
    return await parseResponse<unknown>(response);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "无法连接助手" };
  }
}

/**
 * Start a native window drag. The host owns the actual move loop and replies
 * only after the mouse button is released, so this call is intentionally
 * fire-and-forget from the UI.
 */
export function startWindowDrag(): void {
  if (!token) return;
  try {
    void fetch("/api/window/drag", {
      method: "POST",
      headers: { "X-TBH-Token": token },
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // A failed drag should never prevent normal UI interactions.
  }
}
