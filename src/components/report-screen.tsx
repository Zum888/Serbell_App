"use client";

import { BarChart3, Calendar, Check, Sparkles } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatDay } from "@/lib/dates";
import { monthName, shortMonth } from "@/lib/fixed";
import { cashDays, change, headline, percentLabel, subline, waterfall, weekly, type MonthTotals } from "@/lib/insights";
import { formatUsd } from "@/lib/money";
import { LedgerPanel } from "@/components/report-ledger";
import { balanceSheet, ledgerInvoices, type BalanceGroup } from "@/lib/report-ledger";
import type { companyReport } from "@/server/queries";
import type { monthHistory } from "@/server/planning";

type Report = Awaited<ReturnType<typeof companyReport>>;
type History = Awaited<ReturnType<typeof monthHistory>>;
type Tab = "pyg" | "balance" | "flujo" | "cobrar" | "pagar";

const TABS: { id: Tab; label: string }[] = [
  { id: "pyg", label: "Pérdidas y Ganancias" },
  { id: "balance", label: "Balance General" },
  { id: "flujo", label: "Flujo de Efectivo" },
  { id: "cobrar", label: "Cuentas por Cobrar" },
  { id: "pagar", label: "Cuentas por Pagar" },
];

const SLICE_COLORS = ["var(--w-slice-1)", "var(--w-slice-2)", "var(--w-slice-3)", "var(--w-slice-4)", "var(--w-slice-5)"];

