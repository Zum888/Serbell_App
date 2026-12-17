"use client";

import { Briefcase, Check, ChevronDown, Home, Landmark, Plus, Receipt, Shield, Tag, Users, Wifi, Wrench, X, Zap, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { formatDay } from "@/lib/dates";
import type { FixedStatus } from "@/lib/fixed";
import { formatUsd } from "@/lib/money";
import type { FixedProposal, FixedRowView } from "@/server/planning";

type Option = { id: string; label: string };

const STATUS_STYLE: Record<FixedStatus, string> = {
  pagado: "bg-emerald-50 text-emerald-700",
  pendiente: "bg-slate-100 text-slate-600",
  vencido: "bg-rose-50 text-rose-700",
};

const STATUS_LABEL: Record<FixedStatus, string> = {
  pagado: "Pagado",
  pendiente: "Pendiente",
  vencido: "Vencido",
};

const FILTERS: [string, string][] = [
  ["todos", "Todos"],
  ["faltan", "Faltan"],
  ["pagado", "Pagados"],
];

const KIND_ICON: Record<string, LucideIcon> = {
  renta: Home,
  luz: Zap,
  internet: Wifi,
  nomina: Users,
  seguro: Shield,
  equipo: Wrench,
  honorarios: Briefcase,
  otro: Receipt,
};

const KIND_ORDER = ["renta", "luz", "internet", "nomina", "seguro", "equipo", "honorarios", "otro"];

export function FixedDueWindow(props: {
  monthLabel: string;
  referenceDay: number;
  rows: FixedRowView[];
  proposals?: FixedProposal[];
  accounts: Option[];
  categories: Option[];
}) {
  const [rows, setRows] = useState(props.rows);
  useEffect(() => {
    setRows(props.rows);
  }, [props.rows]);
  const total = rows.reduce((sum, row) => sum + row.amountCents, 0);
  const paid = rows.filter((row) => row.status === "pagado").reduce((sum, row) => sum + row.amountCents, 0);
  const pending = total - paid;
  const paidPct = total === 0 ? 0 : Math.round((paid / total) * 100);
  const pendingPct = total === 0 ? 0 : 100 - paidPct;
  const [open, setOpen] = useState(false);

  return (
    <>
      <section className="rounded-2xl border border-(--w-line) bg-white" data-testid="fixed-slot">
        <button
          type="button"
          data-testid="fixed-open"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="w-full px-4 py-3 text-left"
        >
          <span className="flex items-center gap-2">
            <span className="text-sm font-semibold text-stone-900">Gastos fijos</span>
            <ChevronDown className={`ml-auto size-4 text-stone-500 transition ${open ? "rotate-180" : ""}`} />
          </span>
          <span className="mt-0.5 block text-xs text-slate-500">{props.monthLabel}</span>
          <span className="mt-3 flex items-center gap-3">
            <span
              className="grid size-[4.5rem] shrink-0 place-items-center rounded-full"
              style={{ background: `conic-gradient(#3f6b4e 0% ${paidPct}%, #e7e5e4 ${paidPct}% 100%)` }}
              data-testid="fixed-paid-pct"
              data-paid={paidPct}
              data-pending={pendingPct}
            >
              <span className="grid size-14 place-items-center rounded-full bg-white text-center">
                <span className="text-sm font-semibold leading-none text-stone-900">{paidPct}%</span>
              </span>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-(--w-positive)">Ya pagados</span>
              <span className="block text-xs text-slate-500">{formatUsd(paid)} · {paidPct}%</span>
              <span className="mt-1.5 block text-sm font-medium text-stone-800">Por pagar</span>
              <span className="block text-xs text-slate-500">{formatUsd(pending)} · {pendingPct}%</span>
            </span>
          </span>
        </button>
      </section>
      {open ? (
        <FixedTab
          monthLabel={props.monthLabel}
          referenceDay={props.referenceDay}
          rows={rows}
          setRows={setRows}
          proposals={props.proposals}
          accounts={props.accounts}
          categories={props.categories}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

function FixedTab({
  monthLabel,
  referenceDay,
  rows,
  setRows,
  proposals = [],
  accounts,
  categories,
  onClose,
}: {
  monthLabel: string;
  referenceDay: number;
  rows: FixedRowView[];
  setRows: (rows: FixedRowView[]) => void;
  proposals?: FixedProposal[];
  accounts: Option[];
  categories: Option[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const missing = rows.filter((row) => row.status !== "pagado");
  const paid = rows.filter((row) => row.status === "pagado");

  async function toggle(row: FixedRowView) {
    if (row.source === "banco") return;
    const nextPaid = row.status !== "pagado";
    const previous = rows;
    setRows(
      rows.map((item) =>
        item.id === row.id
          ? {
              ...item,
              status: nextPaid ? "pagado" : item.dueDay < referenceDay ? "vencido" : "pendiente",
              source: nextPaid ? "manual" : null,
              accountLabel: nextPaid ? "Efectivo" : item.accountLabel,
              paidOn: nextPaid ? new Date().toISOString().slice(0, 10) : null,
            }
          : item,
      ),
    );
    setError(null);
    try {
      const response = await fetch(`/api/fixed-expenses/${row.id}/payment`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ paid: nextPaid }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error || "No se pudo guardar.");
    } catch (cause) {
      setRows(previous);
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    }
  }

  return (
    <aside data-testid="fixed-list" className="fixed bottom-0 right-0 top-16 z-40 flex w-[440px] max-w-full flex-col border-l border-(--w-line) bg-(--w-bg) shadow-xl">
      <header className="flex items-center gap-3 border-b border-(--w-line) bg-white px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-stone-900">Gastos fijos</h2>
          <p className="text-xs text-slate-500">{monthLabel}</p>
        </div>
        <button
          type="button"
          data-testid="fixed-close"
          aria-label="Cerrar gastos fijos"
          onClick={onClose}
          className="ml-auto grid size-7 place-items-center rounded-md text-stone-500 hover:bg-(--w-sunken) hover:text-stone-900"
        >
          <X className="size-4" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {error ? <p className="mb-3 text-sm text-rose-700">{error}</p> : null}
        <ChecklistSection title="Faltan" rows={missing} empty="Nada pendiente este mes." onToggle={(row) => void toggle(row)} />
        <ChecklistSection title="Ya pagados" rows={paid} empty="Todavía no hay pagados." onToggle={(row) => void toggle(row)} />
        {proposals.filter((proposal) => !rows.some((row) => row.vendor.toLowerCase() === proposal.merchant.toLowerCase() || row.name.toLowerCase() === proposal.merchant.toLowerCase())).length > 0 ? (
          <div className="mt-4 space-y-2" data-testid="fixed-proposals">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Serbell vio cargos que se repiten</p>
            {proposals
              .filter((proposal) => !rows.some((row) => row.vendor.toLowerCase() === proposal.merchant.toLowerCase() || row.name.toLowerCase() === proposal.merchant.toLowerCase()))
              .map((proposal) => (
                <Proposal key={proposal.merchant} proposal={proposal} onDone={() => router.refresh()} />
              ))}
          </div>
        ) : null}
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setAdding((value) => !value)}
            className="inline-flex items-center gap-1.5 rounded-full border border-(--w-line) bg-white px-3 py-1.5 text-sm font-medium text-slate-700"
          >
            {adding ? <X className="size-4" /> : <Plus className="size-4" />}
            {adding ? "Cerrar" : "Agregar gasto fijo"}
          </button>
        </div>
        {adding ? (
          <AddFixed
            accounts={accounts}
            categories={categories}
            stacked
            onDone={() => {
              setAdding(false);
              router.refresh();
            }}
          />
        ) : null}
      </div>
    </aside>
  );
}

function ChecklistSection({
  title,
  rows,
  empty,
  onToggle,
}: {
  title: string;
  rows: FixedRowView[];
  empty: string;
  onToggle: (row: FixedRowView) => void;
}) {
  const groups = KIND_ORDER.flatMap((key) => {
    const items = rows.filter((row) => row.categoryKey === key);
    if (items.length === 0) return [];
    return [{ key, label: items[0]?.category ?? key, items }];
  });
  return (
    <section className="mb-5">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">{title}</h3>
      {rows.length === 0 ? <p className="mt-2 text-sm text-slate-500">{empty}</p> : (
        <div className="mt-2 space-y-3">
          {groups.map((group) => {
            const Icon = KIND_ICON[group.key] ?? Receipt;
            return (
              <div key={group.key} data-category={group.key} className="overflow-hidden rounded-2xl border border-(--w-line) bg-white">
                <p className="flex items-center gap-2 border-b border-(--w-line) px-3 py-2 text-sm font-medium text-stone-800">
                  <span className="grid size-7 place-items-center rounded-lg bg-(--w-sunken) text-stone-700">
                    <Icon className="size-3.5" />
                  </span>
                  {group.label}
                </p>
                <ul>
                  {group.items.map((row) => (
                    <FixedLine key={row.id} row={row} onToggle={onToggle} />
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function FixedLine({ row, onToggle }: { row: FixedRowView; onToggle: (row: FixedRowView) => void }) {
  const paid = row.status === "pagado";
  const Icon = KIND_ICON[row.categoryKey] ?? Receipt;
  const when = paid
    ? row.paidOn ? formatDay(row.paidOn) : "Pagado"
    : row.status === "vencido" ? `Venció el día ${row.dueDay}` : `Vence el día ${row.dueDay}`;
  return (
    <li data-testid={`fixed-${row.id}`} data-status={row.status} className="flex items-start gap-2 border-b border-(--w-line-soft) px-3 py-2.5 last:border-b-0">
      <button
        type="button"
        onClick={() => onToggle(row)}
        disabled={row.source === "banco"}
        aria-label={row.source === "banco" ? `${row.name} salió del banco` : paid ? `Desmarcar ${row.name}` : `Lo pagué en efectivo: ${row.name}`}
        className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border ${
          paid ? "border-emerald-500 bg-emerald-500 text-white" : row.status === "vencido" ? "border-rose-300 bg-white" : "border-slate-300 bg-white"
        } disabled:cursor-default`}
      >
        {paid ? <Check className="size-3" /> : null}
      </button>
      <span className="mt-0.5 grid size-5 shrink-0 place-items-center text-stone-500">
        <Icon className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-sm font-medium ${paid ? "text-slate-500" : "text-stone-900"}`}>{row.name}</span>
        <span className="mt-0.5 block text-xs text-slate-500">{when} · {row.accountLabel ?? "Sin cuenta"}</span>
      </span>
      <span className="text-sm font-semibold tabular-nums text-stone-900">{formatUsd(row.amountCents)}</span>
    </li>
  );
}

export function FixedChecklist({
  monthLabel,
  referenceDay,
  rows: initialRows,
  proposals = [],
  accounts,
  categories,
  windowed = false,
}: {
  monthLabel: string;
  referenceDay: number;
  rows: FixedRowView[];
  proposals?: FixedProposal[];
  accounts: Option[];
  categories: Option[];
  windowed?: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRows);
  useEffect(() => {
    setRows(initialRows);
  }, [initialRows]);
  const [filter, setFilter] = useState("todos");
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const summary = useMemo(() => {
    const total = rows.reduce((sum, row) => sum + row.amountCents, 0);
    const paid = rows.filter((row) => row.status === "pagado").reduce((sum, row) => sum + row.amountCents, 0);
    const overdue = rows.filter((row) => row.status === "vencido").reduce((sum, row) => sum + row.amountCents, 0);
    const paidCount = rows.filter((row) => row.status === "pagado").length;
    return { total, paid, pending: total - paid, overdue, paidCount };
  }, [rows]);

  const visible = rows.filter((row) =>
    filter === "todos" ? true : filter === "pagado" ? row.status === "pagado" : row.status !== "pagado",
  );

  async function toggle(row: FixedRowView) {
    if (row.source === "banco") return;
    const paid = row.status !== "pagado";
    const previous = rows;
    setRows((current) =>
      current.map((item) =>
        item.id === row.id
          ? {
              ...item,
              status: paid ? "pagado" : item.dueDay < referenceDay ? "vencido" : "pendiente",
              source: paid ? "manual" : null,
            }
          : item,
      ),
    );
    setError(null);
    try {
      const response = await fetch(`/api/fixed-expenses/${row.id}/payment`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ paid }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error || "No se pudo guardar.");
    } catch (cause) {
      setRows(previous);
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    }
  }

  const percent = summary.total === 0 ? 0 : Math.round((summary.paid / summary.total) * 100);

  const overdueRows = rows.filter((row) => row.status === "vencido");
  const soonRows = rows.filter((row) => row.status === "pendiente");
  const paidRows = rows.filter((row) => row.status === "pagado");

  return (
    <section id={windowed ? undefined : "gastos-fijos"} className={windowed ? "" : "rounded-2xl border border-border bg-white"} data-testid="fixed-checklist">
      {windowed ? null : <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-400">Gastos fijos · {monthLabel}</p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">Lo que pagas cada mes</h2>
          <p className="text-sm text-slate-500">
            {summary.paidCount} de {rows.length} pagados. Si salió del banco se marca solo. El efectivo se queda aquí y no se vuelve un movimiento.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAdding((value) => !value)}
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-slate-300"
        >
          {adding ? <X className="size-4" /> : <Plus className="size-4" />}
          {adding ? "Cerrar" : "Agregar gasto fijo"}
        </button>
      </div>}

      {windowed ? null : (
        <>
          <div className="grid gap-px bg-border sm:grid-cols-4">
            <Figure label="Total mensual" value={formatUsd(summary.total)} />
            <Figure label="Pagado" value={formatUsd(summary.paid)} tone="text-emerald-700" />
            <Figure label="Falta pagar" value={formatUsd(summary.pending)} />
            <Figure label="Vencido" value={formatUsd(summary.overdue)} tone={summary.overdue > 0 ? "text-rose-700" : undefined} />
          </div>
          <div className="px-4 pt-3">
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${percent}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-500">{percent}% del mes cubierto</p>
          </div>
        </>
      )}

      {proposals.filter((proposal) => !rows.some((row) => row.vendor.toLowerCase() === proposal.merchant.toLowerCase() || row.name.toLowerCase() === proposal.merchant.toLowerCase())).length > 0 ? (
        <div className="mx-4 mt-3 space-y-2" data-testid="fixed-proposals">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Serbell vio cargos que se repiten</p>
          {proposals
            .filter((proposal) => !rows.some((row) => row.vendor.toLowerCase() === proposal.merchant.toLowerCase() || row.name.toLowerCase() === proposal.merchant.toLowerCase()))
            .map((proposal) => (
              <Proposal key={proposal.merchant} proposal={proposal} onDone={() => router.refresh()} />
            ))}
        </div>
      ) : null}

      {adding ? (
        <AddFixed
          accounts={accounts}
          categories={categories}
          stacked={windowed}
          onDone={() => {
            setAdding(false);
            router.refresh();
          }}
        />
      ) : null}

      {windowed ? (
        <div className="flex justify-end px-4 pt-3">
          <button
            type="button"
            onClick={() => setAdding((value) => !value)}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-slate-300"
          >
            {adding ? <X className="size-4" /> : <Plus className="size-4" />}
            {adding ? "Cerrar" : "Agregar gasto fijo"}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 px-4 pt-3">
          {FILTERS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={filter === key ? "rounded-full bg-slate-900 px-3 py-1 text-xs text-white" : "rounded-full border border-border px-3 py-1 text-xs text-slate-600"}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {error ? <p className="px-4 pt-2 text-sm text-rose-700">{error}</p> : null}

      {windowed ? (
        <div className="mt-2 pb-2">
          <DueGroup title="Vencido" rows={overdueRows} empty="Nada vencido." tone="text-rose-700" onToggle={(row) => void toggle(row)} />
          <DueGroup title="Por vencer" rows={soonRows} empty="Nada por vencer." tone="text-stone-700" onToggle={(row) => void toggle(row)} />
          <DueGroup title="Pagados" rows={paidRows} empty="Todavía no hay pagados." tone="text-emerald-700" onToggle={(row) => void toggle(row)} />
        </div>
      ) : <ul className="mt-2 divide-y divide-border">
        {visible.length === 0 ? <li className="px-4 py-6 text-center text-sm text-slate-500">No hay gastos fijos con este filtro.</li> : null}
        {visible.map((row) => {
          const paid = row.status === "pagado";
          return (
            <li key={row.id} data-testid={`fixed-${row.id}`} data-status={row.status} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <button
                type="button"
                onClick={() => void toggle(row)}
                disabled={row.source === "banco"}
                aria-label={row.source === "banco" ? `${row.name} salió del banco` : paid ? `Desmarcar ${row.name}` : `Lo pagué en efectivo: ${row.name}`}
                title={row.source === "banco" ? "Salió del banco" : paid ? "Desmarcar" : "Lo pagué en efectivo"}
                className={`grid size-6 shrink-0 place-items-center rounded-full border transition ${
                  paid ? "border-emerald-500 bg-emerald-500 text-white" : row.status === "vencido" ? "border-rose-300 bg-white" : "border-slate-300 bg-white hover:border-slate-400"
                } disabled:cursor-default`}
              >
                {paid ? <Check className="size-3.5" /> : null}
              </button>
              <div className="min-w-[200px] flex-1">
                <p className={`font-medium ${paid ? "text-slate-500" : ""}`}>{row.name}</p>
                <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
                  <span>{row.vendor} · día {row.dueDay}</span>
                  {row.accountLabel ? (
                    <span className="inline-flex items-center gap-1"><Landmark className="size-3" /> Sale de {row.accountLabel}</span>
                  ) : null}
                  {row.categoryLabel ? (
                    <span className="inline-flex items-center gap-1"><Tag className="size-3" /> Se registra en {row.categoryLabel}</span>
                  ) : null}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold tabular-nums">{formatUsd(row.amountCents)}</p>
                <span className={`mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[row.status]}`}>
                  {STATUS_LABEL[row.status]}
                </span>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {row.source === "banco" && row.movement
                    ? `Salió del banco · ${formatDay(row.movement.day)}`
                    : row.source === "manual"
                      ? "Lo pagué en efectivo"
                      : row.status === "vencido"
                        ? `Venció el día ${row.dueDay}`
                        : `Vence el día ${row.dueDay}`}
                </p>
              </div>
            </li>
          );
        })}
      </ul>}
    </section>
  );
}

function DueGroup({
  title,
  rows,
  empty,
  tone,
  onToggle,
}: {
  title: string;
  rows: FixedRowView[];
  empty: string;
  tone: string;
  onToggle: (row: FixedRowView) => void;
}) {
  return (
    <section className="px-2 pt-3">
      <h3 className={`px-3 text-xs font-semibold uppercase tracking-wide ${tone}`}>{title}</h3>
      {rows.length === 0 ? <p className="px-3 py-3 text-sm text-slate-500">{empty}</p> : (
        <ul className="mt-1 divide-y divide-border">
          {rows.map((row) => {
            const paid = row.status === "pagado";
            return (
              <li key={row.id} data-testid={`fixed-${row.id}`} data-status={row.status} className="flex items-center gap-2 px-2 py-2.5">
                <button
                  type="button"
                  onClick={() => onToggle(row)}
                  disabled={row.source === "banco"}
                  aria-label={row.source === "banco" ? `${row.name} salió del banco` : paid ? `Desmarcar ${row.name}` : `Lo pagué en efectivo: ${row.name}`}
                  title={row.source === "banco" ? "Salió del banco" : paid ? "Desmarcar" : "Lo pagué en efectivo"}
                  className={`grid size-6 shrink-0 place-items-center rounded-full border transition ${
                    paid ? "border-emerald-500 bg-emerald-500 text-white" : row.status === "vencido" ? "border-rose-300 bg-white" : "border-slate-300 bg-white hover:border-slate-400"
                  } disabled:cursor-default`}
                >
                  {paid ? <Check className="size-3.5" /> : null}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={`font-medium ${paid ? "text-slate-500" : ""}`}>{row.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{row.vendor} · día {row.dueDay}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums">{formatUsd(row.amountCents)}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {row.source === "banco" && row.movement
                      ? `Salió del banco · ${formatDay(row.movement.day)}`
                      : row.source === "manual"
                        ? "Lo pagué en efectivo"
                        : row.status === "vencido"
                          ? `Venció el día ${row.dueDay}`
                          : `Vence el día ${row.dueDay}`}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Proposal({ proposal, onDone }: { proposal: FixedProposal; onDone: () => void }) {
  const [amount, setAmount] = useState((proposal.amountCents / 100).toFixed(2));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/fixed-expenses", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: proposal.merchant,
          vendor: proposal.merchant,
          amount,
          dueDay: String(proposal.dueDay),
          accountId: "",
          subcategoryId: "",
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error || "No se pudo agregar.");
      onDone();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo agregar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-(--w-line) bg-(--w-bg) px-3 py-2">
      <p className="min-w-[180px] flex-1 text-sm text-stone-800">
        {proposal.merchant} apareció {proposal.count} veces. ¿Lo dejas como gasto fijo?
      </p>
      <input
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        aria-label={`Monto de ${proposal.merchant}`}
        className="h-8 w-28 rounded-lg border border-(--w-line) bg-white px-2 text-sm"
      />
      <button type="button" disabled={busy} onClick={() => void confirm()} className="rounded-lg bg-stone-900 px-3 py-1.5 text-sm font-medium text-(--w-on-ink) disabled:opacity-50">
        {busy ? "Guardando…" : "Confirmar"}
      </button>
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
    </div>
  );
}

function Figure({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="bg-white px-4 py-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-0.5 text-lg font-semibold tracking-tight tabular-nums ${tone ?? ""}`}>{value}</p>
    </div>
  );
}

function AddFixed({ accounts, categories, onDone, stacked = false }: { accounts: Option[]; categories: Option[]; onDone: () => void; stacked?: boolean }) {
  const [form, setForm] = useState({ name: "", vendor: "", amount: "", dueDay: "1", accountId: "", subcategoryId: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = "h-9 w-full rounded-lg border border-border bg-white px-2.5 text-sm";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/fixed-expenses", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error || "No se pudo agregar.");
      onDone();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo agregar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className={stacked ? "mx-3 mt-3 grid gap-2 rounded-xl border border-border bg-slate-50/60 p-3" : "mx-4 mt-3 grid gap-2 rounded-xl border border-border bg-slate-50/60 p-3 sm:grid-cols-6"} data-testid="add-fixed">
      <input className={`${field} sm:col-span-2`} placeholder="Qué es (ej. Renta)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-label="Nombre del gasto" />
      <input className={`${field} sm:col-span-2`} placeholder="A quién se le paga" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} aria-label="Proveedor" />
      <input className={field} placeholder="Monto USD" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} aria-label="Monto" />
      <input className={field} type="number" min={1} max={31} placeholder="Día" value={form.dueDay} onChange={(e) => setForm({ ...form, dueDay: e.target.value })} aria-label="Día de pago" />
      <select className={`${field} sm:col-span-3`} value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })} aria-label="Cuenta">
        <option value="">¿De qué cuenta sale?</option>
        {accounts.map((account) => <option key={account.id} value={account.id}>{account.label}</option>)}
      </select>
      <select className={`${field} sm:col-span-3`} value={form.subcategoryId} onChange={(e) => setForm({ ...form, subcategoryId: e.target.value })} aria-label="Categoría">
        <option value="">¿En qué categoría se registra?</option>
        {categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
      </select>
      <div className="flex items-center gap-3 sm:col-span-6">
        <button type="submit" disabled={busy} className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
          {busy ? "Guardando…" : "Guardar gasto fijo"}
        </button>
        {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      </div>
    </form>
  );
}
