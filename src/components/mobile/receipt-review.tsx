"use client";

import { AlertCircle, Check } from "lucide-react";
import { useState } from "react";
import { formatShortDay } from "@/lib/mobile/dates";
import type { Transaction } from "@/lib/mobile/demo";
import { formatMoney } from "@/lib/mobile/money";
import { CATEGORIES, matchReading, type Reading } from "@/lib/mobile/sample-receipts";
import { NY_SALES_TAX, taxIncluded } from "@/lib/mobile/tax";
import { parseMoneyToCents } from "@/lib/money";
import { cn } from "@/lib/utils";

const centsToInput = (cents: number) => (cents ? (cents / 100).toFixed(2) : "");

/**
 * Lets the owner confirm or fix what was read from a receipt or invoice before it is saved,
 * and pick the bank purchase it belongs to.
 */
export function ReceiptReview({
  initial,
  doubtful = [],
  transactions,
  linkedId = null,
  onSubmit,
}: {
  initial: Reading;
  doubtful?: (keyof Reading)[];
  transactions: Transaction[];
  linkedId?: string | null;
  onSubmit: (reading: Reading, transactionId: string | null) => void;
}) {
  const [merchant, setMerchant] = useState(initial.merchant);
  const [day, setDay] = useState(initial.day);
  const [total, setTotal] = useState(centsToInput(initial.totalCents));
  const [category, setCategory] = useState(initial.category);
  const [tax, setTax] = useState(centsToInput(initial.taxCents ?? 0));
  const [checked, setChecked] = useState<(keyof Reading)[]>([]);
  const [picked, setPicked] = useState<string | null | undefined>(linkedId ?? undefined);
  const [error, setError] = useState<string | null>(null);

  const totalCents = parseMoneyToCents(total) ?? 0;
  const taxCents = parseMoneyToCents(tax) ?? 0;
  const reading: Reading = { merchant: merchant.trim(), day, totalCents, category, taxCents };
  const { exact, candidates } = matchReading(reading, transactions, linkedId);
  const selectedId = picked === undefined ? exact?.id ?? null : picked;
  const selected = candidates.find((tx) => tx.id === selectedId);
  const pending = doubtful.filter((field) => !checked.includes(field));
  const doubt = (field: keyof Reading) => pending.includes(field);
  const touch = (field: keyof Reading) => setChecked((current) => (current.includes(field) ? current : [...current, field]));

  function pick(tx: Transaction | null) {
    setPicked(tx?.id ?? null);
    if (!tx) return;
    if (!merchant.trim()) setMerchant(tx.merchant);
    if (!totalCents) setTotal(centsToInput(-tx.amountCents));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const finalMerchant = merchant.trim() || selected?.merchant || "";
    const finalTotal = totalCents || (selected ? -selected.amountCents : 0);
    if (!finalMerchant) return setError("Escribe el comercio o proveedor.");
    if (finalTotal <= 0) return setError("Escribe un total mayor a cero.");
    if (!day) return setError("Elige la fecha del ticket.");
    if (taxCents < 0 || taxCents >= finalTotal) return setError("El impuesto debe ser menor que el total.");
    onSubmit({ merchant: finalMerchant, day, totalCents: finalTotal, category, taxCents }, selectedId);
  }

  const input = (field: keyof Reading) =>
    cn("h-12 w-full rounded-2xl bg-(--m-sunken) px-4 text-[16px] outline-none focus:ring-2 focus:ring-(--m-select)", doubt(field) && "bg-(--m-warning-soft) ring-1 ring-(--m-warning)");
  const caption = (label: string) => <span className="mb-1.5 block text-[13px] font-medium text-(--m-muted)">{label}</span>;
  const hint = (field: keyof Reading) => (doubt(field) ? <span className="mt-1 block text-[12.5px] text-(--m-warning)">No se leyó bien, revísalo</span> : null);

  return (
    <form onSubmit={submit} className="text-left" data-testid="receipt-review">
      {pending.length ? (
        <p className="mb-4 flex gap-2 rounded-2xl bg-(--m-warning-soft) px-4 py-3 text-[14px] leading-snug text-(--m-warning-strong)" data-testid="reading-doubt">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          No pude leer todo con seguridad. Compara lo marcado con la foto y corrígelo antes de guardar.
        </p>
      ) : null}

      <div className="space-y-3.5">
        <label className="block">
          {caption("Comercio o proveedor")}
          <input value={merchant} onChange={(event) => { setMerchant(event.target.value); touch("merchant"); }} placeholder="Home Depot" className={input("merchant")} data-testid="reading-merchant" />
          {hint("merchant")}
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            {caption("Total (USD)")}
            <input value={total} onChange={(event) => { setTotal(event.target.value); touch("totalCents"); }} inputMode="decimal" placeholder="0.00" className={cn(input("totalCents"), "num")} data-testid="reading-total" />
            {hint("totalCents")}
          </label>
          <label className="block">
            {caption("Fecha")}
            <input type="date" value={day} onChange={(event) => { setDay(event.target.value); touch("day"); }} className={cn(input("day"), "px-3")} data-testid="reading-day" />
            {hint("day")}
          </label>
        </div>
        <div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              {caption("Impuesto (sales tax)")}
              <input value={tax} onChange={(event) => { setTax(event.target.value); touch("taxCents"); }} inputMode="decimal" placeholder="0.00" className={cn(input("taxCents"), "num")} data-testid="reading-tax" />
            </label>
            <div className="flex flex-col justify-end pb-3 text-[14px]">
              <span className="text-(--m-muted)">Subtotal</span>
              <span className="num" data-testid="reading-subtotal">{formatMoney(Math.max(0, totalCents - taxCents))}</span>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => setTax(centsToInput(taxIncluded(totalCents, NY_SALES_TAX)))} className="h-8 rounded-full bg-(--m-sunken) px-3 text-[13px]" data-testid="reading-tax-ny">
              Calcular 8.875% NY
            </button>
            <button type="button" onClick={() => setTax("")} className="h-8 rounded-full bg-(--m-sunken) px-3 text-[13px]">
              Sin impuesto
            </button>
          </div>
        </div>
        <div role="group" aria-label="Concepto">
          {caption("Concepto")}
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((item) => (
              <button key={item} type="button" onClick={() => { setCategory(item); touch("category"); }} className={cn("h-9 rounded-full px-3.5 text-[14px]", item === category ? "bg-(--m-select) text-(--m-primary)" : "bg-(--m-sunken)")} data-testid="reading-category">
                {item}
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-6 text-[13px] font-medium text-(--m-muted)">¿De qué compra del banco es?</p>
      {exact && selectedId === exact.id ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-[14px] text-(--m-positive)" data-testid="sample-match">
          <Check className="size-4" /> Coincide con {exact.merchant} del {formatShortDay(exact.day)}
        </p>
      ) : selected && -selected.amountCents !== totalCents ? (
        <p className="mt-1.5 text-[14px] leading-snug text-(--m-warning)" data-testid="reading-mismatch">
          El banco dice {formatMoney(-selected.amountCents)} y el ticket {formatMoney(totalCents)}. Revisa el total.
        </p>
      ) : !selected ? (
        <p className="mt-1.5 text-[14px] leading-snug text-(--m-muted)" data-testid="reading-no-match">
          {totalCents ? `No encontré una compra de ${merchant.trim() || "ese comercio"} por ${formatMoney(totalCents)}. Corrige el dato o elige la compra.` : "Elige la compra o escribe el total."}
        </p>
      ) : null}
      <ul className="mt-2 divide-y divide-(--m-border) rounded-2xl bg-(--m-sunken) px-4">
        {candidates.map((tx) => (
          <li key={tx.id}>
            <button type="button" onClick={() => pick(tx)} className="flex h-14 w-full items-center gap-3 text-left" aria-pressed={tx.id === selectedId} data-testid="reading-tx">
              <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border", tx.id === selectedId ? "border-(--m-primary) bg-(--m-primary) text-(--m-on-primary)" : "border-(--m-faint)")}>
                {tx.id === selectedId ? <Check className="size-3" strokeWidth={3} /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px]">{tx.merchant}</span>
                <span className="text-[13px] text-(--m-muted)">{formatShortDay(tx.day)} · {tx.category}</span>
              </span>
              <span className="num text-[15px]">{formatMoney(-tx.amountCents)}</span>
            </button>
          </li>
        ))}
        <li>
          <button type="button" onClick={() => pick(null)} className="flex h-12 w-full items-center gap-3 text-left text-[15px] text-(--m-muted)" aria-pressed={selectedId === null} data-testid="reading-tx-none">
            <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border", selectedId === null ? "border-(--m-primary) bg-(--m-primary) text-(--m-on-primary)" : "border-(--m-faint)")}>
              {selectedId === null ? <Check className="size-3" strokeWidth={3} /> : null}
            </span>
            No ligar por ahora
          </button>
        </li>
      </ul>

      {error ? <p className="mt-3 text-[13px] text-(--m-error)">{error}</p> : null}
      <button type="submit" className="mt-5 h-12 w-full rounded-full bg-(--m-primary) text-[15px] font-medium text-(--m-on-primary)" data-testid={selectedId ? "sample-link" : "sample-save-only"}>
        {selectedId ? "Ligar y guardar" : "Guardar sin ligar"}
      </button>
    </form>
  );
}
