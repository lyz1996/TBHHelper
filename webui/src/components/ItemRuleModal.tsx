import { useEffect, useMemo, useState } from "react";
import { BookmarkX, Plus, Search, X } from "lucide-react";
import { Button, Input, Modal, Spinner } from "@heroui/react";
import { useApp } from "../app-context";
import { EmptyState, GradeBadge, InlineNotice } from "./primitives";

interface CatalogItem {
  itemId: number;
  itemKey: string;
  name: string;
  grade: string;
  type: string;
}

export function ItemRuleModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { state, act, preview } = useApp();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CatalogItem[]>([]);
  const [selected, setSelected] = useState<CatalogItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setSelected(state.itemRules.synthesisIgnoreItems.map((item) => ({ ...item })));
    setQuery("");
    setResults([]);
    setError("");
    // Only seed when the dialog is opened; polling must not replace local edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const needle = query.trim();
    if (!needle) {
      setResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      if (preview) {
        const rows = state.warehouse.rows
          .filter(
            (row) =>
              row.name.toLowerCase().includes(needle.toLowerCase()) ||
              String(row.itemId).includes(needle),
          )
          .map((row) => ({
            itemId: row.itemId,
            itemKey: String(row.itemId),
            name: row.name,
            grade: row.grade,
            type: row.type,
          }));
        if (!cancelled) {
          setResults(rows);
          setSearching(false);
        }
        return;
      }
      const response = await act("catalog.search", { query: needle }, { silent: true });
      if (cancelled) return;
      if (response.ok) {
        const items = ((response.data as { items?: CatalogItem[] } | undefined)?.items ?? []);
        setResults(items);
      } else {
        setResults([]);
      }
      setSearching(false);
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // `state.warehouse.rows` is only a preview-mode lookup here. Polling during
    // normal operation must not restart the catalog search on every refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, query, preview, act]);

  const selectedKeys = useMemo(
    () => new Set(selected.map((item) => item.itemKey)),
    [selected],
  );

  const add = (item: CatalogItem) => {
    if (selectedKeys.has(item.itemKey)) return;
    setSelected((current) => [...current, item]);
  };

  const remove = (itemKey: string) => {
    setSelected((current) => current.filter((item) => item.itemKey !== itemKey));
  };

  const save = async () => {
    setSaving(true);
    setError("");
    const result = await act(
      "itemRule.save",
      { key: "synthesisIgnoreItemIds", itemIds: selected.map((item) => item.itemKey) },
      { silent: true, successTitle: "合成忽略清单已保存" },
    );
    setSaving(false);
    if (result.ok) onOpenChange(false);
    else if (!preview) setError(result.error || "保存失败");
  };

  return (
    <Modal.Backdrop isOpen={open} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="modal__dialog sm:max-w-[720px]">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Icon className="bg-amber-300/12 text-amber-100">
              <BookmarkX className="size-5" />
            </Modal.Icon>
            <Modal.Heading className="text-white">合成忽略清单</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <p className="text-xs leading-relaxed text-white/45">
              被忽略的物品不会参与自动合成。支持按中文名称或物品 ID 搜索；保存后立即应用到自动合成规则。
            </p>
            {error && (
              <InlineNotice tone="danger" className="mt-3">
                {error}
              </InlineNotice>
            )}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="flex min-h-[300px] flex-col">
                <p className="mb-2 text-[0.68rem] font-semibold text-white/55">添加物品</p>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-white/28" />
                  <Input
                    aria-label="搜索合成忽略物品"
                    value={query}
                    placeholder="输入中文名称或物品 ID…"
                    className="glass-control !h-10 w-full !pl-9 !text-[0.73rem]"
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </div>
                <div className="thin-scroll mt-2 max-h-[248px] min-h-0 flex-1 overflow-y-auto rounded-[14px] border border-white/6 bg-black/15 p-1.5">
                  {searching ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-[0.68rem] text-white/35">
                      <Spinner size="sm" color="accent" />
                      正在搜索…
                    </div>
                  ) : !query.trim() ? (
                    <div className="flex h-full min-h-[150px] flex-col items-center justify-center text-center">
                      <Search className="mb-2 size-5 text-white/18" />
                      <p className="text-[0.65rem] text-white/28">
                        输入中文物品名或物品 ID 开始搜索
                      </p>
                    </div>
                  ) : results.length === 0 ? (
                    <div className="flex h-full min-h-[150px] items-center justify-center p-4 text-center text-[0.65rem] text-white/28">
                      未找到匹配物品
                    </div>
                  ) : (
                    results.map((item) => {
                      const already = selectedKeys.has(item.itemKey);
                      return (
                        <button
                          key={item.itemKey}
                          type="button"
                          disabled={already}
                          onClick={() => add(item)}
                          className="flex w-full items-center gap-2 rounded-[11px] px-2.5 py-2 text-left transition hover:bg-white/[0.055] disabled:cursor-default disabled:opacity-55"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[0.7rem] font-semibold text-white/75">
                              {item.name}
                            </p>
                            <div className="mt-1 flex items-center gap-2">
                              <span className="font-mono text-[0.57rem] text-white/28">
                                {item.itemId}
                              </span>
                              {item.grade && <GradeBadge grade={item.grade} small />}
                            </div>
                          </div>
                          {already ? (
                            <span className="text-[0.58rem] text-white/25">已添加</span>
                          ) : (
                            <Plus className="size-4 flex-none text-violet-200/55" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex min-h-[300px] flex-col">
                <p className="mb-2 flex items-center justify-between text-[0.68rem] font-semibold text-white/55">
                  已忽略
                  <span className="rounded-full border border-white/7 bg-white/[0.035] px-2 py-0.5 text-[0.59rem] font-medium text-white/35">
                    {selected.length} 项
                  </span>
                </p>
                <div className="thin-scroll max-h-[300px] min-h-0 flex-1 overflow-y-auto rounded-[14px] border border-white/6 bg-black/15 p-1.5">
                  {selected.length === 0 ? (
                    <EmptyState
                      icon={<BookmarkX className="size-5" />}
                      title="尚未忽略物品"
                      description="从左侧搜索结果中添加需要排除的物品。"
                      className="!h-full !min-h-[200px] !border-0 !bg-transparent"
                    />
                  ) : (
                    selected.map((item) => (
                      <div
                        key={item.itemKey}
                        className="flex items-center gap-2 rounded-[11px] px-2 py-2 transition hover:bg-white/[0.045]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[0.7rem] font-semibold text-white/75">
                            {item.name}
                          </p>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="font-mono text-[0.57rem] text-white/28">
                              {item.itemId}
                            </span>
                            {item.grade && <GradeBadge grade={item.grade} small />}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`移除 ${item.name}`}
                          className="grid size-7 place-items-center rounded-lg text-white/25 transition hover:bg-rose-400/10 hover:text-rose-200"
                          onClick={() => remove(item.itemKey)}
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </Modal.Body>
          <Modal.Footer className="flex justify-end gap-2">
            <Button
              variant="tertiary"
              className="hero-ghost"
              onPress={() => onOpenChange(false)}
            >
              取消
            </Button>
            <Button
              className="hero-cta"
              isPending={saving}
              onPress={() => void save()}
            >
              保存忽略清单
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
