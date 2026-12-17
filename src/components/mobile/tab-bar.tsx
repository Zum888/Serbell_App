"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

function HomeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M10.6 3.5a2.2 2.2 0 0 1 2.8 0l6.4 5.3c.5.4.8 1 .8 1.7v8.3c0 1.2-1 2.2-2.2 2.2h-3.2a.9.9 0 0 1-.9-.9v-4.4a1.3 1.3 0 0 0-1.3-1.3h-2a1.3 1.3 0 0 0-1.3 1.3v4.4c0 .5-.4.9-.9.9H5.6c-1.2 0-2.2-1-2.2-2.2v-8.3c0-.7.3-1.3.8-1.7z" />
    </svg>
  );
}

function FinanceIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <rect x="3.5" y="12.5" width="4" height="8" rx="1.6" />
      <rect x="10" y="8" width="4" height="12.5" rx="1.6" />
      <rect x="16.5" y="3.5" width="4" height="17" rx="1.6" />
    </svg>
  );
}

function DocumentIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path fillRule="evenodd" d="M7 2.8h6.2c.6 0 1.1.2 1.5.6l4.3 4.3c.4.4.6 1 .6 1.5V19c0 1.2-1 2.2-2.2 2.2H7c-1.2 0-2.2-1-2.2-2.2V5c0-1.2 1-2.2 2.2-2.2Zm2 10.2a.9.9 0 1 0 0 1.8h6a.9.9 0 1 0 0-1.8Zm0 3.5a.9.9 0 1 0 0 1.8h4a.9.9 0 1 0 0-1.8Z" />
    </svg>
  );
}

export function BankIcon({ className = "size-[22px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M11.1 2.9a2 2 0 0 1 1.8 0l7.4 3.7c.9.5.6 1.9-.5 1.9H4.2c-1 0-1.4-1.4-.5-1.9z" />
      <rect x="5" y="10" width="2.8" height="7.5" rx="1" />
      <rect x="10.6" y="10" width="2.8" height="7.5" rx="1" />
      <rect x="16.2" y="10" width="2.8" height="7.5" rx="1" />
      <rect x="3.4" y="18.8" width="17.2" height="2.4" rx="1.2" />
    </svg>
  );
}

const TABS = [
  { href: "/app", label: "Inicio", icon: HomeIcon, testId: "tab-inicio" },
  { href: "/app/bancos", label: "Bancos", icon: BankIcon, testId: "tab-bancos" },
  { href: "/app/finanzas", label: "Gráficas", icon: FinanceIcon, testId: "tab-finanzas" },
  { href: "/app/documentos", label: "Documentos", icon: DocumentIcon, testId: "tab-documentos" },
];

export function TabBar() {
  const pathname = usePathname();
  const current = TABS.findIndex((tab) => (tab.href === "/app" ? pathname === "/app" : pathname.startsWith(tab.href)));
  return (
    <nav aria-label="Navegación principal" className="glass relative mx-auto mb-[max(10px,env(safe-area-inset-bottom))] flex w-[280px] rounded-full p-1">
      <span
        aria-hidden
        className={cn("tab-drop absolute inset-y-1 left-1 w-[calc((100%-8px)/4)] rounded-full bg-(--m-glass-tint) shadow-[inset_0_1px_0_var(--m-glass-shine)]", current < 0 && "opacity-0")}
        style={{ transform: `translateX(${Math.max(0, current) * 100}%)` }}
      />
      {TABS.map((tab) => {
        const active = tab.href === "/app" ? pathname === "/app" : pathname.startsWith(tab.href);
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            data-testid={tab.testId}
            aria-label={tab.label}
            title={tab.label}
            className={cn(
              "press relative flex h-12 flex-1 items-center justify-center rounded-full transition-colors duration-200",
              active ? "text-(--m-primary)" : "text-(--m-muted) hover:text-(--m-text)",
            )}
          >
            <Icon className="size-6" />
          </Link>
        );
      })}
    </nav>
  );
}
