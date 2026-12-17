"use client";

import { ArrowDownLeft, ArrowUpRight, ChevronRight, Copy, PieChart, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BankLogo } from "@/components/mobile/bank-logo";
import { BanksScreen, MovementsScreen } from "@/components/mobile/banks-screen";
import { Card, Pill, RowLink, ScreenTitle, SectionLabel } from "@/components/mobile/screen-bits";
import { Sheet } from "@/components/mobile/sheet";
import { useCompany, type ActiveCompany } from "@/components/mobile/use-company";
import { relativeDue } from "@/lib/mobile/dates";
import type { Invoice } from "@/lib/mobile/demo";
import {
  bankSummary,
  INVOICE_STATUS_LABEL,
  invoiceStatus,
  moneyOutlook,
  openCents,
  payables,
  periodSummary,
  projectProfit,
  receivables,
} from "@/lib/mobile/finance";
import { reminderMessage } from "@/lib/mobile/chat-actions";
import { formatBps, formatMoney } from "@/lib/mobile/money";
import type { Vista } from "@/lib/mobile/routes";
import { salesTaxSummary } from "@/lib/mobile/tax";
import { cn } from "@/lib/utils";


const PERIODS = [
  { id: "semana", label: "Últimos 7 días", short: "Semana", days: 7 },
  { id: "mes", label: "Últimos 30 días", short: "Mes", days: 30 },
  { id: "ano", label: "Último año", short: "Año", days: 365 },
] as const;

export function FinanceScreen({ vista, cuenta = null }: { vista: Vista | null; cuenta?: string | null }) {
  const company = useCompany();
  if (vista === "cobrar") return <Receivables company={company} />;
  if (vista === "pagar") return <Payables company={company} />;
  if (vista === "bancos") return <BanksScreen company={company} />;
  if (vista === "movimientos") return <MovementsScreen company={company} accountId={cuenta} />;
  if (vista === "rentabilidad") return <Profitability company={company} />;
  return <Overview company={company} />;
}

