"use client";

import { ArrowDownLeft, ArrowUpRight, Check, ChevronRight, Copy, PieChart, Plus } from "lucide-react";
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
import { relativeDue } from "@/lib/mobile/dates";
import type { Invoice } from "@/lib/mobile/demo";
import {
  INVOICE_STATUS_LABEL,
  invoiceStatus,
  moneyOutlook,
  openCents,
  payables,
  projectProfit,
  receivables,
} from "@/lib/mobile/finance";
import { reminderMessage } from "@/lib/mobile/chat-actions";
import { changeBps, monthlyFlows, monthWindows, profitAndLoss, spendingByCategory, topCustomers, type PnlLine } from "@/lib/mobile/pnl";
import { formatBps, formatMoney, formatSignedMoney } from "@/lib/mobile/money";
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
    router.replace(id === "pnl" ? "/app/finanzas" : `/app/finanzas?seccion=${id}`, { scroll: false });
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
      {seccion === "pnl" ? <ProfitAndLoss company={company} /> : null}
      {seccion === "balance" ? <Balance company={company} /> : null}
      {seccion === "flujo" ? <Upcoming company={company} /> : null}
    </div>
  );
}

const SPEND_COLORS = ["#3d6a99", "#6f9fd0", "#c4923f", "#8b7fc6", "#4f9e96", "#a3adb8"];

