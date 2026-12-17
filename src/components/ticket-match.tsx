import { Check, ChevronRight, FileText } from "lucide-react";
import Link from "next/link";
import { formatCentsPlain, formatUsd } from "@/lib/money";

const TICKET_TAX_RATE = 0.072;

export function ticketFigures(totalCents: number, fileName: string) {
  const total = Math.abs(totalCents);
  const tax = Math.round(total * TICKET_TAX_RATE);
  return { folio: fileName.replace(/\D/g, "").slice(-5) || "01842", subtotal: total - tax, tax, total };
}

export function TicketMatch({
  merchant,
  day,
  totalCents,
  fileName,
  documentId,
  category,
  checks,
  linked,
  mask,
  imageSrc,
}: {
  merchant: string;
  day: string;
  totalCents: number | null;
  fileName: string;
  documentId: string;
  category: string[];
  checks: string[];
  linked: boolean;
  mask?: string;
  imageSrc?: string;
}) {
  const figures = totalCents === null ? null : ticketFigures(totalCents, fileName);
  return (
    <section data-testid="ticket-match" className="w-fade-in overflow-hidden rounded-2xl border border-border">
      <header className="flex items-center justify-between gap-3 border-b border-border bg-slate-50 px-4 py-2.5">
        <span
          data-testid="match-status"
          title={checks.join(" · ")}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700"
        >
          <span className="grid size-4 place-items-center rounded-full bg-emerald-600 text-white">
            <Check className="size-2.5" strokeWidth={3} />
          </span>
          {linked ? "Coincide · vinculado" : "Coincide"}
        </span>
        <Link
          href={`/comprobantes?recibo=${documentId}`}
          className="inline-flex min-w-0 items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
        >
          <FileText className="size-3.5 shrink-0" />
          <span className="truncate">{fileName}</span>
        </Link>
      </header>
      <dl className="grid grid-cols-3 gap-x-4 gap-y-3 px-4 py-3.5 text-sm">
        <Datum label="Proveedor" value={merchant} wide />
        <Datum label="Folio" value={figures ? `#${figures.folio}` : "—"} />
        <Datum label="Fecha" value={shortDay(day)} />
        <Datum label="Subtotal" value={figures ? formatUsd(figures.subtotal) : "—"} />
        <Datum label="Impuesto" value={figures ? formatUsd(figures.tax) : "—"} />
        <Datum label="Total" value={figures ? formatUsd(figures.total) : "Sin importe"} strong />
      </dl>
      <div data-testid="ticket-category" className="flex items-center gap-2 border-t border-border px-4 py-2.5 text-xs">
        <span className="text-slate-400">Categoría</span>
        {category.length > 1 ? (
          <span className="flex min-w-0 flex-wrap items-center gap-1 font-medium text-slate-800">
            {category.map((name, index) => (
              <span key={`${index}-${name}`} className="flex items-center gap-1">
                {index > 0 ? <ChevronRight className="size-3 text-slate-300" /> : null}
                {name}
              </span>
            ))}
          </span>
        ) : (
          <span className="text-amber-700">Sin elegir</span>
        )}
      </div>
      <Link
        href={`/comprobantes?recibo=${documentId}`}
        data-testid="ticket-preview"
        aria-label={`Abrir ${fileName}`}
        className="group flex justify-center border-t border-border bg-(--w-sunken) px-4 py-4"
      >
        {imageSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageSrc} alt="" className="max-h-56 rounded-lg border border-border shadow-sm transition group-hover:scale-[1.01]" />
        ) : figures ? (
          <ReceiptSketch merchant={merchant} day={day} figures={figures} mask={mask} />
        ) : null}
      </Link>
    </section>
  );
}

function ReceiptSketch({
  merchant,
  day,
  figures,
  mask,
}: {
  merchant: string;
  day: string;
  figures: ReturnType<typeof ticketFigures>;
  mask?: string;
}) {
  return (
    <div className="w-44 rounded-xl border border-stone-200 bg-(--w-paper) p-3 text-[10px] leading-tight text-stone-800 shadow-sm transition group-hover:-translate-y-0.5 group-hover:shadow-md" aria-hidden="true">
      <div className="mx-auto grid size-8 place-items-center rounded-md bg-orange-600 text-[9px] font-bold text-white">{initials(merchant)}</div>
      <p className="mt-2 text-center font-medium">{merchant}</p>
      <p className="text-center text-stone-500">{shortDay(day)}</p>
      <p className="text-center">Receipt #{figures.folio}</p>
      <div className="mt-2 space-y-1 border-t border-dashed border-stone-300 pt-2">
        <ReceiptRow label="Subtotal" value={formatCentsPlain(figures.subtotal)} />
        <ReceiptRow label="Tax" value={formatCentsPlain(figures.tax)} />
        <div className="flex justify-between border-t border-stone-300 pt-1 font-semibold">
          <span>TOTAL</span>
          <span>${formatCentsPlain(figures.total)}</span>
        </div>
      </div>
      {mask ? <p className="mt-2 text-center tracking-wide">VISA **** {mask}</p> : null}
      <div className="mt-2 flex h-6 items-end justify-center gap-px">
        {Array.from({ length: 28 }, (_, index) => (
          <span key={index} className="bg-stone-800" style={{ width: index % 3 === 0 ? 2 : 1, height: 8 + (index % 5) * 3 }} />
        ))}
      </div>
    </div>
  );
}

function ReceiptRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span>{label}</span>
      <span>${value}</span>
    </div>
  );
}

function initials(merchant: string) {
  const parts = merchant.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "TK";
}

function Datum({ label, value, wide, strong }: { label: string; value: string; wide?: boolean; strong?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? "col-span-3" : ""}`}>
      <dt className="text-[11px] text-slate-400">{label}</dt>
      <dd className={`truncate tabular-nums ${strong ? "font-semibold text-slate-900" : "text-slate-700"}`}>{value}</dd>
    </div>
  );
}

function shortDay(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month || !date) return day;
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, date, 12)))
    .replace(/\./g, "");
}
