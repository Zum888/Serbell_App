"use client";

import { Camera, Check, ChevronLeft, ChevronRight, FileSignature, FileText, Landmark, PenLine, Plus, Receipt, ScrollText, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { openCapture } from "@/components/mobile/capture-events";
import { InvoiceDocument } from "@/components/mobile/invoice-screen";
import { ReceiptReview } from "@/components/mobile/receipt-review";
import { Card, ScreenTitle, SectionLabel, TextTabs, TopBar } from "@/components/mobile/screen-bits";
import { Sheet } from "@/components/mobile/sheet";
import { useCompany, type ActiveCompany } from "@/components/mobile/use-company";
import { docState, TYPE_LABEL, vaultItems, type DocState, type VaultItem } from "@/components/mobile/vault";
import { formatDay, formatShortDay } from "@/lib/mobile/dates";
import { missingReceipts } from "@/lib/mobile/finance";
import { formatMoney } from "@/lib/mobile/money";
import { CATEGORIES, sampleById, type Reading } from "@/lib/mobile/sample-receipts";
import { updateApp } from "@/lib/mobile/store";
import { cn } from "@/lib/utils";

type FilterId = "todos" | "pendientes" | "comprobantes" | "facturas" | "otros";

const MATCH: Record<FilterId, (item: VaultItem) => boolean> = {
  todos: () => true,
  pendientes: (item) => docState(item).needsAction,
  comprobantes: (item) => item.type === "ticket" || item.type === "capture" || item.type === "expense",
  facturas: (item) => item.type === "invoice" || item.type === "bill",
  otros: (item) => item.type === "contract" || item.type === "quote" || item.type === "statement",
};

const EMPTY: Record<FilterId, string> = {
  todos: "Todavía no hay documentos. Toca Subir para guardar el primero.",
  pendientes: "Nada por revisar: cada foto está ligada a su compra.",
  comprobantes: "Aún no hay tickets ni comprobantes.",
  facturas: "Aún no hay facturas.",
  otros: "Aún no hay contratos, cotizaciones ni estados de cuenta.",
};

const ICON: Record<VaultItem["type"], typeof FileText> = {
  invoice: FileText,
  bill: Receipt,
  ticket: Receipt,
  statement: Landmark,
  contract: FileSignature,
  quote: ScrollText,
  capture: Camera,
  expense: PenLine,
};

const TONE_TEXT: Record<DocState["tone"], string> = {
  error: "text-(--m-error)",
  warning: "text-(--m-warning)",
  positive: "text-(--m-positive)",
  muted: "text-(--m-muted)",
};

export function DocumentsScreen() {
  const company = useCompany();
  const [query, setQuery] = useState("");
  const [filterId, setFilterId] = useState<FilterId>("todos");
  const all = useMemo(() => vaultItems(company), [company]);
  const toReview = all.filter((item) => docState(item).needsAction).length;
  const missing = missingReceipts(company.transactions);
  const needle = query.trim().toLowerCase();
  const searched = all.filter((item) => {
    if (!needle) return true;
    const amount = item.amountCents === null ? "" : (item.amountCents / 100).toFixed(2);
    return [item.title, item.party, item.projectName ?? "", item.category ?? "", TYPE_LABEL[item.type], amount].some((field) => field.toLowerCase().includes(needle));
  });
  const tabs: { id: FilterId; label: string; count: number }[] = (
    [
      { id: "todos", label: "Todos" },
      { id: "pendientes", label: "Por revisar" },
      { id: "comprobantes", label: "Tickets" },
      { id: "facturas", label: "Facturas" },
      { id: "otros", label: "Otros" },
    ] as const
  ).map((tab) => ({ ...tab, count: searched.filter(MATCH[tab.id]).length }));
  const rows = searched.filter(MATCH[filterId]);

  return (
    <div data-testid="vista-documentos">
      <TopBar title="Documentos">
        <button type="button" onClick={openCapture} aria-label="Subir documento" className="glass press grid size-11 shrink-0 place-items-center rounded-full text-(--m-primary)" data-testid="vault-upload">
          <Plus className="size-[22px]" strokeWidth={2} />
        </button>
      </TopBar>

      {missing.count ? (
        <button
          type="button"
          onClick={openCapture}
          className="press mx-5 flex w-[calc(100%-40px)] items-center gap-3 rounded-2xl bg-(--m-warning-soft) py-2.5 pl-3 pr-3.5 text-left"
          data-testid="vault-attention-missing"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-(--m-surface) text-(--m-warning-strong)">
            <Camera className="size-4" strokeWidth={1.8} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14.5px] font-medium text-(--m-warning-strong)">{missing.count === 1 ? "1 compra sin ticket" : `${missing.count} compras sin ticket`}</span>
            <span className="num block truncate text-[12.5px] text-(--m-muted)">{formatMoney(missing.totalCents, company.currency)} sin comprobante · toca para subir</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-(--m-warning-strong)" />
        </button>
      ) : toReview === 0 ? (
        <p className="mx-6 flex items-center gap-2 text-[13.5px] text-(--m-positive)" data-testid="vault-all-good">
          <Check className="size-4" /> Todo en orden: cada compra tiene su comprobante.
        </p>
      ) : null}

      <TextTabs items={tabs} value={filterId} onChange={setFilterId} label="Tipo de documento" testIdPrefix="vault-filter" className="mt-4" />

      <div className="mx-5 mt-3 flex h-10 items-center gap-2 rounded-xl bg-(--m-sunken) px-3">
        <Search className="size-4 text-(--m-muted)" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar proveedor, cliente o importe"
          aria-label="Buscar documentos"
          data-testid="vault-search"
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-(--m-muted)"
        />
      </div>

      {rows.length ? (
        <Card className="mt-3 divide-y divide-(--m-border) overflow-hidden">
          {rows.map((item) => (
            <DocumentRow key={item.id} item={item} currency={company.currency} />
          ))}
        </Card>
      ) : (
        <p className="px-8 py-12 text-center text-[14.5px] leading-relaxed text-(--m-muted)" data-testid="vault-empty">
          {needle ? `No encontré documentos con «${query.trim()}».` : EMPTY[filterId]}
        </p>
      )}
    </div>
  );
}

