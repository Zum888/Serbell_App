"use client";

import { useState } from "react";
import { formatDay } from "@/lib/dates";
import { formatUsd } from "@/lib/money";
import { aging, type LedgerInvoice, type LedgerSide, type LedgerStatus } from "@/lib/report-ledger";

type Filter = "abiertas" | "vencidas" | "pagadas" | "todas";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "abiertas", label: "Abiertas" },
  { id: "vencidas", label: "Vencidas" },
  { id: "pagadas", label: "Pagadas" },
  { id: "todas", label: "Todas" },
];

const STATUS: Record<LedgerStatus, { label: string; className: string }> = {
  pagada: { label: "Pagada", className: "bg-emerald-50 text-emerald-700" },
  parcial: { label: "Pago parcial", className: "bg-blue-50 text-blue-700" },
  vigente: { label: "Vigente", className: "bg-slate-100 text-slate-600" },
  "por-vencer": { label: "Por vencer", className: "bg-amber-50 text-amber-700" },
  vencida: { label: "Vencida", className: "bg-rose-50 text-rose-700" },
};

const AGING_TONES = ["bg-(--w-accent-strong)", "bg-amber-300", "bg-amber-400", "bg-rose-300", "bg-rose-400"];

function matches(invoice: LedgerInvoice, filter: Filter) {
  if (filter === "todas") return true;
  if (filter === "pagadas") return invoice.status === "pagada";
  if (filter === "vencidas") return invoice.status === "vencida";
  return invoice.openCents > 0;
}

export function LedgerPanel({ side, invoices }: { side: LedgerSide; invoices: LedgerInvoice[] }) {
  const [filter, setFilter] = useState<Filter>("abiertas");
  const visible = invoices.filter((invoice) => matches(invoice, filter)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const [selectedId, setSelectedId] = useState<string | null>(visible[0]?.id ?? null);
  const selected = invoices.find((invoice) => invoice.id === selectedId) ?? null;
  const open = invoices.reduce((sum, invoice) => sum + invoice.openCents, 0);
  const overdue = invoices.filter((invoice) => invoice.status === "vencida").reduce((sum, invoice) => sum + invoice.openCents, 0);
  const soon = invoices.filter((invoice) => invoice.status === "por-vencer").reduce((sum, invoice) => sum + invoice.openCents, 0);
  const paid = invoices.reduce((sum, invoice) => sum + invoice.paidCents, 0);
  const buckets = aging(invoices);
  const receivable = side === "receivable";
  const who = receivable ? "Cliente" : "Proveedor";

  return (
    <section className="space-y-3" data-testid={`ledger-${side}`}>
      <article className="rounded-2xl border border-border bg-white p-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Figure label={receivable ? "Por cobrar" : "Por pagar"} value={formatUsd(open)} strong />
          <Figure label="Vencido" value={formatUsd(overdue)} tone={overdue > 0 ? "text-rose-600" : undefined} />
          <Figure label="Vence en 7 días" value={formatUsd(soon)} tone={soon > 0 ? "text-amber-700" : undefined} />
          <Figure label={receivable ? "Cobrado" : "Pagado"} value={formatUsd(paid)} />
        </div>
        <div className="mt-5">
          <div className="flex h-2 overflow-hidden rounded-full bg-slate-100">
            {buckets.map((bucket, index) =>
              bucket.cents > 0 ? (
                <span key={bucket.label} className={`${AGING_TONES[index]} first:rounded-l-full last:rounded-r-full`} style={{ width: `${(bucket.cents / Math.max(open, 1)) * 100}%` }} title={`${bucket.label}: ${formatUsd(bucket.cents)}`} />
              ) : null,
            )}
          </div>
          <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-500">
            {buckets.map((bucket, index) => (
              <li key={bucket.label} className="flex items-center gap-1.5">
                <span className={`size-2 rounded-full ${AGING_TONES[index]}`} />
                {bucket.label}
                <span className="tabular-nums text-slate-700">{formatUsd(bucket.cents)}</span>
              </li>
            ))}
          </ul>
        </div>
      </article>

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_380px]">
        <article className="overflow-hidden rounded-2xl border border-border bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">{receivable ? "Facturas de clientes" : "Facturas de proveedores"}</h2>
            <div className="flex gap-1 rounded-full bg-slate-100 p-0.5">
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setFilter(item.id);
                    setSelectedId(invoices.filter((invoice) => matches(invoice, item.id)).sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]?.id ?? null);
                  }}
                  className={`rounded-full px-2.5 py-1 text-xs transition ${filter === item.id ? "bg-white font-medium text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          {visible.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-slate-500">No hay facturas en esta vista.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-400">
                <tr className="border-b border-border">
                  <th className="px-4 py-2 font-medium">{who}</th>
                  <th className="px-3 py-2 font-medium">Vence</th>
                  <th className="px-3 py-2 font-medium">Estado</th>
                  <th className="px-4 py-2 text-right font-medium">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((invoice) => {
                  const active = invoice.id === selectedId;
                  return (
                    <tr
                      key={invoice.id}
                      data-testid={`ledger-row-${invoice.id}`}
                      onClick={() => setSelectedId(invoice.id)}
                      aria-selected={active}
                      className={`cursor-pointer border-b border-border transition-colors last:border-0 ${active ? "bg-(--w-accent-tint)" : "hover:bg-slate-50"}`}
                    >
                      <td className="px-4 py-3">
                        <span className="block font-medium text-slate-900">{invoice.counterparty}</span>
                        <span className="block text-xs text-slate-500">{invoice.folio} · {invoice.concept}</span>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600">
                        {formatDay(invoice.dueDate)}
                        {invoice.daysOverdue > 0 ? <span className="block text-rose-600">{invoice.daysOverdue} días de atraso</span> : null}
                      </td>
                      <td className="px-3 py-3">
                        <StatusPill status={invoice.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums">{formatUsd(invoice.openCents)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </article>

        <aside className="xl:sticky xl:top-4" aria-live="polite">
          {selected ? <InvoiceDetail key={selected.id} invoice={selected} who={who} /> : (
            <div className="rounded-2xl border border-dashed border-border px-5 py-10 text-center text-sm text-slate-500">
              Selecciona una factura para ver su detalle.
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

function Figure({ label, value, tone, strong }: { label: string; value: string; tone?: string; strong?: boolean }) {
  return (
    <figure>
      <figcaption className="text-xs text-slate-500">{label}</figcaption>
      <p className={`mt-1 font-semibold tracking-tight tabular-nums ${strong ? "text-2xl" : "text-xl"} ${tone ?? "text-slate-900"}`}>{value}</p>
    </figure>
  );
}

function StatusPill({ status }: { status: LedgerStatus }) {
  const item = STATUS[status];
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${item.className}`}>{item.label}</span>;
}

