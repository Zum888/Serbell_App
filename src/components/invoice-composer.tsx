"use client";

import { ArrowLeft, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  addDays,
  invoiceProblems,
  invoiceTotals,
  lineCents,
  TAX_OPTIONS,
  TERMS,
  type InvoiceDraft,
} from "@/lib/invoice-draft";
import { formatCentsPlain, parseMoneyToCents } from "@/lib/money";

type LineInput = { key: number; description: string; quantity: string; price: string };

const money = (cents: number) => `$${formatCentsPlain(cents)}`;

function longDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "—";
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

/* The sheet keeps paper colors in both themes, so it uses fixed hex values instead of theme tokens. */
const cell =
  "w-full rounded-md bg-transparent px-2 py-1.5 text-[#1d1d1f] outline-none transition placeholder:text-[#b0b0b6] hover:bg-[#f5f5f7] focus:bg-white focus:ring-2 focus:ring-[#24577d]/25";
const caption = "text-[10px] font-semibold tracking-[0.14em] text-[#86868b] uppercase";

/**
 * A blank invoice laid out as the printed page. Every field is typed straight
 * onto the sheet; totals and the due date update as you write.
 */
export function InvoiceComposer({
  companyName,
  number,
  today,
  customers,
  error,
}: {
  companyName: string;
  number: string;
  today: string;
  customers: string[];
  error?: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  const nextKey = useRef(2);
  const [customer, setCustomer] = useState("");
  const [email, setEmail] = useState("");
  const [issuedOn, setIssuedOn] = useState(today);
  const [termsDays, setTermsDays] = useState<number>(30);
  const [taxRate, setTaxRate] = useState<number>(8.25);
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<LineInput[]>([
    { key: 0, description: "", quantity: "1", price: "" },
    { key: 1, description: "", quantity: "1", price: "" },
  ]);
  const [showProblems, setShowProblems] = useState(false);
  const [sending, setSending] = useState(false);

  const draft: InvoiceDraft = {
    customer: customer.trim(),
    customerEmail: email.trim(),
    issuedOn,
    termsDays,
    taxRate,
    notes: notes.trim(),
    lines: lines.map((line) => ({
      description: line.description,
      quantity: Number(line.quantity.replace(",", ".")) || 0,
      unitCents: parseMoneyToCents(line.price) ?? 0,
    })),
  };
  const totals = invoiceTotals(
    draft.lines.filter((line) => line.quantity > 0 && line.unitCents > 0),
    taxRate,
  );
  const problems = invoiceProblems(draft);
  const flagged = new Set(showProblems ? problems.map((problem) => problem.field) : []);

  function updateLine(key: number, patch: Partial<LineInput>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }

  function addLine() {
    const key = nextKey.current++;
    setLines((current) => [...current, { key, description: "", quantity: "1", price: "" }]);
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-line="${key}"]`)?.focus());
  }

  function issue() {
    if (problems.length) {
      setShowProblems(true);
      return;
    }
    setSending(true);
    form.current?.requestSubmit();
  }

  const flag = (field: string) => (flagged.has(field) ? "ring-2 ring-[#d70015]/40 bg-[#fff5f5]" : "");

  return (
    <div data-testid="invoice-composer" className="w-fade-in mx-auto max-w-[900px] pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/por-cobrar" className="inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-slate-900">
            <ArrowLeft className="size-4" /> Por cobrar
          </Link>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Nueva factura</h1>
          <p className="mt-1 text-sm text-slate-500">Rellena la hoja. Al emitirla queda en Por cobrar, lista para conciliar cuando llegue el pago.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[11px] tracking-wide text-slate-500 uppercase">Total</p>
            <p data-testid="invoice-total" className="text-xl font-semibold tabular-nums">{money(totals.totalCents)}</p>
          </div>
          <button
            type="button"
            onClick={issue}
            disabled={sending}
            data-testid="invoice-issue"
            className="h-11 rounded-xl bg-(--w-brand) px-5 text-sm font-medium text-(--w-on-brand) shadow-sm transition hover:opacity-90 disabled:opacity-60"
          >
            {sending ? "Emitiendo…" : "Emitir factura"}
          </button>
        </div>
      </div>

      {error ? <p data-testid="server-error" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      {showProblems && problems.length ? (
        <ul data-testid="invoice-problems" className="mt-4 space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {problems.map((problem) => (
            <li key={problem.field}>{problem.message}</li>
          ))}
        </ul>
      ) : null}

      <form ref={form} action="/api/invoices" method="post" className="mt-6">
        <input type="hidden" name="draft" value={JSON.stringify(draft)} />
        <article
          data-testid="invoice-sheet"
          className="relative overflow-hidden rounded-md bg-[#fffffe] text-[13px] text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.06),0_18px_50px_-18px_rgba(15,23,42,0.35)] ring-1 ring-black/5"
        >
          <div className="h-1.5 bg-[#24577d]" />
          <div className="px-8 py-10 sm:px-14">
            <header className="flex flex-wrap items-start justify-between gap-8">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-[#24577d] text-sm font-semibold text-[#ffffff]">{initials(companyName)}</span>
                <div>
                  <p className="text-[15px] font-semibold">{companyName}</p>
                  <p className="text-[#6e6e73]">2400 W Airport Fwy</p>
                  <p className="text-[#6e6e73]">Irving, TX 75062</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[28px] leading-none font-light tracking-[0.22em] text-[#24577d]">FACTURA</p>
                <p className="mt-2 font-medium tabular-nums">No. {number}</p>
              </div>
            </header>

            <section className="mt-10 grid gap-8 sm:grid-cols-[minmax(0,1fr)_260px]">
              <div>
                <p className={caption}>Facturar a</p>
                <input
                  value={customer}
                  onChange={(event) => setCustomer(event.target.value)}
                  list="invoice-customers"
                  placeholder="Nombre del cliente"
                  aria-label="Cliente"
                  data-testid="invoice-customer"
                  className={`${cell} -ml-2 mt-1 text-[17px] font-semibold ${flag("customer")}`}
                />
                <datalist id="invoice-customers">
                  {customers.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
                <input
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  placeholder="correo@cliente.com"
                  aria-label="Correo del cliente"
                  data-testid="invoice-email"
                  className={`${cell} -ml-2 ${flag("email")}`}
                />
              </div>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1.5">
                <dt className={caption}>Emisión</dt>
                <dd>
                  <input
                    type="date"
                    value={issuedOn}
                    onChange={(event) => setIssuedOn(event.target.value)}
                    aria-label="Fecha de emisión"
                    data-testid="invoice-issued"
                    className={`${cell} text-right tabular-nums ${flag("issuedOn")}`}
                  />
                </dd>
                <dt className={caption}>Términos</dt>
                <dd>
                  <select
                    value={termsDays}
                    onChange={(event) => setTermsDays(Number(event.target.value))}
                    aria-label="Términos de pago"
                    data-testid="invoice-terms"
                    className={`${cell} cursor-pointer text-right [text-align-last:right]`}
                  >
                    {TERMS.map((term) => (
                      <option key={term.days} value={term.days}>{term.label}</option>
                    ))}
                  </select>
                </dd>
                <dt className={caption}>Vence</dt>
                <dd data-testid="invoice-due" className="px-2 py-1.5 text-right font-medium">{longDay(addDays(issuedOn, termsDays))}</dd>
              </dl>
            </section>

            <section className={`mt-10 rounded-lg ${flag("lines")}`}>
              <div className="grid grid-cols-[minmax(0,1fr)_72px_112px_112px_28px] gap-2 border-b border-[#1d1d1f] pb-2">
                <span className={`${caption} px-2`}>Descripción</span>
                <span className={`${caption} px-2 text-right`}>Cant.</span>
                <span className={`${caption} px-2 text-right`}>Precio</span>
                <span className={`${caption} px-2 text-right`}>Importe</span>
                <span />
              </div>
              <ul>
                {lines.map((line, index) => {
                  const amount = lineCents(draft.lines[index]!);
                  return (
                    <li key={line.key} className="group grid grid-cols-[minmax(0,1fr)_72px_112px_112px_28px] items-center gap-2 border-b border-[#ececef] py-1.5">
                      <input
                        data-line={line.key}
                        value={line.description}
                        onChange={(event) => updateLine(line.key, { description: event.target.value })}
                        placeholder={index === 0 ? "Ej. Flete Dallas – Houston" : "Concepto"}
                        aria-label={`Descripción ${index + 1}`}
                        data-testid="invoice-line-description"
                        className={cell}
                      />
                      <input
                        value={line.quantity}
                        onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                        inputMode="decimal"
                        aria-label={`Cantidad ${index + 1}`}
                        data-testid="invoice-line-quantity"
                        className={`${cell} text-right tabular-nums`}
                      />
                      <input
                        value={line.price}
                        onChange={(event) => updateLine(line.key, { price: event.target.value })}
                        onBlur={(event) => {
                          const cents = parseMoneyToCents(event.target.value);
                          if (cents !== null && cents > 0) updateLine(line.key, { price: (cents / 100).toFixed(2) });
                        }}
                        inputMode="decimal"
                        placeholder="0.00"
                        aria-label={`Precio ${index + 1}`}
                        data-testid="invoice-line-price"
                        className={`${cell} text-right tabular-nums`}
                      />
                      <span className={`px-2 text-right tabular-nums ${amount ? "" : "text-[#b0b0b6]"}`}>{money(amount)}</span>
                      <button
                        type="button"
                        onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}
                        disabled={lines.length === 1}
                        aria-label={`Quitar concepto ${index + 1}`}
                        className="grid size-7 place-items-center rounded-md text-[#86868b] opacity-0 transition group-hover:opacity-100 hover:bg-[#f5f5f7] hover:text-[#d70015] focus:opacity-100 disabled:hidden"
                      >
                        <X className="size-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={addLine}
                data-testid="invoice-add-line"
                className="mt-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[13px] font-medium text-[#24577d] transition hover:bg-[#24577d]/8"
              >
                <Plus className="size-3.5" /> Agregar concepto
              </button>
            </section>

            <section className="mt-8 grid gap-8 sm:grid-cols-[minmax(0,1fr)_280px]">
              <div>
                <p className={caption}>Notas</p>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                  placeholder="Gracias por su preferencia. Pago por transferencia a la cuenta de Bank of America ····3366."
                  aria-label="Notas"
                  className={`${cell} -ml-2 mt-1 resize-none leading-relaxed`}
                />
              </div>
              <dl className="space-y-1.5 tabular-nums">
                <div className="flex justify-between px-2">
                  <dt className="text-[#6e6e73]">Subtotal</dt>
                  <dd>{money(totals.subtotalCents)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt>
                    <select
                      value={taxRate}
                      onChange={(event) => setTaxRate(Number(event.target.value))}
                      aria-label="Impuesto"
                      data-testid="invoice-tax"
                      className={`${cell} w-auto cursor-pointer text-[#6e6e73]`}
                    >
                      {TAX_OPTIONS.map((option) => (
                        <option key={option.rate} value={option.rate}>
                          {option.rate ? `Impuesto ${option.label}` : option.label}
                        </option>
                      ))}
                    </select>
                  </dt>
                  <dd className="px-2">{money(totals.taxCents)}</dd>
                </div>
                <div className="mt-2 flex items-baseline justify-between border-t-2 border-[#24577d] px-2 pt-3">
                  <dt className="font-semibold">Total</dt>
                  <dd className="text-[22px] font-semibold text-[#24577d]">{money(totals.totalCents)} <span className="text-[11px] font-medium text-[#86868b]">USD</span></dd>
                </div>
              </dl>
            </section>

            <footer className="mt-12 flex items-center justify-between border-t border-[#ececef] pt-4 text-[11px] text-[#86868b]">
              <span>{companyName} · EIN 88-1234567</span>
              <span>Emitida con Serbell</span>
            </footer>
          </div>
        </article>
      </form>
    </div>
  );
}