function ProfitAndLoss({ company }: { company: ActiveCompany }) {
  const months = monthlyFlows(company.transactions, company.today);
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked ?? months.at(-1)?.month ?? company.today.slice(0, 7);
  const money = (cents: number) => formatMoney(cents, company.currency);
  const win = monthWindows(month, company.today);
  const pnl = profitAndLoss(company.transactions, win.from, win.to);
  const before = profitAndLoss(company.transactions, win.previousFrom, win.previousTo);
  const spending = spendingByCategory(company.transactions, win.from, win.to);
  const payers = topCustomers(company.transactions, win.from, win.to, 50);
  const customers = payers.slice(0, 4);
  const spentCents = pnl.costCents + pnl.opexCents;
  const firstDay = company.transactions.reduce((min, tx) => (tx.day < min ? tx.day : min), company.today);
  const comparable = win.previousFrom >= firstDay;
  const net = comparable ? changeBps(pnl.netCents, before.netCents) : null;
  return (
    <div data-testid="fin-pnl">
      <Card className="mt-4 overflow-hidden px-5 pb-4 pt-4 shadow-(--m-shadow)">
        <p className="text-[13px] text-(--m-muted)">
          Utilidad de <span className="font-medium text-(--m-text)">{win.name}</span>{win.partial ? ` · al día ${win.days}` : ""}
        </p>
        <div className="mt-0.5 flex items-center gap-2.5">
          <span className={cn("num display text-[38px] font-semibold leading-tight tracking-tight", pnl.netCents < 0 && "text-(--m-error)")} data-testid="fin-net-top">{money(pnl.netCents)}</span>
          <Change bps={net} />
        </div>
        <p className="num text-[12.5px] text-(--m-muted)">{net !== null ? `vs. ${win.previousName}${win.partial ? " a la misma fecha" : ""}` : `Sin un ${win.previousName} completo para comparar`}</p>
        <MonthBars months={months} selected={month} onSelect={setPicked} currency={company.currency} />
      </Card>

      <div className="mx-5 mt-3 grid grid-cols-2 gap-3" data-testid="fin-summary">
        <Stat label="Ingresos" value={`+${money(pnl.revenueCents)}`} tone="positive" detail={payers.length ? (payers.length === 1 ? "De 1 cliente" : `De ${payers.length} clientes`) : "Sin cobros"} testId="fin-income" />
        <Stat label="Gastos" value={`−${money(spentCents)}`} detail="Obra y negocio" testId="fin-spent" />
        <Stat label="Margen bruto" value={pnl.grossMarginBps !== null ? formatBps(pnl.grossMarginBps) : "—"} detail="Tras costos de obra" />
        <Stat label="Margen neto" value={pnl.netMarginBps !== null ? formatBps(pnl.netMarginBps) : "—"} detail="Lo que te queda" />
      </div>

      <SectionHead title="¿En qué se fue el dinero?" detail={win.name} />
      <Card className="px-5 py-4">
        {spending.length ? (
          <div className="flex items-center gap-5" data-testid="fin-spending">
            <Donut lines={spending} total={spentCents} currency={company.currency} />
            <ul className="min-w-0 flex-1 space-y-2">
              {spending.map((line, index) => (
                <li key={line.name} className="flex items-center gap-2 text-[13px]">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: SPEND_COLORS[index % SPEND_COLORS.length] }} />
                  <span className="min-w-0 flex-1 truncate">{line.name}</span>
                  <span className="num shrink-0 text-(--m-muted)">{spentCents ? Math.round((line.cents * 100) / spentCents) : 0}%</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="py-4 text-center text-[13.5px] text-(--m-muted)">No hubo gastos este mes.</p>
        )}
      </Card>

      <SectionHead title="¿De dónde vino?" detail="Clientes que te pagaron" />
      <Ranking rows={customers} tone="in" currency={company.currency} empty="Nadie te pagó este mes." detail={(row) => `${formatBps(row.shareBps)} de tus ventas`} testId="fin-top-customer" />

      <SectionHead title="Estado de resultados" detail={`P&L de ${win.name}`} />
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        <PnlRow label="Ventas" cents={pnl.revenueCents} lines={pnl.revenue} currency={company.currency} testId="pnl-revenue" />
        <PnlRow label="Costos de obra" sign="−" cents={pnl.costCents} lines={pnl.cost} currency={company.currency} testId="pnl-cost" />
        <PnlTotal label="Utilidad bruta" cents={pnl.grossCents} marginBps={pnl.grossMarginBps} currency={company.currency} testId="pnl-gross" />
        <PnlRow label="Gastos del negocio" sign="−" cents={pnl.opexCents} lines={pnl.opex} currency={company.currency} testId="pnl-opex" />
        <PnlTotal label="Utilidad neta" cents={pnl.netCents} marginBps={pnl.netMarginBps} currency={company.currency} strong testId="pnl-net" />
      </Card>
      <p className="mx-6 mt-2 text-[12px] text-(--m-muted)">Calculado con los movimientos de tus bancos y sus categorías.</p>
    </div>
  );
}

function MonthBars({ months, selected, onSelect, currency }: { months: ReturnType<typeof monthlyFlows>; selected: string; onSelect: (month: string) => void; currency: ActiveCompany["currency"] }) {
  if (!months.length) return <p className="py-10 text-center text-[13px] text-(--m-muted)">Conecta un banco para ver tus meses.</p>;
  const max = Math.max(...months.flatMap((row) => [row.inCents, row.outCents]), 1);
  return (
    <div className="mt-4" data-testid="fin-chart">
      <div className="flex h-[150px] items-end gap-2 border-b border-(--m-border)" role="tablist" aria-label="Mes">
        {months.map((row) => {
          const active = row.month === selected;
          return (
            <button
              key={row.month}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`${row.label}: entró ${formatMoney(row.inCents, currency)}, salió ${formatMoney(row.outCents, currency)}`}
              onClick={() => onSelect(row.month)}
              className={cn("relative flex h-full flex-1 items-end justify-center gap-1 rounded-t-xl pt-2 transition-opacity", active ? "bg-(--m-sunken)/60" : "opacity-45")}
              data-testid={`fin-month-${row.month}`}
            >
              <span className="block w-[34%] max-w-[22px] rounded-t-[6px] bg-(--m-positive)" style={{ height: `${row.inCents ? Math.max(3, (row.inCents / max) * 100) : 0}%` }} />
              <span className="block w-[34%] max-w-[22px] rounded-t-[6px] bg-(--m-chart-out)" style={{ height: `${row.outCents ? Math.max(3, (row.outCents / max) * 100) : 0}%` }} />
            </button>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-2">
        {months.map((row) => (
          <span key={row.month} className={cn("flex-1 text-center text-[12px]", row.month === selected ? "font-semibold" : "text-(--m-muted)")}>{row.label}</span>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-center gap-4 text-[11.5px] text-(--m-muted)">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--m-positive)" /> Entró</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--m-chart-out)" /> Salió</span>
        <span>Toca un mes</span>
      </div>
    </div>
  );
}

function Stat({ label, value, detail, tone, testId }: { label: string; value: string; detail: string; tone?: "positive"; testId?: string }) {
  return (
    <div className="rounded-[20px] bg-(--m-surface) px-4 py-3">
      <p className="text-[12.5px] text-(--m-muted)">{label}</p>
      <p className={cn("num mt-0.5 text-[20px] font-semibold leading-tight", tone === "positive" && "text-(--m-positive)")} data-testid={testId}>{value}</p>
      <p className="num mt-0.5 truncate text-[11.5px] text-(--m-muted)">{detail}</p>
    </div>
  );
}

function Donut({ lines, total, currency }: { lines: PnlLine[]; total: number; currency: ActiveCompany["currency"] }) {
  const r = 40;
  const length = 2 * Math.PI * r;
  const gap = lines.length > 1 ? 3 : 0;
  const parts = lines.map((line) => (total ? (line.cents / total) * length : 0));
  const starts = parts.map((_, index) => parts.slice(0, index).reduce((acc, part) => acc + part, 0));
  return (
    <span className="relative grid size-[124px] shrink-0 place-items-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--m-sunken)" strokeWidth="13" />
        {lines.map((line, index) => {
          const dash = Math.max(0, parts[index] - gap);
          return <circle key={line.name} cx="50" cy="50" r={r} fill="none" stroke={SPEND_COLORS[index % SPEND_COLORS.length]} strokeWidth="13" strokeDasharray={`${dash} ${length - dash}`} strokeDashoffset={-starts[index]} />;
        })}
      </svg>
      <span className="relative text-center leading-tight">
        <span className="block text-[11px] text-(--m-muted)">Gastos</span>
        <span className="num block text-[15px] font-semibold">{compactMoney(total)}</span>
      </span>
      <span className="sr-only">{formatMoney(total, currency)} en gastos</span>
    </span>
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

function Upcoming({ company }: { company: ActiveCompany }) {
  const money = (cents: number) => formatMoney(cents, company.currency);
  const outlook = moneyOutlook(company, company.today);
  const net = outlook.inCents - outlook.billsCents - outlook.creditCents;
  return (
    <div data-testid="fin-flujo">
      <Card className="mt-4 px-5 pb-4 pt-4 shadow-(--m-shadow)">
        <span className="text-[13px] text-(--m-muted)">Neto por venir</span>
        <p className={cn("num display mt-1 text-[36px] font-semibold leading-tight tracking-tight", net < 0 && "text-(--m-error)")} data-testid="fin-projected">{formatSignedMoney(net, company.currency)}</p>
        <p className="num text-[13px] text-(--m-muted)">
          Entra <span className="font-medium text-(--m-positive)">+{money(outlook.inCents)}</span> · Sale <span className="font-medium text-(--m-text)">−{money(outlook.billsCents + outlook.creditCents)}</span>
        </p>
      </Card>

      <SectionHead title="Lo que viene" detail="Facturas abiertas hoy" />
      <Card className="overflow-hidden">
        <FlowRow
          href="/app/finanzas?vista=cobrar"
          testId="fin-cobrar"
          direction="in"
          title="Por cobrar"
          detail={outlook.overdueInCents ? `${money(outlook.overdueInCents)} ya vencido` : "Nada vencido"}
          tone={outlook.overdueInCents ? "error" : undefined}
          value={`+${money(outlook.inCents)}`}
        />
        <FlowRow
          href="/app/finanzas?vista=pagar"
          testId="fin-pagar"
          direction="out"
          title="Por pagar"
          detail={outlook.dueSoonCents ? `${money(outlook.dueSoonCents)} esta semana` : "Nada esta semana"}
          tone={outlook.dueSoonCents ? "warning" : undefined}
          value={`−${money(outlook.billsCents)}`}
        />
        {outlook.creditCents ? (
          <FlowRow href={banksHref(company.accounts.find((account) => account.kind === "credit")?.id ?? null)} testId="fin-tarjeta" direction="out" title="Tarjeta de crédito" detail="Saldo por pagar" value={`−${money(outlook.creditCents)}`} />
        ) : null}
        <RowLink href="/app/finanzas?vista=rentabilidad" icon={<PieChart className="size-[18px]" strokeWidth={1.7} />} title="Cuánto deja cada proyecto" detail={`${company.projects.length} proyectos activos`} testId="fin-rentabilidad" />
      </Card>

      <TaxSummary company={company} />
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

function compactMoney(cents: number) {
  const dollars = cents / 100;
  if (dollars >= 1000) return `$${(dollars / 1000).toFixed(dollars >= 10_000 ? 0 : 1)}k`;
  return `$${Math.round(dollars)}`;
}

function Change({ bps }: { bps: number | null }) {
  if (bps === null) return null;
  const up = bps >= 0;
  return (
    <span className={cn("num rounded-full px-1.5 py-0.5 text-[11px] font-medium", up ? "bg-(--m-positive-soft) text-(--m-positive)" : "bg-(--m-error-soft) text-(--m-error)")}>
      {up ? "▲" : "▼"} {formatBps(Math.abs(bps))}
    </span>
  );
}

function PnlRow({ label, sign, cents, lines, change = null, currency, testId }: { label: string; sign?: string; cents: number; lines: PnlLine[]; change?: number | null; currency: ActiveCompany["currency"]; testId: string }) {
  return (
    <details className="group" data-testid={testId}>
      <summary className="flex h-[52px] cursor-pointer list-none items-center gap-2 px-4 active:bg-(--m-sunken) [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4 shrink-0 text-(--m-faint) transition-transform group-open:rotate-90" />
        <span className="flex-1 text-[15px]">{label}</span>
        <Change bps={change} />
        <span className="num text-[15px]" data-testid={`${testId}-value`}>{sign ? `${sign}` : ""}{formatMoney(cents, currency)}</span>
      </summary>
      <div className="space-y-2 bg-(--m-sunken)/50 px-4 py-3 pl-10">
        {lines.length ? (
          lines.map((line) => (
            <div key={line.name}>
              <div className="flex justify-between gap-3 text-[13.5px]">
                <span className="truncate">{line.name}</span>
                <span className="num text-(--m-muted)">{formatMoney(line.cents, currency)}</span>
              </div>
              <span className="mt-1 block h-1 overflow-hidden rounded-full bg-(--m-border)">
                <span className="block h-full rounded-full bg-(--m-faint)" style={{ width: `${cents ? Math.round((line.cents / cents) * 100) : 0}%` }} />
              </span>
            </div>
          ))
        ) : (
          <p className="text-[13px] text-(--m-muted)">Sin movimientos en este periodo.</p>
        )}
      </div>
    </details>
  );
}

function PnlTotal({ label, cents, marginBps, change = null, strong = false, currency, testId }: { label: string; cents: number; marginBps: number | null; change?: number | null; strong?: boolean; currency: ActiveCompany["currency"]; testId: string }) {
  return (
    <div className={cn("flex items-center gap-2 px-4", strong ? "h-[60px] bg-(--m-select)/60" : "h-[52px] bg-(--m-sunken)/40")} data-testid={testId}>
      <span className="flex-1">
        <span className={cn("block", strong ? "text-[15.5px] font-semibold" : "text-[15px] font-medium")}>{label}</span>
        {marginBps !== null ? <span className="block text-[11.5px] text-(--m-muted)">Margen {formatBps(marginBps)}</span> : null}
      </span>
      <Change bps={change} />
      <span className={cn("num", strong ? "text-[19px] font-semibold" : "text-[15px] font-semibold", cents < 0 && "text-(--m-error)")} data-testid={`${testId}-value`}>{formatMoney(cents, currency)}</span>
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
  if (!rows.length) return <p className="mx-6 text-[13.5px] text-(--m-muted)">{empty}</p>;
  const top = rows[0].cents;
  return (
    <Card className="divide-y divide-(--m-border) overflow-hidden">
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
    </Card>
  );
}

function FlowRow({ href, testId, direction, title, detail, tone, value }: { href: string; testId: string; direction: "in" | "out"; title: string; detail: string; tone?: "error" | "warning"; value: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 border-b border-(--m-border) px-5 py-3.5 last:border-b-0 active:bg-(--m-sunken)" data-testid={testId}>
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", direction === "in" ? "bg-(--m-positive-soft) text-(--m-positive)" : "bg-(--m-sunken) text-(--m-muted)")}>
        {direction === "in" ? <ArrowDownLeft className="size-[18px]" strokeWidth={1.8} /> : <ArrowUpRight className="size-[18px]" strokeWidth={1.8} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px]">{title}</span>
        <span className={cn("num block text-[13px]", tone === "error" ? "text-(--m-error)" : tone === "warning" ? "text-(--m-warning)" : "text-(--m-muted)")}>{detail}</span>
      </span>
      <span className={cn("num text-[16px] font-semibold", direction === "in" && "text-(--m-positive)")}>{value}</span>
      <ChevronRight className="size-[18px] shrink-0 text-(--m-faint)" />
    </Link>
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
        {company.projects.map((project) => {
          const profit = projectProfit(project, company.invoices);
          const used = Math.min(100, Math.round((profit.directCostCents * 100) / project.budgetCents));
          return (
            <Card key={project.id} className="px-5 py-4">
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
            </Card>
          );
        })}
      </div>
      <p className="mx-6 mt-4 text-[12.5px] text-(--m-muted)">La utilidad directa de un proyecto no es la utilidad neta de la empresa: no incluye renta, seguros ni otros gastos generales.</p>
    </div>
  );
}
