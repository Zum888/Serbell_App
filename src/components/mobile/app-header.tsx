"use client";

import { Bell, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Isotipo } from "@/components/mobile/brand";
import { Sheet } from "@/components/mobile/sheet";
import { MenuButton } from "@/components/mobile/sidebar";

export function AppHeader({ title }: { title?: React.ReactNode }) {
  const [alerts, setAlerts] = useState(false);
  return (
    <header className="flex h-14 items-center justify-between gap-2 px-4 pt-1">
      <div className="flex min-w-0 items-center">
        <MenuButton />
        {title ?? <Isotipo className="ml-3 h-[17px] w-auto" title="Serbell" />}
      </div>
        <button type="button" onClick={() => setAlerts(true)} aria-label="Avisos" className="glass press relative grid size-11 shrink-0 place-items-center rounded-full">
          <Bell className="size-[21px]" strokeWidth={1.7} />
          <span className="absolute right-[11px] top-[10px] size-2 rounded-full bg-(--m-primary)" />
        </button>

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