function compact(cents: number): string {
  const value = Math.abs(cents) / 100;
  const sign = cents < 0 ? "-" : "";
  if (value >= 1_000_000) return `${sign}$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 10_000) return `${sign}$${(value / 1_000).toFixed(1)}k`;
  return `${sign}$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function tick(period: string) {
  const label = shortMonth(period);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function tone(kind: "income" | "expense" | "net", delta: number | null) {
  if (delta === null || Math.round(delta * 100) === 0) return "text-slate-400";
  const up = delta > 0;
  if (kind === "expense") return up ? "text-rose-600" : "text-emerald-600";
  return up ? "text-emerald-600" : "text-rose-600";
}

export function ReportScreen({
  companyName,
  report,
  history,
  fixed,
}: {
  companyName: string;
  report: Report;
  history: History;
  fixed: { pendingCents: number; overdueCents: number; overdueCount: number };
}) {
  const [tab, setTab] = useState<Tab>("pyg");
  const [detail, setDetail] = useState(false);
  const monthKey = (report.lastDay ?? new Date().toISOString().slice(0, 10)).slice(0, 7);
  const current: MonthTotals = { month: monthKey, inflows: report.inflows, outflows: report.outflows, net: report.net };
  const today = report.lastDay ?? new Date().toISOString().slice(0, 10);
  const receivables = useMemo(() => ledgerInvoices("receivable", today), [today]);
  const payables = useMemo(() => ledgerInvoices("payable", today), [today]);
  const previous = history.filter((row) => row.month < monthKey).at(-1) ?? null;
  const margin = report.inflows > 0 ? report.net / report.inflows : null;
  const previousMargin = previous && previous.inflows > 0 ? previous.net / previous.inflows : null;
  const marginPoints = margin !== null && previousMargin !== null ? (margin - previousMargin) * 100 : null;
  const incomeDelta = change(report.inflows, previous?.inflows);
  const expenseDelta = change(report.outflows, previous?.outflows);
  const netDelta = change(report.net, previous?.net);
  const versus = previous ? `vs. ${tick(previous.month).toLowerCase()}` : "sin mes anterior";
  const months = [
    ...history.filter((row) => row.month < monthKey).map((row) => ({ label: tick(row.month), inflows: row.inflows, outflows: row.outflows })),
    { label: tick(monthKey), inflows: report.inflows, outflows: report.outflows },
  ];
  const mix = categorySlices(report.categories);
  const period = report.firstDay && report.lastDay ? `${formatDay(report.firstDay)} – ${formatDay(report.lastDay)}` : monthName(monthKey);
  const incomeLines = report.incomeCategories.filter((row) => row.category !== "Sin categoría");
  const expenseLines = report.categories.filter((row) => row.category !== "Sin categoría");
  const classifiedIncome = incomeLines.reduce((sum, row) => sum + row.totalCents, 0);
  const classifiedExpense = expenseLines.reduce((sum, row) => sum + row.totalCents, 0);
  const classifiedNet = classifiedIncome - classifiedExpense;
  const asideIncome = report.uncategorizedIncomeCents;
  const asideExpense = report.uncategorizedExpenseCents;
  const uncategorized = asideExpense > 0 || asideIncome > 0;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3" data-testid="report-hero">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-slate-900">
            <BarChart3 className="size-5 text-(--w-accent-light)" /> Reportes
          </h1>
          <p className="mt-1 text-sm text-slate-500">Analiza el desempeño de {companyName} con los movimientos guardados.</p>
        </div>
        <p className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-sm text-slate-600">
          <Calendar className="size-4 text-slate-400" /> {period}
        </p>
      </header>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={item.id === tab ? "rounded-full bg-(--w-accent-mid) px-3 py-1.5 text-xs font-medium whitespace-nowrap text-stone-900" : "rounded-full px-3 py-1.5 text-xs whitespace-nowrap text-slate-500 hover:bg-white"}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "pyg" ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Ingresos" value={formatUsd(report.inflows)} delta={incomeDelta} kind="income" versus={versus} />
            <Kpi label="Gastos" value={formatUsd(report.outflows)} delta={expenseDelta} kind="expense" versus={versus} />
            <Kpi label="Utilidad neta" value={formatUsd(report.net)} delta={netDelta} kind="net" versus={versus} testId="report-net" />
            <Kpi
              label="Margen neto"
              value={margin === null ? "—" : `${(margin * 100).toFixed(1)}%`}
              delta={null}
              kind="net"
              versus={marginPoints === null ? versus : `${marginPoints > 0 ? "+" : ""}${marginPoints.toFixed(1)} pp ${versus}`}
              points={marginPoints}
            />
          </section>

          <section className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
            <article className="rounded-2xl border border-border bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold">Pérdidas y Ganancias</h2>
                <p className="flex items-center gap-3 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-(--w-accent-strong)" /> Ingresos</span>
                  <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-(--w-accent-soft)" /> Gastos</span>
                </p>
              </div>
              <MonthBars months={months} />
            </article>
            <article className="rounded-2xl border border-border bg-white p-5">
              <h2 className="text-sm font-semibold">Gastos por categoría</h2>
              <CategoryDonut total={mix.total} slices={mix.slices} />
            </article>
          </section>

          <section className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
            <article className="overflow-hidden rounded-2xl border border-border bg-white">
              <h2 className="px-5 pt-5 text-sm font-semibold">Estado de resultados</h2>
              <table className="mt-3 w-full text-left text-sm">
                <thead className="text-xs text-slate-500">
                  <tr className="border-y border-border">
                    <th className="px-5 py-2 font-medium">Concepto</th>
                    <th className="px-3 py-2 text-right font-medium">{monthName(monthKey)}</th>
                    <th className="px-3 py-2 text-right font-medium">{previous ? monthName(previous.month) : "Anterior"}</th>
                    <th className="px-5 py-2 text-right font-medium">Variación</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-5 pt-3 text-xs font-semibold uppercase tracking-wide text-slate-400" colSpan={4}>Ingresos</td>
                  </tr>
                  {incomeLines.map((line) => (
                    <StatementRow
                      key={`in-${line.category}`}
                      label={line.category}
                      current={line.totalCents}
                      previous={null}
                      kind="income"
                      muted
                    />
                  ))}
                  <StatementRow label="Total de ingresos" current={classifiedIncome} previous={asideIncome > 0 ? null : (previous?.inflows ?? null)} kind="income" />
                  <tr>
                    <td className="px-5 pt-3 text-xs font-semibold uppercase tracking-wide text-slate-400" colSpan={4}>Gastos</td>
                  </tr>
                  {expenseLines.map((line) => (
                    <StatementRow
                      key={`out-${line.category}`}
                      label={`– ${line.category}`}
                      current={line.totalCents}
                      previous={previous?.categories.find((row) => row.category === line.category)?.totalCents ?? null}
                      kind="expense"
                      muted
                    />
                  ))}
                  <StatementRow label="Total de gastos" current={classifiedExpense} previous={asideExpense > 0 ? null : (previous?.outflows ?? null)} kind="expense" />
                  <StatementRow label="Utilidad de lo clasificado" current={classifiedNet} previous={uncategorized ? null : (previous?.net ?? null)} kind="net" emphasis />
                </tbody>
              </table>
              {asideIncome > 0 || asideExpense > 0 ? (
                <p className="px-5 py-4 text-sm leading-6 text-slate-600" data-testid="report-uncategorized">
                  Fuera de este estado, porque todavía no tienen categoría:{" "}
                  {[asideIncome > 0 ? `${formatUsd(asideIncome)} de ingresos` : null, asideExpense > 0 ? `${formatUsd(asideExpense)} de gastos` : null].filter(Boolean).join(" y ")}.
                  No entran en la utilidad de arriba.
                </p>
              ) : null}
            </article>
            <article className="rounded-2xl border border-(--w-accent-soft) bg-(--w-accent-tint) p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                <Sparkles className="size-4 text-(--w-accent-light)" /> Conclusión del mes
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-700">{headline(current, previous)} {subline(current, previous)}</p>
              <div className="mt-4 flex flex-wrap gap-3 text-xs font-medium">
                <button type="button" onClick={() => setDetail((open) => !open)} className="text-(--w-accent)">
                  {detail ? "Ocultar análisis" : "Ver análisis completo →"}
                </button>
                {uncategorized ? <Link href="/movimientos?filtro=sin-categoria" className="text-slate-600">Clasificar</Link> : null}
              </div>
            </article>
          </section>
          {detail ? <Detail groups={report.groups} /> : null}
        </>
      ) : null}

      {tab === "balance" ? <Balance report={report} receivables={receivables} payables={payables} today={today} /> : null}
      {tab === "flujo" ? <CashFlow report={report} runway={cashDays(report.storedBalanceCents, report.outflows, Math.max(report.daily.length, 1))} /> : null}
      {tab === "cobrar" ? <LedgerPanel key="cobrar" side="receivable" invoices={receivables} /> : null}
      {tab === "pagar" ? (
        <div className="space-y-3">
          <LedgerPanel key="pagar" side="payable" invoices={payables} />
          <article className="rounded-2xl border border-border bg-white p-5">
            <h2 className="text-sm font-semibold">Gastos fijos del mes</h2>
            <p className="mt-2 text-sm text-slate-600">
              {fixed.pendingCents > 0 ? `Faltan ${formatUsd(fixed.pendingCents)}.` : "No hay gastos fijos pendientes."}
              {fixed.overdueCount > 0 ? ` ${fixed.overdueCount} vencidos por ${formatUsd(fixed.overdueCents)}.` : ""}
            </p>
            <Link href="/por-pagar" className="mt-3 inline-flex text-xs font-medium text-(--w-accent)">Abrir por pagar</Link>
          </article>
        </div>
      ) : null}
    </div>
  );
}

