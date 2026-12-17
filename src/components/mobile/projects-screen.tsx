"use client";

import { ChevronRight, FolderKanban, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { MovementSheet } from "@/components/mobile/movement-sheet";
import { Card, SectionLabel, TextTabs, TopBar } from "@/components/mobile/screen-bits";
import { Sheet } from "@/components/mobile/sheet";
import { useCompany, type ActiveCompany } from "@/components/mobile/use-company";
import { formatShortDay } from "@/lib/mobile/dates";
import type { Project } from "@/lib/mobile/demo";
import { INVOICE_STATUS_LABEL, invoiceStatus, openCents, projectProfit } from "@/lib/mobile/finance";
import { knownCustomers } from "@/lib/mobile/invoicing";
import { formatBps, formatMoney } from "@/lib/mobile/money";
import { addProject, draftOf, projectMovements, setProjectStatus, updateProject, type ProjectDraft } from "@/lib/mobile/projects";
import { updateApp } from "@/lib/mobile/store";
import { cn } from "@/lib/utils";

type Filter = "active" | "closed";

export function ProjectsScreen() {
  const company = useCompany();
  const [filter, setFilter] = useState<Filter>("active");
  const [creating, setCreating] = useState(false);
  const money = (cents: number) => formatMoney(cents, company.currency);
  const active = company.projects.filter((project) => project.status === "active");
  const closed = company.projects.filter((project) => project.status === "closed");
  const rows = filter === "active" ? active : closed;
  const budgetCents = active.reduce((sum, project) => sum + project.budgetCents, 0);
  const spentCents = active.reduce((sum, project) => sum + project.directCostCents, 0);
  return (
    <div data-testid="vista-proyectos">
      <TopBar title="Proyectos">
        <button type="button" onClick={() => setCreating(true)} aria-label="Nuevo proyecto" className="glass press grid size-11 shrink-0 place-items-center rounded-full text-(--m-primary)" data-testid="projects-new">
          <Plus className="size-5" strokeWidth={2} />
        </button>
      </TopBar>
      <p className="num mx-6 -mt-1 mb-3 text-[13px] text-(--m-muted)" data-testid="projects-summary">
        {active.length === 1 ? "1 activo" : `${active.length} activos`} · gastado {money(spentCents)} de {money(budgetCents)} presupuestados
      </p>
      <TextTabs
        items={[
          { id: "active", label: "Activos", count: active.length },
          { id: "closed", label: "Cerrados", count: closed.length },
        ]}
        value={filter}
        onChange={setFilter}
        label="Estado"
        testIdPrefix="projects-filter"
      />
      {rows.length ? (
        <ul className="mt-4 space-y-3">
          {rows.map((project) => (
            <li key={project.id}>
              <ProjectCard project={project} company={company} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mx-5 mt-4 rounded-[22px] bg-(--m-surface) px-5 py-8 text-center" data-testid="projects-empty">
          <FolderKanban className="mx-auto size-7 text-(--m-faint)" strokeWidth={1.5} />
          <p className="mt-2 text-[15px] font-medium">{filter === "active" ? "No tienes proyectos activos" : "Aún no cierras ningún proyecto"}</p>
          <p className="mt-1 text-[13px] text-(--m-muted)">{filter === "active" ? "Crea uno para seguir su presupuesto y su utilidad." : "Cuando termines una obra, ciérrala desde su detalle."}</p>
          {filter === "active" ? (
            <button type="button" onClick={() => setCreating(true)} className="mt-4 h-10 rounded-full bg-(--m-primary) px-5 text-[14px] font-medium text-(--m-on-primary)">Nuevo proyecto</button>
          ) : null}
        </div>
      )}
      <Sheet open={creating} onClose={() => setCreating(false)} title="Nuevo proyecto" testId="project-sheet">
        {creating ? <ProjectEditor company={company} project={null} onDone={() => setCreating(false)} /> : null}
      </Sheet>
    </div>
  );
}

function ProjectCard({ project, company }: { project: Project; company: ActiveCompany }) {
  const money = (cents: number) => formatMoney(cents, company.currency);
  const profit = projectProfit(project, company.invoices);
  return (
    <Link href={`/app/proyectos/${project.id}`} className="press mx-5 block rounded-[22px] bg-(--m-surface) px-5 py-4 shadow-(--m-shadow)" data-testid="project-card">
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block truncate text-[17px] font-semibold">{project.name}</span>
          <span className="block truncate text-[13px] text-(--m-muted)">{project.customer}</span>
        </span>
        <ChevronRight className="mt-1 size-4 shrink-0 text-(--m-faint)" />
      </span>
      <span className="mt-3 flex items-baseline justify-between gap-3">
        <span className="text-[12.5px] text-(--m-muted)">Utilidad directa</span>
        <span className={cn("num text-[18px] font-semibold", profit.directProfitCents < 0 && "text-(--m-error)")}>
          {money(profit.directProfitCents)}
          {profit.marginBps !== null ? <span className="ml-1.5 text-[12.5px] font-medium text-(--m-muted)">{formatBps(profit.marginBps)}</span> : null}
        </span>
      </span>
      <BudgetBar spent={project.directCostCents} budget={project.budgetCents} money={money} />
    </Link>
  );
}

function BudgetBar({ spent, budget, money }: { spent: number; budget: number; money: (cents: number) => string }) {
  const over = spent > budget;
  const used = budget ? Math.min(100, Math.round((spent * 100) / budget)) : 0;
  return (
    <span className="mt-3 block">
      <span className="block h-2 overflow-hidden rounded-full bg-(--m-sunken)">
        <span className={cn("block h-full rounded-full", over ? "bg-(--m-warning)" : "bg-(--m-primary)")} style={{ width: `${used}%` }} />
      </span>
      <span className="num mt-1.5 flex justify-between gap-3 text-[12px]">
        <span className="text-(--m-muted)">Gastado {money(spent)} de {money(budget)}</span>
        <span className={cn("font-medium", over ? "text-(--m-warning)" : "text-(--m-muted)")}>{over ? `${money(spent - budget)} arriba` : `Quedan ${money(budget - spent)}`}</span>
      </span>
    </span>
  );
}

export function ProjectDetail({ id }: { id: string }) {
  const company = useCompany();
  const [editing, setEditing] = useState(false);
  const [openTx, setOpenTx] = useState<string | null>(null);
  const project = company.projects.find((item) => item.id === id);
  if (!project) {
    return (
      <div>
        <TopBar title="Proyecto" back="/app/proyectos" />
        <p className="mx-6 mt-6 text-[15px] text-(--m-muted)" data-testid="project-missing">Este proyecto ya no existe.</p>
      </div>
    );
  }
  const money = (cents: number) => formatMoney(cents, company.currency);
  const profit = projectProfit(project, company.invoices);
  const movements = projectMovements(project.id, company.transactions);
  const assignedCents = project.directCostCents - project.openingCostCents;
  const docIds = new Set(company.documents.map((doc) => doc.id));
  const pendingCents = profit.invoices.reduce((sum, invoice) => sum + openCents(invoice), 0);
  const toggle = () => updateApp({ projects: setProjectStatus(company.projects, project.id, project.status === "active" ? "closed" : "active") });
  return (
    <div data-testid="vista-proyecto">
      <TopBar title={project.name} back="/app/proyectos">
        <button type="button" onClick={() => setEditing(true)} aria-label="Editar proyecto" className="glass press grid size-11 shrink-0 place-items-center rounded-full text-(--m-primary)" data-testid="project-edit">
          <Pencil className="size-[18px]" strokeWidth={1.9} />
        </button>
      </TopBar>
      <p className="mx-6 -mt-1 flex items-center gap-2 text-[13.5px] text-(--m-muted)">
        {project.customer}
        <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-medium", project.status === "active" ? "bg-(--m-positive-soft) text-(--m-positive)" : "bg-(--m-sunken) text-(--m-muted)")} data-testid="project-status">
          {project.status === "active" ? "Activo" : "Cerrado"}
        </span>
      </p>

      <Card className="mt-4 px-5 pb-4 pt-4 shadow-(--m-shadow)">
        <p className="text-[13px] text-(--m-muted)">Utilidad directa</p>
        <p className={cn("num display mt-0.5 text-[36px] font-semibold leading-tight tracking-tight", profit.directProfitCents < 0 && "text-(--m-error)")} data-testid="project-profit">{money(profit.directProfitCents)}</p>
        <p className="text-[12.5px] text-(--m-muted)">{profit.marginBps !== null ? `Margen ${formatBps(profit.marginBps)} · ` : ""}facturado menos costos directos</p>
        <div className="num mt-4 grid grid-cols-3 gap-2 border-t border-(--m-border) pt-3 text-[12px]">
          <span><span className="block text-(--m-muted)">Facturado</span><span className="text-[14.5px] font-semibold">{money(profit.invoicedCents)}</span></span>
          <span><span className="block text-(--m-muted)">Cobrado</span><span className="text-[14.5px] font-semibold text-(--m-positive)">{money(profit.collectedCents)}</span></span>
          <span><span className="block text-(--m-muted)">Por cobrar</span><span className="text-[14.5px] font-semibold">{money(pendingCents)}</span></span>
        </div>
      </Card>

      <SectionLabel>Presupuesto de costos</SectionLabel>
      <Card className="px-5 py-4">
        <BudgetBar spent={project.directCostCents} budget={project.budgetCents} money={money} />
        <dl className="num mt-3 space-y-1.5 text-[13.5px]">
          <div className="flex justify-between"><dt className="text-(--m-muted)">Movimientos asignados</dt><dd data-testid="project-assigned">{money(assignedCents)}</dd></div>
          <div className="flex justify-between"><dt className="text-(--m-muted)">Gastado antes de Serbell</dt><dd>{money(project.openingCostCents)}</dd></div>
          <div className="flex justify-between border-t border-(--m-border) pt-1.5 font-semibold"><dt>Costos directos</dt><dd data-testid="project-cost">{money(project.directCostCents)}</dd></div>
        </dl>
      </Card>

      <SectionLabel>Movimientos · {movements.length}</SectionLabel>
      {movements.length ? (
        <Card className="divide-y divide-(--m-border) overflow-hidden">
          {movements.map((tx) => (
            <button key={tx.id} type="button" onClick={() => setOpenTx(tx.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-(--m-sunken)" data-testid="project-movement">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px]">{tx.merchant}</span>
                <span className="block truncate text-[12.5px] text-(--m-muted)">{formatShortDay(tx.day)} · {tx.category}{tx.amountCents < 0 && !tx.hasReceipt ? " · falta ticket" : ""}</span>
              </span>
              <span className={cn("num shrink-0 text-[15px]", tx.amountCents > 0 && "text-(--m-positive)")}>{tx.amountCents > 0 ? "+" : "−"}{money(Math.abs(tx.amountCents))}</span>
            </button>
          ))}
        </Card>
      ) : (
        <p className="mx-6 text-[13.5px] leading-relaxed text-(--m-muted)" data-testid="project-no-movements">
          Sin movimientos todavía. En <Link href="/app/bancos" className="font-medium text-(--m-primary)">Bancos</Link>, toca un gasto y elige este proyecto.
        </p>
      )}

      <SectionLabel>Facturas · {profit.invoices.length}</SectionLabel>
      {profit.invoices.length ? (
        <Card className="divide-y divide-(--m-border) overflow-hidden">
          {profit.invoices.map((invoice) => {
            const status = invoiceStatus(invoice, company.today);
            const body = (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px]">{invoice.number}</span>
                  <span className={cn("block text-[12.5px]", status === "overdue" ? "text-(--m-error)" : status === "paid" ? "text-(--m-positive)" : "text-(--m-muted)")}>{INVOICE_STATUS_LABEL[status]}</span>
                </span>
                <span className="num shrink-0 text-[15px]">{money(invoice.totalCents)}</span>
              </>
            );
            return docIds.has(`doc_${invoice.id}`) ? (
              <Link key={invoice.id} href={`/app/documentos/doc_${invoice.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-(--m-sunken)" data-testid="project-invoice">{body}</Link>
            ) : (
              <div key={invoice.id} className="flex items-center gap-3 px-4 py-3" data-testid="project-invoice">{body}</div>
            );
          })}
        </Card>
      ) : (
        <p className="mx-6 text-[13.5px] text-(--m-muted)">
          Sin facturas. <Link href="/app/facturas/nueva" className="font-medium text-(--m-primary)">Crear factura</Link>
        </p>
      )}

      <div className="mx-5 mt-6">
        <button type="button" onClick={toggle} className="h-12 w-full rounded-full bg-(--m-surface) text-[15px] font-medium text-(--m-primary) shadow-(--m-shadow)" data-testid={project.status === "active" ? "project-close" : "project-reopen"}>
          {project.status === "active" ? "Cerrar proyecto" : "Reabrir proyecto"}
        </button>
        <p className="mt-2 text-center text-[12px] text-(--m-muted)">
          {project.status === "active" ? "Un proyecto cerrado ya no aparece al asignar gastos ni al facturar." : "Vuelve a aparecer al asignar gastos y al facturar."}
        </p>
      </div>
      <p className="mx-6 mt-5 text-[12px] text-(--m-muted)">La utilidad directa no incluye renta, seguros ni otros gastos generales del negocio.</p>

      <MovementSheet tx={company.transactions.find((tx) => tx.id === openTx) ?? null} company={company} onClose={() => setOpenTx(null)} />
      <Sheet open={editing} onClose={() => setEditing(false)} title="Editar proyecto" testId="project-sheet">
        {editing ? <ProjectEditor company={company} project={project} onDone={() => setEditing(false)} /> : null}
      </Sheet>
    </div>
  );
}

function ProjectEditor({ company, project, onDone }: { company: ActiveCompany; project: Project | null; onDone: () => void }) {
  const [draft, setDraft] = useState<ProjectDraft>(() => draftOf(project));
  const [error, setError] = useState<string | null>(null);
  const listId = useId();
  const customers = knownCustomers(company.projects, company.invoices);
  const set = (key: keyof ProjectDraft) => (event: React.ChangeEvent<HTMLInputElement>) => setDraft((current) => ({ ...current, [key]: event.target.value }));
  function save(event: React.FormEvent) {
    event.preventDefault();
    const result = project ? updateProject(company.projects, project.id, draft) : addProject(company.projects, draft);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    updateApp({ projects: result.projects });
    onDone();
  }
  return (
    <form onSubmit={save} className="space-y-3 pb-2" noValidate>
      <Field label="Nombre del proyecto">
        <input value={draft.name} onChange={set("name")} placeholder="Ej. Remodelación Casa Z" className={INPUT} data-testid="project-name" autoFocus={!project} />
      </Field>
      <Field label="Cliente">
        <input value={draft.customer} onChange={set("customer")} list={listId} placeholder="Ej. Park Slope Residence" className={INPUT} data-testid="project-customer" />
        <datalist id={listId}>{customers.map((name) => <option key={name} value={name} />)}</datalist>
      </Field>
      <Field label="Presupuesto de costos (USD)">
        <input value={draft.budget} onChange={set("budget")} inputMode="decimal" placeholder="25000" className={INPUT} data-testid="project-budget" />
      </Field>
      <Field label="Ya gastado antes de Serbell (opcional)" hint="Costos de esta obra que no salen en tus bancos conectados.">
        <input value={draft.openingCost} onChange={set("openingCost")} inputMode="decimal" placeholder="0" className={INPUT} data-testid="project-opening" />
      </Field>
      {error ? <p role="alert" className="text-[13px] text-(--m-error)" data-testid="project-error">{error}</p> : null}
      <button type="submit" className="h-12 w-full rounded-full bg-(--m-primary) text-[15px] font-medium text-(--m-on-primary)" data-testid="project-save">
        {project ? "Guardar cambios" : "Crear proyecto"}
      </button>
    </form>
  );
}

const INPUT = "h-12 w-full rounded-2xl bg-(--m-sunken) px-4 text-[16px] outline-none placeholder:text-(--m-faint) focus:ring-2 focus:ring-(--m-primary)/40";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-(--m-muted)">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[12px] text-(--m-faint)">{hint}</span> : null}
    </label>
  );
}
