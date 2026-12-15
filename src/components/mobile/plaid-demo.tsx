"use client";

import { ArrowLeft, Check, Lock, Search, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { DEMO_PLAID_PASSWORD, DEMO_PLAID_USER } from "@/lib/mobile/onboarding";
import { BankLogo } from "@/components/mobile/bank-logo";
import { localToday } from "@/lib/mobile/dates";
import { buildDemo, DEMO_BANKS, type BankAccount } from "@/lib/mobile/demo";
import { formatMoney } from "@/lib/mobile/money";
import { cn } from "@/lib/utils";

type Institution = BankAccount["institution"];
type Step = "intro" | "banks" | "login" | "accounts" | "done";

const UNAVAILABLE = ["Wells Fargo", "Citibank", "Capital One", "PNC", "TD Bank", "U.S. Bank"];

export function PlaidDemo({ connected, onConnect, onDone }: { connected: string[]; onConnect: (ids: string[]) => void; onDone: () => void }) {
  const accounts = useMemo(() => buildDemo(localToday()).accounts, []);
  const [step, setStep] = useState<Step>("intro");
  const [bank, setBank] = useState<Institution | null>(null);
  const [query, setQuery] = useState("");
  const [user, setUser] = useState(DEMO_PLAID_USER);
  const [password, setPassword] = useState(DEMO_PLAID_PASSWORD);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const offers = accounts.filter((account) => account.institution === bank);
  const needle = query.trim().toLowerCase();
  const back: Partial<Record<Step, Step>> = { banks: "intro", login: "banks", accounts: "login" };

  return (
    <div className="flex min-h-full flex-1 flex-col pb-2" data-testid="plaid-demo">
      <div className="flex h-11 items-center justify-between">
        {back[step] ? (
          <button type="button" onClick={() => setStep(back[step] as Step)} aria-label="Atrás" className="-ml-2 grid size-11 place-items-center rounded-full">
            <ArrowLeft className="size-5" />
          </button>
        ) : <span className="size-11" />}
        <span className="flex items-center gap-1.5 text-[12px] font-semibold tracking-wide">
          <span className="grid size-5 place-items-center rounded bg-[#111] text-[10px] font-bold text-white">P</span>
          PLAID <span className="font-normal text-(--m-warning)">· demo</span>
        </span>
        <span className="size-11" />
      </div>

      {step === "intro" ? (
        <div className="flex flex-1 flex-col pt-4">
          <h2 className="display text-[24px] font-semibold leading-tight">Serbell usa Plaid para conectar tus bancos</h2>
          <ul className="mt-6 space-y-4 text-[15px]">
            <li className="flex gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-(--m-positive)" strokeWidth={1.7} /> Conexión cifrada. Serbell nunca ve tu contraseña del banco.</li>
            <li className="flex gap-3"><Lock className="mt-0.5 size-5 shrink-0 text-(--m-positive)" strokeWidth={1.7} /> Solo lectura: saldos y movimientos. No puede mover dinero.</li>
          </ul>
          <p className="mt-6 rounded-2xl bg-[#f5ece2] px-4 py-3 text-[13px] text-[#7a5330]">Demostración: no se conecta a ningún banco real. Escribe cualquier usuario y contraseña.</p>
          <button type="button" onClick={() => setStep("banks")} data-testid="plaid-continue" className="mt-auto h-12 w-full rounded-full bg-(--m-text) text-[15px] font-medium text-white">Continuar</button>
        </div>
      ) : null}

      {step === "banks" ? (
        <div className="pt-2">
          <h2 className="display text-[22px] font-semibold">Elige tu banco</h2>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-(--m-muted)" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar banco" aria-label="Buscar banco" className="h-12 w-full rounded-2xl bg-(--m-sunken) pl-10 pr-4 text-[16px] outline-none" />
          </div>
          <ul className="mt-3 divide-y divide-(--m-border)">
            {DEMO_BANKS.filter((name) => name.toLowerCase().includes(needle)).map((name) => {
              const count = accounts.filter((account) => account.institution === name && connected.includes(account.id)).length;
              return (
                <li key={name}>
                  <button
                    type="button"
                    data-testid="plaid-bank"
                    onClick={() => { setBank(name); setUser(DEMO_PLAID_USER); setPassword(DEMO_PLAID_PASSWORD); setError(null); setStep("login"); }}
                    className="flex h-16 w-full items-center gap-3 text-left"
                  >
                    <BankLogo institution={name} size={36} />
                    <span className="flex-1 text-[16px] font-medium">{name}</span>
                    {count ? <span className="text-[13px] text-(--m-positive)">Conectado</span> : null}
                  </button>
                </li>
              );
            })}
            {UNAVAILABLE.filter((name) => name.toLowerCase().includes(needle)).map((name) => (
              <li key={name} className="flex h-16 items-center gap-3 text-(--m-muted)">
                <span className="grid size-9 place-items-center rounded-full bg-(--m-sunken) text-[13px] font-semibold">{name[0]}</span>
                <span className="flex-1 text-[16px]">{name}</span>
                <span className="text-[12px]">No está en la demo</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {step === "login" && bank ? (
        <form
          className="flex flex-1 flex-col pt-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!user.trim() || !password.trim()) return setError("Escribe un usuario y una contraseña (cualquiera, es demostración).");
            setError(null);
            setPicked(offers.map((offer) => offer.id));
            setStep("accounts");
          }}
        >
          <BankLogo institution={bank} size={52} />
          <h2 className="display mt-4 text-[22px] font-semibold">Entra a {bank}</h2>
          <input value={user} onChange={(event) => setUser(event.target.value)} placeholder="Usuario" aria-label="Usuario" autoComplete="off" className="mt-5 h-12 w-full rounded-2xl bg-(--m-sunken) px-4 text-[16px] outline-none" data-testid="plaid-user" />
          <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" placeholder="Contraseña" aria-label="Contraseña" autoComplete="off" className="mt-3 h-12 w-full rounded-2xl bg-(--m-sunken) px-4 text-[16px] outline-none" data-testid="plaid-password" />
          {error ? <p className="mt-2 text-[13px] text-(--m-error)">{error}</p> : null}
          <button type="submit" data-testid="plaid-login" className="mt-auto h-12 w-full rounded-full bg-(--m-text) text-[15px] font-medium text-white">Entrar</button>
        </form>
      ) : null}

      {step === "accounts" && bank ? (
        <div className="flex flex-1 flex-col pt-2">
          <h2 className="display text-[22px] font-semibold">¿Qué cuentas conectamos?</h2>
          <ul className="mt-3 space-y-2">
            {offers.map((offer) => {
              const on = picked.includes(offer.id);
              return (
                <li key={offer.id}>
                  <button
                    type="button"
                    onClick={() => setPicked((state) => (on ? state.filter((id) => id !== offer.id) : [...state, offer.id]))}
                    className={cn("flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left", on ? "border-(--m-primary) bg-(--m-select)/40" : "border-(--m-border)")}
                  >
                    <span className={cn("grid size-5 place-items-center rounded-md border", on ? "border-(--m-primary) bg-(--m-primary) text-white" : "border-(--m-border)")}>
                      {on ? <Check className="size-3.5" /> : null}
                    </span>
                    <span className="flex-1">
                      <span className="block text-[15px] font-medium">{offer.name}</span>
                      <span className="text-[13px] text-(--m-muted)">{offer.kind === "credit" ? "Tarjeta de crédito" : "Cuenta de cheques"} ····{offer.mask}</span>
                    </span>
                    <span className="num text-[15px] font-semibold">{formatMoney(offer.balanceCents)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {error ? <p className="mt-2 text-[13px] text-(--m-error)">{error}</p> : null}
          <button
            type="button"
            disabled={busy}
            data-testid="plaid-connect"
            onClick={() => {
              if (picked.length === 0) return setError("Elige al menos una cuenta.");
              setBusy(true);
              setTimeout(() => {
                onConnect(picked);
                setBusy(false);
                setStep("done");
              }, 700);
            }}
            className="mt-auto h-12 w-full rounded-full bg-(--m-text) text-[15px] font-medium text-white disabled:opacity-60"
          >
            {busy ? "Conectando…" : "Conectar"}
          </button>
        </div>
      ) : null}

      {step === "done" && bank ? (
        <div className="flex flex-1 flex-col items-center pt-10 text-center" data-testid="plaid-done">
          <span className="grid size-14 place-items-center rounded-full bg-(--m-positive) text-white"><Check className="size-7" /></span>
          <h2 className="display mt-5 text-[22px] font-semibold">{bank} quedó conectado</h2>
          <p className="mt-1 text-[14px] text-(--m-muted)">{picked.length === 1 ? "1 cuenta de demostración" : `${picked.length} cuentas de demostración`}</p>
          <div className="mt-auto grid w-full gap-2">
            <button type="button" onClick={onDone} data-testid="plaid-finish" className="h-12 w-full rounded-full bg-(--m-primary) text-[15px] font-medium text-white">Continuar</button>
            <button type="button" onClick={() => { setBank(null); setQuery(""); setStep("banks"); }} data-testid="plaid-another" className="h-12 w-full rounded-full bg-(--m-sunken) text-[15px] font-medium">Conectar otro banco</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