function InvoiceDetail({ invoice, who }: { invoice: LedgerInvoice; who: string }) {
  const progress = invoice.totalCents > 0 ? (invoice.paidCents / invoice.totalCents) * 100 : 0;
  return (
    <article data-testid="ledger-detail" className="w-fade-in overflow-hidden rounded-2xl border border-border bg-white">
      <header className="border-b border-border px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">{who}</p>
            <h3 className="truncate text-base font-semibold text-slate-900">{invoice.counterparty}</h3>
          </div>
          <StatusPill status={invoice.status} />
        </div>
        <p className="mt-4 text-xs text-slate-500">Saldo pendiente</p>
        <p className="text-3xl font-semibold tracking-tight tabular-nums">{formatUsd(invoice.openCents)}</p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <span className="block h-full rounded-full bg-emerald-500 transition-[width] duration-500" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">
          {formatUsd(invoice.paidCents)} pagado de {formatUsd(invoice.totalCents)}
        </p>
      </header>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-5 py-4 text-sm">
        <Field label="Folio" value={invoice.folio} />
        <Field label="Términos" value={invoice.terms} />
        <Field label="Emisión" value={formatDay(invoice.issueDate)} />
        <Field label="Vencimiento" value={formatDay(invoice.dueDate)} alert={invoice.daysOverdue > 0 ? `${invoice.daysOverdue} días de atraso` : undefined} />
        <div className="col-span-2">
          <Field label="Contacto" value={invoice.contact} />
        </div>
      </dl>

      <div className="border-t border-border px-5 py-4">
        <p className="text-xs font-medium text-slate-500">{invoice.concept}</p>
        <ul className="mt-2 space-y-1.5 text-sm">
          {invoice.lines.map((line) => (
            <li key={line.description} className="flex justify-between gap-3">
              <span className="min-w-0 text-slate-600">
                {line.description}
                {line.quantity > 1 ? <span className="text-slate-400"> · {line.quantity} × {formatUsd(line.unitCents)}</span> : null}
              </span>
              <span className="shrink-0 tabular-nums">{formatUsd(line.quantity * line.unitCents)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
          <Amount label="Subtotal" cents={invoice.subtotalCents} />
          <Amount label="Impuesto (8.25%)" cents={invoice.taxCents} />
          <Amount label="Total" cents={invoice.totalCents} strong />
          {invoice.paidCents > 0 ? <Amount label="Pagado" cents={-invoice.paidCents} /> : null}
        </dl>
      </div>

      <div className="border-t border-border px-5 py-4">
        <p className="text-xs font-medium text-slate-500">Historial</p>
        <ol className="mt-3 space-y-3">
          {invoice.history.map((event) => (
            <li key={`${event.date}-${event.text}`} className="relative flex gap-3 pl-4 text-sm before:absolute before:top-1.5 before:left-0 before:size-1.5 before:rounded-full before:bg-slate-300">
              <span className="min-w-0 flex-1 text-slate-700">{event.text}</span>
              <span className="shrink-0 text-xs text-slate-400">{formatDay(event.date)}</span>
            </li>
          ))}
        </ol>
      </div>
    </article>
  );
}

function Field({ label, value, alert }: { label: string; value: string; alert?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="truncate text-slate-800">{value}</dd>
      {alert ? <dd className="text-xs text-rose-600">{alert}</dd> : null}
    </div>
  );
}

function Amount({ label, cents, strong }: { label: string; cents: number; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "font-semibold text-slate-900" : "text-slate-600"}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{cents < 0 ? `−${formatUsd(-cents)}` : formatUsd(cents)}</dd>
    </div>
  );
}
