"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[22px]" fill="currentColor" aria-hidden>
      <path d="M10.6 3.5a2.2 2.2 0 0 1 2.8 0l6.4 5.3c.5.4.8 1 .8 1.7v8.3c0 1.2-1 2.2-2.2 2.2h-3.2a.9.9 0 0 1-.9-.9v-4.4a1.3 1.3 0 0 0-1.3-1.3h-2a1.3 1.3 0 0 0-1.3 1.3v4.4c0 .5-.4.9-.9.9H5.6c-1.2 0-2.2-1-2.2-2.2v-8.3c0-.7.3-1.3.8-1.7z" />
    </svg>
  );
}

function FinanceIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[22px]" fill="currentColor" aria-hidden>
      <rect x="3.5" y="12.5" width="4" height="8" rx="1.6" />
      <rect x="10" y="8" width="4" height="12.5" rx="1.6" />
      <rect x="16.5" y="3.5" width="4" height="17" rx="1.6" />
    </svg>
  );
}

function DocumentIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[22px]" fill="currentColor" aria-hidden>
      <path fillRule="evenodd" d="M7 2.8h6.2c.6 0 1.1.2 1.5.6l4.3 4.3c.4.4.6 1 .6 1.5V19c0 1.2-1 2.2-2.2 2.2H7c-1.2 0-2.2-1-2.2-2.2V5c0-1.2 1-2.2 2.2-2.2Zm2 10.2a.9.9 0 1 0 0 1.8h6a.9.9 0 1 0 0-1.8Zm0 3.5a.9.9 0 1 0 0 1.8h4a.9.9 0 1 0 0-1.8Z" />
    </svg>
  );
}

function BusinessIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="7.5" cy="7.5" r="3.3" />
      <circle cx="16.5" cy="7.5" r="3.3" />
      <circle cx="7.5" cy="16.5" r="3.3" />
      <circle cx="16.5" cy="16.5" r="3.3" />
    </svg>
  );
}

const TABS = [
  { href: "/app", label: "Inicio", icon: HomeIcon, testId: "tab-inicio" },
  { href: "/app/finanzas", label: "Finanzas", icon: FinanceIcon, testId: "tab-finanzas" },
  { href: "/app/documentos", label: "Documentos", icon: DocumentIcon, testId: "tab-documentos" },
  { href: "/app/negocio", label: "Negocio", icon: BusinessIcon, testId: "tab-negocio" },
];

export function TabBar() {
  const pathname = usePathname();
  return (
    <nav aria-label="Navegación principal" className="flex items-center justify-around px-6 pb-[max(10px,env(safe-area-inset-bottom))] pt-1.5">
      {TABS.map((tab) => {
        const active = tab.href === "/app" ? pathname === "/app" : pathname.startsWith(tab.href);
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-label={tab.label}
            aria-current={active ? "page" : undefined}
            data-testid={tab.testId}
            className={cn(
              "grid h-11 w-[68px] place-items-center rounded-full transition-colors duration-200",
              active ? "bg-(--m-select) text-(--m-primary)" : "text-[#8b939a] hover:text-(--m-text)",
            )}
          >
            <Icon />
          </Link>
        );
      })}
    </nav>
  );
}
