"use client";

import { ArrowLeftRight, Copy, HandCoins, Landmark, PieChart, Plus, Receipt } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BankLogo } from "@/components/mobile/bank-logo";
import { Card, FilterTabs, Pill, RowLink, ScreenTitle, SectionLabel, SoonRow } from "@/components/mobile/screen-bits";
import { Sheet } from "@/components/mobile/sheet";
import { useCompany, type ActiveCompany } from "@/components/mobile/use-company";
import { formatShortDay, relativeDue } from "@/lib/mobile/dates";
import type { Invoice } from "@/lib/mobile/demo";
import {
  bankSummary,
  INVOICE_STATUS_LABEL,
  invoiceStatus,
  missingReceipts,
  openCents,
  payables,
  periodSummary,
  projectProfit,
  receivables,
} from "@/lib/mobile/finance";
import { formatBps, formatMoney } from "@/lib/mobile/money";
import type { Vista } from "@/lib/mobile/routes";
import { salesTaxSummary } from "@/lib/mobile/tax";
import { cn } from "@/lib/utils";


const PERIODS = [
  { id: "semana", label: "Semana", days: 7 },
  { id: "mes", label: "Mes", days: 30 },
  { id: "trimestre", label: "Trimestre", days: 90 },
  { id: "ano", label: "Año", days: 365 },
] as const;

export function FinanceScreen({ vista }: { vista: Vista | null }) {
  const company = useCompany();
  if (vista === "cobrar") return <Receivables company={company} />;
  if (vista === "pagar") return <Payables company={company} />;
  if (vista === "bancos") return <Banks company={company} />;
  if (vista === "movimientos") return <Movements company={company} />;
  if (vista === "rentabilidad") return <Profitability company={company} />;
  return <Overview company={company} />;
}

