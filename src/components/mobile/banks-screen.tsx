"use client";

import { ArrowDownLeft, ArrowUpRight, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { noteReplace } from "@/components/mobile/back";
import { BankLogo } from "@/components/mobile/bank-logo";
import { openCapture } from "@/components/mobile/capture-events";
import { PlaidDemo } from "@/components/mobile/plaid-demo";
import { Card } from "@/components/mobile/screen-bits";
import { MenuButton } from "@/components/mobile/sidebar";
import { Sheet } from "@/components/mobile/sheet";
import { useCompany, type ActiveCompany } from "@/components/mobile/use-company";
import { addDays, formatShortDay, type Day } from "@/lib/mobile/dates";
import type { BankAccount, Transaction } from "@/lib/mobile/demo";
import { bankSummary } from "@/lib/mobile/finance";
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
  { id: "sin", label: "Sin ticket" },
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

export function BanksScreen({ accountId }: { accountId: string | null }) {
  const company = useCompany();
  const router = useRouter();
  const [filter, setFilter] = useState<FilterId>("todos");
  const [query, setQuery] = useState("");
  const [connect, setConnect] = useState(false);
  const money = (cents: number) => formatMoney(cents, company.currency);

  const accounts = company.accounts;
  const selected = accounts.find((account) => account.id === accountId) ?? null;
  const byId = new Map(accounts.map((account) => [account.id, account]));
  const bank = bankSummary(accounts);
  const inPeriod = company.transactions.filter((tx) => byId.has(tx.accountId) && tx.day <= company.today && (!selected || tx.accountId === selected.id));
  const available = selected ? selected.balanceCents : bank.cashCents;
  const counts: Record<FilterId, number> = {
    todos: inPeriod.length,
    ingresos: inPeriod.filter((tx) => passes(tx, "ingresos")).length,
    gastos: inPeriod.filter((tx) => passes(tx, "gastos")).length,
    sin: inPeriod.filter((tx) => passes(tx, "sin")).length,
  };
  const needle = query.trim().toLowerCase();
  const searched = inPeriod.filter((tx) => !needle || tx.merchant.toLowerCase().includes(needle) || tx.category.toLowerCase().includes(needle) || (Math.abs(tx.amountCents) / 100).toFixed(2).includes(needle));
  const rows = searched.filter((tx) => passes(tx, filter)).sort((a, b) => b.day.localeCompare(a.day));
  const totalIn = searched.reduce((sum, tx) => sum + Math.max(0, tx.amountCents), 0);
  const totalOut = searched.reduce((sum, tx) => sum + Math.max(0, -tx.amountCents), 0);
  const institutions = [...new Set(accounts.map((account) => account.institution))].slice(0, 3);

  function pick(id: string | null) {
    noteReplace();
    router.replace(banksHref(id), { scroll: false });
  }

  return (
    <div data-testid="vista-bancos">
      <header className="flex items-center gap-3 px-5 pb-3 pt-3">
        <MenuButton />
        <h1 className="display min-w-0 flex-1 text-[28px] font-semibold leading-none">Bancos</h1>
        <p className="text-right leading-tight" data-testid="bank-totals">
          <span className="block text-[11.5px] text-(--m-muted)">{selected?.kind === "credit" ? "Por pagar" : selected ? "Saldo" : "Saldo total"}</span>
          <span className="num block text-[17px] font-semibold" data-testid="ledger-available">{money(available)}</span>
        </p>
      </header>

      <nav aria-label="Cambiar de cuenta" className="scroll-area flex gap-2 overflow-x-auto px-5 py-1" data-testid="account-switcher">
        <AccountTab active={!selected} title="Todas" detail={`${accounts.length} cuentas`} onSelect={() => pick(null)} testId="move-account-all">
          <span className="flex shrink-0 -space-x-1.5">
            {institutions.map((institution) => <BankLogo key={institution} institution={institution} size={24} ring />)}
          </span>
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
        <button type="button" onClick={() => setConnect(true)} className="press flex h-[56px] shrink-0 items-center gap-2 rounded-2xl px-3.5 text-[14px] font-medium text-(--m-primary) border border-dashed border-(--m-border)" data-testid="banks-connect">
          <Plus className="size-4" strokeWidth={2} /> Agregar cuenta
        </button>
      </nav>

      <div className="scroll-area mx-5 mt-4 flex gap-5 overflow-x-auto border-b border-(--m-border)" role="tablist" aria-label="Filtro">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === filter}
            onClick={() => setFilter(item.id)}
            className={cn("-mb-px flex h-9 shrink-0 items-center gap-1 border-b-2 text-[14px]", item.id === filter ? "border-(--m-text) font-medium" : "border-transparent text-(--m-muted)")}
            data-testid={`move-filter-${item.id}`}
          >
            {item.label}
            <span className="num text-[12px] text-(--m-muted)">{counts[item.id]}</span>
          </button>
        ))}
      </div>

      <div className="mx-5 mt-3 flex h-10 items-center gap-2 rounded-xl bg-(--m-sunken) px-3">
        <Search className="size-4 text-(--m-muted)" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar movimiento…" aria-label="Buscar movimientos" className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-(--m-muted)" data-testid="move-search" />
      </div>

      <div className="mx-6 mt-3 flex items-baseline gap-4 text-[13px]" data-testid="move-totals">
        <span className="text-(--m-muted)">Ingresos <span className="num font-semibold text-(--m-positive)" data-testid="total-in">+{money(totalIn)}</span></span>
        <span className="text-(--m-muted)">Egresos <span className="num font-semibold text-(--m-text)" data-testid="total-out">−{money(totalOut)}</span></span>
      </div>

      {rows.length ? (
        <Card className="mt-2 divide-y divide-(--m-border) overflow-hidden">
          {rows.map((tx) => (
            <MovementRow key={tx.id} tx={tx} company={company} account={byId.get(tx.accountId)} showAccount={!selected} />
          ))}
        </Card>
      ) : null}
      {rows.length === 0 ? (
        <p className="mx-6 mt-8 text-center text-[14.5px] text-(--m-muted)" data-testid="move-empty">
          {accounts.length === 0 ? "Conecta un banco para ver tus movimientos." : "No hay movimientos con este filtro."}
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
    <div className="flex items-center gap-3 px-4 py-2" data-testid="move-row">
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", income ? "bg-(--m-positive-soft) text-(--m-positive)" : "bg-(--m-sunken) text-(--m-muted)")}>
        {income ? <ArrowDownLeft className="size-[18px]" strokeWidth={1.8} /> : <ArrowUpRight className="size-[18px]" strokeWidth={1.8} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{tx.merchant}</span>
        <span className="block truncate text-[12.5px] text-(--m-muted)">
          {dayLabel(tx.day, company.today)} · {tx.category}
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
