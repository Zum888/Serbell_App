"use client";

import { Check, ChevronDown, ChevronRight, Search, Tag } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { pathOf, type CategoryNode } from "@/lib/category-path";

const MAX_DEPTH = 3;

function opens(node: CategoryNode, depth: number) {
  return depth === 0 || ((node.children?.length ?? 0) > 0 && depth + 1 < MAX_DEPTH);
}

function flatten(nodes: CategoryNode[], trail: CategoryNode[] = []): { node: CategoryNode; path: CategoryNode[] }[] {
  return nodes.flatMap((node) => {
    const chain = [...trail, node];
    const self = trail.length > 0 && !opens(node, trail.length) ? [{ node, path: chain }] : [];
    return [...self, ...flatten(node.children ?? [], chain)];
  });
}

/**
 * Category picker for the movement panel. The trigger expands in place and
 * shows Finder-style columns; each level slides in from the right and the two
 * deepest levels stay visible, so it fits a narrow side panel.
 */
export function CategoryField({
  tree,
  value,
  onChange,
  disabled = false,
  name,
  testId,
  children,
}: {
  tree: CategoryNode[];
  value: string;
  onChange?: (id: string) => void;
  disabled?: boolean;
  name?: string;
  testId?: string;
  /** Shown only once the user changes the category, e.g. the save button. */
  children?: React.ReactNode;
}) {
  const [selected, setSelected] = useState(value);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [trail, setTrail] = useState<string[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  const path = pathOf(tree, selected);
  const columns = useMemo(() => {
    const result: { parent: CategoryNode | null; nodes: CategoryNode[] }[] = [{ parent: null, nodes: tree }];
    let level = tree;
    for (const [depth, id] of trail.entries()) {
      const node = level.find((item) => item.id === id);
      if (!node || !opens(node, depth)) break;
      result.push({ parent: node, nodes: node.children ?? [] });
      level = node.children ?? [];
    }
    return result;
  }, [tree, trail]);
  const matches = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("es");
    if (!needle) return [];
    return flatten(tree)
      .filter((item) => item.path.map((node) => node.name).join(" ").toLocaleLowerCase("es").includes(needle))
      .slice(0, 8);
  }, [tree, query]);

  useEffect(() => {
    if (!open) return;
    search.current?.focus({ preventScroll: true });
    function onDown(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    if (disabled) return;
    if (!open) {
      const ids = path.map((node) => node.id);
      setTrail(ids.length > 1 ? ids.slice(0, -1) : tree[0] ? [tree[0].id] : []);
      setQuery("");
    }
    setOpen((current) => !current);
  }

  function pick(id: string) {
    setSelected(id);
    onChange?.(id);
    window.setTimeout(() => setOpen(false), 140);
  }

  function choose(node: CategoryNode, depth: number) {
    setTrail([...trail.slice(0, depth), node.id]);
    if (!opens(node, depth)) pick(node.id);
  }

  const shift = Math.max(0, columns.length - 2) * 50;

  return (
    <div ref={root} data-testid={testId}>
      {name ? <input type="hidden" name={name} value={selected} /> : null}
      <button
        type="button"
        disabled={disabled}
        onClick={toggle}
        aria-expanded={open}
        data-testid={testId ? `${testId}-trigger` : undefined}
        className={`flex h-11 w-full items-center gap-2.5 rounded-xl border bg-white px-3 text-left text-sm transition disabled:opacity-60 ${
          open ? "border-(--w-brand)/50 ring-4 ring-(--w-brand)/10" : "border-border hover:border-slate-300"
        }`}
      >
        <Tag className="size-4 shrink-0 text-slate-400" />
        <span className="shrink-0 text-xs font-medium text-slate-500">Categoría</span>
        <span className="h-4 w-px shrink-0 bg-slate-200" />
        {path.length > 1 ? (
          <span className="flex min-w-0 flex-1 items-center gap-1 truncate">
            {path.map((node, index) => (
              <span key={node.id} className="flex min-w-0 items-center gap-1">
                {index > 0 ? <ChevronRight className="size-3 shrink-0 text-slate-300" /> : null}
                <span className={`truncate ${index === path.length - 1 ? "font-medium text-slate-900" : "text-slate-500"}`}>{node.name}</span>
              </span>
            ))}
          </span>
        ) : (
          <span className="flex-1 truncate text-slate-400">Elegir</span>
        )}
        <ChevronDown className={`size-4 shrink-0 text-slate-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="min-h-0 overflow-hidden">
          <div className="mt-2 overflow-hidden rounded-xl border border-border bg-white shadow-lg shadow-slate-900/5">
            <div className="relative border-b border-border">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={search}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                tabIndex={open ? 0 : -1}
                placeholder="Buscar categoría"
                aria-label="Buscar categoría"
                className="h-10 w-full bg-transparent pr-3 pl-8 text-sm outline-none placeholder:text-slate-400"
              />
            </div>
            {query.trim() ? (
              <ul className="max-h-60 overflow-y-auto p-1.5">
                {matches.length === 0 ? <li className="px-3 py-6 text-center text-xs text-slate-400">Sin resultados</li> : null}
                {matches.map((item) => (
                  <li key={item.node.id}>
                    <button
                      type="button"
                      onClick={() => pick(item.node.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px] text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      <span className="truncate">
                        <span className="text-slate-400">{item.path.slice(0, -1).map((node) => node.name).join(" › ")} › </span>
                        {item.node.name}
                      </span>
                      {item.node.id === selected ? <Check className="size-3.5 shrink-0 text-(--w-brand)" /> : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="h-60 overflow-hidden">
                <div className="flex h-full transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]" style={{ transform: `translateX(-${shift}%)` }}>
                  {columns.map((column, depth) => (
                    <div key={`${column.parent?.id ?? "root"}-${depth}`} className="flex h-full w-1/2 shrink-0 flex-col border-r border-border last:border-r-0">
                      <p className="px-3 pt-2.5 pb-1 text-[10px] font-semibold tracking-[0.12em] text-slate-400 uppercase">{column.parent?.name ?? "Categorías"}</p>
                      <ul className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-1.5">
                        {column.nodes.length === 0 ? <li className="px-3 py-2 text-xs text-slate-400">Sin subcategorías</li> : null}
                        {column.nodes.map((node) => {
                          const expands = opens(node, depth);
                          const onPath = trail[depth] === node.id && expands;
                          const chosen = node.id === selected && !expands;
                          return (
                            <li key={node.id}>
                              <button
                                type="button"
                                tabIndex={open ? 0 : -1}
                                data-testid={`category-option-${node.id}`}
                                onClick={() => choose(node, depth)}
                                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px] transition-colors ${
                                  chosen
                                    ? "bg-(--w-brand) font-medium text-(--w-on-brand)"
                                    : onPath
                                      ? "bg-slate-100 font-medium text-slate-900"
                                      : "text-slate-700 hover:bg-slate-50"
                                }`}
                              >
                                <span className="truncate">{node.name}</span>
                                {expands ? (
                                  <ChevronRight className={`size-3.5 shrink-0 ${onPath ? "text-slate-500" : "text-slate-300"}`} />
                                ) : chosen ? (
                                  <Check className="size-3.5 shrink-0" />
                                ) : null}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {children && selected !== value ? <div className="w-fade-in mt-2 space-y-2">{children}</div> : null}
    </div>
  );
}
