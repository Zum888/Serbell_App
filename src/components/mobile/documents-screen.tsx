"use client";

import { Camera, ChevronLeft, FileSignature, FileText, Landmark, PenLine, Receipt, ScrollText, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Card, Pill, ScreenTitle } from "@/components/mobile/screen-bits";
import { useCompany } from "@/components/mobile/use-company";
import { STATUS_LABEL, TYPE_LABEL, vaultItems, type VaultItem } from "@/components/mobile/vault";
import { formatDay, formatShortDay } from "@/lib/mobile/dates";
import { formatMoney } from "@/lib/mobile/money";
import { cn } from "@/lib/utils";

const FILTERS: { id: string; label: string; match: (item: VaultItem) => boolean }[] = [
  { id: "todos", label: "Todos", match: () => true },
  { id: "pendientes", label: "Pendientes", match: (item) => item.status === "pendiente" || item.status === "ilegible" },
  { id: "tickets", label: "Tickets", match: (item) => item.type === "ticket" || item.type === "capture" || item.type === "expense" },
  { id: "invoices", label: "Invoices", match: (item) => item.type === "invoice" },
  { id: "bills", label: "Bills", match: (item) => item.type === "bill" },
  { id: "otros", label: "Contratos y más", match: (item) => item.type === "contract" || item.type === "quote" || item.type === "statement" },
];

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

function tone(status: VaultItem["status"]) {
  if (status === "conciliado") return "positive" as const;
  if (status === "ilegible") return "error" as const;
  if (status === "pendiente") return "warning" as const;
  return "neutral" as const;
}

export function DocumentsScreen() {
  const company = useCompany();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(FILTERS[0]);
  const all = useMemo(() => vaultItems(company), [company]);
  const needle = query.trim().toLowerCase();
  const rows = all.filter((item) => {
    if (!filter.match(item)) return false;
    if (!needle) return true;
    const amount = item.amountCents === null ? "" : (item.amountCents / 100).toFixed(2);
    return [item.title, item.party, item.projectName ?? "", item.category ?? "", amount].some((field) => field.toLowerCase().includes(needle));
  });
  return (
    <div>
      <ScreenTitle title="Documentos" />
      <div className="relative mx-5">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-(--m-muted)" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar proveedor, cliente, proyecto o importe"
          aria-label="Buscar documentos"
          data-testid="vault-search"
          className="h-12 w-full rounded-full border border-(--m-border) bg-(--m-surface) pl-11 pr-4 text-[15px] outline-none focus:ring-2 focus:ring-(--m-select)"
        />
      </div>
      <div className="scroll-area mt-3 flex gap-2 overflow-x-auto px-5 pb-1">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item)}
            data-testid={`vault-filter-${item.id}`}
            className={cn("h-9 shrink-0 rounded-full px-4 text-[14px] transition", item.id === filter.id ? "bg-(--m-text) text-white" : "border border-(--m-border) bg-(--m-surface)")}
          >
            {item.label}
          </button>
        ))}
      </div>
      <Card className="mt-4 divide-y divide-(--m-border) overflow-hidden">
        {rows.map((item) => {
          const Icon = ICON[item.type];
          return (
            <Link key={item.id} href={`/app/documentos/${item.id}`} className="flex items-center gap-3 px-4 py-3" data-testid="vault-row">
              {item.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.preview} alt="" className="size-10 shrink-0 rounded-xl object-cover" />
              ) : (
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-(--m-sunken) text-(--m-primary)"><Icon className="size-[18px]" strokeWidth={1.7} /></span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{item.party}</span>
                <span className="block truncate text-[12.5px] text-(--m-muted)">{item.title} · {formatShortDay(item.day)}</span>
              </span>
              <span className="flex flex-col items-end gap-1">
                {item.amountCents !== null ? <span className="num text-[14.5px] font-semibold">{formatMoney(item.amountCents, company.currency)}</span> : null}
                {item.status === "pendiente" || item.status === "ilegible" ? (
                  <span className={cn("size-2 rounded-full", item.status === "ilegible" ? "bg-(--m-error)" : "bg-(--m-warning)")} aria-label={STATUS_LABEL[item.status]} />
                ) : null}
              </span>
            </Link>
          );
        })}
        {rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-[14px] text-(--m-muted)" data-testid="vault-empty">No encontré documentos con esa búsqueda.</p>
        ) : null}
      </Card>
    </div>
  );
}

