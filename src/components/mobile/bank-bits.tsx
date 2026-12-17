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
    <Link href="/app/bancos" data-testid="bank-strip" className="press block rounded-[24px] bg-(--m-surface) px-5 pb-3 pt-4 shadow-(--m-shadow)">
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block text-[13px] text-(--m-muted)">Saldo en bancos</span>
          <span className="num display block text-[30px] font-semibold leading-tight" data-testid="bank-total">{formatMoney(bank.cashCents, company.currency)}</span>
          <span className={cn("num block text-[12.5px] font-medium", week >= 0 ? "text-(--m-positive)" : "text-(--m-error)")} data-testid="bank-week">
            {formatSignedMoney(week, company.currency)} esta semana
          </span>
        </span>
        <span className="mt-0.5 flex items-center gap-1.5">
          <span className="flex gap-1">
            {bank.institutions.map((institution) => (
              <BankLogo key={institution} institution={institution} size={20} />
            ))}
          </span>
          <ChevronRight className="size-4 text-(--m-faint)" />
        </span>
      </span>
      <BalanceLine points={history} />
      <span className="mt-1 flex justify-between text-[11px] text-(--m-muted)">
        <span>Hace 30 días</span>
        <span>Hoy</span>
      </span>
    </Link>
  );
}

function BalanceLine({ points }: { points: number[] }) {
  const id = useId();
  if (points.length < 2) return null;
  const w = 320;
  const h = 56;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points.map((value, index) => [(index / (points.length - 1)) * w, h - 4 - ((value - min) / span) * (h - 10)] as const);
  const line = coords.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const [lastX, lastY] = coords[coords.length - 1];
  return (
    <span className="relative mt-3 block h-14" data-testid="bank-line">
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
      <span className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-(--m-primary) ring-[3px] ring-(--m-surface)" style={{ left: `${(lastX / w) * 100}%`, top: `${(lastY / h) * 100}%` }} />
    </span>
  );
}
