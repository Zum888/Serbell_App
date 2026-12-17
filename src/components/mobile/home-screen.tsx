"use client";

import { AlertTriangle, CalendarClock, ChevronRight, HandCoins, ReceiptText, TrendingUp } from "lucide-react";
import Link from "next/link";
import { AppHeader } from "@/components/mobile/app-header";
import { BankStrip } from "@/components/mobile/bank-bits";
import { useCompany } from "@/components/mobile/use-company";
import { greetingFor } from "@/lib/mobile/dates";
import { priorities, type PriorityKind } from "@/lib/mobile/finance";
import { cn } from "@/lib/utils";

const ICON: Record<PriorityKind, typeof HandCoins> = {
  liquidity: AlertTriangle,
  receivables: HandCoins,
  payables: CalendarClock,
  receipts: ReceiptText,
  budget: TrendingUp,
};

const COUNT = ["", "una cosa", "dos cosas", "tres cosas"];

export function HomeScreen() {
  const company = useCompany();
  const items = priorities(company, company.today);
  const greeting = `${greetingFor(new Date().getHours())}, ${company.ownerName}.`;
  return (
    <div>
      <AppHeader />
      <section className="rise px-6 pb-5 pt-5">
        <h1 className="display text-[30px] font-semibold leading-[1.1]" data-testid="home-greeting">{greeting}</h1>
        <p className="mt-1.5 text-[15px] text-(--m-muted)">
          {items.length ? `Hay ${COUNT[items.length]} que atender hoy.` : "Revisé tus finanzas. No hay pendientes importantes."}
        </p>
      </section>
      <section className="rise px-5 [animation-delay:60ms]">
        <BankStrip company={company} />
      </section>
      <section className="rise mt-8 px-6 [animation-delay:120ms]" aria-labelledby="prioridades">
        <h2 id="prioridades" className="text-[14px] font-medium text-(--m-muted)">Prioridades de hoy</h2>
        {items.length ? (
          <ul className="mt-1 divide-y divide-(--m-border)" data-testid="priorities">
            {items.map((item) => {
              const Icon = ICON[item.id];
              return (
                <li key={item.id}>
                  <Link href={item.href} className="flex min-h-[72px] items-center gap-4 py-3" data-testid={`priority-${item.id}`}>
                    <Icon className="size-[22px] shrink-0 text-(--m-primary)" strokeWidth={1.6} />
                    <span className="min-w-0 flex-1">
                      <span className="num block text-[16px] font-semibold">{item.title}</span>
                      <span
                        className={cn(
                          "num mt-0.5 block text-[14px]",
                          item.tone === "error" && "text-(--m-error)",
                          item.tone === "warning" && "text-(--m-warning)",
                          item.tone === "neutral" && "text-(--m-muted)",
                        )}
                      >
                        {item.detail}
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-(--m-faint)" />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 rounded-[20px] bg-(--m-surface) px-5 py-6 text-center text-[15px] text-(--m-muted)" data-testid="priorities-calm">
            Todo en orden. Te aviso si detecto algo.
          </p>
        )}
      </section>
    </div>
  );
}
