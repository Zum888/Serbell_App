"use client";

import { ArrowDownLeft, ArrowUpRight, ChevronRight, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { noteReplace } from "@/components/mobile/back";
import { BankLogo } from "@/components/mobile/bank-logo";
import { openCapture } from "@/components/mobile/capture-events";
import { PlaidDemo } from "@/components/mobile/plaid-demo";
import { Card, FilterTabs, ScreenTitle, SectionLabel } from "@/components/mobile/screen-bits";
import { Sheet } from "@/components/mobile/sheet";
import type { ActiveCompany } from "@/components/mobile/use-company";
import { addDays, formatShortDay, type Day } from "@/lib/mobile/dates";
import type { BankAccount, Transaction } from "@/lib/mobile/demo";
import { accountActivity, balanceHistory, bankSummary, netChange } from "@/lib/mobile/finance";
import { formatMoney, formatSignedMoney } from "@/lib/mobile/money";
import { updateApp } from "@/lib/mobile/store";
import { cn } from "@/lib/utils";

const KIND_LABEL: Record<BankAccount["kind"], string> = { checking: "Cheques", credit: "Tarjeta de crédito" };

export function movementsHref(accountId: string | null) {
  return accountId ? `/app/finanzas?vista=movimientos&cuenta=${accountId}` : "/app/finanzas?vista=movimientos";
}

function BalanceChart({ points }: { points: number[] }) {
  if (points.length < 2) return null;
  const w = 340;
  const h = 96;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points.map((value, index) => [(index / (points.length - 1)) * w, h - 6 - ((value - min) / span) * (h - 14)] as const);
  const line = coords.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const last = coords[coords.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-4 h-auto w-full overflow-visible" role="img" aria-label="Saldo de los últimos 30 días" data-testid="banks-chart">
      <defs>
        <linearGradient id="banks-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--m-primary)" stopOpacity="0.16" />
          <stop offset="100%" stopColor="var(--m-primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${w} ${h}L0 ${h}Z`} fill="url(#banks-fill)" />
      <path d={line} fill="none" stroke="var(--m-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="4" fill="var(--m-surface)" stroke="var(--m-primary)" strokeWidth="2" />
    </svg>
  );
}

export function BanksScreen({ company }: { company: ActiveCompany }) {
  const [connect, setConnect] = useState(false);
  const money = (cents: number) => formatMoney(cents, company.currency);
  const bank = bankSummary(company.accounts);
  const cash = company.accounts.filter((account) => account.kind === "checking");
  const cashTx = company.transactions.filter((tx) => cash.some((account) => account.id === tx.accountId));
  const week = netChange(cashTx, company.today, 7);
  const history = balanceHistory(cashTx, company.today, bank.cashCents);
  const credit = company.accounts.filter((account) => account.kind === "credit");

  return (
    <div data-testid="vista-bancos">
      <ScreenTitle title="Bancos" back="/app" />

      {company.accounts.length ? (
        <Card className="px-5 pb-4 pt-5">
          <p className="text-[13px] text-(--m-muted)">Disponible hoy</p>
          <p className="num display mt-0.5 text-[36px] font-semibold leading-none" data-testid="banks-total">{money(bank.cashCents)}</p>
          <p className={cn("num mt-2 text-[14px] font-medium", week >= 0 ? "text-(--m-positive)" : "text-(--m-error)")}>
            {formatSignedMoney(week, company.currency)} <span className="font-normal text-(--m-muted)">esta semana</span>
          </p>
          <BalanceChart points={history} />
          <div className="mt-1 flex justify-between text-[12px] text-(--m-muted)">
            <span>{formatShortDay(addDays(company.today, -29))}</span>
            <span>Hoy · actualizado hace {bank.syncedMinutesAgo} min</span>
          </div>
        </Card>
      ) : null}

      {cash.length ? (
        <>
          <SectionLabel>Cuentas · toca una para ver sus movimientos</SectionLabel>
          <Card className="divide-y divide-(--m-border) overflow-hidden">
            {cash.map((account) => (
              <AccountLink key={account.id} account={account} company={company} />
            ))}
          </Card>
        </>
      ) : null}

      {credit.length ? (
        <>
          <SectionLabel>Tarjetas de crédito · no suman al disponible</SectionLabel>
          <Card className="divide-y divide-(--m-border) overflow-hidden">
            {credit.map((account) => (
              <AccountLink key={account.id} account={account} company={company} />
            ))}
          </Card>
        </>
      ) : null}

      <Card className="mt-4 overflow-hidden">
        <button type="button" onClick={() => setConnect(true)} className="flex h-14 w-full items-center gap-3.5 px-4 text-left text-[15.5px] text-(--m-primary) active:bg-(--m-sunken)" data-testid="banks-connect">
          <span className="grid size-[38px] place-items-center rounded-full bg-(--m-select)"><Plus className="size-5" strokeWidth={1.8} /></span>
          {company.accounts.length ? "Conectar otro banco" : "Conecta tu primer banco"}
        </button>
      </Card>
      <p className="mx-6 mt-3 text-[12px] text-(--m-muted)">Cuentas de demostración con un Plaid simulado. Ningún banco real está conectado.</p>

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

function AccountLink({ account, company }: { account: BankAccount; company: ActiveCompany }) {
  const money = (cents: number) => formatMoney(cents, company.currency);
  const activity = accountActivity(company.transactions, account.id, company.today, 7);
  const week = activity.inCents - activity.outCents;
  const isCredit = account.kind === "credit";
  return (
    <Link href={movementsHref(account.id)} className="flex items-center gap-3.5 px-4 py-3.5 active:bg-(--m-sunken)" data-testid="bank-account">
      <BankLogo institution={account.institution} size={38} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15.5px] font-medium">{account.name}</span>
        <span className="block text-[12.5px] text-(--m-muted)">
          {KIND_LABEL[account.kind]} ····{account.mask}
        </span>
      </span>
      <span className="text-right">
        <span className={cn("num block text-[15.5px] font-semibold", isCredit && "text-(--m-error)")}>{isCredit ? `Debes ${money(account.balanceCents)}` : money(account.balanceCents)}</span>
        {!isCredit && activity.count ? (
          <span className={cn("num block text-[12px]", week >= 0 ? "text-(--m-positive)" : "text-(--m-error)")}>{formatSignedMoney(week, company.currency)} semana</span>
        ) : null}
      </span>
      <ChevronRight className="size-[18px] shrink-0 text-(--m-faint)" />
    </Link>
  );
}

const MOVE_FILTERS = [
  { id: "todo", label: "Todo" },
  { id: "entradas", label: "Entradas" },
  { id: "salidas", label: "Salidas" },
  { id: "sin", label: "Sin comprobante" },
] as const;

function dayLabel(day: Day, today: Day) {
  if (day === today) return "Hoy";
  if (day === addDays(today, -1)) return "Ayer";
  return formatShortDay(day);
}

export function MovementsScreen({ company, accountId }: { company: ActiveCompany; accountId: string | null }) {
  const router = useRouter();
  const [filter, setFilter] = useState<(typeof MOVE_FILTERS)[number]>(MOVE_FILTERS[0]);
  const [query, setQuery] = useState("");
  const money = (cents: number) => formatMoney(cents, company.currency);
  const account = company.accounts.find((item) => item.id === accountId) ?? null;
  const names = new Map(company.accounts.map((item) => [item.id, item]));
  const activity = accountActivity(company.transactions.filter((tx) => names.has(tx.accountId)), account?.id ?? null, company.today, 30);
  const q = query.trim().toLowerCase();
  const rows = company.transactions
    .filter((tx) => names.has(tx.accountId) && (!account || tx.accountId === account.id))
    .filter((tx) => (filter.id === "entradas" ? tx.amountCents > 0 : filter.id === "salidas" ? tx.amountCents < 0 : filter.id === "sin" ? tx.amountCents < 0 && !tx.hasReceipt : true))
    .filter((tx) => !q || tx.merchant.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q))
    .sort((a, b) => b.day.localeCompare(a.day));
  const groups: { day: Day; items: Transaction[] }[] = [];
  for (const tx of rows) {
    const last = groups.at(-1);
    if (last?.day === tx.day) last.items.push(tx);
    else groups.push({ day: tx.day, items: [tx] });
  }

  function pick(id: string | null) {
    noteReplace();
    router.replace(movementsHref(id), { scroll: false });
  }

  return (
    <div data-testid="vista-movimientos">
      <ScreenTitle title={account ? account.name : "Movimientos"} back={account ? "/app/finanzas?vista=bancos" : "/app/finanzas"} />

      {company.accounts.length ? (
        <div className="scroll-area -mt-1 flex gap-2 overflow-x-auto px-5 pb-1" role="tablist" aria-label="Cuenta">
          <AccountChip selected={!account} onClick={() => pick(null)} testId="move-account-all">Todas</AccountChip>
          {company.accounts.map((item) => (
            <AccountChip key={item.id} selected={item.id === account?.id} onClick={() => pick(item.id)} testId={`move-account-${item.id}`}>
              <BankLogo institution={item.institution} size={18} /> {item.name}
            </AccountChip>
          ))}
        </div>
      ) : null}

      <Card className="mt-4 px-5 py-4">
        <div data-testid="move-summary">
          {account ? (
            <div className="mb-3 flex items-center gap-3 border-b border-(--m-border) pb-3">
              <BankLogo institution={account.institution} size={32} />
              <span className="min-w-0 flex-1 text-[13px] text-(--m-muted)">{KIND_LABEL[account.kind]} ····{account.mask}<br />{account.kind === "credit" ? "Saldo por pagar" : "Saldo hoy"}</span>
              <span className={cn("num display text-[24px] font-semibold", account.kind === "credit" && "text-(--m-error)")} data-testid="move-balance">{money(account.balanceCents)}</span>
            </div>
          ) : null}
          <p className="text-[13px] text-(--m-muted)">Últimos 30 días</p>
          <div className="mt-1 grid grid-cols-2 gap-4">
            <span>
              <span className="flex items-center gap-1 text-[13px] text-(--m-muted)"><ArrowDownLeft className="size-3.5 text-(--m-positive)" /> Entró</span>
              <span className="num display block text-[20px] font-semibold text-(--m-positive)" data-testid="move-in">+{money(activity.inCents)}</span>
            </span>
            <span>
              <span className="flex items-center gap-1 text-[13px] text-(--m-muted)"><ArrowUpRight className="size-3.5" /> Salió</span>
              <span className="num display block text-[20px] font-semibold" data-testid="move-out">−{money(activity.outCents)}</span>
            </span>
          </div>
        </div>
      </Card>

      <div className="mx-5 mt-4 flex h-11 items-center gap-2 rounded-xl bg-(--m-sunken) px-3">
        <Search className="size-4 text-(--m-muted)" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar comercio o categoría" aria-label="Buscar movimientos" className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-(--m-muted)" data-testid="move-search" />
      </div>
      <div className="mt-2">
        <FilterTabs items={MOVE_FILTERS} value={filter} onChange={setFilter} label="Tipo de movimiento" testIdPrefix="move-filter" />
      </div>

      {groups.map((group) => (
        <section key={group.day} data-testid="move-day">
          <h3 className="px-6 pb-1.5 pt-4 text-[13px] font-medium text-(--m-muted)">{dayLabel(group.day, company.today)}</h3>
          <Card className="divide-y divide-(--m-border) overflow-hidden">
            {group.items.map((tx) => (
              <MovementRow key={tx.id} tx={tx} company={company} account={names.get(tx.accountId)} showAccount={!account} />
            ))}
          </Card>
        </section>
      ))}
      {rows.length === 0 ? (
        <p className="mx-6 mt-8 text-center text-[14.5px] text-(--m-muted)" data-testid="move-empty">
          {company.accounts.length === 0
            ? "Conecta un banco para ver tus movimientos."
            : account?.kind === "credit" && filter.id === "todo" && !q
              ? "Esta tarjeta no tiene movimientos en los últimos 90 días."
              : "No hay movimientos con ese filtro."}
        </p>
      ) : null}
    </div>
  );
}

function AccountChip({ selected, onClick, testId, children }: { selected: boolean; onClick: () => void; testId: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={cn("flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px]", selected ? "bg-(--m-text) font-medium text-(--m-bg)" : "bg-(--m-sunken) text-(--m-text)")}
      data-testid={testId}
    >
      {children}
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
          <button type="button" onClick={openCapture} className="flex items-center gap-1 text-[12px] font-medium text-(--m-warning)" data-testid="move-upload">
            Subir ticket
          </button>
        ) : null}
      </span>
    </div>
  );
}