function Overview({ company }: { company: ActiveCompany }) {
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>(PERIODS[1]);
  const money = (cents: number) => formatMoney(cents, company.currency);
  const summary = periodSummary(company.transactions, company.today, period.days);
  const bank = bankSummary(company.accounts);
  const ar = receivables(company.invoices, company.today);
  const ap = payables(company.bills, company.today);
  const receipts = missingReceipts(company.transactions);
  return (
    <div>
      <ScreenTitle title="Finanzas" />
      <FilterTabs items={PERIODS} value={period} onChange={setPeriod} label="Periodo" testIdPrefix="period" />
      <Card className="mt-4 px-5 py-5">
        <p className="text-[13px] text-(--m-muted)">Resultado operativo estimado · últimos {period.days} días</p>
        <p className={cn("num display mt-1 text-[34px] font-semibold leading-none", summary.operatingCents < 0 && "text-(--m-error)")} data-testid="operating-result">
          {money(summary.operatingCents)}
        </p>
        <p className="mt-2 text-[13px] text-(--m-muted)">Margen {formatBps(summary.marginBps)}</p>
        <dl className="mt-5 space-y-3 border-t border-(--m-border) pt-4 text-[15px]">
          <div className="flex justify-between"><dt className="text-(--m-muted)">Ingresos cobrados</dt><dd className="num font-medium" data-testid="period-revenue">{money(summary.revenueCents)}</dd></div>
          <div className="flex justify-between"><dt className="text-(--m-muted)">Costos directos</dt><dd className="num font-medium">{money(summary.costCents)}</dd></div>
          <div className="flex justify-between"><dt className="text-(--m-muted)">Gastos operativos</dt><dd className="num font-medium">{money(summary.opexCents)}</dd></div>
        </dl>
        <p className="mt-4 text-[12px] text-(--m-muted)">Calculado con los movimientos bancarios. No es la utilidad neta contable.</p>
      </Card>

      <SectionLabel>Tu dinero</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        <RowLink href="/app/finanzas?vista=bancos" icon={<Landmark className="size-[18px]" strokeWidth={1.7} />} title="Bancos y tarjetas" detail={`${bank.cashCount} cuentas · ${bank.creditCount} tarjeta`} value={money(bank.cashCents)} testId="fin-bancos" />
        <RowLink href="/app/finanzas?vista=cobrar" icon={<HandCoins className="size-[18px]" strokeWidth={1.7} />} title="Cuentas por cobrar" detail={ar.overdueCents ? `${money(ar.overdueCents)} vencido` : "Nada vencido"} tone={ar.overdueCents ? "error" : undefined} value={money(ar.openCents)} testId="fin-cobrar" />
        <RowLink href="/app/finanzas?vista=pagar" icon={<Receipt className="size-[18px]" strokeWidth={1.7} />} title="Cuentas por pagar" detail={`${money(ap.dueSoonCents)} esta semana`} tone={ap.dueSoonCents ? "warning" : undefined} value={money(ap.openCents)} testId="fin-pagar" />
        <RowLink href="/app/finanzas?vista=movimientos" icon={<ArrowLeftRight className="size-[18px]" strokeWidth={1.7} />} title="Movimientos" detail={receipts.count ? `${receipts.count} sin comprobante` : "Todos con comprobante"} tone={receipts.count ? "warning" : undefined} testId="fin-movimientos" />
        <RowLink href="/app/finanzas?vista=rentabilidad" icon={<PieChart className="size-[18px]" strokeWidth={1.7} />} title="Rentabilidad por proyecto" detail={`${company.projects.length} proyectos activos`} testId="fin-rentabilidad" />
      </Card>

      <TaxSummary company={company} />

      <SectionLabel>Próximamente</SectionLabel>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        <SoonRow title="Conciliación" phase="Fase 2" />
        <SoonRow title="Categorías" phase="Fase 2" />
        <SoonRow title="Reembolsos" phase="Fase 2" />
        <SoonRow title="Compromisos recurrentes" phase="Fase 2" />
        <SoonRow title="Presupuestos" phase="Fase 3" />
        <SoonRow title="Estados financieros" phase="Fase 3" />
        <SoonRow title="Resúmenes semanales" phase="Fase 3" />
      </Card>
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

function reminderText(invoice: Invoice, company: ActiveCompany): string {
  return `Hola, ${invoice.customer}. Les recordamos que la factura ${invoice.number} por ${formatMoney(openCents(invoice), company.currency)} venció el ${formatShortDay(invoice.dueOn)}. ¿Nos confirman la fecha de pago? Gracias, ${company.ownerName} · ${company.legalName}`;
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
            <p className="rounded-2xl bg-(--m-sunken) px-4 py-3.5 text-[15px] leading-relaxed">{reminderText(reminder, company)}</p>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(reminderText(reminder, company)).then(() => setCopied(true), () => setCopied(false));
              }}
              className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-(--m-primary) text-[15px] font-medium text-white"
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

function Banks({ company }: { company: ActiveCompany }) {
  const bank = bankSummary(company.accounts);
  return (
    <div data-testid="vista-bancos">
      <ScreenTitle title="Bancos y tarjetas" back="/app/finanzas" />
      <Totals items={[{ label: "Disponible", value: formatMoney(bank.cashCents, company.currency) }, { label: "Tarjetas por pagar", value: formatMoney(bank.creditOwedCents, company.currency), tone: bank.creditOwedCents ? "error" : undefined }]} />
      <Card className="mt-4 divide-y divide-(--m-border) overflow-hidden">
        {company.accounts.map((account) => (
          <div key={account.id} className="flex items-center gap-3 px-4 py-3.5">
            <BankLogo institution={account.institution} size={34} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">{account.name} ····{account.mask}</span>
              <span className="text-[12.5px] text-(--m-muted)">{account.kind === "credit" ? "Tarjeta de crédito" : "Cheques"} · hace {account.syncedMinutesAgo} min</span>
            </span>
            <span className={cn("num text-[15px] font-semibold", account.kind === "credit" && "text-(--m-error)")}>
              {account.kind === "credit" ? "−" : ""}{formatMoney(account.balanceCents, company.currency)}
            </span>
          </div>
        ))}
      </Card>
    </div>
  );
}

function Movements({ company }: { company: ActiveCompany }) {
  const name = new Map(company.accounts.map((account) => [account.id, account.institution]));
  const rows = company.transactions.filter((tx) => name.has(tx.accountId));
  return (
    <div data-testid="vista-movimientos">
      <ScreenTitle title="Movimientos" back="/app/finanzas" />
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        {rows.map((tx) => (
          <div key={tx.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-medium">{tx.merchant}</span>
              <span className="text-[12.5px] text-(--m-muted)">{formatShortDay(tx.day)} · {tx.category} · {name.get(tx.accountId)}</span>
            </span>
            <span className="text-right">
              <span className={cn("num block text-[15px] font-semibold", tx.amountCents > 0 && "text-(--m-positive)")}>
                {tx.amountCents > 0 ? "+" : "−"}{formatMoney(Math.abs(tx.amountCents), company.currency)}
              </span>
              {!tx.hasReceipt ? <span className="text-[12px] text-(--m-warning)">Sin comprobante</span> : null}
            </span>
          </div>
        ))}
        {rows.length === 0 ? <p className="px-4 py-6 text-center text-[14px] text-(--m-muted)">Conecta un banco para ver movimientos.</p> : null}
      </Card>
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
