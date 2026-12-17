"use client";

import { ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import { TopBar } from "@/components/mobile/screen-bits";
import { Sheet } from "@/components/mobile/sheet";
import { useCompany } from "@/components/mobile/use-company";
import { addCategory, CATEGORY_GROUPS, categoryUsage, removeCategory, renameCategory, type Category, type CategoryGroup, type CategoryResult } from "@/lib/mobile/categories";
import { formatMoney } from "@/lib/mobile/money";
import { updateApp } from "@/lib/mobile/store";

const isIncome = (category: Category) => category.group === "ingresos";

export function CategoriesScreen() {
  const company = useCompany();
  const [adding, setAdding] = useState<CategoryGroup | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const usage = categoryUsage(company.categories, company.transactions);
  const editing = company.categories.find((item) => item.id === editingId) ?? null;

  const apply = (result: CategoryResult) => {
    if (!result.ok) return result.error;
    updateApp({ categories: result.categories, txEdits: result.edits });
    return null;
  };
  const create = (group: CategoryGroup) => {
    const problem = apply(addCategory(company.categories, company.app.txEdits, name, group));
    if (problem) return setError(problem);
    setName("");
    setAdding(null);
  };

  return (
    <div data-testid="categories-screen">
      <TopBar title="Categorías" back="/app" />
      <p className="px-6 text-[14px] leading-snug text-(--m-muted)">Con estas categorías se ordenan tus movimientos y tus reportes. Toca una para cambiarle el nombre o borrarla.</p>

      {CATEGORY_GROUPS.map((group) => {
        const items = company.categories.filter((item) => item.group === group.id);
        return (
          <section key={group.id} className="mt-6" data-testid={`category-group-${group.id}`}>
            <div className="flex items-end justify-between px-6 pb-2">
              <span>
                <span className="block text-[15px] font-semibold">{group.label}</span>
                <span className="block text-[12.5px] text-(--m-muted)">{group.hint}</span>
              </span>
              <span className="num text-[12.5px] text-(--m-muted)">{items.length}</span>
            </div>
            <div className="mx-5 divide-y divide-(--m-border) overflow-hidden rounded-[22px] bg-(--m-surface)">
              {items.map((item) => {
                const used = usage.get(item.id);
                return (
                  <button key={item.id} type="button" onClick={() => setEditingId(item.id)} className="flex h-[54px] w-full items-center gap-3 px-4 text-left active:bg-(--m-sunken)" data-testid="category-row">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px]">{item.name}</span>
                      <span className="num block text-[12px] text-(--m-muted)">
                        {used?.count ? `${used.count} ${used.count === 1 ? "movimiento" : "movimientos"} · ${formatMoney(used.totalCents, company.currency)}` : "Sin movimientos"}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-(--m-faint)" />
                  </button>
                );
              })}
              {adding === group.id ? (
                <form onSubmit={(event) => { event.preventDefault(); create(group.id); }} className="flex items-center gap-2 px-4 py-2.5">
                  <input
                    autoFocus
                    value={name}
                    onChange={(event) => { setName(event.target.value); setError(null); }}
                    placeholder="Nombre de la categoría"
                    aria-label={`Nueva categoría en ${group.label}`}
                    className="h-9 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-(--m-muted)"
                    data-testid="category-new-name"
                  />
                  <button type="button" onClick={() => setAdding(null)} className="h-8 px-2 text-[13.5px] text-(--m-muted)">Cancelar</button>
                  <button type="submit" className="h-8 rounded-full bg-(--m-primary) px-3.5 text-[13.5px] font-medium text-(--m-on-primary)" data-testid="category-new-save">Crear</button>
                </form>
              ) : (
                <button type="button" onClick={() => { setAdding(group.id); setName(""); setError(null); }} className="flex h-12 w-full items-center gap-2 px-4 text-left text-[15px] font-medium text-(--m-primary) active:bg-(--m-sunken)" data-testid={`category-new-${group.id}`}>
                  <Plus className="size-[18px]" strokeWidth={2} /> Nueva categoría
                </button>
              )}
            </div>
            {adding === group.id && error ? <p role="alert" className="mx-6 mt-1.5 text-[13px] text-(--m-error)">{error}</p> : null}
          </section>
        );
      })}
      <p className="mx-6 mt-6 text-[12px] text-(--m-muted)">Los cambios se guardan en este teléfono. Tu contador los verá cuando se conecte la base compartida (fase 2).</p>

      <Sheet open={editing !== null} onClose={() => setEditingId(null)} title="Editar categoría" testId="category-sheet">
        {editing ? (
          <CategoryEditor
            key={editing.id}
            category={editing}
            count={usage.get(editing.id)?.count ?? 0}
            others={company.categories.filter((item) => item.id !== editing.id && isIncome(item) === isIncome(editing))}
            onRename={(next) => apply(renameCategory(company.categories, company.app.txEdits, company.transactions, editing.id, next))}
            onRemove={(moveTo) => apply(removeCategory(company.categories, company.app.txEdits, company.transactions, editing.id, moveTo))}
            onDone={() => setEditingId(null)}
          />
        ) : null}
      </Sheet>
    </div>
  );
}

