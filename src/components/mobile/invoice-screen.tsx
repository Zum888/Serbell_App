"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { noteReplace } from "@/components/mobile/back";
import { ScreenTitle } from "@/components/mobile/screen-bits";
import { useCompany, type ActiveCompany } from "@/components/mobile/use-company";
import { formatDay } from "@/lib/mobile/dates";
import {
  cleanLines,
  customerEmail,
  demoDraft,
  invoiceDueOn,
  invoiceProblems,
  invoiceTotals,
  knownCustomers,
  lineCents,
  newInvoiceId,
  nextInvoiceNumber,
  TAX_OPTIONS,
  TERMS,
  type InvoiceDraft,
  type IssuedInvoice,
} from "@/lib/mobile/invoicing";
import { formatMoney } from "@/lib/mobile/money";
import { DEMO_EIN } from "@/lib/mobile/onboarding";
import { updateApp } from "@/lib/mobile/store";
import { parseMoneyToCents } from "@/lib/money";
import { cn } from "@/lib/utils";

type LineInput = { key: number; description: string; quantity: string; price: string };

const toInputs = (draft: InvoiceDraft): LineInput[] =>
  draft.lines.map((line, index) => ({ key: index, description: line.description, quantity: String(line.quantity), price: (line.unitCents / 100).toFixed(2) }));

const chip = (active: boolean) => cn("h-9 rounded-full px-3.5 text-[14px]", active ? "bg-(--m-select) text-(--m-primary)" : "bg-(--m-sunken)");
/* The sheet is paper in every theme, so its fields use fixed colors. */
const caption = "text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#8b939a]";
const blank = "h-10 w-full border-b border-dashed border-[#d5dade] bg-transparent text-[#1f2a33] outline-none placeholder:font-normal placeholder:text-[#b7bec3] focus:border-solid focus:border-(--m-primary)";
const box = "num h-9 rounded-lg bg-[#f1f3f4] px-2.5 text-[16px] text-[#1f2a33] outline-none placeholder:text-[#b7bec3] focus:bg-white focus:ring-2 focus:ring-(--m-select)";
const mini = (active: boolean) => cn("h-7 rounded-full px-2.5 text-[12.5px] transition", active ? "bg-(--m-primary) text-white" : "bg-[#f1f3f4] text-[#4a555e]");
const flag = (on: boolean) => (on ? "border-solid border-(--m-error)" : "");

const CHAT_DRAFT_KEY = "serbell-chat-invoice-draft";

/** Opens the full invoice form prefilled with a draft the chat put together. */
export function editDraftInForm(draft: InvoiceDraft, router: ReturnType<typeof useRouter>) {
  window.sessionStorage.setItem(CHAT_DRAFT_KEY, JSON.stringify(draft));
  router.push("/app/facturas/nueva");
}

function chatDraft(): InvoiceDraft | null {
  try {
    const raw = window.sessionStorage.getItem(CHAT_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as InvoiceDraft) : null;
  } catch {
    return null;
  }
}

