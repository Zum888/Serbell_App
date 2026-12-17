"use client";

import { ArrowDownLeft, ArrowUpRight, CreditCard, LayoutGrid, Plus, Search, TrendingUp, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { noteReplace } from "@/components/mobile/back";
import { BankLogo } from "@/components/mobile/bank-logo";
import { openCapture } from "@/components/mobile/capture-events";
import { PlaidDemo } from "@/components/mobile/plaid-demo";
import { Card, ScreenTitle } from "@/components/mobile/screen-bits";
import { Sheet } from "@/components/mobile/sheet";
import { useCompany, type ActiveCompany } from "@/components/mobile/use-company";
import { addDays, formatShortDay, type Day } from "@/lib/mobile/dates";
import type { BankAccount, Transaction } from "@/lib/mobile/demo";
import { bankSummary, LEDGER_SPANS, ledgerRange, ledgerSeries, type LedgerSpan } from "@/lib/mobile/finance";
import { formatMoney } from "@/lib/mobile/money";
import { updateApp } from "@/lib/mobile/store";
import { cn } from "@/lib/utils";

export function banksHref(accountId: string | null = null) {
  return accountId ? `/app/bancos?cuenta=${accountId}` : "/app/bancos";
}

const FILTERS = [
  { id: "todos", label: "Todos" },
  { id: "ingresos", label: "Ingresos" },
  { id: "gastos", label: "Gastos" },
  { id: "sin", label: "Sin comprobante" },
] as const;

type FilterId = (typeof FILTERS)[number]["id"];

function passes(tx: Transaction, filter: FilterId) {
  if (filter === "ingresos") return tx.amountCents > 0;
  if (filter === "gastos") return tx.amountCents < 0;
  if (filter === "sin") return tx.amountCents < 0 && !tx.hasReceipt;
  return true;
}

function dayLabel(day: Day, today: Day) {
  if (day === today) return "Hoy";
  if (day === addDays(today, -1)) return "Ayer";
  return formatShortDay(day);
}

function AreaChart({ points, color, fromZero = false }: { points: number[]; color: string; fromZero?: boolean }) {
  const id = useId();
  if (points.length < 2) return <div className="mt-3 h-14" />;
  const w = 240;
  const h = 56;
  const min = fromZero ? 0 : Math.min(...points);
  const max = Math.max(...points, min + 1);
  const coords = points.map((value, index) => [(index / (points.length - 1)) * w, h - 3 - ((value - min) / (max - min)) * (h - 8)] as const);
  const line = coords.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="mt-3 h-14 w-full" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${w} ${h}L0 ${h}Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Metric({ icon, iconClass, label, value, note, noteClass, points, color, fromZero, testId }: {
  icon: React.ReactNode;
  iconClass: string;
  label: string;
  value: string;
  note: string;
  noteClass?: string;
  points: number[];
  color: string;
  fromZero?: boolean;
  testId: string;
}) {
  return (
    <article className="w-[74%] shrink-0 snap-start rounded-[22px] bg-(--m-surface) px-4 pb-3 pt-4 shadow-(--m-shadow)">
      <p className="flex items-center gap-2 text-[14px] font-medium text-(--m-muted)">
        <span className={cn("grid size-7 place-items-center rounded-lg", iconClass)}>{icon}</span>
        {label}
      </p>
      <p className="num display mt-2.5 text-[26px] font-semibold leading-none" data-testid={testId}>{value}</p>
      <p className={cn("mt-1.5 text-[12.5px] font-medium", noteClass ?? "text-(--m-muted)")}>{note}</p>
      <AreaChart points={points} color={color} fromZero={fromZero} />
    </article>
  );
}

export function BanksScreen({ accountId }: { accountId: string | null }) {
  const company = useCompany();
  const router = useRouter();
  const [span, setSpan] = useState<LedgerSpan>("30");
  const [filter, setFilter] = useState<FilterId>("todos");
  const [query, setQuery] = useState("");
  const [connect, setConnect] = useState(false);
  const money = (cents: number) => formatMoney(cents, company.currency);

  const accounts = company.accounts;
  const selected = accounts.find((account) => account.id === accountId) ?? null;
  const byId = new Map(accounts.map((account) => [account.id, account]));
  const bank = bankSummary(accounts);
  const { start, end } = ledgerRange(company.today, span);
  const ofAccount = company.transactions.filter((tx) => byId.has(tx.accountId) && (!selected || tx.accountId === selected.id));
  const inPeriod = ofAccount.filter((tx) => tx.day >= start && tx.day <= end);
  const cashTx = selected ? ofAccount : ofAccount.filter((tx) => byId.get(tx.accountId)?.kind === "checking");
  const available = selected ? selected.balanceCents : bank.cashCents;
  const series = ledgerSeries(cashTx, start, end, available);
  const counts: Record<FilterId, number> = {
    todos: inPeriod.length,
    ingresos: inPeriod.filter((tx) => passes(tx, "ingresos")).length,
    gastos: inPeriod.filter((tx) => passes(tx, "gastos")).length,
    sin: inPeriod.filter((tx) => passes(tx, "sin")).length,
  };
  const needle = query.trim().toLowerCase();
  const rows = inPeriod
    .filter((tx) => passes(tx, filter))
    .filter((tx) => !needle || tx.merchant.toLowerCase().includes(needle) || tx.category.toLowerCase().includes(needle) || (Math.abs(tx.amountCents) / 100).toFixed(2).includes(needle))
    .sort((a, b) => b.day.localeCompare(a.day));
  const groups: { day: Day; items: Transaction[] }[] = [];
  for (const tx of rows) {
    const last = groups.at(-1);
    if (last?.day === tx.day) last.items.push(tx);
    else groups.push({ day: tx.day, items: [tx] });
  }
  const spanLabel = LEDGER_SPANS.find((item) => item.id === span)?.label ?? "";

  function pick(id: string | null) {
    noteReplace();
    router.replace(banksHref(id), { scroll: false });
  }

  return (
    <div data-testid="vista-bancos">
      <ScreenTitle title="Bancos">
        <button type="button" onClick={() => setConnect(true)} className="glass press -mr-1 mb-1 flex h-10 items-center gap-1 rounded-full pl-3 pr-3.5 text-[14.5px] font-medium text-(--m-primary)" data-testid="banks-connect">
          <Plus className="size-4" strokeWidth={2} /> Cuenta
        </button>
      </ScreenTitle>
      <p className="-mt-3 truncate px-6 text-[14px] text-(--m-muted)" data-testid="banks-scope">
        {selected ? `${selected.name} ···${selected.mask}` : company.legalName} · {formatShortDay(start)} – {formatShortDay(end)}
      </p>

      <div role="tablist" aria-label="Periodo" className="mx-5 mt-4 flex rounded-full bg-(--m-sunken) p-1">
        {LEDGER_SPANS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === span}
            onClick={() => setSpan(item.id)}
            className={cn("h-8 flex-1 rounded-full text-[13px]", item.id === span ? "bg-(--m-surface) font-medium shadow-(--m-shadow)" : "text-(--m-muted)")}
            data-testid={`span-${item.id}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="scroll-area mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scroll-padding-inline:20px]" data-testid="bank-totals">
        <Metric
          icon={<TrendingUp className="size-3.5" />}
          iconClass="bg-(--m-positive-soft) text-(--m-positive)"
          label="Ingresos"
          value={money(series.inflows.at(-1) ?? 0)}
          note={spanLabel}
          noteClass="text-(--m-positive)"
          points={series.inflows}
          color="var(--m-positive)"
          fromZero
          testId="ledger-in"
        />
        <Metric
          icon={<CreditCard className="size-3.5" />}
          iconClass="bg-(--m-error-soft) text-(--m-error)"
          label="Gastos"
          value={money(series.outflows.at(-1) ?? 0)}
          note={spanLabel}
          noteClass="text-(--m-error)"
          points={series.outflows}
          color="var(--m-error)"
          fromZero
          testId="ledger-out"
        />
        <Metric
          icon={<Wallet className="size-3.5" />}
          iconClass="bg-(--m-sunken) text-(--m-text)"
          label={selected?.kind === "credit" ? "Por pagar" : "Disponible"}
          value={money(available)}
          note={selected ? "Esta cuenta" : `Suma de ${bank.cashCount} cuentas · sin tarjetas`}
          points={series.balances}
          color="var(--m-primary)"
          testId="ledger-available"
        />
      </div>

      <nav aria-label="Cambiar de cuenta" className="scroll-area mt-3 flex gap-2 overflow-x-auto px-5 py-1" data-testid="account-switcher">
        <AccountTab active={!selected} title="Todas" detail={money(bank.cashCents)} onSelect={() => pick(null)} testId="move-account-all">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-(--m-sunken)"><LayoutGrid className="size-4" /></span>
        </AccountTab>
        {accounts.map((account) => (
          <AccountTab
            key={account.id}
            active={account.id === selected?.id}
            title={account.name}
            detail={`···${account.mask} · ${account.kind === "credit" ? "debes " : ""}${money(account.balanceCents)}`}
            onSelect={() => pick(account.id)}
            testId={`move-account-${account.id}`}
          >
            <BankLogo institution={account.institution} size={32} />
          </AccountTab>
        ))}
      </nav>

      <div className="scroll-area mt-4 flex gap-2 overflow-x-auto px-5" role="tablist" aria-label="Filtro">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === filter}
            onClick={() => setFilter(item.id)}
            className={cn("flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px]", item.id === filter ? "bg-(--m-text) font-medium text-(--m-bg)" : "bg-(--m-sunken)")}
            data-testid={`move-filter-${item.id}`}
          >
            {item.label}
            <span className={cn("num text-[12.5px]", item.id === filter ? "opacity-70" : "text-(--m-muted)")}>{counts[item.id]}</span>
          </button>
        ))}
      </div>

      <div className="mx-5 mt-3 flex h-11 items-center gap-2 rounded-xl bg-(--m-sunken) px-3">
        <Search className="size-4 text-(--m-muted)" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar movimiento…" aria-label="Buscar movimientos" className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-(--m-muted)" data-testid="move-search" />
      </div>

      {groups.map((group) => (
        <section key={group.day} data-testid="move-day">
          <h3 className="px-6 pb-1.5 pt-4 text-[13px] font-medium text-(--m-muted)">{dayLabel(group.day, company.today)}</h3>
          <Card className="divide-y divide-(--m-border) overflow-hidden">
            {group.items.map((tx) => (
              <MovementRow key={tx.id} tx={tx} company={company} account={byId.get(tx.accountId)} showAccount={!selected} />
            ))}
          </Card>
        </section>
      ))}
      {rows.length === 0 ? (
        <p className="mx-6 mt-8 text-center text-[14.5px] text-(--m-muted)" data-testid="move-empty">
          {accounts.length === 0 ? "Conecta un banco para ver tus movimientos." : "No hay movimientos con este filtro en este periodo."}
        </p>
      ) : null}
      <p className="mx-6 mt-5 text-[12px] text-(--m-muted)">Cuentas de demostración con un Plaid simulado. Ningún banco real está conectado.</p>

      <Sheet open={connect} onClose={() => setConnect(false)} full testId="plaid-sheet">
        <PlaidDemo
          connected={company.app.connectedAccounts}
          onConnect={(ids) => updateApp((state) => ({ connectedAccounts: [...new Set([...state.connectedAccounts, ...ids])] }))}
          onDone={() => setConnect(false)}
        />
      </Sheet>
    </div>
  );
}

function AccountTab({ active, title, detail, onSelect, testId, children }: { active: boolean; title: string; detail: string; onSelect: () => void; testId: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onSelect}
      className={cn("press flex h-[56px] shrink-0 items-center gap-2.5 rounded-2xl bg-(--m-surface) pl-2.5 pr-3.5 text-left", active ? "ring-2 ring-(--m-text)" : "ring-1 ring-(--m-border)")}
      data-testid={testId}
    >
      {children}
      <span className="min-w-0">
        <span className="block max-w-[150px] truncate text-[14px] font-medium leading-tight">{title}</span>
        <span className="num block truncate text-[12px] leading-tight text-(--m-muted)">{detail}</span>
      </span>
    </button>
  );
}

function MovementRow({ tx, company, account, showAccount }: { tx: Transaction; company: ActiveCompany; account?: BankAccount; showAccount: boolean }) {
  const income = tx.amountCents > 0;
  const missing = !income && !tx.hasReceipt;
  return (
    <div className="flex items-center gap-3 px-4 py-3" data-testid="move-row">
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", income ? "bg-(--m-positive-soft) text-(--m-positive)" : "bg-(--m-sunken) text-(--m-muted)")}>
        {income ? <ArrowDownLeft className="size-[18px]" strokeWidth={1.8} /> : <ArrowUpRight className="size-[18px]" strokeWidth={1.8} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{tx.merchant}</span>
        <span className="block truncate text-[12.5px] text-(--m-muted)">
          {tx.category}
          {showAccount && account ? ` · ${account.name}` : ""}
        </span>
      </span>
      <span className="flex flex-col items-end">
        <span className={cn("num text-[15px] font-semibold", income && "text-(--m-positive)")}>
          {income ? "+" : "−"}{formatMoney(Math.abs(tx.amountCents), company.currency)}
        </span>
        {missing ? (
          <button type="button" onClick={openCapture} className="text-[12px] font-medium text-(--m-warning)" data-testid="move-upload">
            Subir ticket
          </button>
        ) : null}
      </span>
    </div>
  );
}