function CategoryEditor({ category, count, others, onRename, onRemove, onDone }: {
  category: Category;
  count: number;
  others: Category[];
  onRename: (name: string) => string | null;
  onRemove: (moveTo: string | null) => string | null;
  onDone: () => void;
}) {
  const [name, setName] = useState(category.name);
  const [confirm, setConfirm] = useState(false);
  const [moveTo, setMoveTo] = useState(others[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const run = (problem: string | null) => (problem ? setError(problem) : onDone());
  return (
    <div className="pb-2">
      <form onSubmit={(event) => { event.preventDefault(); run(name.trim() === category.name ? null : onRename(name)); }}>
        <label className="mt-2 block text-[13px] font-medium text-(--m-muted)" htmlFor="category-name">Nombre</label>
        <input
          id="category-name"
          value={name}
          onChange={(event) => { setName(event.target.value); setError(null); }}
          className="mt-1.5 h-12 w-full rounded-xl bg-(--m-sunken) px-3.5 text-[16px] outline-none"
          data-testid="category-rename"
        />
        <p className="mt-1.5 text-[12.5px] text-(--m-muted)">{count ? `Sus ${count} movimientos se quedan en esta categoría con el nombre nuevo.` : "Todavía no tiene movimientos."}</p>
        <button type="submit" className="mt-4 h-12 w-full rounded-full bg-(--m-primary) text-[15.5px] font-medium text-(--m-on-primary)" data-testid="category-rename-save">Guardar</button>
      </form>

      {confirm ? (
        <div className="mt-5 rounded-2xl bg-(--m-error-soft) p-4" data-testid="category-remove-confirm">
          {count ? (
            <>
              <label className="block text-[14px]" htmlFor="category-move">Sus {count} movimientos pasan a:</label>
              <select id="category-move" value={moveTo} onChange={(event) => setMoveTo(event.target.value)} className="mt-2 h-11 w-full rounded-xl bg-(--m-surface) px-3 text-[16px]" data-testid="category-move-to">
                {others.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </>
          ) : (
            <p className="text-[14px]">¿Borrar «{category.name}»?</p>
          )}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setConfirm(false)} className="h-11 flex-1 rounded-full bg-(--m-surface) text-[15px]">Cancelar</button>
            <button type="button" onClick={() => run(onRemove(count ? moveTo : null))} className="h-11 flex-1 rounded-full bg-(--m-error) text-[15px] font-medium text-white" data-testid="category-remove-yes">Borrar</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirm(true)} className="mt-3 h-12 w-full rounded-full text-[15.5px] font-medium text-(--m-error)" data-testid="category-remove">Borrar categoría</button>
      )}
      {error ? <p role="alert" className="mt-2 text-[13px] text-(--m-error)">{error}</p> : null}
    </div>
  );
}
