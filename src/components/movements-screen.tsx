import { ChevronRight, FileWarning, Lock, ReceiptText, Upload } from "lucide-react";
import Link from "next/link";
import { BankLedger } from "@/components/bank-ledger";
import { CategoryField } from "@/components/category-field";
import { categoryPath } from "@/lib/category-path";
import type { CategoryNode } from "@/lib/category-path";
import { MovementMatch } from "@/components/movement-match";
import { ReceiptPanel } from "@/components/receipt-panel";
import { TicketMatch } from "@/components/ticket-match";
import { ACCOUNTING_LABEL, RECONCILIATION_LABEL } from "@/lib/labels";
import { formatCentsPlain, formatUsd } from "@/lib/money";
import type { TicketCandidate } from "@/server/queries";
import { StateView } from "@/components/state-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SIDE_PANEL } from "@/lib/side-panel";

type Row = {
  id: string;
  accountId: string;
  accountingState: string;
  postedOn: string;
  merchant: string;
  description: string;
  amountCents: number;
  category: string | null;
  subcategory: string | null;
  subcategoryId: string;
  documentState: string;
  reviewState: string;
  reconciliationState: string;
  serbellConciled: boolean;
  sealed: boolean;
  institution: string;
  mask: string;
  documentId: string | null;
  documentName: string | null;
  invoiceNumber: string | null;
  comment: string | null;
  suggested: boolean;
};

type Receipt = {
  transactionId: string;
  merchant: string;
  amountCents: number;
  sealed: boolean;
  document: { id: string; fileName: string; mimeType: string } | null;
  choices: { id: string; fileName: string; merchant: string | null; amountCents: number | null }[];
  auditNote: string | null;
};

type Detail = {
  id: string;
  merchant: string;
  description: string;
  postedOn: string;
  amountCents: number;
  institution: string;
  productName: string;
  mask: string;
  documentState: string;
  reviewState: string;
  accountingState: string;
  reconciliationState: string;
  serbellConciled: boolean;
  bankState: string;
  sealed: boolean;
  sealedAt: string | null;
  categoryId: string;
  subcategoryId: string;
  categoryLabel: string;
  match: {
    linked: boolean;
    documentId: string;
    fileName: string;
    postedDay: string;
    checks: { id: string; label: string }[];
    suggested: boolean;
  } | null;
  canReview: boolean;
  canReopen: boolean;
  document: {
    id: string;
    fileName: string;
    mimeType: string;
    merchant: string | null;
    amountCents: number | null;
    occurredOn: string;
    notice: string | null;
    isDemonstration: boolean;
  } | null;
};

