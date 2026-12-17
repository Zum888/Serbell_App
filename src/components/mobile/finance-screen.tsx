"use client";

import { Check, ChevronRight, Clock, Copy, CreditCard, PieChart, Plus, ReceiptText, Sparkles, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { noteReplace } from "@/components/mobile/back";
import { BankLogo } from "@/components/mobile/bank-logo";
import { banksHref } from "@/components/mobile/banks-screen";
import { Card, Pill, RowLink, ScreenTitle, SectionLabel, TopBar } from "@/components/mobile/screen-bits";
import { Sheet } from "@/components/mobile/sheet";
import { useCompany, type ActiveCompany } from "@/components/mobile/use-company";
import { balanceSheet, type BalanceLine } from "@/lib/mobile/balance";
import { addDays, formatShortDay, relativeDue } from "@/lib/mobile/dates";
import type { Invoice } from "@/lib/mobile/demo";
import {
  INVOICE_STATUS_LABEL,
  invoiceStatus,
  openCents,
  payables,
  projectProfit,
  receivables,
} from "@/lib/mobile/finance";
import { reminderMessage } from "@/lib/mobile/chat-actions";
import { findLeaks, type Leak } from "@/lib/mobile/leaks";
import { changeBps, flowBuckets, monthlyFlows, monthWindows, profitAndLoss, topCustomers, topExpenses } from "@/lib/mobile/pnl";
import { formatBps, formatMoney } from "@/lib/mobile/money";
import { SECCIONES, type Seccion, type Vista } from "@/lib/mobile/routes";
import { salesTaxSummary } from "@/lib/mobile/tax";
import { cn } from "@/lib/utils";


export function FinanceScreen({ vista, seccion }: { vista: Vista | null; seccion: Seccion }) {
  const company = useCompany();
  if (vista === "cobrar") return <Receivables company={company} />;
  if (vista === "pagar") return <Payables company={company} />;
  if (vista === "rentabilidad") return <Profitability company={company} />;
  return <Overview company={company} seccion={seccion} />;
}

function Overview({ company, seccion }: { company: ActiveCompany; seccion: Seccion }) {
  const router = useRouter();
  function pick(id: Seccion) {
    noteReplace();
    router.replace(id === "resumen" ? "/app/finanzas" : `/app/finanzas?seccion=${id}`, { scroll: false });
  }
  return (
    <div data-testid="vista-dinero">
      <TopBar title="Gráficas" />
      <div className="mx-5 grid grid-cols-3 rounded-full bg-(--m-sunken) p-1" role="tablist" aria-label="Sección">
        {SECCIONES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === seccion}
            onClick={() => pick(item.id)}
            className={cn("h-9 rounded-full text-[14px] transition-colors", item.id === seccion ? "bg-(--m-surface) font-semibold shadow-(--m-shadow)" : "text-(--m-muted)")}
            data-testid={`fin-section-${item.id}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {seccion === "resumen" ? <Summary company={company} /> : null}
      {seccion === "pnl" ? <Statement company={company} /> : null}
      {seccion === "balance" ? <Balance company={company} /> : null}
    </div>
  );
}

function Summary({ company }: { company: ActiveCompany }) {
  const [rank, setRank] = useState<"ingresos" | "gastos">("ingresos");
  const money = (cents: number) => formatMoney(cents, company.currency);
  const ar = receivables(company.invoices, company.today);
  const ap = payables(company.bills, company.today);
  const from = addDays(company.today, -29);
  const pnl = profitAndLoss(company.transactions, from, company.today);
  const previousFrom = addDays(from, -30);
  const before = profitAndLoss(company.transactions, previousFrom, addDays(from, -1));
  const firstDay = company.transactions.reduce((min, tx) => (tx.day < min ? tx.day : min), company.today);
  const change = previousFrom >= firstDay ? changeBps(pnl.netCents, before.netCents) : null;
  const spentCents = pnl.costCents + pnl.opexCents;
  const rows = (rank === "ingresos" ? topCustomers : topExpenses)(company.transactions, from, company.today).slice(0, 3);
  const leaks = findLeaks(company, company.today);
  const activeProjects = company.projects.filter((project) => project.status === "active").length;
  return (
    <div className="mt-4 space-y-3" data-testid="fin-resumen">
      <Panel title="Utilidad" detail={`${formatShortDay(from)} – ${formatShortDay(company.today)}`} href="/app/finanzas?seccion=pnl" link="Ver P&L" testId="fin-profit">
        <div className="flex items-end justify-between gap-3 px-4">
          <p className={cn("num display text-[34px] font-semibold leading-none tracking-tight", pnl.netCents < 0 && "text-(--m-error)")} data-testid="fin-total-net">{money(pnl.netCents)}</p>
          {change !== null ? (
            <span className={cn("num mb-1 rounded-full px-2 py-0.5 text-[12px] font-medium", change >= 0 ? "bg-(--m-positive-soft) text-(--m-positive)" : "bg-(--m-error-soft) text-(--m-error)")}>
              {change >= 0 ? "▲" : "▼"} {formatBps(Math.abs(change))} vs 30 días antes
            </span>
          ) : null}
        </div>
        <CashFlow buckets={flowBuckets(company.transactions, company.today)} revenueCents={pnl.revenueCents} spentCents={spentCents} currency={company.currency} />
      </Panel>

      <Panel title="Facturas abiertas" testId="fin-open">
        <div className="divide-y divide-(--m-border)">
          <OpenRow
            href="/app/finanzas?vista=cobrar"
            testId="fin-cobrar"
            title="Por cobrar"
            count={ar.open.length === 1 ? "1 factura" : `${ar.open.length} facturas`}
            value={money(ar.openCents)}
            parts={[
              { label: "Vencido", cents: ar.overdueCents, className: "bg-(--m-error)", text: "text-(--m-error)" },
              { label: "Por vencer", cents: ar.openCents - ar.overdueCents, className: "bg-(--m-positive)", text: "text-(--m-muted)" },
            ]}
            money={money}
          />
          <OpenRow
            href="/app/finanzas?vista=pagar"
            testId="fin-pagar"
            title="Por pagar"
            count={ap.open.length === 1 ? "1 bill" : `${ap.open.length} bills`}
            value={money(ap.openCents)}
            parts={[
              { label: "Vencido", cents: ap.overdueCents, className: "bg-(--m-error)", text: "text-(--m-error)" },
              { label: "Esta semana", cents: ap.dueSoonCents, className: "bg-(--m-warning)", text: "text-(--m-warning)" },
              { label: "Después", cents: ap.openCents - ap.overdueCents - ap.dueSoonCents, className: "bg-(--m-chart-out)", text: "text-(--m-muted)" },
            ]}
            money={money}
          />
        </div>
      </Panel>

      <Panel
        title={rank === "ingresos" ? "Top ingresos" : "Top gastos"}
        detail="Últimos 30 días"
        testId="fin-rank"
        action={
          <div className="flex rounded-full bg-(--m-sunken) p-0.5" role="tablist" aria-label="Ranking">
            {([["ingresos", "Ingresos"], ["gastos", "Gastos"]] as const).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={rank === id} onClick={() => setRank(id)} className={cn("h-7 rounded-full px-3 text-[12.5px]", rank === id ? "bg-(--m-surface) font-semibold shadow-(--m-shadow)" : "text-(--m-muted)")} data-testid={`fin-rank-${id}`}>
                {label}
              </button>
            ))}
          </div>
        }
      >
        {rank === "ingresos" ? (
          <Ranking rows={rows} tone="in" currency={company.currency} empty="No entró dinero en estos 30 días." detail={(row) => `${formatBps(row.shareBps)} del total`} testId="fin-top-income" />
        ) : (
          <Ranking rows={rows} tone="out" currency={company.currency} empty="No hubo gastos en estos 30 días." detail={(row) => row.category} testId="fin-top-expense" />
        )}
      </Panel>

      <Panel title="Qué mejorar" detail="Fugas que detectó Serbell" icon={<Sparkles className="size-3.5 text-(--m-primary)" strokeWidth={2} />} testId="fin-improve">
        {leaks.length ? (
          <ul className="divide-y divide-(--m-border)" data-testid="fin-leaks">
            {leaks.map((leak) => (
              <li key={leak.id}>
                <Link href={leak.href} className="flex items-start gap-3 px-4 py-3 active:bg-(--m-sunken)" data-testid={`fin-leak-${leak.id}`}>
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] bg-(--m-warning-soft) text-(--m-warning-strong)">{LEAK_ICON[leak.id]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="num block text-[14.5px] font-semibold leading-snug">{leak.title}</span>
                    <span className="num mt-0.5 block text-[12.5px] leading-snug text-(--m-muted)">{leak.detail}</span>
                    <span className="mt-1 inline-flex items-center text-[12.5px] font-medium text-(--m-primary)">{leak.action}<ChevronRight className="size-3.5" /></span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 pb-4 text-[13.5px] text-(--m-muted)" data-testid="fin-leaks-none">No detecté fugas. Te aviso si aparece algo.</p>
        )}
      </Panel>

      <Card className="overflow-hidden">
        <RowLink href="/app/finanzas?vista=rentabilidad" icon={<PieChart className="size-[18px]" strokeWidth={1.7} />} title="Cuánto deja cada proyecto" detail={activeProjects === 1 ? "1 proyecto activo" : `${activeProjects} proyectos activos`} testId="fin-rentabilidad" />
      </Card>
      <TaxSummary company={company} />
    </div>
  );
}

const LEAK_ICON: Record<Leak["id"], React.ReactNode> = {
  receipts: <ReceiptText className="size-4" strokeWidth={1.8} />,
  overdue: <Clock className="size-4" strokeWidth={1.8} />,
  budget: <TrendingUp className="size-4" strokeWidth={1.8} />,
  card: <CreditCard className="size-4" strokeWidth={1.8} />,
  growth: <TrendingUp className="size-4" strokeWidth={1.8} />,
};

function Panel({ title, detail, href, link, icon, action, testId, children }: { title: string; detail?: string; href?: string; link?: string; icon?: React.ReactNode; action?: React.ReactNode; testId: string; children: React.ReactNode }) {
  return (
    <section className="mx-5 overflow-hidden rounded-[22px] bg-(--m-surface) shadow-(--m-shadow)" data-testid={testId}>
      <header className="flex min-h-12 items-center justify-between gap-3 px-4 pb-2 pt-3.5">
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 text-[15px] font-semibold">{icon}{title}</span>
          {detail ? <span className="block truncate text-[12px] text-(--m-muted)">{detail}</span> : null}
        </span>
        {action ?? (href ? (
          <Link href={href} className="flex shrink-0 items-center text-[13px] font-medium text-(--m-primary)">{link}<ChevronRight className="size-3.5" /></Link>
        ) : null)}
      </header>
      {children}
    </section>
  );
}

function CashFlow({ buckets, revenueCents, spentCents, currency }: { buckets: ReturnType<typeof flowBuckets>; revenueCents: number; spentCents: number; currency: ActiveCompany["currency"] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const money = (cents: number) => formatMoney(cents, currency);
  const maxIn = Math.max(0, ...buckets.map((row) => row.inCents));
  const maxOut = Math.max(0, ...buckets.map((row) => row.outCents));
  const perCent = 112 / Math.max(1, maxIn + maxOut);
  const focus = picked === null ? null : buckets[picked];
  const height = (cents: number) => (cents ? Math.max(3, Math.round(cents * perCent)) : 0);
  return (
    <div className="px-4 pb-4">
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="flex gap-5">
          <span>
            <span className="flex items-center gap-1.5 text-[12px] text-(--m-muted)"><span className="size-2 rounded-full bg-(--m-primary)" />Ingresos</span>
            <span className="num text-[15px] font-semibold" data-testid="fin-total-in">+{money(focus ? focus.inCents : revenueCents)}</span>
          </span>
          <span>
            <span className="flex items-center gap-1.5 text-[12px] text-(--m-muted)"><span className="size-2 rounded-full bg-(--m-chart-out)" />Gastos</span>
            <span className="num text-[15px] font-semibold" data-testid="fin-total-out">−{money(focus ? focus.outCents : spentCents)}</span>
          </span>
        </div>
        <span className="num pb-0.5 text-right text-[12px] text-(--m-muted)" data-testid="fin-flow-range">
          {focus ? `${formatShortDay(focus.from)} – ${formatShortDay(focus.to)}` : "Toca una barra"}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-5 gap-2" role="group" aria-label="Ingresos y gastos por periodo">
        {buckets.map((row, index) => {
          const lit = picked === null ? index === buckets.length - 1 : picked === index;
          return (
            <button
              key={row.from}
              type="button"
              aria-pressed={picked === index}
              aria-label={`${formatShortDay(row.from)} a ${formatShortDay(row.to)}: ingresos ${money(row.inCents)}, gastos ${money(row.outCents)}`}
              onClick={() => setPicked(picked === index ? null : index)}
              className="flex flex-col items-center"
              data-testid="fin-flow-bar"
            >
              <span className="flex w-full items-end justify-center" style={{ height: Math.max(8, Math.round(maxIn * perCent)) }}>
                <span className={cn("w-full max-w-[34px] rounded-t-[6px] bg-(--m-primary) transition-opacity", !lit && "opacity-25")} style={{ height: height(row.inCents) }} />
              </span>
              <span className="h-px w-full bg-(--m-border)" />
              <span className="flex w-full items-start justify-center" style={{ height: Math.max(8, Math.round(maxOut * perCent)) }}>
                <span className={cn("w-full max-w-[34px] rounded-b-[6px] bg-(--m-chart-out) transition-opacity", !lit && "opacity-35")} style={{ height: height(row.outCents) }} />
              </span>
              <span className={cn("num mt-1 text-[11px]", lit ? "font-semibold text-(--m-text)" : "text-(--m-faint)")}>{formatShortDay(row.from)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

type Part = { label: string; cents: number; className: string; text: string };

function OpenRow({ href, testId, title, count, value, parts, money }: { href: string; testId: string; title: string; count: string; value: string; parts: Part[]; money: (cents: number) => string }) {
  const total = parts.reduce((sum, part) => sum + part.cents, 0);
  const shown = parts.filter((part) => part.cents > 0);
  return (
    <Link href={href} className="block px-4 py-3 active:bg-(--m-sunken)" data-testid={testId}>
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-[14.5px] font-medium">{title} <span className="num text-[12.5px] font-normal text-(--m-muted)">· {count}</span></span>
        <span className="flex items-center gap-1">
          <span className="num text-[17px] font-semibold">{value}</span>
          <ChevronRight className="size-4 text-(--m-faint)" />
        </span>
      </span>
      <span className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full bg-(--m-sunken)">
        {total ? shown.map((part) => <span key={part.label} className={cn("h-full", part.className)} style={{ width: `${(part.cents * 100) / total}%` }} />) : null}
      </span>
      <span className="num mt-1.5 flex flex-wrap gap-x-3 text-[12px]">
        {shown.length ? shown.map((part) => <span key={part.label} className={part.text}>{part.label} {money(part.cents)}</span>) : <span className="text-(--m-muted)">Nada pendiente</span>}
      </span>
    </Link>
  );
}

function Statement({ company }: { company: ActiveCompany }) {
  const months = monthlyFlows(company.transactions, company.today);
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked ?? months.at(-1)?.month ?? company.today.slice(0, 7);
  const money = (cents: number) => formatMoney(cents, company.currency);
  const win = monthWindows(month, company.today);
  const pnl = profitAndLoss(company.transactions, win.from, win.to);
  const before = profitAndLoss(company.transactions, win.previousFrom, win.previousTo);
  const firstDay = company.transactions.reduce((min, tx) => (tx.day < min ? tx.day : min), company.today);
  const change = win.previousFrom >= firstDay ? changeBps(pnl.netCents, before.netCents) : null;
  const pct = (cents: number) => (pnl.revenueCents ? formatBps(Math.round((cents * 10_000) / pnl.revenueCents)) : "—");
  return (
    <div data-testid="fin-pnl">
      <div className="mx-5 mt-4 flex gap-2" role="tablist" aria-label="Mes">
        {months.map((row) => (
          <button
            key={row.month}
            type="button"
            role="tab"
            aria-selected={row.month === month}
            onClick={() => setPicked(row.month)}
            className={cn("h-8 rounded-full px-3.5 text-[13.5px] capitalize", row.month === month ? "bg-(--m-text) font-medium text-(--m-surface)" : "bg-(--m-surface) text-(--m-muted)")}
            data-testid={`fin-month-${row.month}`}
          >
            {row.label}
          </button>
        ))}
      </div>

      <Card className="mt-3 overflow-hidden shadow-(--m-shadow)">
        <div className="border-b border-(--m-border) px-4 pb-3 pt-4">
          <p className="text-[17px] font-semibold">Estado de resultados</p>
          <p className="text-[12.5px] text-(--m-muted)">{company.legalName} · del 1 al {win.days} de {win.name} de {month.slice(0, 4)}</p>
        </div>
        <div className="flex justify-end gap-3 px-4 pb-1 pt-2.5 text-[11px] font-medium uppercase tracking-wide text-(--m-faint)">
          <span className="w-[96px] text-right">Monto</span>
          <span className="w-[48px] text-right">%</span>
        </div>

        <StatementHeading label="Ingresos" />
        {pnl.revenue.map((line) => <StatementLine key={line.name} name={line.name} value={money(line.cents)} pct={pct(line.cents)} />)}
        <StatementSubtotal label="Total ingresos" value={money(pnl.revenueCents)} pct={pnl.revenueCents ? "100%" : "—"} testId="pnl-revenue" />

        <StatementHeading label="Costos de obra" />
        {pnl.cost.map((line) => <StatementLine key={line.name} name={line.name} value={money(line.cents)} pct={pct(line.cents)} />)}
        <StatementSubtotal label="Total costos" value={money(pnl.costCents)} pct={pct(pnl.costCents)} testId="pnl-cost" />
        <StatementResult label="Utilidad bruta" value={money(pnl.grossCents)} pct={pct(pnl.grossCents)} negative={pnl.grossCents < 0} testId="pnl-gross" />

        <StatementHeading label="Gastos del negocio" />
        {pnl.opex.map((line) => <StatementLine key={line.name} name={line.name} value={money(line.cents)} pct={pct(line.cents)} />)}
        <StatementSubtotal label="Total gastos" value={money(pnl.opexCents)} pct={pct(pnl.opexCents)} testId="pnl-opex" />
        <StatementResult label="Utilidad neta" value={money(pnl.netCents)} pct={pct(pnl.netCents)} negative={pnl.netCents < 0} strong testId="pnl-net" />
      </Card>
      <p className="num mx-6 mt-2.5 text-[12px] leading-relaxed text-(--m-muted)">
        {change !== null ? `La utilidad neta ${change >= 0 ? "subió" : "bajó"} ${formatBps(Math.abs(change))} contra ${win.previousName}${win.partial ? " a la misma fecha" : ""}. ` : ""}
        Calculado con los movimientos de tus bancos y sus categorías. Préstamos, equipo y movimientos del dueño van al balance.
      </p>
    </div>
  );
}

function StatementHeading({ label }: { label: string }) {
  return <p className="px-4 pb-1 pt-3 text-[12.5px] font-semibold uppercase tracking-wide text-(--m-muted)">{label}</p>;
}

function StatementLine({ name, value, pct }: { name: string; value: string; pct: string }) {
  return (
    <div className="flex items-baseline gap-3 py-1.5 pl-7 pr-4 text-[14px]">
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <span className="num w-[96px] text-right">{value}</span>
      <span className="num w-[48px] text-right text-[12.5px] text-(--m-muted)">{pct}</span>
    </div>
  );
}

function StatementSubtotal({ label, value, pct, testId }: { label: string; value: string; pct: string; testId: string }) {
  return (
    <div className="mx-4 mt-1 flex items-baseline gap-3 border-t border-(--m-border) py-2 text-[14.5px] font-semibold" data-testid={testId}>
      <span className="min-w-0 flex-1">{label}</span>
      <span className="num w-[96px] text-right" data-testid={`${testId}-value`}>{value}</span>
      <span className="num w-[48px] text-right text-[12.5px] font-medium text-(--m-muted)">{pct}</span>
    </div>
  );
}

function StatementResult({ label, value, pct, negative, strong = false, testId }: { label: string; value: string; pct: string; negative: boolean; strong?: boolean; testId: string }) {
  return (
    <div className={cn("mt-1 flex items-baseline gap-3 px-4", strong ? "bg-(--m-select)/60 py-3.5" : "bg-(--m-sunken)/50 py-2.5")} data-testid={testId}>
      <span className={cn("min-w-0 flex-1 font-semibold", strong ? "text-[16px]" : "text-[15px]")}>{label}</span>
      <span className={cn("num w-[96px] text-right font-semibold", strong ? "text-[17px]" : "text-[15px]", negative && "text-(--m-error)")} data-testid={`${testId}-value`}>{value}</span>
      <span className="num w-[48px] text-right text-[12.5px] font-medium text-(--m-muted)">{pct}</span>
    </div>
  );
}

function Balance({ company }: { company: ActiveCompany }) {
  const money = (cents: number) => formatMoney(cents, company.currency);
  const sheet = balanceSheet({ ...company, taxOwedCents: salesTaxSummary(company.app).chargedCents }, company.today);
  const accounts = new Map(company.accounts.map((account) => [account.id, account]));
  const top = Math.max(sheet.assets.totalCents, sheet.liabilities.totalCents + Math.max(0, sheet.equity.totalCents), 1);
  const balanced = sheet.assets.totalCents === sheet.liabilities.totalCents + sheet.equity.totalCents;
  const hrefOf = (line: BalanceLine) =>
    accounts.has(line.id) ? banksHref(line.id) : line.id === "receivables" ? "/app/finanzas?vista=cobrar" : line.id === "payables" ? "/app/finanzas?vista=pagar" : line.id.startsWith("cat:") ? "/app/bancos" : null;
  const row = (line: BalanceLine, testId: string) => <BalanceRow key={line.id} line={line} href={hrefOf(line)} account={accounts.get(line.id)} money={money} testId={testId} />;
  return (
    <div data-testid="fin-balance">
      <Card className="mt-4 px-5 pb-5 pt-4 shadow-(--m-shadow)">
        <p className="text-[13px] text-(--m-muted)">Capital contable · hoy</p>
        <p className={cn("num display mt-0.5 text-[38px] font-semibold leading-tight tracking-tight", sheet.equity.totalCents < 0 && "text-(--m-error)")} data-testid="bal-equity">{money(sheet.equity.totalCents)}</p>
        <p className="text-[12.5px] text-(--m-muted)">Lo que vale tu empresa: lo que tiene menos lo que debe</p>
        <div className="mt-4 space-y-2">
          <div className="flex h-7 overflow-hidden rounded-lg">
            <span className="flex items-center bg-(--m-primary) px-2 text-[11.5px] font-medium text-(--m-on-primary)" style={{ width: `${(sheet.assets.totalCents / top) * 100}%` }}>Activos</span>
          </div>
          <div className="flex h-7 gap-0.5 overflow-hidden rounded-lg">
            <span className="flex min-w-0 items-center truncate bg-(--m-chart-out) px-2 text-[11.5px] font-medium text-white" style={{ width: `${(sheet.liabilities.totalCents / top) * 100}%` }}>Pasivos</span>
            {sheet.equity.totalCents > 0 ? <span className="flex min-w-0 items-center truncate bg-(--m-positive) px-2 text-[11.5px] font-medium text-white" style={{ width: `${(sheet.equity.totalCents / top) * 100}%` }}>Capital</span> : null}
          </div>
        </div>
        <div className="num mt-3 grid grid-cols-3 gap-2 text-[12px]">
          <span><span className="block text-(--m-muted)">Activos</span><span className="text-[14px] font-semibold">{money(sheet.assets.totalCents)}</span></span>
          <span><span className="block text-(--m-muted)">Pasivos</span><span className="text-[14px] font-semibold">{money(sheet.liabilities.totalCents)}</span></span>
          <span><span className="block text-(--m-muted)">Capital</span><span className="text-[14px] font-semibold">{money(sheet.equity.totalCents)}</span></span>
        </div>
        {balanced ? (
          <p className="mt-3 flex items-center gap-1.5 text-[12px] text-(--m-positive)" data-testid="bal-check"><Check className="size-3.5" strokeWidth={2.4} /> Cuadra: activos = pasivos + capital</p>
        ) : null}
      </Card>

      <SectionHead title="Activos" detail="Lo que tiene la empresa" />
      <Card className="overflow-hidden">
        <BalanceGroup label="Circulante" cents={sheet.assets.currentCents} money={money} />
        {sheet.assets.current.map((line) => row(line, "bal-asset"))}
        <BalanceGroup label="Fijo" cents={sheet.assets.fixedCents} money={money} />
        {sheet.assets.fixed.length ? sheet.assets.fixed.map((line) => row(line, "bal-asset")) : <BalanceEmpty text="Clasifica una compra como Equipo o Vehículos y aparece aquí." />}
        <BalanceTotal label="Total activos" value={money(sheet.assets.totalCents)} testId="bal-assets" />
      </Card>

      <SectionHead title="Pasivos" detail="Lo que debe la empresa" />
      <Card className="overflow-hidden">
        <BalanceGroup label="Corto plazo" cents={sheet.liabilities.shortTermCents} money={money} />
        {sheet.liabilities.shortTerm.map((line) => row(line, "bal-debt"))}
        <BalanceGroup label="Largo plazo" cents={sheet.liabilities.longTermCents} money={money} />
        {sheet.liabilities.longTerm.length ? sheet.liabilities.longTerm.map((line) => row(line, "bal-debt")) : <BalanceEmpty text="Clasifica un depósito como Préstamo y aparece aquí." />}
        <BalanceTotal label="Total pasivos" value={money(sheet.liabilities.totalCents)} testId="bal-debts" />
      </Card>

      <SectionHead title="Capital" detail="Lo que es del dueño" />
      <Card className="overflow-hidden">
        {sheet.equity.lines.map((line) => row(line, "bal-equity-line"))}
        <BalanceTotal label="Total capital" value={money(sheet.equity.totalCents)} testId="bal-equity-total" />
        <div className="flex h-[50px] items-center justify-between border-t border-(--m-border) px-4">
          <span className="text-[14px] text-(--m-muted)">Pasivos + capital</span>
          <span className="num text-[15px] font-semibold">{money(sheet.liabilities.totalCents + sheet.equity.totalCents)}</span>
        </div>
      </Card>
      <p className="mx-6 mt-3 text-[12px] leading-relaxed text-(--m-muted)">
        Se arma con tus bancos, tus facturas y las categorías de tus movimientos. El equipo se muestra a costo, sin depreciación.{" "}
        <Link href="/app/categorias" className="font-medium text-(--m-primary)" data-testid="bal-categories">Ver categorías</Link>
      </p>
    </div>
  );
}

function BalanceGroup({ label, cents, money }: { label: string; cents: number; money: (cents: number) => string }) {
  return (
    <div className="flex items-center justify-between bg-(--m-sunken)/50 px-4 py-1.5 text-[12px] font-medium uppercase tracking-wide text-(--m-muted)">
      <span>{label}</span>
      <span className="num normal-case">{money(cents)}</span>
    </div>
  );
}

function BalanceEmpty({ text }: { text: string }) {
  return <p className="px-4 py-3 text-[13px] text-(--m-muted)">{text}</p>;
}

function BalanceRow({ line, href, account, money, testId }: { line: BalanceLine; href: string | null; account?: ActiveCompany["accounts"][number]; money: (cents: number) => string; testId: string }) {
  const body = (
    <>
      {account ? <BankLogo institution={account.institution} size={28} /> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px]">{line.name}</span>
        {line.detail ? <span className="num block truncate text-[12px] text-(--m-muted)">{line.detail}</span> : null}
      </span>
      <span className={cn("num shrink-0 text-[15px]", line.cents < 0 && "text-(--m-error)")}>{money(line.cents)}</span>
      {href ? <ChevronRight className="size-4 shrink-0 text-(--m-faint)" /> : <span className="w-4 shrink-0" />}
    </>
  );
  const className = "flex items-center gap-3 border-b border-(--m-border) px-4 py-2.5";
  return href ? (
    <Link href={href} className={cn(className, "active:bg-(--m-sunken)")} data-testid={testId}>{body}</Link>
  ) : (
    <div className={className} data-testid={testId}>{body}</div>
  );
}

function BalanceTotal({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="flex h-[50px] items-center justify-between bg-(--m-select)/50 px-4">
      <span className="text-[15px] font-semibold">{label}</span>
      <span className="num text-[16px] font-semibold" data-testid={testId}>{value}</span>
    </div>
  );
}

function SectionHead({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-6 pb-2 pt-6">
      <h2 className="text-[16px] font-semibold">{title}</h2>
      <span className="truncate text-[12px] text-(--m-muted)">{detail}</span>
    </div>
  );
}

function Ranking({ rows, tone, currency, empty, detail, testId }: {
  rows: ReturnType<typeof topCustomers>;
  tone: "in" | "out";
  currency: ActiveCompany["currency"];
  empty: string;
  detail: (row: ReturnType<typeof topCustomers>[number]) => string;
  testId: string;
}) {
  if (!rows.length) return <p className="px-4 pb-4 text-[13.5px] text-(--m-muted)">{empty}</p>;
  const top = rows[0].cents;
  return (
    <div className="divide-y divide-(--m-border) pb-1">
      {rows.map((row, index) => (
        <div key={row.name} className="flex items-center gap-3 px-4 py-2.5" data-testid={testId}>
          <span className="num w-4 shrink-0 text-center text-[12.5px] font-medium text-(--m-muted)">{index + 1}</span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-3">
              <span className="truncate text-[14.5px] font-medium">{row.name}</span>
              <span className={cn("num shrink-0 text-[14.5px] font-semibold", tone === "in" && "text-(--m-positive)")}>{formatMoney(row.cents, currency)}</span>
            </span>
            <span className="mt-1 flex items-center gap-2">
              <span className="h-1 flex-1 overflow-hidden rounded-full bg-(--m-sunken)">
                <span className={cn("block h-full rounded-full", tone === "in" ? "bg-(--m-positive)" : "bg-(--m-chart-out)")} style={{ width: `${Math.round((row.cents / top) * 100)}%` }} />
              </span>
              <span className="w-[42%] shrink-0 truncate text-right text-[11.5px] text-(--m-muted)">{detail(row)}</span>
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

function TaxSummary({ company }: { company: ActiveCompany }) {
  const money = (cents: number) => formatMoney(cents, company.currency);
  const tax = salesTaxSummary(company.app);
  const empty = tax.paidCount === 0 && tax.chargedCount === 0;
  return (
    <div data-testid="fin-tax">
      <SectionLabel>Impuestos (sales tax)</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        {empty ? (
          <p className="px-4 py-3.5 text-[14.5px] leading-snug text-(--m-muted)">Aún no hay impuestos registrados. Se suman al guardar tickets o emitir facturas con impuesto.</p>
        ) : (
          <>
            <div className="flex items-center justify-between px-4 py-3.5">
              <span>
                <span className="block text-[15.5px]">Pagado en compras</span>
                <span className="text-[13px] text-(--m-muted)">{tax.paidCount === 1 ? "1 ticket o gasto" : `${tax.paidCount} tickets y gastos`}</span>
              </span>
              <span className="num text-[15.5px]" data-testid="tax-paid">{money(tax.paidCents)}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3.5">
              <span>
                <span className="block text-[15.5px]">Cobrado en facturas</span>
                <span className="text-[13px] text-(--m-muted)">Se entera al estado de NY</span>
              </span>
              <span className="num text-[15.5px]" data-testid="tax-charged">{money(tax.chargedCents)}</span>
            </div>
          </>
        )}
      </Card>
      <p className="mx-6 mt-2 text-[12px] text-(--m-muted)">Solo cuenta lo registrado en Serbell. Tu contador confirma qué se declara.</p>
    </div>
  );
}

function Totals({ items }: { items: { label: string; value: string; tone?: "error" | "warning" }[] }) {
  return (
    <div className="mx-6 grid grid-cols-2 divide-x divide-(--m-border)">
      {items.map((item, index) => (
        <div key={item.label} className={cn(index > 0 && "pl-5")}>
          <p className="text-[13px] text-(--m-muted)">{item.label}</p>
          <p className={cn("num display mt-0.5 text-[26px] font-semibold", item.tone === "error" && "text-(--m-error)", item.tone === "warning" && "text-(--m-warning)")}>{item.value}</p>
        </div>
      ))}
    </div>
  );
}

function Receivables({ company }: { company: ActiveCompany }) {
  const money = (cents: number) => formatMoney(cents, company.currency);
  const ar = receivables(company.invoices, company.today);
  const [reminder, setReminder] = useState<Invoice | null>(null);
  const [copied, setCopied] = useState(false);
  const paid = company.invoices.filter((invoice) => invoiceStatus(invoice, company.today) === "paid");
  return (
    <div data-testid="vista-cobrar">
      <ScreenTitle title="Por cobrar" back="/app/finanzas">
        <Link href="/app/facturas/nueva" className="-mr-2 mb-1 flex h-10 items-center gap-1 rounded-full px-3 text-[15px] font-medium text-(--m-primary)" data-testid="invoice-new-link">
          <Plus className="size-[18px]" strokeWidth={2} /> Factura
        </Link>
      </ScreenTitle>
      <Totals items={[{ label: "Pendiente", value: money(ar.openCents) }, { label: "Vencido", value: money(ar.overdueCents), tone: ar.overdueCents ? "error" : undefined }]} />
      <SectionLabel>Facturas abiertas</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        {ar.open.map((invoice) => {
          const status = invoiceStatus(invoice, company.today);
          return (
            <div key={invoice.id} className="px-4 py-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[15.5px] font-medium">{invoice.customer}</p>
                  <p className="text-[13px] text-(--m-muted)">{invoice.number} · {relativeDue(company.today, invoice.dueOn)}</p>
                </div>
                <div className="text-right">
                  <p className="num text-[15.5px] font-semibold">{money(openCents(invoice))}</p>
                  {invoice.paidCents > 0 ? <p className="num text-[12px] text-(--m-muted)">de {money(invoice.totalCents)}</p> : null}
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <Pill tone={status === "overdue" ? "error" : status === "partially_paid" ? "warning" : "neutral"}>{INVOICE_STATUS_LABEL[status]}</Pill>
                {status === "overdue" ? (
                  <button type="button" onClick={() => { setCopied(false); setReminder(invoice); }} className="h-9 rounded-full px-3 text-[14px] font-medium text-(--m-primary)" data-testid="reminder-open">
                    Revisar recordatorio
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </Card>
      <SectionLabel>Cobrado</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        {paid.map((invoice) => (
          <div key={invoice.id} className="flex items-center justify-between px-4 py-3">
            <span>
              <span className="block text-[15px]">{invoice.customer}</span>
              <span className="text-[13px] text-(--m-muted)">{invoice.number}</span>
            </span>
            <span className="num text-[15px] text-(--m-positive)">{money(invoice.paidCents)}</span>
          </div>
        ))}
      </Card>
      <Sheet open={reminder !== null} onClose={() => setReminder(null)} title="Recordatorio de cobro" testId="reminder-sheet">
        {reminder ? (
          <div className="pb-2">
            <p className="rounded-2xl bg-(--m-sunken) px-4 py-3.5 text-[15px] leading-relaxed">{reminderMessage(reminder, company)}</p>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(reminderMessage(reminder, company)).then(() => setCopied(true), () => setCopied(false));
              }}
              className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-(--m-primary) text-[15px] font-medium text-(--m-on-primary)"
            >
              <Copy className="size-4" /> {copied ? "Copiado" : "Copiar texto"}
            </button>
            <p className="mt-3 text-center text-[12px] text-(--m-muted)">Enviarlo desde Serbell por correo llega en la fase 2.</p>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}

function Payables({ company }: { company: ActiveCompany }) {
  const money = (cents: number) => formatMoney(cents, company.currency);
  const ap = payables(company.bills, company.today);
  return (
    <div data-testid="vista-pagar">
      <ScreenTitle title="Por pagar" back="/app/finanzas" />
      <Totals items={[{ label: "Pendiente", value: money(ap.openCents) }, { label: "Esta semana", value: money(ap.dueSoonCents), tone: ap.dueSoonCents ? "warning" : undefined }]} />
      <SectionLabel>Bills</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        {ap.open.map((bill) => (
          <div key={bill.id} className="flex items-start justify-between gap-3 px-4 py-3.5">
            <div className="min-w-0">
              <p className="truncate text-[15.5px] font-medium">{bill.vendor}</p>
              <p className="text-[13px] text-(--m-muted)">{bill.concept}</p>
              <p className="mt-1 text-[13px] text-(--m-warning)">{relativeDue(company.today, bill.dueOn)}</p>
            </div>
            <p className="num text-[15.5px] font-semibold">{money(openCents(bill))}</p>
          </div>
        ))}
      </Card>
      <p className="mx-6 mt-4 text-[12.5px] text-(--m-muted)">Serbell no hace pagos. Registrar un pago y ligarlo al movimiento del banco llega en la fase 2.</p>
    </div>
  );
}

function Profitability({ company }: { company: ActiveCompany }) {
  const money = (cents: number) => formatMoney(cents, company.currency);
  return (
    <div data-testid="vista-rentabilidad">
      <ScreenTitle title="Rentabilidad" back="/app/finanzas" />
      <div className="space-y-3">
        {company.projects.filter((project) => project.status === "active").map((project) => {
          const profit = projectProfit(project, company.invoices);
          const used = Math.min(100, Math.round((profit.directCostCents * 100) / project.budgetCents));
          return (
            <Link key={project.id} href={`/app/proyectos/${project.id}`} className="press mx-5 block rounded-[22px] bg-(--m-surface) px-5 py-4" data-testid="profit-card">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[17px] font-semibold">{project.name}</p>
                  <p className="text-[13px] text-(--m-muted)">{project.customer}</p>
                </div>
                <Pill tone={profit.overBudgetCents ? "warning" : "positive"}>{profit.overBudgetCents ? "Sobre presupuesto" : "En presupuesto"}</Pill>
              </div>
              <p className="num display mt-3 text-[28px] font-semibold" data-testid={`profit-${project.id}`}>{money(profit.directProfitCents)}</p>
              <p className="text-[13px] text-(--m-muted)">Utilidad directa · margen {formatBps(profit.marginBps)}</p>
              <dl className="mt-4 grid grid-cols-2 gap-y-2 text-[14px]">
                <dt className="text-(--m-muted)">Facturado</dt><dd className="num text-right">{money(profit.invoicedCents)}</dd>
                <dt className="text-(--m-muted)">Cobrado</dt><dd className="num text-right">{money(profit.collectedCents)}</dd>
                <dt className="text-(--m-muted)">Costos directos</dt><dd className="num text-right">{money(profit.directCostCents)}</dd>
                <dt className="text-(--m-muted)">Presupuesto de costos</dt><dd className="num text-right">{money(profit.budgetCents)}</dd>
              </dl>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-(--m-sunken)">
                <div className={cn("h-full rounded-full", profit.overBudgetCents ? "bg-(--m-warning)" : "bg-(--m-primary)")} style={{ width: `${used}%` }} />
              </div>
              {profit.overBudgetCents ? <p className="mt-2 text-[13px] text-(--m-warning)">{money(profit.overBudgetCents)} arriba del presupuesto</p> : null}
            </Link>
          );
        })}
      </div>
      <p className="mx-6 mt-4 text-[12.5px] text-(--m-muted)">La utilidad directa de un proyecto no es la utilidad neta de la empresa: no incluye renta, seguros ni otros gastos generales.</p>
    </div>
  );
}