function Overview({ company }: { company: ActiveCompany }) {
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>(PERIODS[1]);
  const money = (cents: number) => formatMoney(cents, company.currency);
  const summary = periodSummary(company.transactions, company.today, period.days);
  const bank = bankSummary(company.accounts);
  const outlook = moneyOutlook(company, company.today);
  const spentCents = summary.costCents + summary.opexCents;
  const perHundred = summary.revenueCents > 0 ? Math.round((summary.operatingCents * 100) / summary.revenueCents) : null;
  const scale = Math.max(outlook.cashCents, outlook.projectedCents, 1);
  const flowScale = Math.max(summary.revenueCents, spentCents, 1);
  return (
    <div>
      <ScreenTitle title="Dinero" />
      <p className="-mt-3 px-6 text-[15px] text-(--m-muted)">Lo que tienes, lo que viene y cómo te fue.</p>

      <Question n={1}>¿Cuánto tengo?</Question>
      <Card className="overflow-hidden">
        <Link href="/app/finanzas?vista=bancos" className="flex items-center gap-3 px-5 py-4 active:bg-(--m-sunken)" data-testid="fin-bancos">
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-(--m-muted)">En tus bancos hoy</span>
            <span className="num display block text-[32px] font-semibold leading-tight">{money(bank.cashCents)}</span>
            <span className="mt-1 flex items-center gap-2 text-[13px] text-(--m-muted)">
              <span className="flex -space-x-1">
                {bank.institutions.map((institution) => (
                  <BankLogo key={institution} institution={institution} size={18} ring />
                ))}
              </span>
              {bank.cashCount === 1 ? "1 cuenta" : `${bank.cashCount} cuentas`}
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-(--m-faint)" />
        </Link>
      </Card>

      <Question n={2}>¿Qué viene?</Question>
      <Card className="overflow-hidden">
        <FlowRow
          href="/app/finanzas?vista=cobrar"
          testId="fin-cobrar"
          direction="in"
          title="Te van a pagar"
          detail={outlook.overdueInCents ? `${money(outlook.overdueInCents)} ya vencido` : "Nada vencido"}
          tone={outlook.overdueInCents ? "error" : undefined}
          value={`+${money(outlook.inCents)}`}
        />
        <FlowRow
          href="/app/finanzas?vista=pagar"
          testId="fin-pagar"
          direction="out"
          title="Tienes que pagar"
          detail={outlook.dueSoonCents ? `${money(outlook.dueSoonCents)} esta semana` : "Nada esta semana"}
          tone={outlook.dueSoonCents ? "warning" : undefined}
          value={`−${money(outlook.billsCents)}`}
        />
        {outlook.creditCents ? (
          <FlowRow href="/app/finanzas?vista=bancos" testId="fin-tarjeta" direction="out" title="Tarjeta de crédito" detail="Saldo por pagar" value={`−${money(outlook.creditCents)}`} />
        ) : null}
        <div className="border-t border-(--m-border) bg-(--m-sunken)/60 px-5 py-4" data-testid="fin-outlook">
          <p className="text-[13px] text-(--m-muted)">Si cobras y pagas todo, te quedarían</p>
          <p className={cn("num display text-[26px] font-semibold", outlook.projectedCents < 0 && "text-(--m-error)")} data-testid="fin-projected">{money(outlook.projectedCents)}</p>
          <div className="mt-3 space-y-1.5 text-[12px] text-(--m-muted)">
            <Bar label="Hoy" ratio={outlook.cashCents / scale} />
            <Bar label="Después" ratio={Math.max(0, outlook.projectedCents) / scale} strong />
          </div>
        </div>
      </Card>

      <div className="flex items-end justify-between pr-5">
        <Question n={3}>¿Cómo me fue?</Question>
        <div role="tablist" aria-label="Periodo" className="mb-2 flex rounded-full bg-(--m-sunken) p-0.5">
          {PERIODS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === period.id}
              onClick={() => setPeriod(item)}
              className={cn("h-7 rounded-full px-2.5 text-[12.5px]", item.id === period.id ? "bg-(--m-surface) font-medium shadow-(--m-shadow)" : "text-(--m-muted)")}
              data-testid={`period-${item.id}`}
            >
              {item.short}
            </button>
          ))}
        </div>
      </div>
      <Card className="px-5 py-4">
        <p className="text-[13px] text-(--m-muted)">Te quedó · {period.label.toLowerCase()}</p>
        <p className={cn("num display text-[32px] font-semibold leading-tight", summary.operatingCents < 0 && "text-(--m-error)")} data-testid="operating-result">
          {money(summary.operatingCents)}
        </p>
        {perHundred !== null ? (
          <p className="text-[13.5px] text-(--m-muted)">De cada $100 que entraron, te quedaron ${perHundred}.</p>
        ) : (
          <p className="text-[13.5px] text-(--m-muted)">No entró dinero en este periodo.</p>
        )}
        <div className="mt-4 space-y-3">
          <FlowBar label="Entró" value={money(summary.revenueCents)} ratio={summary.revenueCents / flowScale} tone="in" testId="period-revenue" />
          <FlowBar label="Salió" value={money(spentCents)} ratio={spentCents / flowScale} tone="out" testId="period-spent" />
        </div>
        <p className="mt-2 text-[12.5px] text-(--m-muted)">Salió: {money(summary.costCents)} en obras y {money(summary.opexCents)} en gastos del negocio.</p>
        <Link href="/app/finanzas?vista=movimientos" className="mt-3 flex w-fit items-center gap-0.5 text-[15px] font-medium text-(--m-primary)" data-testid="fin-movimientos">
          Ver movimientos <ChevronRight className="size-4" />
        </Link>
      </Card>

      <SectionLabel>Más</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        <RowLink href="/app/finanzas?vista=rentabilidad" icon={<PieChart className="size-[18px]" strokeWidth={1.7} />} title="Cuánto deja cada proyecto" detail={`${company.projects.length} proyectos activos`} testId="fin-rentabilidad" />
      </Card>

      <TaxSummary company={company} />
    </div>
  );
}

function Question({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 px-6 pb-2 pt-7 text-[17px] font-semibold">
      <span className="grid size-6 place-items-center rounded-full bg-(--m-select) text-[12.5px] text-(--m-primary)">{n}</span>
      {children}
    </h2>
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

function Bar({ label, ratio, strong = false }: { label: string; ratio: number; strong?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 shrink-0">{label}</span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-(--m-border)">
        <span className={cn("block h-full rounded-full", strong ? "bg-(--m-primary)" : "bg-(--m-faint)")} style={{ width: `${Math.round(Math.min(1, ratio) * 100)}%` }} />
      </span>
    </div>
  );
}

function FlowBar({ label, value, ratio, tone, testId }: { label: string; value: string; ratio: number; tone: "in" | "out"; testId: string }) {
  return (
    <div>
      <div className="flex justify-between text-[14.5px]">
        <span className="text-(--m-muted)">{label}</span>
        <span className="num font-semibold" data-testid={testId}>{value}</span>
      </div>
      <span className="mt-1 block h-2.5 overflow-hidden rounded-full bg-(--m-sunken)">
        <span className={cn("block h-full rounded-full", tone === "in" ? "bg-(--m-positive)" : "bg-(--m-warning)")} style={{ width: `${Math.round(Math.min(1, ratio) * 100)}%` }} />
      </span>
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
