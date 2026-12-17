"use client";

import { Building2, Check, ChevronRight, ChevronsUpDown, CircleHelp, FolderKanban, Globe2, Moon, Plus, RotateCcw, Search, SquarePen, Tags, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Wordmark } from "@/components/mobile/brand";
import { Sheet } from "@/components/mobile/sheet";
import { useCompany } from "@/components/mobile/use-company";
import { setThemePref, useThemePref } from "@/components/mobile/use-theme";
import { demoConversations, groupConversations } from "@/lib/mobile/conversations";
import { initials } from "@/lib/mobile/names";
import { searchAll } from "@/lib/mobile/sidebar";
import { THEME_OPTIONS } from "@/lib/mobile/theme";
import { resetApp, updateApp } from "@/lib/mobile/store";
import { cn } from "@/lib/utils";

const SidebarContext = createContext<() => void>(() => {});

export function SidebarProvider({ children, activeChatId = null }: { children: React.ReactNode; activeChatId?: string | null }) {
  const [open, setOpen] = useState(false);
  const openMenu = useCallback(() => setOpen(true), []);
  const closeMenu = useCallback(() => setOpen(false), []);
  return (
    <SidebarContext value={openMenu}>
      {children}
      <Sidebar open={open} onOpen={openMenu} onClose={closeMenu} activeChatId={activeChatId} />
    </SidebarContext>
  );
}

/** A fresh chat even when the current URL is already /app/chat. */
export function useNewChat() {
  const router = useRouter();
  return useCallback(() => router.push(`/app/chat?nuevo=${Date.now().toString(36)}`), [router]);
}

/** Two uneven strokes, the menu glyph AI chat apps use. */
export function MenuButton({ className, bare = false }: { className?: string; bare?: boolean }) {
  const openMenu = useContext(SidebarContext);
  return (
    <button type="button" onClick={openMenu} aria-label="Abrir menú" className={cn(!bare && "glass", "press grid size-11 shrink-0 place-items-center rounded-full", className)} data-testid="sidebar-open">
      <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
        <path d="M4 9h16M4 15h10" />
      </svg>
    </button>
  );
}

function useEdgeSwipe(enabled: boolean, onOpen: () => void) {
  useEffect(() => {
    if (!enabled) return;
    let start: { x: number; y: number } | null = null;
    const onStart = (event: TouchEvent) => {
      const host = document.getElementById("m-overlay")?.getBoundingClientRect();
      const touch = event.touches[0];
      start = host && touch.clientX - host.left < 24 ? { x: touch.clientX, y: touch.clientY } : null;
    };
    const onMove = (event: TouchEvent) => {
      if (!start) return;
      const touch = event.touches[0];
      if (touch.clientX - start.x > 56 && Math.abs(touch.clientY - start.y) < 40) {
        start = null;
        onOpen();
      }
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
    };
  }, [enabled, onOpen]);
}