export function NewInvoiceScreen() {
  const company = useCompany();
  const router = useRouter();
  const [initial] = useState(() => chatDraft() ?? demoDraft(company.projects, company.today));
  useEffect(() => window.sessionStorage.removeItem(CHAT_DRAFT_KEY), []);
  const [customer, setCustomer] = useState(initial.customer);
  const [email, setEmail] = useState(initial.customerEmail);
  const [projectId, setProjectId] = useState(initial.projectId);
  const [issuedOn, setIssuedOn] = useState(initial.issuedOn);
  const [termsDays, setTermsDays] = useState(initial.termsDays);
  const [taxRate, setTaxRate] = useState(initial.taxRate);
  const [notes, setNotes] = useState(initial.notes);
  const [lines, setLines] = useState<LineInput[]>(() => toInputs(initial));
  const [preview, setPreview] = useState(false);
  const [showProblems, setShowProblems] = useState(false);

  const customers = knownCustomers(company.projects, company.invoices);
  const number = nextInvoiceNumber(company.invoices.map((invoice) => invoice.number));
  const draft: InvoiceDraft = {
    customer: customer.trim(),
    customerEmail: email.trim(),
    projectId,
    issuedOn,
    termsDays,
    taxRate,
    notes: notes.trim(),
    lines: lines.map((line) => ({ description: line.description, quantity: Number(line.quantity.replace(",", ".")) || 0, unitCents: parseMoneyToCents(line.price) ?? 0 })),
  };
  const problems = invoiceProblems(draft);
  const problemFor = (word: string) => showProblems && problems.some((problem) => problem.toLowerCase().includes(word));
  const totals = invoiceTotals(cleanLines(draft.lines), taxRate);
  const money = (cents: number) => formatMoney(cents, company.currency);

  function chooseCustomer(name: string) {
    setCustomer(name);
    setEmail(customerEmail(name));
    setProjectId(company.projects.find((project) => project.customer === name)?.id ?? null);
  }

  function updateLine(key: number, patch: Partial<LineInput>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }

  function review() {
    if (problems.length) {
      setShowProblems(true);
      return;
    }
    setPreview(true);
    document.querySelector("main")?.scrollTo(0, 0);
  }

  function issue() {
    const invoice: IssuedInvoice = { ...draft, lines: cleanLines(draft.lines), id: newInvoiceId(), number };
    updateApp((state) => ({ invoices: [invoice, ...state.invoices] }));
    noteReplace();
    router.replace(`/app/documentos/doc_${invoice.id}`);
  }

  if (preview) {
    return (
      <div data-testid="invoice-preview">
        <div className="px-6 pb-4 pt-3">
          <button type="button" onClick={() => { setPreview(false); document.querySelector("main")?.scrollTo(0, 0); }} className="-ml-2 flex h-11 items-center pr-3 text-[15px]" data-testid="invoice-edit">
            ‹ Editar
          </button>
          <h1 className="display text-[30px] font-semibold leading-tight">Revisa la factura</h1>
          <p className="mt-1 text-[14px] text-(--m-muted)">Así la verá {draft.customer}. Al emitirla queda en Por cobrar.</p>
        </div>
        <div className="mx-5">
          <InvoiceDocument invoice={{ ...draft, lines: cleanLines(draft.lines), id: "preview", number }} company={company} />
        </div>
        <div className="mx-5 mt-5 space-y-2">
          <button type="button" onClick={issue} className="h-12 w-full rounded-full bg-(--m-primary) text-[15.5px] font-medium text-white" data-testid="invoice-issue">
            Emitir factura por {money(totals.totalCents)}
          </button>
          <p className="text-center text-[12.5px] text-(--m-muted)">Enviarla por correo desde Serbell llega en la fase 2. Podrás descargarla en PDF.</p>
        </div>
      </div>
    );
  }

  const ein = company.app.company?.ein || DEMO_EIN;
  const projects = company.projects.filter((project) => project.status === "active" || project.id === projectId);

  return (
    <div data-testid="invoice-new" className="pb-8">
      <ScreenTitle title="Nueva factura" back="/app/finanzas?vista=cobrar" />
      <p className="-mt-3 px-6 text-[14px] text-(--m-muted)">Escribe directo sobre la hoja; el total se calcula solo.</p>

      {customers.length ? (
        <div className="mt-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" role="group" aria-label="Clientes frecuentes">
          {customers.map((name) => (
            <button key={name} type="button" onClick={() => chooseCustomer(name)} className={cn(chip(name === customer), "shrink-0 whitespace-nowrap")} data-testid="invoice-customer-chip">
              {name}
            </button>
          ))}
        </div>
      ) : null}

      <article className="mx-4 mt-3 overflow-hidden rounded-[16px] bg-white text-[13px] leading-snug text-[#1f2a33] shadow-[0_1px_2px_rgba(16,24,32,0.06),0_12px_32px_-14px_rgba(16,24,32,0.35)]" data-testid="invoice-sheet">
        <div className="h-1.5 bg-(--m-primary)" />
        <div className="px-5 pb-6 pt-5">
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold">{company.legalName}</p>
              <p className="text-[12px] text-[#6b757d]">250 Court St, Brooklyn NY 11201</p>
              <p className="text-[12px] text-[#6b757d]">EIN {ein}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[17px] font-light tracking-[0.2em] text-(--m-primary)">FACTURA</p>
              <p className="num text-[13px] font-medium">{number}</p>
            </div>
          </header>

          <section className="mt-5">
            <p className={caption}>Facturar a</p>
            <input value={customer} onChange={(event) => setCustomer(event.target.value)} placeholder="Nombre del cliente" aria-label="Cliente" className={cn(blank, "text-[17px] font-semibold", flag(problemFor("escribe el cliente")))} data-testid="invoice-customer" />
            <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" inputMode="email" placeholder="correo@cliente.com" aria-label="Correo del cliente" className={cn(blank, "text-[16px] text-[#4a555e]", flag(problemFor("correo")))} data-testid="invoice-email" />
            {projects.length ? (
              <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Proyecto">
                {projects.map((project) => (
                  <button key={project.id} type="button" onClick={() => setProjectId(project.id)} className={mini(project.id === projectId)}>
                    {project.name}
                  </button>
                ))}
                <button type="button" onClick={() => setProjectId(null)} className={mini(projectId === null)}>
                  Sin proyecto
                </button>
              </div>
            ) : null}
          </section>

          <section className="mt-5 grid grid-cols-2 gap-3">
            <label className="block">
              <span className={caption}>Fecha</span>
              <input type="date" value={issuedOn} onChange={(event) => setIssuedOn(event.target.value)} className={cn(blank, "text-[16px]", flag(problemFor("fecha")))} data-testid="invoice-date" />
            </label>
            <div>
              <span className={caption}>Vence</span>
              <p className="flex h-10 items-center text-[16px] font-medium" data-testid="invoice-due">{issuedOn ? formatDay(invoiceDueOn({ issuedOn, termsDays })) : "—"}</p>
            </div>
          </section>
          <div className="mt-2 flex rounded-full bg-[#f1f3f4] p-1" role="group" aria-label="Plazo de pago">
            {TERMS.map((term) => (
              <button key={term.days} type="button" onClick={() => setTermsDays(term.days)} className={cn("h-8 flex-1 rounded-full text-[13px] transition", term.days === termsDays ? "bg-white font-medium text-[#1f2a33] shadow-sm" : "text-[#6b757d]")} data-testid="invoice-terms">
                {term.label}
              </button>
            ))}
          </div>

          <section className="mt-6">
            <div className="flex justify-between border-b border-[#1f2a33] pb-1.5">
              <span className={caption}>Concepto</span>
              <span className={caption}>Importe</span>
            </div>
            <ul>
              {lines.map((line, index) => {
                const parsed = draft.lines[index];
                return (
                  <li key={line.key} className="border-b border-[#eef0f1] py-2.5" data-testid="invoice-line">
                    <div className="flex items-center gap-1">
                      <input value={line.description} onChange={(event) => updateLine(line.key, { description: event.target.value })} placeholder="Descripción del trabajo" aria-label={`Concepto ${index + 1}`} className={cn(blank, "h-9 flex-1 text-[16px]")} data-testid="invoice-line-description" />
                      {lines.length > 1 ? (
                        <button type="button" onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))} aria-label={`Quitar concepto ${index + 1}`} className="grid size-8 shrink-0 place-items-center rounded-full text-[#9aa2a8] active:bg-[#f1f3f4]" data-testid="invoice-line-remove">
                          <X className="size-4" />
                        </button>
                      ) : null}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[#6b757d]">
                      <input value={line.quantity} onChange={(event) => updateLine(line.key, { quantity: event.target.value })} inputMode="decimal" aria-label={`Cantidad ${index + 1}`} className={cn(box, "w-14 text-center")} data-testid="invoice-line-quantity" />
                      <span>×</span>
                      <input value={line.price} onChange={(event) => updateLine(line.key, { price: event.target.value })} inputMode="decimal" placeholder="0.00" aria-label={`Precio ${index + 1}`} className={cn(box, "w-28 min-w-0")} data-testid="invoice-line-price" />
                      <span className={cn("num ml-auto text-[15px]", lineCents(parsed) ? "text-[#1f2a33]" : "text-[#b7bec3]")}>{money(lineCents(parsed))}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
            <button type="button" onClick={() => setLines((current) => [...current, { key: Math.max(0, ...current.map((line) => line.key)) + 1, description: "", quantity: "1", price: "" }])} className="mt-1 flex h-10 items-center gap-1.5 text-[14.5px] font-medium text-(--m-primary)" data-testid="invoice-add-line">
              <Plus className="size-4" /> Agregar concepto
            </button>
          </section>

          <section className="mt-3 space-y-1.5 text-[14px]" data-testid="invoice-totals">
            <div className="flex justify-between text-[#6b757d]">
              <span>Subtotal</span>
              <span className="num">{money(totals.subtotalCents)}</span>
            </div>
            <div className="flex items-center justify-between text-[#6b757d]">
              <div className="flex gap-1.5" role="group" aria-label="Impuesto">
                {TAX_OPTIONS.map((option) => (
                  <button key={option.label} type="button" onClick={() => setTaxRate(option.rate)} className={mini(option.rate === taxRate)} data-testid="invoice-tax">
                    {option.label}
                  </button>
                ))}
              </div>
              <span className="num">{money(totals.taxCents)}</span>
            </div>
            <div className="flex items-baseline justify-between border-t-2 border-(--m-primary) pt-2.5">
              <span className="text-[15px] font-semibold">Total</span>
              <span className="num text-[22px] font-semibold text-(--m-primary)" data-testid="invoice-total">{money(totals.totalCents)}</span>
            </div>
          </section>

          <label className="mt-5 block">
            <span className={caption}>Nota para el cliente</span>
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} placeholder="Pago por transferencia ACH o cheque." className="mt-1 w-full resize-none rounded-xl bg-[#f6f7f8] px-3 py-2.5 text-[16px] leading-snug outline-none placeholder:text-[#b7bec3] focus:bg-white focus:ring-2 focus:ring-(--m-select)" data-testid="invoice-notes" />
          </label>
          <p className="mt-3 text-[11.5px] leading-snug text-[#8b939a]">En NY, las mejoras capitales a una casa suelen ir sin impuesto. Tu contador lo confirma.</p>
        </div>
      </article>

      {showProblems && problems.length ? (
        <ul className="mx-6 mt-4 space-y-1 text-[13.5px] text-(--m-error)" data-testid="invoice-problems">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      ) : null}
      <div className="mx-5 mt-5">
        <button type="button" onClick={review} className="h-12 w-full rounded-full bg-(--m-primary) text-[15.5px] font-medium text-white" data-testid="invoice-review">
          Revisar factura · <span className="num">{money(totals.totalCents)}</span>
        </button>
      </div>
    </div>
  );
}

/** The invoice as the customer receives it; also what prints to PDF. */
export function InvoiceDocument({ invoice, company }: { invoice: IssuedInvoice; company: ActiveCompany }) {
  const totals = invoiceTotals(invoice.lines, invoice.taxRate);
  const project = company.projects.find((item) => item.id === invoice.projectId);
  const money = (cents: number) => formatMoney(cents, company.currency);
  const ein = company.app.company?.ein || DEMO_EIN;
  return (
    <article className="invoice-print rounded-[14px] bg-white px-5 py-6 text-[13px] leading-snug text-[#1f2a33] shadow-[0_1px_3px_rgba(16,24,32,0.12)]" data-testid="invoice-document">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[16px] font-semibold">{company.legalName}</p>
          <p className="text-[#6b757d]">250 Court St, Brooklyn NY 11201</p>
          <p className="text-[#6b757d]">EIN {ein}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[18px] font-semibold tracking-wide text-(--m-primary)">FACTURA</p>
          <p className="num font-medium">{invoice.number}</p>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-[#8b939a]">Facturar a</p>
          <p className="mt-0.5 font-medium">{invoice.customer}</p>
          {invoice.customerEmail ? <p className="truncate text-[#6b757d]">{invoice.customerEmail}</p> : null}
          {project ? <p className="text-[#6b757d]">Proyecto: {project.name}</p> : null}
        </div>
        <div className="text-right">
          <p className="text-[11px] font-medium uppercase tracking-wide text-[#8b939a]">Fecha</p>
          <p className="mt-0.5">{formatDay(invoice.issuedOn)}</p>
          <p className="mt-2 text-[11px] font-medium uppercase tracking-wide text-[#8b939a]">Vence</p>
          <p className="mt-0.5">{formatDay(invoiceDueOn(invoice))}</p>
        </div>
      </div>

      <table className="mt-5 w-full border-collapse">
        <thead>
          <tr className="border-b border-[#e3e6e8] text-left text-[11px] uppercase tracking-wide text-[#8b939a]">
            <th className="pb-2 font-medium">Concepto</th>
            <th className="pb-2 pl-3 text-right font-medium">Cant.</th>
            <th className="pb-2 pl-4 text-right font-medium">Importe</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line, index) => (
            <tr key={index} className="border-b border-[#f0f1f2] align-top">
              <td className="py-2 pr-2">
                {line.description}
                {line.quantity !== 1 ? <span className="num block text-[12px] text-[#8b939a]">{money(line.unitCents)} c/u</span> : null}
              </td>
              <td className="num py-2 pl-3 text-right">{line.quantity}</td>
              <td className="num whitespace-nowrap py-2 pl-4 text-right">{money(lineCents(line))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="ml-auto mt-3 w-[60%] space-y-1">
        <div className="flex justify-between text-[#6b757d]">
          <span>Subtotal</span>
          <span className="num">{money(totals.subtotalCents)}</span>
        </div>
        <div className="flex justify-between text-[#6b757d]">
          <span>{invoice.taxRate ? "Impuesto 8.875%" : "Impuesto"}</span>
          <span className="num">{money(totals.taxCents)}</span>
        </div>
        <div className="flex justify-between border-t border-[#e3e6e8] pt-1.5 text-[15px] font-semibold">
          <span>Total</span>
          <span className="num">{money(totals.totalCents)}</span>
        </div>
      </div>

      {invoice.notes ? <p className="mt-5 text-[12px] text-[#6b757d]">{invoice.notes}</p> : null}
    </article>
  );
}
