"use client";

import { ChevronRight, CreditCard, Landmark } from "lucide-react";
import { useState } from "react";
import { PlaidDemo } from "@/components/mobile/plaid-demo";
import { Sheet } from "@/components/mobile/sheet";
import type { ActiveCompany } from "@/components/mobile/use-company";
import type { BankAccount } from "@/lib/mobile/demo";
import { BankLogo } from "@/components/mobile/bank-logo";
import { balanceHistory, bankSummary, netChange } from "@/lib/mobile/finance";
import { formatMoney, formatSignedMoney } from "@/lib/mobile/money";
import { updateApp } from "@/lib/mobile/store";
import { cn } from "@/lib/utils";

export function Sparkline({ points, className }: { points: number[]; className?: string }) {
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const w = 64;
  const h = 22;
  const coords = points.map((value, index) => [(index / (points.length - 1)) * w, h - 2 - ((value - min) / span) * (h - 4)] as const);
  const line = coords.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const last = coords[coords.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn("h-[22px] w-16 overflow-visible", className)} aria-hidden>
      <path d={`${line}L${w} ${h}L0 ${h}Z`} fill="var(--m-primary)" opacity="0.07" />
      <path d={line} fill="none" stroke="var(--m-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="2" fill="var(--m-primary)" />
    </svg>
  );
}

export function BankStrip({ company }: { company: ActiveCompany }) {
  const [open, setOpen] = useState(false);
  const [connect, setConnect] = useState(false);
  const bank = bankSummary(company.accounts);
  const week = netChange(company.transactions, company.today, 7);
  const history = balanceHistory(company.transactions, company.today, bank.cashCents);

  if (company.accounts.length === 0) {
    return (
      <>
        <button
          type="button"
          onClick={() => setConnect(true)}
          data-testid="bank-empty"
          className="flex w-full items-center gap-3 rounded-[20px] border border-dashed border-(--m-border) bg-(--m-surface) px-4 py-3.5 text-left"
        >
          <span className="grid size-10 place-items-center rounded-full bg-(--m-sunken) text-(--m-primary)"><Landmark className="size-5" strokeWidth={1.7} /></span>
          <span className="flex-1">
            <span className="block text-[15px] font-medium">Conecta tu primer banco</span>
            <span className="text-[13px] text-(--m-muted)">Para ver tu saldo y tus movimientos</span>
          </span>
          <ChevronRight className="size-5 text-(--m-muted)" />
        </button>
        <Sheet open={connect} onClose={() => setConnect(false)} full testId="plaid-sheet">
          <PlaidDemo
            connected={company.app.connectedAccounts}
            onConnect={(ids) => updateApp((state) => ({ connectedAccounts: [...new Set([...state.connectedAccounts, ...ids])] }))}
            onDone={() => setConnect(false)}
          />
        </Sheet>
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="bank-strip"
        className="flex w-full items-center gap-3 rounded-[20px] border border-(--m-border) bg-(--m-surface) py-3 pl-3.5 pr-2.5 text-left shadow-(--m-shadow)"
      >
        <span className="flex -space-x-1.5">
          {bank.institutions.map((institution) => (
            <BankLogo key={institution} institution={institution} size={26} ring />
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[12.5px] text-(--m-muted)">Bancos · {bank.cashCount === 1 ? "1 cuenta" : `${bank.cashCount} cuentas`}</span>
          <span className="num display block text-[19px] font-semibold" data-testid="bank-total">{formatMoney(bank.cashCents, company.currency)}</span>
        </span>
        <span className="flex flex-col items-end gap-0.5">
          <Sparkline points={history} />
          <span className={cn("num text-[12px] font-medium", week >= 0 ? "text-(--m-positive)" : "text-(--m-error)")}>
            {formatSignedMoney(week, company.currency)}
          </span>
        </span>
        <ChevronRight className="size-5 text-(--m-muted)" />
      </button>
      <BankSheet open={open} onClose={() => setOpen(false)} company={company} />
    </>
  );
}

export function BankSheet({ open, onClose, company }: { open: boolean; onClose: () => void; company: ActiveCompany }) {
  const bank = bankSummary(company.accounts);
  const cash = company.accounts.filter((account) => account.kind === "checking");
  const credit = company.accounts.filter((account) => account.kind === "credit");
  return (
    <Sheet open={open} onClose={onClose} title="Bancos" testId="bank-sheet">
      <p className="text-[13px] text-(--m-muted)">Disponible</p>
      <p className="num display text-[34px] font-semibold leading-tight">{formatMoney(bank.cashCents, company.currency)}</p>
      <ul className="mt-4 divide-y divide-(--m-border)">
        {cash.map((account) => (
          <AccountRow key={account.id} account={account} currency={company.currency} />
        ))}
      </ul>
      {credit.length ? (
        <>
          <p className="mt-6 flex items-center gap-2 text-[13px] font-medium text-(--m-muted)"><CreditCard className="size-4" /> Tarjetas de crédito · no suman al disponible</p>
          <ul className="mt-1 divide-y divide-(--m-border)">
            {credit.map((account) => (
              <AccountRow key={account.id} account={account} currency={company.currency} />
            ))}
          </ul>
        </>
      ) : null}
      <p className="mb-2 mt-5 rounded-2xl bg-(--m-sunken) px-4 py-3 text-[12.5px] text-(--m-muted)">
        Cuentas de demostración conectadas con un Plaid simulado. Ningún banco real está conectado.
      </p>
    </Sheet>
  );
}

function AccountRow({ account, currency }: { account: BankAccount; currency: ActiveCompany["currency"] }) {
  return (
    <li className="flex h-16 items-center gap-3">
      <BankLogo institution={account.institution} size={34} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{account.name} ····{account.mask}</span>
        <span className="text-[12.5px] text-(--m-muted)">Sincronizado hace {account.syncedMinutesAgo} min</span>
      </span>
      <span className={cn("num text-[15px] font-semibold", account.kind === "credit" && "text-(--m-error)")}>
        {account.kind === "credit" ? `−${formatMoney(account.balanceCents, currency)}` : formatMoney(account.balanceCents, currency)}
      </span>
    </li>
  );
}
