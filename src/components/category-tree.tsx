"use client";

import { ChevronRight, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { isCostCategory, isIncomeCategory } from "@/lib/category-kind";
import { formatUsd } from "@/lib/money";

type Node = { id: string; name: string; children: Node[] };

export function CategoryTree({
  companyId,
  tree,
  amounts,
}: {
  companyId: string;
  tree: Node[];
  amounts: Record<string, number>;
}) {
  const router = useRouter();
  const [nodes, setNodes] = useState(tree);
  const [adding, setAdding] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(() => new Set(tree.filter((node) => isIncomeCategory(node.name)).map((node) => node.id)));

  async function rename(id: string, name: string, previous: string) {
    const next = name.trim();
    if (next.length < 2 || next === previous) return;
    setError(null);
    const response = await fetch(`/api/categories/${id}`, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ name: next }),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error || "No se pudo guardar el nombre.");
      return;
    }
    setNodes((current) => renameNode(current, id, next));
  }

  async function addChild(parentId: string) {
    const name = draft.trim();
    if (name.length < 2) return;
    setError(null);
    const response = await fetch("/api/categories", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ companyId, parentId, name }),
    });
    const body = (await response.json().catch(() => ({}))) as { error?: string; id?: string; name?: string };
    if (!response.ok || !body.id) {
      setError(body.error || "No se pudo agregar.");
      return;
    }
    setNodes((current) => addNode(current, parentId, { id: body.id!, name: body.name ?? name, children: [] }));
    setAdding(null);
    setDraft("");
    router.refresh();
  }

  async function move(id: string, parentId: string) {
    setError(null);
    const previous = nodes;
    setNodes((current) => moveNode(current, id, parentId) ?? current);
    const response = await fetch(`/api/categories/${id}`, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ parentId }),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setNodes(previous);
      setError(body.error || "No se pudo mover.");
      return;
    }
    router.refresh();
  }

  function toggle(id: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function card(parent: Node) {
    const expanded = open.has(parent.id) || adding === parent.id;
    return (
      <article
        key={parent.id}
        data-testid={`category-${parent.id}`}
        className={`border-b border-border last:border-b-0 ${over === parent.id ? "bg-(--w-sunken)" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(parent.id);
        }}
        onDragLeave={() => setOver((current) => (current === parent.id ? null : current))}
        onDrop={(event) => {
          event.preventDefault();
          setOver(null);
          const id = event.dataTransfer.getData("text/plain");
          if (id) void move(id, parent.id);
        }}
      >
        <header className="flex items-center gap-1.5 px-3 py-1.5">
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={`${expanded ? "Ocultar" : "Ver"} subcategorías de ${parent.name}`}
            onClick={() => toggle(parent.id)}
            className="grid size-7 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-(--w-sunken)"
          >
            <ChevronRight className={`size-4 transition-transform ${expanded ? "rotate-90" : ""}`} />
          </button>
          <NameField label={parent.name} onSave={(value) => void rename(parent.id, value, parent.name)} />
          <span className="shrink-0 text-[11px] text-slate-400">{parent.children.length || ""}</span>
          <button
            type="button"
            aria-label={`Agregar subcategoría en ${parent.name}`}
            onClick={() => {
              setAdding(parent.id);
              setDraft("");
            }}
            className="grid size-7 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-(--w-sunken)"
          >
            <Plus className="size-4" />
          </button>
          <span className="w-24 shrink-0 text-right text-sm font-medium tabular-nums text-slate-700">{formatUsd(amounts[parent.id] ?? 0)}</span>
        </header>
        {expanded ? (
          <div className="pb-2 pl-10">
            {adding === parent.id ? (
              <AddRow value={draft} onChange={setDraft} onSave={() => void addChild(parent.id)} placeholder="Nueva subcategoría" />
            ) : null}
            {parent.children.length === 0 ? <p className="px-3 py-1 text-xs text-slate-400">Sin subcategorías todavía.</p> : null}
            <ul>
              {parent.children.map((child) => (
                <li
                  key={child.id}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", child.id);
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  className="rounded-lg px-3 hover:bg-(--w-sunken)"
                  title="Arrastra esta subcategoría a otra categoría"
                >
                  <div className="flex items-center gap-1.5">
                    <NameField label={child.name} onSave={(value) => void rename(child.id, value, child.name)} subtle />
                    <button
                      type="button"
                      aria-label={`Agregar detalle en ${child.name}`}
                      onClick={() => {
                        setAdding(child.id);
                        setDraft("");
                      }}
                      className="grid size-6 shrink-0 place-items-center rounded-full text-slate-300 hover:text-slate-500"
                    >
                      <Plus className="size-3.5" />
                    </button>
                    <span className="w-24 shrink-0 text-right text-xs tabular-nums text-slate-500">{formatUsd(amounts[child.id] ?? 0)}</span>
                  </div>
                  {adding === child.id ? (
                    <AddRow value={draft} onChange={setDraft} onSave={() => void addChild(child.id)} placeholder="Nuevo detalle" />
                  ) : null}
                  {child.children.length > 0 ? (
                    <ul className="pb-1 pl-4">
                      {child.children.map((detail) => (
                        <li key={detail.id} className="flex items-center gap-1.5">
                          <span className="text-slate-300">·</span>
                          <NameField label={detail.name} onSave={(value) => void rename(detail.id, value, detail.name)} subtle />
                          <span className="w-24 shrink-0 text-right text-xs tabular-nums text-slate-400">{formatUsd(amounts[detail.id] ?? 0)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </article>
    );
  }

  const income = nodes.filter((node) => isIncomeCategory(node.name));
  const costs = nodes.filter((node) => !isIncomeCategory(node.name) && isCostCategory(node.name));
  const expenses = nodes.filter((node) => !isIncomeCategory(node.name) && !isCostCategory(node.name));
  const total = (list: Node[]) => list.reduce((sum, node) => sum + (amounts[node.id] ?? 0), 0);

  return (
    <div className="space-y-3">
      {error ? <p className="text-sm text-rose-700" data-testid="server-error">{error}</p> : null}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Column title="Ingresos" tone="income" total={total(income)} count={income.length} testId="categories-income">
          {income.length ? income.map(card) : <p className="px-4 py-3 text-xs text-slate-400">Sin categorías de ingresos.</p>}
        </Column>
        <Column title="Gastos" tone="expense" total={total(costs) + total(expenses)} count={costs.length + expenses.length} testId="categories-expense">
          {costs.length ? (
            <>
              <GroupLabel label="Costo de ventas" total={total(costs)} />
              {costs.map(card)}
              <GroupLabel label="Gastos de operación" total={total(expenses)} />
            </>
          ) : null}
          {expenses.map(card)}
        </Column>
      </div>
    </div>
  );
}

function Column({
  title,
  tone,
  total,
  count,
  testId,
  children,
}: {
  title: string;
  tone: "income" | "expense";
  total: number;
  count: number;
  testId: string;
  children: ReactNode;
}) {
  return (
    <section data-testid={testId} className="overflow-hidden rounded-2xl border border-border bg-white">
      <header className="flex items-baseline justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className={`size-2 self-center rounded-full ${tone === "income" ? "bg-emerald-500" : "bg-rose-500"}`} />
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          <span className="text-xs text-slate-400">{count} {count === 1 ? "categoría" : "categorías"}</span>
        </div>
        <span className="text-base font-semibold tabular-nums">{formatUsd(total)}</span>
      </header>
      {children}
    </section>
  );
}

function GroupLabel({ label, total }: { label: string; total: number }) {
  return (
    <div className="flex items-center justify-between border-b border-border bg-(--w-sunken) px-4 py-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-500">
      <span>{label}</span>
      <span className="tabular-nums">{formatUsd(total)}</span>
    </div>
  );
}

function NameField({ label, onSave, subtle }: { label: string; onSave: (value: string) => void; subtle?: boolean }) {
  const [value, setValue] = useState(label);
  return (
    <input
      value={value}
      aria-label={`Nombre de ${label}`}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          onSave(value);
          event.currentTarget.blur();
        }
      }}
      className={`h-8 min-w-0 flex-1 bg-transparent outline-none ${subtle ? "text-[13px] text-slate-600" : "text-sm font-medium"}`}
    />
  );
}

function AddRow({
  value,
  onChange,
  onSave,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  onSave: () => void;
  placeholder: string;
}) {
  return (
    <form
      className="flex items-center gap-2 px-4 py-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <input
        autoFocus
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-8 min-w-0 flex-1 rounded-lg border border-(--w-line) px-2 text-sm"
      />
      <button type="submit" className="text-sm font-medium text-stone-800">
        Agregar
      </button>
    </form>
  );
}

function renameNode(nodes: Node[], id: string, name: string): Node[] {
  return nodes.map((node) =>
    node.id === id ? { ...node, name } : { ...node, children: renameNode(node.children, id, name) },
  );
}

function addNode(nodes: Node[], parentId: string, child: Node): Node[] {
  return nodes.map((node) =>
    node.id === parentId ? { ...node, children: [...node.children, child] } : { ...node, children: addNode(node.children, parentId, child) },
  );
}

function moveNode(nodes: Node[], id: string, parentId: string): Node[] | null {
  let moved: Node | null = null;
  const stripped = nodes.map((parent) => ({
    ...parent,
    children: parent.children.filter((child) => {
      if (child.id === id) {
        moved = child;
        return false;
      }
      return true;
    }),
  }));
  if (!moved) return null;
  return stripped.map((parent) => (parent.id === parentId ? { ...parent, children: [...parent.children, moved!] } : parent));
}