function DocumentRow({ item, currency }: { item: VaultItem; currency: ActiveCompany["currency"] }) {
  const state = docState(item);
  const type = TYPE_LABEL[item.type];
  const detail = [type, item.title.startsWith(type) ? null : item.title, formatShortDay(item.day)].filter(Boolean).join(" · ");
  const showState = state.label && (state.needsAction || item.type === "invoice" || item.type === "bill");
  const Icon = item.type === "capture" && item.title === "PDF" ? FileText : ICON[item.type];
  return (
    <Link href={`/app/documentos/${item.id}`} className="flex items-center gap-3 px-4 py-2.5 active:bg-(--m-sunken)" data-testid="vault-row">
      {item.preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.preview} alt="" className="size-9 shrink-0 rounded-lg object-cover ring-1 ring-(--m-border)" />
      ) : (
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-(--m-sunken) text-(--m-muted)">
          <Icon className="size-[18px]" strokeWidth={1.7} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{item.party}</span>
        <span className="block truncate text-[12.5px] text-(--m-muted)">{detail}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        {item.amountCents !== null ? (
          <span className={cn("num text-[15px] font-semibold", item.type === "invoice" && "text-(--m-positive)")}>
            {item.type === "invoice" ? "+" : ""}
            {formatMoney(item.amountCents, currency)}
          </span>
        ) : null}
        {showState ? <span className={cn("text-[12px] font-medium", TONE_TEXT[state.tone])}>{state.label}</span> : null}
      </span>
    </Link>
  );
}

