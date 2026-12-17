"use client";

import { Briefcase, Building2, Check, Factory, HardHat, LayoutTemplate, Stethoscope, Store, Truck, UtensilsCrossed, X } from "lucide-react";
import { useEffect, useState } from "react";
import { CATEGORY_TEMPLATES, missingCount, sameName, type TemplateNode } from "@/lib/category-templates";

type Existing = { name: string; children?: Existing[] };

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  construccion: HardHat,
  transporte: Truck,
  restaurantes: UtensilsCrossed,
  comercio: Store,
  servicios: Briefcase,
  salud: Stethoscope,
  "bienes-raices": Building2,
  manufactura: Factory,
};

export function CategoryTemplates({ companyId, tree }: { companyId: string; tree: Existing[] }) {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(CATEGORY_TEMPLATES[0]?.id ?? "");
  const selected = CATEGORY_TEMPLATES.find((template) => template.id === selectedId) ?? CATEGORY_TEMPLATES[0];
  const adds = selected ? missingCount(tree, selected.categories) : 0;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <section data-testid="templates-strip" className="rounded-2xl border border-border bg-white px-5 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <LayoutTemplate className="size-4 text-(--w-accent)" /> Plantillas por giro
          </h2>
          <p className="text-xs text-slate-500">Elige tu tipo de empresa y agrega su catálogo. No borra tus categorías.</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
          {CATEGORY_TEMPLATES.map((template) => {
            const Icon = ICONS[template.id] ?? LayoutTemplate;
            const missing = missingCount(tree, template.categories);
            return (
              <button
                key={template.id}
                type="button"
                data-testid={`open-template-${template.id}`}
                onClick={() => {
                  setSelectedId(template.id);
                  setOpen(true);
                }}
                className="group flex flex-col items-start gap-2 rounded-xl border border-border px-3 py-2.5 text-left transition hover:-translate-y-0.5 hover:border-(--w-brand)/40 hover:shadow-sm"
              >
                <span className="grid size-8 place-items-center rounded-lg bg-(--w-accent-tint) text-(--w-accent) transition group-hover:bg-(--w-brand) group-hover:text-(--w-on-brand)">
                  <Icon className="size-4" />
                </span>
                <span className="text-xs leading-tight font-medium text-slate-800">{template.name}</span>
                <span className="text-[11px] text-slate-400">{missing === 0 ? "Ya aplicada" : `${missing} categorías`}</span>
              </button>
            );
          })}
        </div>
      </section>
      {open && selected ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4 backdrop-blur-[2px]" onMouseDown={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Plantillas de categorías por giro"
            data-testid="templates-dialog"
            onMouseDown={(event) => event.stopPropagation()}
            className="w-fade-in flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl shadow-black/20"
          >
            <header className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
              <div>
                <h2 className="text-base font-semibold">Plantillas por giro</h2>
                <p className="mt-0.5 text-sm text-slate-500">Catálogos listos para tu tipo de empresa. Se suman a tus categorías; no borran nada.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar" className="rounded-md p-1 text-slate-500 hover:bg-slate-100">
                <X className="size-4" />
              </button>
            </header>
            <div className="grid min-h-0 flex-1 md:grid-cols-[260px_minmax(0,1fr)]">
              <ul className="space-y-0.5 overflow-y-auto border-b border-border p-2 md:border-r md:border-b-0">
                {CATEGORY_TEMPLATES.map((template) => {
                  const Icon = ICONS[template.id] ?? LayoutTemplate;
                  const active = template.id === selected.id;
                  return (
                    <li key={template.id}>
                      <button
                        type="button"
                        data-testid={`template-${template.id}`}
                        onClick={() => setSelectedId(template.id)}
                        className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${active ? "bg-(--w-accent-tint)" : "hover:bg-slate-50"}`}
                      >
                        <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${active ? "bg-(--w-brand) text-(--w-on-brand)" : "bg-slate-100 text-slate-500"}`}>
                          <Icon className="size-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-slate-900">{template.name}</span>
                          <span className="block text-xs text-slate-500">{template.description}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="min-h-0 overflow-y-auto px-6 py-5">
                <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                  {selected.categories.map((category) => (
                    <TemplateGroup key={category.name} node={category} existing={tree} />
                  ))}
                </div>
              </div>
            </div>
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-slate-50 px-6 py-3.5">
              <p className="text-sm text-slate-600" data-testid="template-summary">
                {adds === 0 ? "Ya tienes todas las categorías de esta plantilla." : `Se agregan ${adds} ${adds === 1 ? "categoría nueva" : "categorías nuevas"}. Las tuyas se quedan igual.`}
              </p>
              <form action="/api/categories/template" method="post">
                <input type="hidden" name="companyId" value={companyId} />
                <input type="hidden" name="templateId" value={selected.id} />
                <button
                  type="submit"
                  data-testid="apply-template"
                  disabled={adds === 0}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-(--w-brand) px-4 text-sm font-semibold text-(--w-on-brand) transition hover:opacity-90 disabled:opacity-40"
                >
                  <Check className="size-4" /> Usar plantilla
                </button>
              </form>
            </footer>
          </div>
        </div>
      ) : null}
    </>
  );
}

function TemplateGroup({ node, existing }: { node: TemplateNode; existing: Existing[] }) {
  const match = existing.find((item) => sameName(item.name, node.name));
  return (
    <section>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        {node.name}
        {match ? <span className="text-[11px] font-normal text-slate-400">ya existe</span> : <NewBadge />}
      </h3>
      <ul className="mt-2 space-y-1.5 border-l border-border pl-3">
        {(node.children ?? []).map((child) => {
          const childMatch = match?.children?.find((item) => sameName(item.name, child.name));
          return (
            <li key={child.name} className="text-sm">
              <span className="flex items-center gap-2 text-slate-700">
                {child.name}
                {match && !childMatch ? <NewBadge /> : null}
              </span>
              {child.children?.length ? (
                <span className="mt-0.5 block text-xs text-slate-400">{child.children.map((item) => item.name).join(" · ")}</span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function NewBadge() {
  return <span className="rounded-full bg-emerald-50 px-1.5 py-px text-[10px] font-medium text-emerald-700">Nueva</span>;
}
