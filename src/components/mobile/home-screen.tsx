"use client";

import { AlertTriangle, CalendarClock, ChevronRight, HandCoins, ReceiptText, Sparkles, TrendingUp } from "lucide-react";
import Link from "next/link";
import { AppHeader } from "@/components/mobile/app-header";
import { BankStrip } from "@/components/mobile/bank-bits";
import { useCompany } from "@/components/mobile/use-company";
import { greetingFor } from "@/lib/mobile/dates";
import { priorities, type Priority, type PriorityKind } from "@/lib/mobile/finance";
import { cn } from "@/lib/utils";

const ICON: Record<PriorityKind, typeof HandCoins> = {
  liquidity: AlertTriangle,
  receivables: HandCoins,
  payables: CalendarClock,
  receipts: ReceiptText,
  budget: TrendingUp,
};

const COUNT = ["", "una cosa", "dos cosas", "tres cosas"];

const ACTION: Record<PriorityKind, string> = {
  liquidity: "Revisar",
  receivables: "Cobrar",
  payables: "Pagar",
  receipts: "Subir",
  budget: "Ver",
};

const TILE: Record<Priority["tone"], string> = {
  error: "bg-(--m-error-soft) text-(--m-error)",
  warning: "bg-(--m-warning-soft) text-(--m-warning-strong)",
  neutral: "bg-(--m-select) text-(--m-primary)",
};

const DETAIL: Record<Priority["tone"], string> = {
  error: "text-(--m-error)",
  warning: "text-(--m-warning)",
  neutral: "text-(--m-muted)",
};

export function HomeScreen() {
  const company = useCompany();
  const items = priorities(company, company.today);
  const greeting = `${greetingFor(new Date().getHours())}, ${company.ownerName}.`;
  return (
    <div>
      <AppHeader />
      <section className="rise px-6 pb-5 pt-4">
        <h1 className="display text-[30px] font-semibold leading-[1.1]" data-testid="home-greeting">{greeting}</h1>
        <p className="mt-1.5 text-[15px] text-(--m-muted)">
          {items.length ? `Hay ${COUNT[items.length]} que atender hoy.` : "Revisé tus finanzas. No hay pendientes importantes."}
        </p>
      </section>
      <section className="rise px-5 [animation-delay:60ms]" aria-labelledby="prioridades">
        <div className="flex items-center justify-between px-1 pb-2.5">
          <h2 id="prioridades" className="flex items-center gap-2 text-[17px] font-semibold">
            <Sparkles className="size-[18px] text-(--m-primary)" strokeWidth={1.8} />
            Prioridades de hoy
          </h2>
          {items.length ? <span className="num grid h-6 min-w-6 place-items-center rounded-full bg-(--m-primary) px-2 text-[12.5px] font-semibold text-(--m-on-primary)">{items.length}</span> : null}
        </div>
        {items.length ? (
          <ul className="space-y-2" data-testid="priorities">
            {items.map((item) => {
              const Icon = ICON[item.id];
              return (
                <li key={item.id}>
                  <Link href={item.href} className="press flex items-center gap-3.5 rounded-[20px] bg-(--m-surface) py-3.5 pl-3.5 pr-3 shadow-(--m-shadow)" data-testid={`priority-${item.id}`}>
                    <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", TILE[item.tone])}>
                      <Icon className="size-[21px]" strokeWidth={1.7} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="num block text-[16px] font-semibold leading-snug">{item.title}</span>
                      <span className={cn("num mt-0.5 block truncate text-[13.5px]", DETAIL[item.tone])}>{item.detail}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-0.5 text-[13.5px] font-medium text-(--m-primary)">
                      {ACTION[item.id]}
                      <ChevronRight className="size-4" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-[20px] bg-(--m-surface) px-5 py-6 text-center text-[15px] text-(--m-muted)" data-testid="priorities-calm">
            Todo en orden. Te aviso si detecto algo.
          </p>
        )}
      </section>
      <section className="rise mt-6 px-5 [animation-delay:120ms]">
        <BankStrip company={company} />
      </section>
    </div>
  );
}
