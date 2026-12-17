"use client";

import { ArrowDownLeft, ArrowUpRight, ChevronRight, Copy, PieChart, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { noteReplace } from "@/components/mobile/back";
import { BankLogo } from "@/components/mobile/bank-logo";
import { banksHref } from "@/components/mobile/banks-screen";
import { Card, Pill, RowLink, ScreenTitle, SectionLabel, TopBar } from "@/components/mobile/screen-bits";
import { Sheet } from "@/components/mobile/sheet";
import { useCompany, type ActiveCompany } from "@/components/mobile/use-company";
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
import { changeBps, monthlyFlows, PNL_PERIODS, pnlWindows, profitAndLoss, topCustomers, topExpenses, type PnlLine, type PnlPeriod } from "@/lib/mobile/pnl";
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

function ProfitAndLoss({ company }: { company: ActiveCompany }) {
  const [periodId, setPeriodId] = useState<PnlPeriod>("30");
  const [rank, setRank] = useState<"clientes" | "gastos">("clientes");
  const period = PNL_PERIODS.find((item) => item.id === periodId) ?? PNL_PERIODS[0];
  const money = (cents: number) => formatMoney(cents, company.currency);
  const { from, to, previousFrom, previousTo } = pnlWindows(company.today, period.days);
  const pnl = profitAndLoss(company.transactions, from, to);
  const before = profitAndLoss(company.transactions, previousFrom, previousTo);
  const months = monthlyFlows(company.transactions, company.today);
  const customers = topCustomers(company.transactions, from, to);
  const expenses = topExpenses(company.transactions, from, to);
  const share = (cents: number) => (pnl.revenueCents ? Math.max(0, (cents / pnl.revenueCents) * 100) : 0);
  const parts = [
    { label: "Costos", cents: pnl.costCents, className: "bg-(--m-chart-out)" },
    { label: "Gastos", cents: pnl.opexCents, className: "bg-(--m-faint)/60" },
    { label: "Utilidad", cents: Math.max(0, pnl.netCents), className: "bg-(--m-positive)" },
  ];
  return (
    <div data-testid="fin-pnl">
      <Card className="mt-4 px-5 pb-5 pt-4 shadow-(--m-shadow)">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] text-(--m-muted)">Utilidad neta</span>
          <div className="flex gap-0.5 rounded-full bg-(--m-sunken) p-0.5" role="tablist" aria-label="Periodo">
            {PNL_PERIODS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={item.id === periodId}
                onClick={() => setPeriodId(item.id)}
                className={cn("h-7 rounded-full px-2.5 text-[12px]", item.id === periodId ? "bg-(--m-surface) font-semibold shadow-(--m-shadow)" : "text-(--m-muted)")}
                data-testid={`fin-period-${item.id}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-1 flex items-center gap-2.5">
          <span className={cn("num display text-[36px] font-semibold leading-tight tracking-tight", pnl.netCents < 0 && "text-(--m-error)")} data-testid="fin-net-top">{money(pnl.netCents)}</span>
          <Change bps={changeBps(pnl.netCents, before.netCents)} />
        </div>
        <p className="num text-[13px] text-(--m-muted)">
          {pnl.netMarginBps !== null ? `Margen ${formatBps(pnl.netMarginBps)} · ` : ""}de {money(pnl.revenueCents)} en ventas
        </p>
        <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-(--m-sunken)" aria-hidden>
          {parts.map((part) => (part.cents ? <span key={part.label} className={cn("h-full first:rounded-l-full last:rounded-r-full", part.className)} style={{ width: `${share(part.cents)}%` }} /> : null))}
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {parts.map((part) => (
            <span key={part.label}>
              <span className="flex items-center gap-1.5 text-[11.5px] text-(--m-muted)"><span className={cn("size-2 rounded-full", part.className)} />{part.label}</span>
              <span className="num block text-[13.5px] font-medium">{money(part.cents)}</span>
            </span>
          ))}
        </div>
      </Card>

      <SectionHead title="Estado de resultados" detail={`${period.label} · según tus bancos`} />
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        <PnlRow label="Ventas" cents={pnl.revenueCents} lines={pnl.revenue} change={changeBps(pnl.revenueCents, before.revenueCents)} currency={company.currency} testId="pnl-revenue" />
        <PnlRow label="Costos de obra" sign="−" cents={pnl.costCents} lines={pnl.cost} currency={company.currency} testId="pnl-cost" />
        <PnlTotal label="Utilidad bruta" cents={pnl.grossCents} marginBps={pnl.grossMarginBps} currency={company.currency} testId="pnl-gross" />
        <PnlRow label="Gastos del negocio" sign="−" cents={pnl.opexCents} lines={pnl.opex} currency={company.currency} testId="pnl-opex" />
        <PnlTotal label="Utilidad neta" cents={pnl.netCents} marginBps={pnl.netMarginBps} change={changeBps(pnl.netCents, before.netCents)} currency={company.currency} strong testId="pnl-net" />
      </Card>

      <SectionHead title="Mes a mes" detail="Ingresos y gastos en tus bancos" />
      <Card className="px-4 pb-3 pt-3">
        <div className="flex justify-end gap-3 text-[11.5px] text-(--m-muted)">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--m-positive)" /> Ingresos</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--m-chart-out)" /> Gastos</span>
        </div>
        <FlowsChart months={months} currency={company.currency} />
      </Card>

      <div className="flex items-baseline justify-between gap-3 px-6 pb-2 pt-6">
        <div className="flex gap-4" role="tablist" aria-label="Ranking">
          {([["clientes", "Top clientes"], ["gastos", "Gastos más altos"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={rank === id} onClick={() => setRank(id)} className={cn("text-[16px]", rank === id ? "font-semibold" : "text-(--m-muted)")} data-testid={`fin-rank-${id}`}>
              {label}
            </button>
          ))}
        </div>
        <span className="shrink-0 text-[12px] text-(--m-muted)">{period.label}</span>
      </div>
      {rank === "clientes" ? (
        <Ranking rows={customers} tone="in" currency={company.currency} empty="Nadie te pagó en este periodo." detail={(row) => `${formatBps(row.shareBps)} de tus ventas`} testId="fin-top-customer" />
      ) : (
        <Ranking rows={expenses} tone="out" currency={company.currency} empty="No hubo gastos en este periodo." detail={(row) => row.category} testId="fin-top-expense" />
      )}
    </div>
  );
}

function Balance({ company }: { company: ActiveCompany }) {
  const money = (cents: number) => formatMoney(cents, company.currency);
  const outlook = moneyOutlook(company, company.today);
  const checking = company.accounts.filter((account) => account.kind === "checking");
  const credit = company.accounts.filter((account) => account.kind === "credit");
  const assetsCents = outlook.cashCents + outlook.inCents;
  const debtsCents = outlook.billsCents + outlook.creditCents;
  const equityCents = assetsCents - debtsCents;
  const top = Math.max(assetsCents, debtsCents, 1);
  return (
    <div data-testid="fin-balance">
      <Card className="mt-4 px-5 pb-5 pt-4 shadow-(--m-shadow)">
        <span className="text-[13px] text-(--m-muted)">Lo que tienes menos lo que debes</span>
        <p className={cn("num display mt-1 text-[36px] font-semibold leading-tight tracking-tight", equityCents < 0 && "text-(--m-error)")} data-testid="bal-equity">{money(equityCents)}</p>
        <p className="text-[13px] text-(--m-muted)">Capital estimado · hoy</p>
        <div className="mt-4 space-y-2.5">
          {[
            { label: "Tienes", cents: assetsCents, className: "bg-(--m-primary)" },
            { label: "Debes", cents: debtsCents, className: "bg-(--m-chart-out)" },
          ].map((row) => (
            <div key={row.label} className="flex items-center gap-3">
              <span className="w-12 shrink-0 text-[12.5px] text-(--m-muted)">{row.label}</span>
              <span className="h-3 flex-1 overflow-hidden rounded-full bg-(--m-sunken)">
                <span className={cn("block h-full rounded-full", row.className)} style={{ width: `${Math.round((row.cents / top) * 100)}%` }} />
              </span>
              <span className="num w-[84px] shrink-0 text-right text-[13.5px] font-medium">{money(row.cents)}</span>
            </div>
          ))}
        </div>
      </Card>

      <SectionHead title="Lo que tienes" detail="Activos" />
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        {checking.map((account) => (
          <Link key={account.id} href={banksHref(account.id)} className="flex items-center gap-3 px-4 py-3 active:bg-(--m-sunken)" data-testid="bal-asset">
            <BankLogo institution={account.institution} size={30} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px]">{account.name}</span>
              <span className="num text-[12.5px] text-(--m-muted)">Banco · ···{account.mask}</span>
            </span>
            <span className="num text-[15px]">{money(account.balanceCents)}</span>
          </Link>
        ))}
        <BalanceLink href="/app/finanzas?vista=cobrar" icon={<ArrowDownLeft className="size-4" strokeWidth={1.8} />} title="Por cobrar" detail={`${receivables(company.invoices, company.today).open.length} facturas abiertas`} value={money(outlook.inCents)} />
        <BalanceTotal label="Total activos" value={money(assetsCents)} testId="bal-assets" />
      </Card>

      <SectionHead title="Lo que debes" detail="Pasivos" />
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        <BalanceLink href="/app/finanzas?vista=pagar" icon={<ArrowUpRight className="size-4" strokeWidth={1.8} />} title="Por pagar" detail={`${payables(company.bills, company.today).open.length} bills abiertos`} value={money(outlook.billsCents)} />
        {credit.map((account) => (
          <Link key={account.id} href={banksHref(account.id)} className="flex items-center gap-3 px-4 py-3 active:bg-(--m-sunken)" data-testid="bal-debt">
            <BankLogo institution={account.institution} size={30} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px]">{account.name}</span>
              <span className="num text-[12.5px] text-(--m-muted)">Tarjeta · ···{account.mask}</span>
            </span>
            <span className="num text-[15px]">{money(account.balanceCents)}</span>
          </Link>
        ))}
        <BalanceTotal label="Total pasivos" value={money(debtsCents)} testId="bal-debts" />
      </Card>
      <p className="mx-6 mt-3 text-[12px] text-(--m-muted)">Balance simplificado con tus bancos y facturas. Equipo, inventario y préstamos se agregan en la fase 2.</p>
    </div>
  );
}

function BalanceLink({ href, icon, title, detail, value }: { href: string; icon: React.ReactNode; title: string; detail: string; value: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-3 active:bg-(--m-sunken)">
      <span className="grid size-[30px] shrink-0 place-items-center rounded-full bg-(--m-sunken) text-(--m-muted)">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px]">{title}</span>
        <span className="num text-[12.5px] text-(--m-muted)">{detail}</span>
      </span>
      <span className="num text-[15px]">{value}</span>
    </Link>
  );
}

function BalanceTotal({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="flex h-[50px] items-center justify-between bg-(--m-sunken)/40 px-4">
      <span className="text-[15px] font-medium">{label}</span>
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

function FlowsChart({ months, currency }: { months: ReturnType<typeof monthlyFlows>; currency: ActiveCompany["currency"] }) {
  if (!months.length) return <p className="py-8 text-center text-[13px] text-(--m-muted)">Conecta un banco para ver tus meses.</p>;
  const max = Math.max(...months.flatMap((row) => [row.inCents, row.outCents]), 1);
  const last = months.at(-1)!;
  return (
    <div data-testid="fin-chart">
      <div className="mt-4 flex h-[112px] items-end justify-around gap-2 border-b border-(--m-border)">
        {months.map((row) => (
          <div key={row.month} className="flex h-full flex-1 items-end justify-center gap-1" title={`${row.label}: entró ${formatMoney(row.inCents, currency)}, salió ${formatMoney(row.outCents, currency)}`}>
            <Column cents={row.inCents} max={max} className="bg-(--m-positive)" />
            <Column cents={row.outCents} max={max} className="bg-(--m-chart-out)" />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-around gap-2">
        {months.map((row) => (
          <span key={row.month} className={cn("flex-1 text-center text-[11.5px]", row === last ? "font-medium" : "text-(--m-muted)")}>{row.label}</span>
        ))}
      </div>
      <p className="num mt-2 text-[12.5px] text-(--m-muted)">
        Este mes: <span className="font-medium text-(--m-positive)">+{formatMoney(last.inCents, currency)}</span> · <span className="font-medium text-(--m-text)">−{formatMoney(last.outCents, currency)}</span>
      </p>
    </div>
  );
}

function Column({ cents, max, className }: { cents: number; max: number; className: string }) {
  const height = cents ? Math.max(4, Math.round((cents / max) * 100)) : 0;
  return (
    <span className="flex h-full w-[18px] flex-col items-center justify-end">
      {cents ? <span className="num mb-0.5 text-[9.5px] leading-none text-(--m-muted)">{compactMoney(cents)}</span> : null}
      <span className={cn("block w-full rounded-t-[5px]", className)} style={{ height: `${height}%` }} />
    </span>
  );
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