export function DocumentDetail({ id }: { id: string }) {
  const company = useCompany();
  const [editing, setEditing] = useState(false);
  const item = vaultItems(company).find((row) => row.id === id);
  const tx = item?.transactionId ? company.transactions.find((row) => row.id === item.transactionId) : undefined;
  if (!item) {
    return (
      <div className="px-6 pt-6">
        <Link href="/app/documentos" className="-ml-3 flex h-11 w-fit items-center gap-0.5 pr-3 text-[15px] text-(--m-text)">
          <ChevronLeft className="size-5" /> Documentos
        </Link>
        <p className="mt-10 text-center text-[15px] text-(--m-muted)">Este documento ya no existe.</p>
      </div>
    );
  }
  const state = docState(item);
  const receipt = sampleById(item.sampleId);
  const issued = item.invoiceId ? company.app.invoices.find((invoice) => invoice.id === item.invoiceId) : undefined;
  const Icon = item.type === "capture" && item.title === "PDF" ? FileText : ICON[item.type];
  const fields: [string, string][] = [
    ...(item.type === "capture" && item.party === item.fileName
      ? ([["Archivo", item.party], ["Proveedor", "Por identificar"]] as [string, string][])
      : ([[item.type === "invoice" || item.type === "quote" || item.type === "contract" ? "Cliente" : "Proveedor", item.party], ["Concepto", item.title]] as [string, string][])),
    ["Fecha", formatDay(item.day)],
    ...(item.taxCents !== undefined && item.amountCents !== null
      ? ([["Subtotal", formatMoney(item.amountCents - item.taxCents, company.currency)], ["Impuesto", item.taxCents ? formatMoney(item.taxCents, company.currency) : "Sin impuesto"]] as [string, string][])
      : []),
    ["Categoría", item.category ?? "Sin categoría"],
    ["Proyecto", item.projectName ?? "Sin proyecto"],
  ];

  const editable = item.type === "capture" && item.status !== "ilegible";
  const save = (reading: Reading, transactionId: string | null) => {
    updateApp((app) => ({ captures: app.captures.map((capture) => (capture.id === item.id ? { ...capture, reading, transactionId } : capture)) }));
    setEditing(false);
  };

  return (
    <div data-testid="document-detail">
      <ScreenTitle title={item.party} back="/app/documentos" />
      <div className="mx-6 -mt-2">
        <p className="text-[14px] text-(--m-muted)">
          {TYPE_LABEL[item.type]} · {formatDay(item.day)}
        </p>
        {item.amountCents !== null ? (
          <p className={cn("num display mt-1 text-[30px] font-semibold", item.type === "invoice" && "text-(--m-positive)")}>
            {item.type === "invoice" ? "+" : ""}
            {formatMoney(item.amountCents, company.currency)}
          </p>
        ) : null}
      </div>

      <div className="mx-6 mt-4 flex gap-3" data-testid="document-state">
        <span className={cn("mt-[8px] size-2 shrink-0 rounded-full bg-current", TONE_TEXT[state.tone])} aria-hidden />
        <p className="text-[15px] leading-relaxed">
          {state.label ? <span className={cn("font-medium", TONE_TEXT[state.tone])}>{state.label}. </span> : null}
          {tx ? `Es la compra de ${tx.merchant} del ${formatShortDay(tx.day)}.` : state.summary}
        </p>
      </div>

      <div className="mx-5 mt-5">
        {item.type === "capture" && item.status !== "ilegible" && !item.transactionId ? (
          <PrimaryAction onClick={() => setEditing(true)} testId="document-link">
            Ligar a una compra
          </PrimaryAction>
        ) : item.status === "ilegible" ? (
          <PrimaryAction onClick={openCapture} testId="document-retake">
            Tomar otra foto
          </PrimaryAction>
        ) : item.type === "expense" ? (
          <PrimaryAction onClick={openCapture} testId="document-upload">
            Subir el ticket
          </PrimaryAction>
        ) : issued ? (
          <div className="space-y-3">
            <PrimaryAction onClick={() => window.print()} testId="invoice-download">
              Descargar PDF
            </PrimaryAction>
            <p className="text-center text-[12.5px] text-(--m-muted)">Enviarla por correo desde Serbell llega en la fase 2.</p>
            <SecondaryLink href="/app/finanzas?vista=cobrar">Ver en cuentas por cobrar</SecondaryLink>
          </div>
        ) : item.type === "invoice" && item.status !== "conciliado" ? (
          <SecondaryLink href="/app/finanzas?vista=cobrar">Ver en cuentas por cobrar</SecondaryLink>
        ) : item.type === "bill" && item.status !== "conciliado" ? (
          <SecondaryLink href="/app/finanzas?vista=pagar">Ver en cuentas por pagar</SecondaryLink>
        ) : null}
      </div>

      {issued ? (
        <div className="mx-5 mt-5">
          <InvoiceDocument invoice={issued} company={company} />
        </div>
      ) : (
        <div className={cn("mx-5 mt-5 grid place-items-center", !receipt && "h-40", "overflow-hidden rounded-[18px] bg-(--m-sunken)")}>
          {item.preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.preview} alt={`Archivo original de ${item.party}`} className={receipt ? "h-auto w-full" : "h-full w-full object-contain"} />
          ) : (
            <span className="flex flex-col items-center gap-2 text-(--m-muted)">
              <Icon className="size-7" strokeWidth={1.4} />
              <span className="text-[13px]">{item.source === "demo" ? "Archivo de demostración" : item.type === "capture" ? `${item.title} guardado` : "Sin archivo"}</span>
            </span>
          )}
        </div>
      )}

      <div className="flex items-end justify-between pr-6">
        <SectionLabel>Detalles</SectionLabel>
        {editable ? (
          <button type="button" onClick={() => setEditing(true)} className="pb-2 text-[14px] font-medium text-(--m-primary)" data-testid="document-edit">
            Editar datos
          </button>
        ) : null}
      </div>
      <Card className="divide-y divide-(--m-border) overflow-hidden">
        {fields.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 px-4 py-3 text-[15px]">
            <span className="text-(--m-muted)">{label}</span>
            <span className="truncate text-right">{value}</span>
          </div>
        ))}
      </Card>

      {receipt ? (
        <>
          <SectionLabel>Lo que leí del ticket</SectionLabel>
          <Card className="divide-y divide-(--m-border) overflow-hidden">
            {receipt.lines.map((line) => (
              <div key={line.description} className="flex justify-between gap-4 px-4 py-3 text-[14.5px]" data-testid="receipt-line">
                <span className="min-w-0">
                  <span className="block truncate">{line.description}</span>
                  {line.quantity > 1 ? <span className="num text-[13px] text-(--m-muted)">{line.quantity} × {formatMoney(line.unitCents)}</span> : null}
                </span>
                <span className="num shrink-0">{formatMoney(line.quantity * line.unitCents)}</span>
              </div>
            ))}
            <div className="flex justify-between px-4 py-3 text-[14.5px] text-(--m-muted)">
              <span>{receipt.taxCents ? "Impuesto 8.875%" : "Impuesto incluido"}</span>
              <span className="num">{formatMoney(receipt.taxCents)}</span>
            </div>
            <div className="flex justify-between px-4 py-3 text-[14.5px]">
              <span>Pagado con</span>
              <span>{receipt.card}</span>
            </div>
          </Card>
        </>
      ) : null}

      {tx ? (
        <>
          <SectionLabel>Movimiento del banco</SectionLabel>
          <Card className="flex justify-between px-4 py-3.5 text-[15px]">
            <span>
              <span className="block">{tx.merchant}</span>
              <span className="text-[13px] text-(--m-muted)">{formatDay(tx.day)}</span>
            </span>
            <span className="num">{formatMoney(Math.abs(tx.amountCents), company.currency)}</span>
          </Card>
        </>
      ) : null}
      {item.note ? <p className="mx-6 mt-4 text-[13px] text-(--m-muted)">{item.note}</p> : null}
      {item.source === "demo" ? <p className="mx-6 mt-4 text-[12.5px] text-(--m-faint)">Dato de demostración.</p> : null}

      <Sheet open={editing} onClose={() => setEditing(false)} title={item.transactionId ? "Editar datos" : "Completa y liga"} testId="document-edit-sheet">
        {editing ? (
          <div className="pb-2">
            <ReceiptReview
              initial={{
                merchant: item.party === item.fileName ? "" : item.party,
                day: item.day,
                totalCents: item.amountCents ?? 0,
                category: item.category && CATEGORIES.includes(item.category) ? item.category : CATEGORIES[0],
              }}
              transactions={company.transactions}
              linkedId={item.transactionId}
              onSubmit={save}
            />
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}

function PrimaryAction({ children, onClick, testId }: { children: React.ReactNode; onClick: () => void; testId: string }) {
  return (
    <button type="button" onClick={onClick} className="h-12 w-full rounded-full bg-(--m-primary) text-[15.5px] font-medium text-(--m-on-primary)" data-testid={testId}>
      {children}
    </button>
  );
}

function SecondaryLink({ children, href }: { children: React.ReactNode; href: string }) {
  return (
    <Link href={href} className="flex w-fit items-center gap-0.5 px-1 text-[15px] font-medium text-(--m-primary)">
      {children} <ChevronRight className="size-4" />
    </Link>
  );
}