export function DocumentDetail({ id }: { id: string }) {
  const company = useCompany();
  const item = vaultItems(company).find((row) => row.id === id);
  const tx = item?.transactionId ? company.transactions.find((row) => row.id === item.transactionId) : undefined;
  if (!item) {
    return (
      <div className="px-6 pt-6">
        <Link href="/app/documentos" className="-ml-3 flex h-11 w-fit items-center gap-0.5 pr-3 text-[15px] text-(--m-primary)"><ChevronLeft className="size-5" /> Documentos</Link>
        <p className="mt-10 text-center text-[15px] text-(--m-muted)">Este documento ya no existe.</p>
      </div>
    );
  }
  const Icon = ICON[item.type];
  const fields: [string, string][] = [
    ["Tipo", TYPE_LABEL[item.type]],
    [item.type === "invoice" || item.type === "quote" || item.type === "contract" ? "Cliente" : "Proveedor", item.party],
    ["Fecha", formatDay(item.day)],
    ["Importe", item.amountCents === null ? "—" : formatMoney(item.amountCents, company.currency)],
    ["Categoría", item.category ?? "Sin categoría"],
    ["Proyecto", item.projectName ?? "Sin proyecto"],
  ];
  return (
    <div data-testid="document-detail">
      <ScreenTitle title={item.party} back="/app/documentos" />
      <div className="mx-5 grid h-44 place-items-center overflow-hidden rounded-[22px] border border-(--m-border) bg-(--m-sunken)">
        {item.preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.preview} alt={`Archivo original de ${item.party}`} className="h-full w-full object-contain" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-(--m-muted)"><Icon className="size-8" strokeWidth={1.4} /><span className="text-[13px]">{item.source === "demo" ? "Archivo de demostración" : "Sin archivo"}</span></span>
        )}
      </div>
      <div className="mx-5 mt-4 flex items-center gap-2">
        <Pill tone={tone(item.status)}>{STATUS_LABEL[item.status]}</Pill>
        {item.source === "demo" ? <Pill>Dato demo</Pill> : null}
      </div>
      <Card className="mt-4 divide-y divide-(--m-border) overflow-hidden">
        {fields.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 px-4 py-3 text-[15px]">
            <span className="text-(--m-muted)">{label}</span>
            <span className="num text-right font-medium">{value}</span>
          </div>
        ))}
      </Card>
      <h2 className="px-6 pb-1 pt-6 text-[14px] font-medium text-(--m-muted)">Movimiento asociado</h2>
      <Card className="px-4 py-3.5">
        {tx ? (
          <div className="flex justify-between text-[15px]">
            <span><span className="block font-medium">{tx.merchant}</span><span className="text-[13px] text-(--m-muted)">{formatDay(tx.day)}</span></span>
            <span className="num font-semibold">{formatMoney(Math.abs(tx.amountCents), company.currency)}</span>
          </div>
        ) : (
          <p className="text-[14px] text-(--m-muted)">Sin movimiento bancario ligado.</p>
        )}
      </Card>
      {item.note ? <p className="mx-6 mt-4 text-[13px] text-(--m-muted)">{item.note}</p> : null}
      <h2 className="px-6 pb-1 pt-6 text-[14px] font-medium text-(--m-muted)">Historial</h2>
      <ol className="mx-6 space-y-2 text-[14px]">
        <li className="flex justify-between"><span>{item.source === "demo" ? "Cargado en la demo" : "Guardado desde el celular"}</span><span className="text-(--m-muted)">{formatShortDay(item.day)}</span></li>
        {tx ? <li className="flex justify-between"><span>Ligado a {tx.merchant}</span><span className="text-(--m-muted)">{formatShortDay(item.day)}</span></li> : null}
      </ol>
    </div>
  );
}