function Kpi({
  label,
  value,
  delta,
  kind,
  versus,
  points,
  testId,
}: {
  label: string;
  value: string;
  delta: number | null;
  kind: "income" | "expense" | "net";
  versus: string;
  points?: number | null;
  testId?: string;
}) {
  const caption = points !== undefined
    ? versus
    : delta === null
      ? versus
      : `${percentLabel(delta)} ${versus}`;
  return (
    <article className="rounded-2xl border border-border bg-white p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p data-testid={testId} className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className={`mt-1 text-xs font-medium ${points !== undefined ? tone("net", points ?? null) : tone(kind, delta)}`}>{caption}</p>
    </article>
  );
}

function MonthBars({ months }: { months: { label: string; inflows: number; outflows: number }[] }) {
  const max = Math.max(...months.flatMap((month) => [month.inflows, month.outflows]), 1);
  if (months.length === 0) return <p className="mt-4 text-sm text-slate-500">No hay meses para comparar.</p>;
  return (
    <div className="mt-6 flex h-52 items-end gap-3">
      {months.map((month) => (
        <div key={month.label} className="flex flex-1 flex-col items-center gap-2">
          <div className="flex h-44 w-full items-end justify-center gap-1">
            <div className="w-5 rounded-t-md bg-(--w-accent-strong)" style={{ height: `${Math.max(4, (month.inflows / max) * 168)}px` }} title={`Ingresos ${formatUsd(month.inflows)}`} />
            <div className="w-5 rounded-t-md bg-(--w-accent-soft)" style={{ height: `${Math.max(4, (month.outflows / max) * 168)}px` }} title={`Gastos ${formatUsd(month.outflows)}`} />
          </div>
          <p className="text-[11px] text-slate-500">{month.label}</p>
        </div>
      ))}
    </div>
  );
}

