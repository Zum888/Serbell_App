"use client";

import { ArrowDownLeft, ArrowUpRight, Camera, Check, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { openCapture } from "@/components/mobile/capture-events";
import { Sheet } from "@/components/mobile/sheet";
import type { ActiveCompany } from "@/components/mobile/use-company";
import { addCategory, choicesFor, invoiceForDeposit, type CategoryGroup } from "@/lib/mobile/categories";
import { formatDay, formatShortDay } from "@/lib/mobile/dates";
import type { BankAccount, Invoice, Transaction } from "@/lib/mobile/demo";
import { formatMoney } from "@/lib/mobile/money";
import { updateApp, type Capture } from "@/lib/mobile/store";
import { cn } from "@/lib/utils";

type View = "detail" | "category" | "project";

export function MovementSheet({ tx, company, onClose }: { tx: Transaction | null; company: ActiveCompany; onClose: () => void }) {
  const [view, setView] = useState<View>("detail");
  const close = () => {
    setView("detail");
    onClose();
  };
  return (
    <Sheet open={tx !== null} onClose={close} testId="move-sheet">
      {tx ? (
        view === "category" ? (
          <CategoryPicker tx={tx} company={company} onDone={() => setView("detail")} />
        ) : view === "project" ? (
          <ProjectPicker tx={tx} company={company} onDone={() => setView("detail")} />
        ) : (
          <Detail tx={tx} company={company} onEdit={setView} onClose={close} />
        )
      ) : null}
    </Sheet>
  );
}

function saveEdit(txId: string, patch: { category?: string; projectId?: string | null }) {
  updateApp((state) => ({ txEdits: { ...state.txEdits, [txId]: { ...state.txEdits[txId], ...patch } } }));
}

function Detail({ tx, company, onEdit, onClose }: { tx: Transaction; company: ActiveCompany; onEdit: (view: View) => void; onClose: () => void }) {
  const income = tx.amountCents > 0;
  const account = company.accounts.find((item) => item.id === tx.accountId);
  const invoice = income ? invoiceForDeposit(tx, company.invoices) : null;
  const capture = company.app.captures.find((item) => item.transactionId === tx.id);
  const ticket = company.documents.find((doc) => doc.type === "ticket" && doc.transactionId === tx.id);
  const project = company.projects.find((item) => item.id === tx.projectId);
  return (
    <div className="pb-2 pt-3">
      <div className="flex flex-col items-center text-center">
        <span className={cn("grid size-12 place-items-center rounded-full", income ? "bg-(--m-positive-soft) text-(--m-positive)" : "bg-(--m-sunken) text-(--m-muted)")}>
          {income ? <ArrowDownLeft className="size-6" strokeWidth={1.8} /> : <ArrowUpRight className="size-6" strokeWidth={1.8} />}
        </span>
        <p className="mt-2.5 text-[16px] font-medium">{tx.merchant}</p>
        <p className={cn("num display mt-0.5 text-[34px] font-semibold leading-tight", income && "text-(--m-positive)")} data-testid="move-sheet-amount">
          {income ? "+" : "−"}{formatMoney(Math.abs(tx.amountCents), company.currency)}
        </p>
        <p className="text-[13.5px] text-(--m-muted)">
          {formatDay(tx.day)}{account ? ` · ${account.name} ···${account.mask}` : ""}
        </p>
      </div>

      <p className="mb-2 mt-6 text-[13px] font-medium text-(--m-muted)">{income ? "Factura" : "Comprobante"}</p>
      {invoice ? (
        <Link href={`/app/documentos/doc_${invoice.id}`} className="press block" data-testid="move-invoice">
          <InvoicePaper invoice={invoice} company={company} />
        </Link>
      ) : capture || ticket || tx.hasReceipt ? (
        <Link href={capture ? `/app/documentos/${capture.id}` : ticket ? `/app/documentos/${ticket.id}` : "/app/documentos"} className="press block" data-testid="move-ticket">
          <TicketPaper tx={tx} account={account} capture={capture} company={company} />
        </Link>
      ) : income ? (
        <p className="rounded-2xl border border-dashed border-(--m-border) px-4 py-5 text-center text-[14px] text-(--m-muted)" data-testid="move-no-invoice">
          No encontré una factura de {tx.merchant} por este monto.
        </p>
      ) : (
        <button
          type="button"
          onClick={() => { onClose(); openCapture(); }}
          className="press flex w-full flex-col items-center gap-1.5 rounded-2xl border border-dashed border-(--m-warning) bg-(--m-warning-soft) px-4 py-5 text-(--m-warning-strong)"
          data-testid="move-upload"
        >
          <Camera className="size-6" strokeWidth={1.6} />
          <span className="text-[15px] font-medium">Subir foto del ticket</span>
          <span className="text-[12.5px] opacity-80">Sin ticket este gasto no se puede deducir</span>
        </button>
      )}

      <p className="mb-2 mt-6 text-[13px] font-medium text-(--m-muted)">Clasificación</p>
      <div className="divide-y divide-(--m-border) overflow-hidden rounded-2xl bg-(--m-surface)">
        <EditRow label="Categoría" value={tx.category} onClick={() => onEdit("category")} testId="move-category" />
        <EditRow label="Proyecto" value={project?.name ?? "Sin proyecto"} muted={!project} onClick={() => onEdit("project")} testId="move-project" />
      </div>
    </div>
  );
}

function EditRow({ label, value, muted, onClick, testId }: { label: string; value: string; muted?: boolean; onClick: () => void; testId: string }) {
  return (
    <button type="button" onClick={onClick} className="flex h-[52px] w-full items-center gap-3 px-4 text-left active:bg-(--m-sunken)" data-testid={testId}>
      <span className="flex-1 text-[15px]">{label}</span>
      <span className={cn("max-w-[60%] truncate text-[15px]", muted ? "text-(--m-muted)" : "font-medium")}>{value}</span>
      <ChevronRight className="size-4 shrink-0 text-(--m-faint)" />
    </button>
  );
}

function Paper({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl bg-white px-4 py-4 text-[#1c1c1e] shadow-[0_1px_2px_rgb(0_0_0/.06),0_8px_24px_-12px_rgb(0_0_0/.25)] ring-1 ring-black/5">{children}</div>;
}

function PaperLine({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3 text-[13px]", strong ? "font-semibold text-[15px]" : "text-[#6b6b70]")}>
      <span>{label}</span>
      <span className="num truncate text-right">{value}</span>
    </div>
  );
}

function InvoicePaper({ invoice, company }: { invoice: Invoice; company: ActiveCompany }) {
  const money = (cents: number) => formatMoney(cents, company.currency);
  const paid = invoice.paidCents >= invoice.totalCents;
  return (
    <Paper>
      <div className="flex items-start justify-between">
        <span>
          <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8e8e93]">Factura</span>
          <span className="block text-[17px] font-semibold">{invoice.number}</span>
        </span>
        <span className={cn("rounded-full px-2.5 py-1 text-[12px] font-medium", paid ? "bg-[#e6f4ea] text-[#1e7a3c]" : "bg-[#fff4e0] text-[#9a5b00]")}>{paid ? "Pagada" : "Pago parcial"}</span>
      </div>
      <p className="mt-2 text-[13px] text-[#6b6b70]">{company.legalName} → <span className="text-[#1c1c1e]">{invoice.customer}</span></p>
      <div className="my-3 border-t border-dashed border-black/15" />
      <div className="space-y-1">
        <PaperLine label="Emitida" value={formatShortDay(invoice.issuedOn)} />
        <PaperLine label="Vence" value={formatShortDay(invoice.dueOn)} />
        <PaperLine label="Total" value={money(invoice.totalCents)} />
        <PaperLine label="Pagado con este depósito" value={money(invoice.paidCents)} strong />
      </div>
      <p className="mt-3 flex items-center justify-end gap-0.5 text-[13px] font-medium text-[#2f6fa3]">Ver factura <ChevronRight className="size-3.5" /></p>
    </Paper>
  );
}

function TicketPaper({ tx, account, capture, company }: { tx: Transaction; account?: BankAccount; capture?: Capture; company: ActiveCompany }) {
  return (
    <Paper>
      <div className="flex gap-3">
        {capture?.preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={capture.preview} alt={`Ticket de ${tx.merchant}`} className="h-24 w-[72px] shrink-0 rounded-lg object-cover ring-1 ring-black/10" />
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span className="min-w-0">
              <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8e8e93]">Ticket</span>
              <span className="block truncate text-[16px] font-semibold uppercase">{tx.merchant}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#e6f4ea] px-2.5 py-1 text-[12px] font-medium text-[#1e7a3c]"><Check className="size-3" /> Ligado</span>
          </div>
          <div className="my-3 border-t border-dashed border-black/15" />
          <div className="space-y-1">
            <PaperLine label="Fecha" value={formatShortDay(tx.day)} />
            {account ? <PaperLine label="Pagado con" value={`${account.name} ···${account.mask}`} /> : null}
            <PaperLine label="Total" value={formatMoney(Math.abs(tx.amountCents), company.currency)} strong />
          </div>
        </div>
      </div>
      <p className="mt-3 flex items-center justify-end gap-0.5 text-[13px] font-medium text-[#2f6fa3]">Ver ticket <ChevronRight className="size-3.5" /></p>
    </Paper>
  );
}

function PickerHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-1 pb-2 pt-3">
      <button type="button" onClick={onBack} className="-ml-2 flex h-10 items-center gap-0.5 pr-2 text-[15px] text-(--m-primary)" data-testid="move-picker-back">
        <ChevronLeft className="size-5" /> Detalle
      </button>
      <h3 className="flex-1 pr-16 text-center text-[16px] font-semibold">{title}</h3>
    </div>
  );
}

function CategoryPicker({ tx, company, onDone }: { tx: Transaction; company: ActiveCompany; onDone: () => void }) {
  const [adding, setAdding] = useState<CategoryGroup | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const choose = (category: string) => {
    saveEdit(tx.id, { category });
    onDone();
  };
  const create = (group: CategoryGroup) => {
    const result = addCategory(company.categories, company.app.txEdits, name, group);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const created = result.categories.at(-1)!;
    updateApp({ categories: result.categories });
    setName("");
    setAdding(null);
    choose(created.name);
  };
  return (
    <div className="pb-2" data-testid="move-category-picker">
      <PickerHeader title="Categoría" onBack={onDone} />
      {choicesFor(tx, company.categories).map((group) => (
        <section key={group.id} className="mt-3">
          <div className="flex items-center justify-between pb-1.5">
            <p className="text-[13px] font-medium text-(--m-muted)">{group.label}</p>
            <button type="button" onClick={() => { setAdding(group.id); setError(null); setName(""); }} className="flex items-center gap-0.5 text-[13px] font-medium text-(--m-primary)" data-testid={`category-new-${group.id}`}>
              <Plus className="size-3.5" strokeWidth={2.2} /> Nueva
            </button>
          </div>
          <div className="divide-y divide-(--m-border) overflow-hidden rounded-2xl bg-(--m-surface)">
            {adding === group.id ? (
              <form onSubmit={(event) => { event.preventDefault(); create(group.id); }} className="flex items-center gap-2 px-4 py-2">
                <input
                  autoFocus
                  value={name}
                  onChange={(event) => { setName(event.target.value); setError(null); }}
                  placeholder="Nombre de la categoría"
                  aria-label={`Nueva categoría en ${group.label}`}
                  className="h-9 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-(--m-muted)"
                  data-testid="category-new-name"
                />
                <button type="submit" className="h-8 rounded-full bg-(--m-primary) px-3.5 text-[13.5px] font-medium text-(--m-on-primary)" data-testid="category-new-save">
                  Crear
                </button>
              </form>
            ) : null}
            {group.items.map((item) => (
              <button key={item.id} type="button" onClick={() => choose(item.name)} className="flex h-12 w-full items-center px-4 text-left text-[15px] active:bg-(--m-sunken)" data-testid="category-option">
                <span className="flex-1">{item.name}</span>
                {item.name === tx.category ? <Check className="size-[18px] text-(--m-primary)" strokeWidth={2.2} /> : null}
              </button>
            ))}
          </div>
          {adding === group.id && error ? <p role="alert" className="mt-1.5 text-[13px] text-(--m-error)">{error}</p> : null}
        </section>
      ))}
      <Link href="/app/categorias" className="mt-4 flex w-fit items-center gap-0.5 text-[14px] font-medium text-(--m-primary)" data-testid="move-manage-categories">
        Administrar categorías <ChevronRight className="size-4" />
      </Link>
    </div>
  );
}

function ProjectPicker({ tx, company, onDone }: { tx: Transaction; company: ActiveCompany; onDone: () => void }) {
  const options = [{ id: null, name: "Sin proyecto", detail: "Gasto general del negocio" }, ...company.projects.filter((item) => item.status === "active" || item.id === tx.projectId).map((item) => ({ id: item.id as string | null, name: item.name, detail: item.customer }))];
  return (
    <div className="pb-2" data-testid="move-project-picker">
      <PickerHeader title="Proyecto" onBack={onDone} />
      <div className="mt-3 divide-y divide-(--m-border) overflow-hidden rounded-2xl bg-(--m-surface)">
        {options.map((item) => (
          <button
            key={item.id ?? "none"}
            type="button"
            onClick={() => { saveEdit(tx.id, { projectId: item.id }); onDone(); }}
            className="flex h-14 w-full items-center px-4 text-left active:bg-(--m-sunken)"
            data-testid="project-option"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[15px]">{item.name}</span>
              <span className="block text-[12.5px] text-(--m-muted)">{item.detail}</span>
            </span>
            {item.id === tx.projectId ? <Check className="size-[18px] text-(--m-primary)" strokeWidth={2.2} /> : null}
          </button>
        ))}
      </div>
    </div>
  );
}
