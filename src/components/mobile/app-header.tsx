"use client";

import { initials } from "@/lib/mobile/names";
import { Bell, Check, ChevronDown, ChevronRight, Globe2, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Wordmark } from "@/components/mobile/brand";
import { Sheet } from "@/components/mobile/sheet";
import { MenuButton } from "@/components/mobile/sidebar";
import { useCompany } from "@/components/mobile/use-company";

export function AppHeader() {
  const company = useCompany();
  const [switcher, setSwitcher] = useState(false);
  const [alerts, setAlerts] = useState(false);
  return (
    <header className="flex h-14 items-center justify-between gap-1 pl-1 pr-1.5">
      <div className="flex shrink-0 items-center">
        <MenuButton />
        <Wordmark />
      </div>
      <div className="flex min-w-0 items-center">
        <button
          type="button"
          onClick={() => setSwitcher(true)}
          data-testid="company-switcher"
          className="flex h-9 min-w-0 items-center gap-0.5 rounded-full border border-(--m-border) bg-(--m-surface) pl-3 pr-2 text-[12.5px] font-medium shadow-[0_1px_2px_rgb(21_45_68/0.04)]"
        >
          <span className="truncate">{company.legalName}</span>
          <ChevronDown className="size-3.5 shrink-0 text-(--m-muted)" />
        </button>
        <button type="button" onClick={() => setAlerts(true)} aria-label="Avisos" className="relative grid size-11 place-items-center rounded-full">
          <Bell className="size-[21px]" strokeWidth={1.7} />
          <span className="absolute right-[11px] top-[10px] size-2 rounded-full border-2 border-(--m-bg) bg-(--m-primary)" />
        </button>
      </div>

      <Sheet open={switcher} onClose={() => setSwitcher(false)} title="Tus empresas" testId="company-sheet">
        <ul className="divide-y divide-(--m-border) pb-2">
          <li className="flex h-16 items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-(--m-select) text-[14px] font-semibold text-(--m-primary)">
              {initials(company.legalName)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-medium">{company.legalName}</span>
              <span className="text-[13px] text-(--m-muted)">{company.industry} · {company.currency} · Dueño</span>
            </span>
            <Check className="size-5 text-(--m-primary)" />
          </li>
          <li className="flex h-16 items-center gap-3 text-(--m-muted)">
            <span className="grid size-10 place-items-center rounded-xl bg-(--m-sunken)"><Globe2 className="size-5" strokeWidth={1.7} /></span>
            <span className="flex-1">
              <span className="block text-[16px]">Vista global</span>
              <span className="text-[13px]">Se activa cuando tengas dos o más empresas</span>
            </span>
          </li>
          <li className="flex h-16 items-center gap-3 text-(--m-muted)">
            <span className="grid size-10 place-items-center rounded-xl bg-(--m-sunken)"><Plus className="size-5" strokeWidth={1.7} /></span>
            <span className="flex-1 text-[16px]">Agregar otra empresa</span>
            <span className="rounded-full bg-(--m-sunken) px-2.5 py-1 text-[12px]">Fase 2</span>
          </li>
        </ul>
      </Sheet>

      <Sheet open={alerts} onClose={() => setAlerts(false)} title="Avisos" testId="alerts-sheet">
        <ul className="divide-y divide-(--m-border) pb-2">
          <li>
            <Link href="/app/chat?tema=semanal" onClick={() => setAlerts(false)} className="flex h-16 items-center gap-3">
              <span className="flex-1">
                <span className="block text-[16px] font-medium">Tu resumen semanal está listo</span>
                <span className="text-[13px] text-(--m-muted)">Ingresos, gastos y qué atender la próxima semana</span>
              </span>
              <ChevronRight className="size-5 text-(--m-muted)" />
            </Link>
          </li>
        </ul>
      </Sheet>
    </header>
  );
}
