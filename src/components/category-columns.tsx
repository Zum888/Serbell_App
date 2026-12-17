"use client";

import { Check, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { pathOf, type CategoryNode } from "@/lib/category-path";

const MAX_DEPTH = 3;

/**
 * Finder-style column browser. Picking a node with children opens them in a
 * new column to the right; picking a node without children selects it. Top
 * level nodes only open, because a movement needs at least a subcategory.
 */
export function CategoryColumns({
  tree,
  value,
  onChange,
  disabled = false,
  name,
  testId,
}: {
  tree: CategoryNode[];
  value: string;
  onChange?: (id: string) => void;
  disabled?: boolean;
  name?: string;
  testId?: string;
}) {
  const [selected, setSelected] = useState(value);
  const [trail, setTrail] = useState<string[]>(() => {
    const path = pathOf(tree, value).map((node) => node.id);
    return path.length > 1 ? path.slice(0, -1) : tree[0] ? [tree[0].id] : [];
  });
  const scroller = useRef<HTMLDivElement>(null);

  const columns = useMemo(() => {
    const result: { parent: CategoryNode | null; nodes: CategoryNode[] }[] = [{ parent: null, nodes: tree }];
    let level = tree;
    for (const [depth, id] of trail.entries()) {
      const node = level.find((item) => item.id === id);
      if (!node) break;
      const children = node.children ?? [];
      if (depth > 0 && children.length === 0) break;
      if (depth + 1 >= MAX_DEPTH) break;
      result.push({ parent: node, nodes: children });
      level = children;
    }
    return result;
  }, [tree, trail]);

  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTo({ left: element.scrollWidth, behavior: "smooth" });
  }, [columns.length]);

  const path = pathOf(tree, selected);
  const onPath = new Set(trail);

  function choose(node: CategoryNode, depth: number) {
    if (disabled) return;
    const nextTrail = [...trail.slice(0, depth), node.id];
    const opens = depth === 0 || ((node.children?.length ?? 0) > 0 && depth + 1 < MAX_DEPTH);
    setTrail(nextTrail);
    if (opens) return;
    setSelected(node.id);
    onChange?.(node.id);
  }

  function onKey(event: React.KeyboardEvent<HTMLButtonElement>, node: CategoryNode, depth: number, index: number) {
    const column = columns[depth]?.nodes ?? [];
    const focus = (d: number, i: number) => {
      scroller.current?.querySelector<HTMLButtonElement>(`[data-col="${d}"][data-row="${i}"]`)?.focus();
    };
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focus(depth, Math.min(column.length - 1, index + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focus(depth, Math.max(0, index - 1));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      choose(node, depth);
      requestAnimationFrame(() => focus(depth + 1, 0));
    } else if (event.key === "ArrowLeft" && depth > 0) {
      event.preventDefault();
      const parentIndex = (columns[depth - 1]?.nodes ?? []).findIndex((item) => item.id === trail[depth - 1]);
      focus(depth - 1, Math.max(0, parentIndex));
    }
  }

  return (
    <div data-testid={testId} className={disabled ? "opacity-60" : undefined}>
      {name ? <input type="hidden" name={name} value={selected} /> : null}
      <div className="mb-2 flex min-h-5 flex-wrap items-center gap-1 text-xs">
        {path.length > 1 ? (
          path.map((node, index) => (
            <span key={node.id} className="flex items-center gap-1">
              {index > 0 ? <ChevronRight className="size-3 text-slate-300" /> : null}
              <span className={index === path.length - 1 ? "font-medium text-slate-900" : "text-slate-500"}>{node.name}</span>
            </span>
          ))
        ) : (
          <span className="text-slate-400">Elige una categoría y después su subcategoría</span>
        )}
      </div>
      <div
        ref={scroller}
        role="tree"
        aria-label="Categorías"
        className="flex h-52 snap-x overflow-x-auto rounded-xl border border-border bg-white [scrollbar-width:thin]"
      >
        {columns.map((column, depth) => (
          <div
            key={`${column.parent?.id ?? "root"}-${depth}`}
            role="group"
            aria-label={column.parent?.name ?? "Categorías"}
            className="w-fade-in min-w-[152px] flex-1 snap-start overflow-y-auto border-r border-border p-1 last:border-r-0"
          >
            {column.nodes.length === 0 ? <p className="px-2.5 py-2 text-xs text-slate-400">Sin subcategorías</p> : null}
            {column.nodes.map((node, index) => {
              const opens = depth === 0 || ((node.children?.length ?? 0) > 0 && depth + 1 < MAX_DEPTH);
              const isLeaf = node.id === selected && !opens;
              const open = onPath.has(node.id) && opens && trail[depth] === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  role="treeitem"
                  aria-selected={isLeaf}
                  aria-expanded={opens ? open : undefined}
                  data-col={depth}
                  data-row={index}
                  data-testid={`category-col-${node.id}`}
                  disabled={disabled}
                  onClick={() => choose(node, depth)}
                  onKeyDown={(event) => onKey(event, node, depth, index)}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-(--w-brand)/40 ${
                    isLeaf
                      ? "bg-(--w-brand) text-(--w-on-brand)"
                      : open
                        ? "bg-slate-100 text-slate-900"
                        : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="truncate">{node.name}</span>
                  {opens ? (
                    <ChevronRight className={`size-3.5 shrink-0 text-slate-400`} />
                  ) : isLeaf ? (
                    <Check className="size-3.5 shrink-0" />
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
