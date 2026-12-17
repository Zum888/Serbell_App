"use client";

import { ChevronRight, Landmark } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { PlaidDemo } from "@/components/mobile/plaid-demo";
import { Sheet } from "@/components/mobile/sheet";
import type { ActiveCompany } from "@/components/mobile/use-company";
import { BankLogo } from "@/components/mobile/bank-logo";
import { balanceHistory, bankSummary, netChange } from "@/lib/mobile/finance";
import { formatMoney, formatSignedMoney } from "@/lib/mobile/money";
import { updateApp } from "@/lib/mobile/store";
import { cn } from "@/lib/utils";

export function BankStrip({ company }: { company: ActiveCompany }) {
  const [connect, setConnect] = useState(false);
  const bank = bankSummary(company.accounts);
  const week = netChange(company.transactions, company.today, 7);
  const checking = new Set(company.accounts.filter((account) => account.kind === "checking").map((account) => account.id));
  const history = balanceHistory(company.transactions.filter((tx) => checking.has(tx.accountId)), company.today, bank.cashCents);

  if (company.accounts.length === 0) {
    return (
      <>
        <button
          type="button"
          onClick={() => setConnect(true)}
          data-testid="bank-empty"
          className="flex w-full items-center gap-3 rounded-[20px] border border-dashed border-(--m-border) bg-(--m-surface) px-4 py-3.5 text-left"
        >
          <span className="grid size-10 place-items-center text-(--m-muted)"><Landmark className="size-5" strokeWidth={1.7} /></span>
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
    <Link href="/app/bancos" data-testid="bank-strip" className="press group flex items-end gap-4">
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[13px] text-(--m-muted)">
          Saldo en bancos
          <span className="flex gap-1">
            {bank.institutions.map((institution) => (
              <BankLogo key={institution} institution={institution} size={14} />
            ))}
          </span>
          <ChevronRight className="size-3.5 text-(--m-faint)" />
        </span>
        <span className="num display mt-0.5 block text-[40px] font-semibold leading-none tracking-tight" data-testid="bank-total">{formatMoney(bank.cashCents, company.currency)}</span>
        <span className={cn("num mt-2.5 inline-flex rounded-full px-2 py-0.5 text-[12.5px] font-medium", week >= 0 ? "bg-(--m-positive-soft) text-(--m-positive)" : "bg-(--m-error-soft) text-(--m-error)")} data-testid="bank-week">
          {formatSignedMoney(week, company.currency)} esta semana
        </span>
      </span>
      <BalanceLine points={history} />
    </Link>
  );
}

function BalanceLine({ points }: { points: number[] }) {
  const id = useId();
  if (points.length < 2) return null;
  const w = 120;
  const h = 52;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points.map((value, index) => [(index / (points.length - 1)) * w, h - 3 - ((value - min) / span) * (h - 6)] as const);
  const line = coords.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const [lastX, lastY] = coords[coords.length - 1];
  return (
    <span className="relative mb-1 block h-[52px] w-[120px] shrink-0" data-testid="bank-line">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-label="Saldo de los últimos 30 días" role="img">
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--m-primary)" stopOpacity="0.14" />
            <stop offset="100%" stopColor="var(--m-primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line}L${w} ${h}L0 ${h}Z`} fill={`url(#${id})`} />
        <path d={line} fill="none" stroke="var(--m-primary)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-(--m-primary) ring-2 ring-(--m-surface)" style={{ left: `${(lastX / w) * 100}%`, top: `${(lastY / h) * 100}%` }} />
    </span>
  );
}