function Sidebar({ open, onOpen, onClose, activeChatId }: { open: boolean; onOpen: () => void; onClose: () => void; activeChatId?: string | null }) {
  const router = useRouter();
  const newChat = useNewChat();
  const company = useCompany();
  const { app, today } = company;
  const [query, setQuery] = useState("");
  const [account, setAccount] = useState(false);
  const [switcher, setSwitcher] = useState(false);
  const theme = useThemePref();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!app.onboarded || app.chatsSeeded) return;
    updateApp((state) => (state.chatsSeeded ? {} : { chats: [...state.chats, ...demoConversations(company, today, Date.now())], chatsSeeded: true }));
  }, [app.onboarded, app.chatsSeeded, company, today]);

  useEdgeSwipe(!open, onOpen);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !account && !switcher) onClose();
    };
    window.addEventListener("keydown", onKey);
    panel.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, account, switcher]);

  const groups = useMemo(() => groupConversations(app.chats, today), [app.chats, today]);
  const results = useMemo(() => searchAll(query, company, app.chats, today), [query, company, app.chats, today]);

  const close = () => {
    setQuery("");
    onClose();
  };

  if (!open) return null;
  const host = document.getElementById("m-overlay");
  if (!host) return null;

  return createPortal(
    <div className="absolute inset-0 flex">
      <button type="button" aria-label="Cerrar menú" onClick={close} className="fade-in absolute inset-0 bg-(--m-scrim)" data-testid="sidebar-backdrop" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Menú de Serbell"
        tabIndex={-1}
        data-testid="sidebar"
        className="drawer-in glass-strong relative my-2 ml-2 flex h-[calc(100%-16px)] w-[86%] max-w-[330px] flex-col rounded-[34px] pt-[env(safe-area-inset-top)] outline-none"
      >
        <div className="flex h-14 shrink-0 items-center pl-5 pr-2">
          <Link href="/app" onClick={close} aria-label="Serbell, ir a Inicio"><Wordmark /></Link>
        </div>

        <div className="shrink-0 px-3 pb-3">
          <button type="button" onClick={() => setSwitcher(true)} className="press flex w-full items-center gap-3 rounded-2xl bg-(--m-surface) px-3 py-2.5 text-left shadow-(--m-shadow)" data-testid="company-switcher">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-(--m-select) text-[13px] font-semibold text-(--m-primary)">{initials(company.legalName)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">{company.legalName}</span>
              <span className="block truncate text-[12px] text-(--m-muted)">{company.industry} · {company.currency}</span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-(--m-muted)" />
          </button>
          <Link href="/app/proyectos" onClick={close} className="press mt-2 flex h-12 w-full items-center gap-3 rounded-2xl px-3 active:bg-(--m-sunken)" data-testid="sidebar-projects">
            <FolderKanban className="size-[19px] text-(--m-muted)" strokeWidth={1.8} />
            <span className="flex-1 text-[15.5px]">Proyectos</span>
            <span className="num text-[13px] text-(--m-muted)">{company.projects.filter((project) => project.status === "active").length} activos</span>
            <ChevronRight className="size-4 text-(--m-faint)" />
          </Link>
        </div>

        <div className="shrink-0 px-3 pb-2">
          <label className="flex h-11 items-center gap-2 rounded-full bg-(--m-sunken) px-3.5">
            <Search className="size-[18px] shrink-0 text-(--m-muted)" strokeWidth={1.8} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar en Serbell"
              aria-label="Buscar en Serbell"
              className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-(--m-muted)"
              data-testid="sidebar-search"
            />
            {query ? (
              <button type="button" onClick={() => setQuery("")} aria-label="Borrar búsqueda" className="-mr-1.5 grid size-8 place-items-center rounded-full text-(--m-muted)">
                <X className="size-4" />
              </button>
            ) : null}
          </label>
        </div>

        <nav className="scroll-area min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          {query.trim().length >= 2 ? (
            results.length ? (
              results.map((section) => (
                <section key={section.label} className="mt-3" data-testid="search-section">
                  <h3 className="px-3 pb-1 text-[13px] font-medium text-(--m-muted)">{section.label}</h3>
                  <ul>
                    {section.items.map((item) => (
                      <li key={item.id}>
                        <Link href={item.href} onClick={close} className="block rounded-xl px-3 py-2 active:bg-(--m-sunken)" data-testid="search-result">
                          <span className="block truncate text-[15px]">{item.title}</span>
                          <span className="num block truncate text-[12.5px] text-(--m-muted)">{item.detail}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            ) : (
              <p className="px-3 pt-6 text-[14.5px] text-(--m-muted)" data-testid="search-empty">
                No encontré nada con «{query.trim()}». Busco en conversaciones, documentos, movimientos, contactos y proyectos.
              </p>
            )
          ) : query.trim().length === 1 ? (
            <p className="px-3 pt-6 text-[14.5px] text-(--m-muted)">Escribe al menos dos letras.</p>
          ) : (
            <>
              <ul className="mt-1">
                <li>
                  <button type="button" onClick={() => { close(); newChat(); }} className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[15.5px] active:bg-(--m-sunken)" data-testid="sidebar-new-chat">
                    <SquarePen className="size-[18px] text-(--m-muted)" strokeWidth={1.8} /> Nuevo chat
                  </button>
                </li>
              </ul>

              {groups.map((group) => (
                <section key={group.label} className="mt-4" data-testid="chat-group">
                  <h3 className="px-3 pb-1 text-[13px] font-medium text-(--m-muted)">{group.label}</h3>
                  <ul>
                    {group.items.map((chat) => (
                      <li key={chat.id}>
                        <Link
                          href={`/app/chat?c=${chat.id}`}
                          onClick={close}
                          aria-current={chat.id === activeChatId ? "page" : undefined}
                          className={cn("flex h-11 items-center rounded-xl px-3 text-[15px] active:bg-(--m-sunken)", chat.id === activeChatId && "bg-(--m-sunken) font-medium")}
                          data-testid="chat-history-item"
                        >
                          <span className="truncate">{chat.title}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </>
          )}
        </nav>

        <div className="shrink-0 border-t border-(--m-border) px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2">
          <button type="button" onClick={() => setAccount(true)} className="flex h-14 w-full items-center gap-3 rounded-xl px-2 text-left active:bg-(--m-sunken)" data-testid="sidebar-profile">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-(--m-primary) text-[14px] font-semibold text-(--m-on-primary)">
              {company.ownerName.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">{company.ownerName}</span>
              <span className="block truncate text-[12.5px] text-(--m-muted)">Dueño · Configuración</span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-(--m-muted)" />
          </button>
        </div>
      </div>

      <Sheet open={switcher} onClose={() => setSwitcher(false)} title="Tus empresas" testId="company-sheet">
        <ul className="divide-y divide-(--m-border) pb-2">
          <li className="flex h-16 items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-(--m-select) text-[14px] font-semibold text-(--m-primary)">{initials(company.legalName)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-medium">{company.legalName}</span>
              <span className="text-[13px] text-(--m-muted)">{company.industry} · {company.currency} · Dueño</span>
            </span>
            <Check className="size-5 text-(--m-primary)" />
          </li>
          <li className="flex min-h-16 items-center gap-3 py-2.5 text-(--m-muted)">
            <span className="grid size-10 place-items-center"><Globe2 className="size-5" strokeWidth={1.7} /></span>
            <span className="flex-1">
              <span className="block text-[16px]">Vista global</span>
              <span className="text-[13px]">Se activa cuando tengas dos o más empresas</span>
            </span>
          </li>
          <li className="flex min-h-16 items-center gap-3 py-2.5 text-(--m-muted)">
            <span className="grid size-10 place-items-center"><Plus className="size-5" strokeWidth={1.7} /></span>
            <span className="flex-1 text-[16px]">Agregar otra empresa</span>
            <span className="text-[13px] text-(--m-faint)">Fase 2</span>
          </li>
        </ul>
      </Sheet>

      <Sheet open={account} onClose={() => setAccount(false)} title="Configuración" testId="account-sheet">
        <ul className="divide-y divide-(--m-border) pb-2">
          <li className="flex h-16 items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-(--m-select) text-[14px] font-semibold text-(--m-primary)">{initials(company.legalName)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-medium">{company.legalName}</span>
              <span className="text-[13px] text-(--m-muted)">{company.industry} · {company.currency} · Dueño</span>
            </span>
            <Check className="size-5 text-(--m-primary)" />
          </li>
          <li className="py-3" data-testid="theme-picker">
            <p className="flex items-center gap-3 text-[16px]">
              <span className="grid size-10 place-items-center text-(--m-muted)"><Moon className="size-5" strokeWidth={1.7} /></span>
              Apariencia
            </p>
            <div role="radiogroup" aria-label="Apariencia" className="ml-[52px] mt-1 flex rounded-full bg-(--m-sunken) p-1">
              {THEME_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={theme === option.id}
                  onClick={() => setThemePref(option.id)}
                  className={cn("h-9 flex-1 rounded-full text-[14px]", theme === option.id ? "bg-(--m-surface) font-medium shadow-(--m-shadow)" : "text-(--m-muted)")}
                  data-testid={`theme-${option.id}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </li>
          <AccountLink href="/app/categorias" onClick={() => { setAccount(false); close(); }} icon={<Tags className="size-5" strokeWidth={1.7} />} title="Categorías de movimientos" testId="account-categories" />
          <AccountLink href="/app/negocio" onClick={() => { setAccount(false); close(); }} icon={<Building2 className="size-5" strokeWidth={1.7} />} title="Tu negocio: clientes, proveedores y equipo" testId="account-business" />
          <AccountLink href="/app/chat?tema=ayuda" onClick={() => { setAccount(false); close(); }} icon={<CircleHelp className="size-5" strokeWidth={1.7} />} title="Ayuda" testId="account-help" />
          <li>
            <Link href="/" className="flex h-14 items-center gap-3" data-testid="account-back-to-web">
              <span className="grid size-10 place-items-center text-(--m-muted)"><Globe2 className="size-5" strokeWidth={1.7} /></span>
              <span className="flex-1 text-[16px]">Volver a la web</span>
            </Link>
          </li>
          <li>
            <button
              type="button"
              onClick={() => { resetApp(); router.replace("/app/bienvenida"); }}
              className="flex h-14 w-full items-center gap-3 text-left text-(--m-error)"
              data-testid="account-reset"
            >
              <span className="grid size-10 place-items-center"><RotateCcw className="size-5" strokeWidth={1.7} /></span>
              <span className="flex-1 text-[16px]">Reiniciar demo</span>
            </button>
          </li>
        </ul>
      </Sheet>
    </div>,
    host,
  );
}

function AccountLink({ href, onClick, icon, title, testId }: { href: string; onClick: () => void; icon: React.ReactNode; title: string; testId: string }) {
  return (
    <li>
      <Link href={href} onClick={onClick} className="flex h-14 items-center gap-3" data-testid={testId}>
        <span className="grid size-10 place-items-center text-(--m-muted)">{icon}</span>
        <span className="flex-1 text-[16px]">{title}</span>
      </Link>
    </li>
  );
}