function categorySlices(categories: { category: string; totalCents: number }[]) {
  const sorted = [...categories].sort((a, b) => b.totalCents - a.totalCents);
  const top = sorted.slice(0, 4);
  const rest = sorted.slice(4).reduce((sum, row) => sum + row.totalCents, 0);
  const rows = rest > 0 ? [...top, { category: "Otros", totalCents: rest }] : top;
  const total = rows.reduce((sum, row) => sum + row.totalCents, 0);
  const slices = rows.map((row, index) => ({
    label: row.category,
    cents: row.totalCents,
    share: total > 0 ? (row.totalCents / total) * 100 : 0,
    color: row.category === "Sin categoría" ? "var(--w-slice-none)" : SLICE_COLORS[index % SLICE_COLORS.length],
  }));
  return { total, slices };
}

function CategoryDonut({ total, slices }: { total: number; slices: { label: string; cents: number; share: number; color: string }[] }) {
  if (total === 0) return <p className="mt-4 text-sm text-slate-500">No hay gastos en los movimientos guardados.</p>;
  let cursor = 0;
  const stops = slices.map((slice) => {
    const start = cursor;
    cursor += slice.share;
    return `${slice.color} ${start}% ${cursor}%`;
  });
  return (
    <div className="mt-4 flex items-center gap-4">
      <div className="relative grid size-36 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(${stops.join(", ")})` }}>
        <div className="grid size-20 place-items-center rounded-full bg-white text-center">
          <span>
            <span className="block text-[10px] text-slate-400">Total</span>
            <span className="block text-xs font-semibold tabular-nums">{compact(total)}</span>
          </span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2">
        {slices.map((slice) => (
          <li key={slice.label} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-2 shrink-0 rounded-full" style={{ background: slice.color }} />
              <span className="truncate">{slice.label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-slate-500">{slice.share.toFixed(1)}% · {formatUsd(slice.cents)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StatementRow({
  label,
  current,
  previous,
  kind,
  muted,
  emphasis,
}: {
  label: string;
  current: number;
  previous: number | null;
  kind: "income" | "expense" | "net";
  muted?: boolean;
  emphasis?: boolean;
}) {
  const delta = change(current, previous);
  return (
    <tr className={emphasis ? "bg-(--w-accent-tint) font-semibold" : "border-b border-border last:border-0"}>
      <td className={`px-5 py-2.5 ${muted ? "text-slate-500" : ""}`}>{label}</td>
      <td className="px-3 py-2.5 text-right tabular-nums">{formatUsd(current)}</td>
      <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">{previous === null ? "—" : formatUsd(previous)}</td>
      <td className={`px-5 py-2.5 text-right text-xs font-medium tabular-nums ${tone(kind, delta)}`}>{percentLabel(delta)}</td>
    </tr>
  );
}

function Detail({ groups }: { groups: Report["groups"] }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-white">
      <h2 className="px-5 pt-5 text-sm font-semibold">Detalle por subcategoría</h2>
      <table className="mt-3 w-full text-left text-sm">
        <thead className="text-xs text-slate-500">
          <tr className="border-y border-border">
            <th className="px-5 py-2 font-medium">Categoría</th>
            <th className="px-3 py-2 font-medium">Subcategoría</th>
            <th className="px-3 py-2 font-medium">Mov.</th>
            <th className="px-5 py-2 text-right font-medium">Gastos</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <tr key={`${group.category}/${group.subcategory}`} className="border-b border-border last:border-0">
              <td className="px-5 py-2">{group.category}</td>
              <td className="px-3 py-2">{group.subcategory}</td>
              <td className="px-3 py-2">{group.count}</td>
              <td className="px-5 py-2 text-right tabular-nums">{formatUsd(group.totalCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}

function Balance({
  report,
  receivables,
  payables,
  today,
}: {
  report: Report;
  receivables: ReturnType<typeof ledgerInvoices>;
  payables: ReturnType<typeof ledgerInvoices>;
  today: string;
}) {
  const sheet = balanceSheet({
    accounts: report.accounts,
    receivables,
    payables,
    monthlyInflowsCents: report.inflows,
    periodNetCents: report.net,
  });
  return (
    <section className="space-y-3" data-testid="balance-sheet">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {sheet.ratios.map((item) => (
          <article key={item.label} className="rounded-2xl border border-border bg-white p-4">
            <p className="text-xs text-slate-500">{item.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{item.value}</p>
            <p className="mt-1 text-xs text-slate-400">{item.hint}</p>
          </article>
        ))}
        <article className="rounded-2xl border border-border bg-white p-4">
          <p className="text-xs text-slate-500">Capital de trabajo</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{formatUsd(sheet.workingCapitalCents)}</p>
          <p className="mt-1 text-xs text-slate-400">Activo circulante − pasivo a corto plazo</p>
        </article>
      </div>

      <article className="overflow-hidden rounded-2xl border border-border bg-white">
        <header className="flex flex-wrap items-end justify-between gap-2 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold">Balance general</h2>
            <p className="mt-0.5 text-xs text-slate-500">Al {formatDay(today)} · cifras en dólares</p>
          </div>
          <p
            data-testid="balance-check"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${sheet.balanced ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}
          >
            <Check className="size-3.5" />
            {sheet.balanced ? "Activo = Pasivo + Capital" : "El balance no cuadra"}
          </p>
        </header>
        <div className="grid lg:grid-cols-2 lg:divide-x lg:divide-(--w-line)">
          <div className="flex flex-col">
            <SheetHeading>Activo</SheetHeading>
            {sheet.assets.map((item) => <SheetGroup key={item.label} group={item} />)}
            <SheetTotal label="Total activo" cents={sheet.totalAssetsCents} className="mt-auto" />
          </div>
          <div className="flex flex-col border-t border-border lg:border-t-0">
            <SheetHeading>Pasivo</SheetHeading>
            {sheet.liabilities.map((item) => <SheetGroup key={item.label} group={item} />)}
            <SheetSubtotal label="Total pasivo" cents={sheet.totalLiabilitiesCents} />
            <SheetHeading>Capital</SheetHeading>
            <SheetGroup group={sheet.equity} />
            <SheetTotal label="Total pasivo + capital" cents={sheet.totalLiabilitiesCents + sheet.totalEquityCents} className="mt-auto" />
          </div>
        </div>
      </article>
      <p className="px-1 text-xs leading-5 text-slate-400">
        Efectivo, tarjetas, cuentas por cobrar y por pagar, y la utilidad del periodo salen de tus movimientos. Inventario, activo fijo y préstamos son cifras de demostración.
      </p>
    </section>
  );
}

function SheetHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="px-5 pt-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">{children}</h3>;
}

function SheetGroup({ group }: { group: BalanceGroup }) {
  return (
    <div className="px-5 pt-3">
      <p className="text-sm font-medium text-slate-900">{group.label}</p>
      <ul className="mt-1">
        {group.lines.map((line) => (
          <li key={line.label} className="flex items-baseline justify-between gap-4 py-1.5 pl-3 text-sm">
            <span className="min-w-0">
              <span className="text-slate-600">{line.label}</span>
              {line.note ? <span className="block text-[11px] text-slate-400">{line.note}</span> : null}
            </span>
            <span className={`shrink-0 tabular-nums ${line.cents < 0 ? "text-slate-500" : "text-slate-700"}`}>
              {line.cents < 0 ? `(${formatUsd(-line.cents)})` : formatUsd(line.cents)}
            </span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between border-t border-border py-2 pl-3 text-sm font-medium">
        <span>Total {group.label.toLowerCase()}</span>
        <span className="tabular-nums">{formatUsd(group.totalCents)}</span>
      </p>
    </div>
  );
}

function SheetSubtotal({ label, cents }: { label: string; cents: number }) {
  return (
    <p className="mx-5 mt-1 flex justify-between border-t border-slate-300 py-2.5 text-sm font-semibold">
      <span>{label}</span>
      <span className="tabular-nums">{formatUsd(cents)}</span>
    </p>
  );
}

function SheetTotal({ label, cents, className = "" }: { label: string; cents: number; className?: string }) {
  return (
    <p className={`mt-4 flex justify-between bg-(--w-accent-tint) px-5 py-3.5 text-sm font-semibold ${className}`}>
      <span>{label}</span>
      <span className="tabular-nums">{formatUsd(cents)}</span>
    </p>
  );
}

function CashFlow({ report, runway }: { report: Report; runway: number | null }) {
  const weeks = weekly(report.daily);
  const steps = waterfall({ closingCents: report.storedBalanceCents, inflows: report.inflows, categories: report.categories });
  return (
    <div className="grid items-start gap-3 xl:grid-cols-2">
      <article className="rounded-2xl border border-border bg-white p-5">
        <h2 className="text-sm font-semibold">Por semana del periodo</h2>
        <p className="mt-1 text-xs text-slate-500">{runway === null ? "No hay ritmo de gasto para estimar la caja." : `Con este ritmo, el saldo alcanza para ${runway} días.`}</p>
        <WeekBars weeks={weeks} />
      </article>
      <article className="rounded-2xl border border-border bg-white p-5">
        <h2 className="text-sm font-semibold">Del saldo inicial al final</h2>
        <ul className="mt-3 space-y-2">
          {steps.map((step) => (
            <li key={step.label} className="flex items-center justify-between text-sm">
              <span className="text-slate-600">{step.label}</span>
              <span className={`tabular-nums ${step.kind === "down" ? "text-rose-600" : step.kind === "up" ? "text-emerald-600" : "font-medium"}`}>{formatUsd(step.value)}</span>
            </li>
          ))}
        </ul>
      </article>
    </div>
  );
}

function WeekBars({ weeks }: { weeks: { label: string; inflows: number; outflows: number }[] }) {
  const max = Math.max(...weeks.flatMap((week) => [week.inflows, week.outflows]), 1);
  if (weeks.length === 0) return <p className="mt-4 text-sm text-slate-500">No hay movimientos en el periodo.</p>;
  return (
    <div className="mt-4 flex h-40 items-end gap-3">
      {weeks.map((week) => (
        <div key={week.label} className="flex flex-1 flex-col items-center gap-2">
          <div className="flex h-32 w-full items-end justify-center gap-1">
            <div className="w-3 rounded-t bg-emerald-500" style={{ height: `${Math.max(3, (week.inflows / max) * 120)}px` }} title={formatUsd(week.inflows)} />
            <div className="w-3 rounded-t bg-rose-300" style={{ height: `${Math.max(3, (week.outflows / max) * 120)}px` }} title={formatUsd(week.outflows)} />
          </div>
          <p className="text-[11px] text-slate-500">{week.label}</p>
        </div>
      ))}
    </div>
  );
}