export function MovementsScreen({
  companyName,
  companyId,
  rows,
  filter,
  q,
  error,
  detail,
  candidates = [],
  receipt,
  canReview,
  categories,
  duplicate = false,
  decision,
  missing = false,
  accounts = [],
  accountId,
  found = [],
  notice,
  withChat = false,
  flujo,
  priorMonth = null,
}: {
  companyName: string;
  companyId: string;
  rows: Row[];
  filter: string;
  q: string;
  error?: string;
  detail: Detail | null;
  candidates?: TicketCandidate[];
  receipt: Receipt | null;
  canReview: boolean;
  categories: { id: string; name: string; children?: { id: string; name: string; children?: { id: string; name: string }[] }[] }[];
  duplicate?: boolean;
  decision?: string;
  missing?: boolean;
  accounts?: { id: string; institution: string; mask: string; availableBalanceCents: number }[];
  accountId?: string;
  found?: string[];
  notice?: "factura" | "lote";
  withChat?: boolean;
  flujo?: string;
  priorMonth?: { inflows: number; outflows: number } | null;
}) {
  const side = receipt || detail;
  const pending = detail?.match && !detail.match.linked ? detail.match : null;
  const wide = Boolean(pending);
  return (
    <div className={!side ? "" : `split-panes grid items-start gap-3 sm:grid-rows-[minmax(0,1fr)] sm:items-stretch md:gap-4 ${wide ? "sm:grid-cols-[minmax(0,1fr)_minmax(310px,46%)] xl:grid-cols-[minmax(0,1fr)_480px]" : "sm:grid-cols-[minmax(0,1fr)_minmax(300px,44%)] lg:grid-cols-[minmax(0,1fr)_minmax(300px,38%)] xl:grid-cols-[minmax(0,1fr)_400px]"}`}>
      <div data-testid="ledger-pane" className={side ? "relative min-w-0 sm:h-full sm:overflow-y-auto sm:overscroll-contain sm:pr-1 [scrollbar-width:thin]" : "min-w-0"}>
        <BankLedger
          companyName={companyName}
          companyId={companyId}
          accounts={accounts}
          accountId={accountId}
          rows={rows}
          categories={categories}
          canReview={canReview}
          filter={filter}
          q={q}
          found={found}
          notice={notice}
          duplicate={duplicate}
          decision={decision}
          missing={missing}
          error={error && !detail && !receipt ? error : undefined}
          withChat={withChat}
          flujo={flujo}
          priorMonth={accountId ? null : priorMonth}
        />
      </div>
      {side ? <Link href={stay(filter, q, accountId)} aria-label="Cerrar panel" className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-[1px] sm:hidden" /> : null}
      {receipt ? <ReceiptPanel receipt={receipt} filter={filter} q={q} error={error} /> : detail && pending ? (
        <MovementMatch
          detail={{ ...detail, match: pending }}
          categories={categories}
          closeHref={stay(filter, q, accountId)}
          next={stay(filter, q, accountId, `movimiento=${detail.id}`)}
        />
      ) : detail ? <Drawer detail={detail} candidates={candidates} categories={categories} error={error} filter={filter} q={q} accountId={accountId} /> : null}
    </div>
  );
}

function TicketCandidates({ transactionId, candidates, next }: { transactionId: string; candidates: TicketCandidate[]; next: string }) {
  return (
    <div data-testid="ticket-candidates" className="mt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold">Comprobantes en el sistema</h3>
        <span className="text-xs text-slate-500">{candidates.length} sin vincular</span>
      </div>
      <p className="mt-0.5 text-xs text-slate-500">Selecciona el que corresponde y el movimiento queda conciliado.</p>
      <ul className="mt-3 space-y-2">
        {candidates.map((item, index) => {
          const suggested = index === 0 && item.exact;
          return (
            <li key={item.id}>
              <form action={`/api/transactions/${transactionId}/document`} method="post">
                <input type="hidden" name="documentId" value={item.id} />
                <input type="hidden" name="vista" value="movimiento" />
                <input type="hidden" name="conciliar" value="1" />
                <input type="hidden" name="next" value={next} />
                <button
                  type="submit"
                  data-testid={`ticket-candidate-${item.id}`}
                  className={`group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition hover:border-(--w-brand)/50 hover:shadow-sm hover:shadow-slate-900/5 ${
                    suggested ? "border-(--w-brand)/40 bg-(--w-brand)/[0.04]" : "border-border bg-white"
                  }`}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500 transition group-hover:bg-(--w-brand) group-hover:text-(--w-on-brand)">
                    <ReceiptText className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-slate-900">{item.merchant}</span>
                      {suggested ? (
                        <span className="shrink-0 rounded-full bg-(--w-brand) px-1.5 py-px text-[10px] font-semibold text-(--w-on-brand)">Sugerido</span>
                      ) : null}
                    </span>
                    <span className="block truncate text-xs text-slate-500">
                      {item.day ? candidateDay(item.day) : "Sin fecha"} · {item.fileName}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-semibold tabular-nums">${formatCentsPlain(item.amountCents)}</span>
                    <span className={`block text-[11px] ${item.exact ? "text-(--w-positive)" : "text-slate-400"}`}>
                      {item.exact ? "Mismo importe" : "Importe distinto"}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-(--w-brand)" />
                </button>
              </form>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function candidateDay(day: string) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function stay(filter: string, q: string, accountId: string | undefined, extra = "") {
  const params = new URLSearchParams();
  if (filter) params.set("filtro", filter);
  if (q) params.set("q", q);
  if (accountId) params.set("cuenta", accountId);
  const text = params.toString();
  return `/movimientos${text ? `?${text}` : ""}${extra ? `${text ? "&" : "?"}${extra}` : ""}`;
}

function Drawer({
  detail,
  candidates,
  categories,
  error,
  filter,
  q,
  accountId,
}: {
  detail: Detail;
  candidates: TicketCandidate[];
  categories: CategoryNode[];
  error?: string;
  filter: string;
  q: string;
  accountId?: string;
}) {
  const here = stay(filter, q, accountId, `movimiento=${detail.id}`);
  const path = categoryPath(categories, detail.subcategoryId);
  const label = path.length > 1 ? path.join(" › ") : detail.categoryLabel;
  const reconciled = detail.reconciliationState === "Reconciled";
  return (
    <aside data-testid="drawer" className={`w-fade-in rounded-2xl border border-border bg-white p-5 ${SIDE_PANEL}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-3xl font-semibold tracking-tight tabular-nums">{formatUsd(detail.amountCents)}</p>
          <h2 className="mt-0.5 truncate text-lg font-semibold">{detail.merchant}</h2>
          <p className="mt-1 text-xs text-slate-500">
            {detail.institution} ····{detail.mask} · {detail.postedOn} · {detail.bankState === "Posted" ? "Publicado" : detail.bankState}
          </p>
        </div>
        <Link href={stay(filter, q, accountId)} className="rounded-md px-1.5 py-1 text-sm text-slate-500 hover:bg-slate-100">Cerrar</Link>
      </div>

      <section data-testid="drawer-document" className="mt-5">
        {detail.document ? (
          <TicketMatch
            merchant={detail.document.merchant ?? detail.merchant}
            day={detail.document.occurredOn}
            totalCents={detail.document.amountCents}
            fileName={detail.document.fileName}
            documentId={detail.document.id}
            category={path}
            checks={detail.document.notice ? [detail.document.notice] : []}
            linked
            mask={detail.mask}
          />
        ) : (
          <>
            <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 px-4 py-4">
              <p className="flex items-center gap-2 text-sm font-medium text-amber-800">
                <FileWarning className="size-4" /> Falta el ticket o la factura
              </p>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                {candidates.length
                  ? "Elige abajo uno de los comprobantes que ya están en Serbell, o sube uno nuevo."
                  : "Sin comprobante este movimiento no se puede conciliar. Súbelo y Serbell lo compara con el importe, la fecha y el proveedor."}
              </p>
              <Link
                href="/comprobantes"
                className={`mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  candidates.length
                    ? "border border-border bg-white text-slate-700 hover:bg-slate-50"
                    : "bg-(--w-brand) text-(--w-on-brand) hover:opacity-90"
                }`}
              >
                <Upload className="size-3.5" /> Subir comprobante
              </Link>
            </div>
            {candidates.length ? <TicketCandidates transactionId={detail.id} candidates={candidates} next={here} /> : null}
          </>
        )}
      </section>

      <section className="mt-5">
        <p data-testid="drawer-classification" className="sr-only">{label || "Sin categoría"}</p>
        <form action={`/api/transactions/${detail.id}/classification`} method="post" className="space-y-2">
          <input type="hidden" name="next" value={here} />
          <CategoryField tree={categories} value={detail.subcategoryId} name="subcategoryId" disabled={detail.sealed} testId="drawer-category">
            {detail.canReview ? (
              <Input name="justification" required minLength={8} placeholder="Justificación del contador" aria-label="Justificación" />
            ) : (
              <p className="text-xs text-slate-500">Queda como propuesta para tu contador.</p>
            )}
            <button
              type="submit"
              data-testid="save-classification"
              className="rounded-lg bg-(--w-brand) px-3 py-1.5 text-xs font-medium text-(--w-on-brand) transition hover:opacity-90"
            >
              Guardar categoría
            </button>
          </CategoryField>
          {detail.sealed ? (
            <p className="flex items-center gap-1.5 text-xs text-slate-500"><Lock className="size-3.5" /> Sellado. Para cambiarlo hay que reabrir el sello.</p>
          ) : null}
        </form>
      </section>
      {error ? <div className="mt-3"><StateView variant="error" title={error} testId="server-error" /></div> : null}

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 text-sm">
        <div><dt className="text-[11px] text-slate-400">Producto</dt><dd className="truncate">{detail.productName}</dd></div>
        <div><dt className="text-[11px] text-slate-400">Estado contable</dt><dd>{ACCOUNTING_LABEL[detail.accountingState] ?? detail.accountingState}</dd></div>
        <div>
          <dt className="text-[11px] text-slate-400">Conciliación</dt>
          <dd>
            {RECONCILIATION_LABEL[detail.reconciliationState] ?? "Sin conciliar"}
            {detail.serbellConciled ? <span data-testid="serbell-mark" className="mt-0.5 block text-xs font-medium text-(--w-accent)">Serbell concilió</span> : null}
          </dd>
        </div>
      </dl>


      <div className="mt-4 flex flex-wrap items-center gap-2">
        {reconciled ? null : (
          <form action={`/api/transactions/${detail.id}/reconcile`} method="post">
            <input type="hidden" name="next" value={here} />
            <Button type="submit" variant="outline" data-testid={`reconcile-${detail.id}`}>Conciliar</Button>
          </form>
        )}
        {detail.canReview && !detail.sealed ? (
          <form action={`/api/transactions/${detail.id}/seal`} method="post">
            <Button type="submit" data-testid="approve-seal">Aprobar y sellar</Button>
          </form>
        ) : null}
      </div>
      {detail.sealed ? <div className="mt-3"><StateView variant="success" title={detail.sealedAt ? `Autorizado y bloqueado · ${detail.sealedAt}` : "Autorizado y bloqueado"} /></div> : null}
      {detail.canReview && !detail.sealed ? (
        <form action={`/api/transactions/${detail.id}/clarification`} method="post" className="mt-3 flex gap-2">
          <Input name="message" placeholder="Pedir una aclaración al cliente" />
          <Button type="submit" variant="outline">Enviar</Button>
        </form>
      ) : null}
      {detail.canReopen && detail.sealed ? (
        <form action={`/api/transactions/${detail.id}/reopen`} method="post" className="mt-3 space-y-2">
          <Input name="justification" placeholder="Justificación para reabrir el sello" required />
          <Button type="submit" variant="outline">Reabrir sello</Button>
        </form>
      ) : null}
    </aside>
  );
}
