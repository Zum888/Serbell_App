import { ChevronDown, FileWarning, Lock, Upload } from "lucide-react";
import Link from "next/link";
import { BankLedger } from "@/components/bank-ledger";
import { CategoryField } from "@/components/category-field";
import { categoryPath } from "@/lib/category-path";
import type { CategoryNode } from "@/lib/category-path";
import { MovementMatch } from "@/components/movement-match";
import { ReceiptPanel } from "@/components/receipt-panel";
import { TicketMatch } from "@/components/ticket-match";
import { ACCOUNTING_LABEL, RECONCILIATION_LABEL } from "@/lib/labels";
import { formatUsd } from "@/lib/money";
import { StateView } from "@/components/state-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
  catalog: string[];
  journal: { lines: { id: string; accountName: string; debitCents: number; creditCents: number }[] } | null;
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
  messages: { id: string; role: string; body: string; author: string; at: string }[];
  history: { id: string; action: string; actor: string; at: string; justification: string | null; note: string | null }[];
};

export function MovementsScreen({
  companyName,
  companyId,
  rows,
  filter,
  q,
  error,
  detail,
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
    <div className={!side ? "" : wide ? "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_480px]" : "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_400px]"}>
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
      {receipt ? <ReceiptPanel receipt={receipt} filter={filter} q={q} error={error} /> : detail && pending ? (
        <MovementMatch
          detail={{ ...detail, match: pending }}
          categories={categories}
          closeHref={stay(filter, q, accountId)}
          next={stay(filter, q, accountId, `movimiento=${detail.id}`)}
        />
      ) : detail ? <Drawer detail={detail} categories={categories} error={error} filter={filter} q={q} accountId={accountId} /> : null}
    </div>
  );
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
  categories,
  error,
  filter,
  q,
  accountId,
}: {
  detail: Detail;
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
  const steps = [
    { label: "Comprobante", done: Boolean(detail.document) },
    { label: "Categoría", done: Boolean(detail.subcategoryId) },
    { label: "Conciliado", done: reconciled },
    { label: "Sellado", done: detail.sealed },
  ];
  return (
    <aside data-testid="drawer" className="w-fade-in rounded-2xl border border-border bg-white p-5 lg:sticky lg:top-4">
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

      <ol data-testid="drawer-steps" className="mt-4 grid grid-cols-4 gap-1.5">
        {steps.map((step) => (
          <li key={step.label} className="min-w-0">
            <span className={`block h-1 rounded-full ${step.done ? "bg-emerald-500" : "bg-slate-200"}`} />
            <span className={`mt-1.5 block truncate text-[11px] ${step.done ? "text-slate-700" : "text-slate-400"}`}>{step.label}</span>
          </li>
        ))}
      </ol>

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
            imageSrc={detail.document.mimeType.startsWith("image/") ? "/demo/comprobante.svg" : undefined}
          />
        ) : (
          <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 px-4 py-4">
            <p className="flex items-center gap-2 text-sm font-medium text-amber-800">
              <FileWarning className="size-4" /> Falta el ticket o la factura
            </p>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Sin comprobante este movimiento no se puede conciliar. Súbelo y Serbell lo compara con el importe, la fecha y el proveedor.
            </p>
            <Link
              href="/comprobantes"
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-(--w-brand) px-3 py-1.5 text-xs font-medium text-(--w-on-brand) transition hover:opacity-90"
            >
              <Upload className="size-3.5" /> Subir comprobante
            </Link>
          </div>
        )}
      </section>

      <section className="mt-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Categoría</h3>
          <p data-testid="drawer-classification" className="sr-only">{label || "Sin categoría"}</p>
        </div>
        <form action={`/api/transactions/${detail.id}/classification`} method="post" className="mt-2 space-y-2">
          <input type="hidden" name="next" value={here} />
          <CategoryField tree={categories} value={detail.subcategoryId} name="subcategoryId" disabled={detail.sealed} testId="drawer-category" />
          {detail.sealed ? (
            <p className="flex items-center gap-1.5 text-xs text-slate-500"><Lock className="size-3.5" /> Sellado. Para cambiarlo hay que reabrir el sello.</p>
          ) : null}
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

      <Fold title="Asiento contable" open={detail.canReview && !detail.sealed && !detail.journal}>
        <JournalBlock detail={detail} categories={categories} filter={filter} q={q} accountId={accountId} />
      </Fold>
      <Fold title={`Conversación${detail.messages.length ? ` · ${detail.messages.length}` : ""}`}>
        <section data-testid="drawer-conversation">
          {detail.messages.length === 0 ? <p className="text-sm text-slate-500">Todavía no hay mensajes sobre este movimiento.</p> : (
            <ul className="space-y-2">
              {detail.messages.map((message) => (
                <li key={message.id} className="rounded-lg bg-slate-50 px-2.5 py-2 text-sm">
                  <span className="text-xs text-slate-500">{message.author} · {message.at}</span>
                  <p>{message.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </Fold>
      <Fold title="Historial">
        <section data-testid="drawer-history">
          {detail.history.length === 0 ? <p className="text-sm text-slate-500">Sin movimientos de auditoría todavía.</p> : (
            <ul className="space-y-2.5">
              {detail.history.map((event) => (
                <li key={event.id} className="text-sm">
                  <p className="font-medium">{event.action}</p>
                  <p className="text-xs text-slate-500">{event.actor} · {event.at}</p>
                  {event.note ? <p className="text-slate-600">{event.note}</p> : null}
                  {event.justification ? <p className="text-slate-600">{event.justification}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </Fold>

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

function Fold({ title, open = false, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group mt-3 border-t border-border pt-3">
      <summary className="flex cursor-pointer items-center justify-between text-sm font-medium text-slate-700 hover:text-slate-900">
        {title}
        <ChevronDown className="size-4 text-slate-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

function JournalBlock({ detail, categories, filter, q, accountId }: { detail: Detail; categories: CategoryNode[]; filter: string; q: string; accountId?: string }) {
  const debit = detail.journal?.lines.reduce((sum, line) => sum + line.debitCents, 0) ?? 0;
  const credit = detail.journal?.lines.reduce((sum, line) => sum + line.creditCents, 0) ?? 0;
  return (
    <section data-testid="drawer-asiento">
      {detail.journal ? (
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-slate-500">
            <tr>
              <th className="py-1 font-medium">Cuenta</th>
              <th className="py-1 text-right font-medium">Débito</th>
              <th className="py-1 text-right font-medium">Crédito</th>
            </tr>
          </thead>
          <tbody>
            {detail.journal.lines.map((line) => (
              <tr key={line.id} data-testid="journal-line">
                <td className="py-1">{line.accountName}</td>
                <td className="py-1 text-right">{line.debitCents ? formatUsd(line.debitCents) : ""}</td>
                <td className="py-1 text-right">{line.creditCents ? formatUsd(line.creditCents) : ""}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-border text-xs text-slate-500">
              <td className="py-1">Cuadra</td>
              <td className="py-1 text-right">{formatUsd(debit)}</td>
              <td className="py-1 text-right">{formatUsd(credit)}</td>
            </tr>
          </tfoot>
        </table>
      ) : (
        <p className="text-sm text-slate-500">Este movimiento todavía no tiene asiento.</p>
      )}
      {detail.sealed ? (
        <p className="mt-2 text-xs text-slate-500">Está sellado. Ana tiene que reabrirlo con una justificación antes de editarlo.</p>
      ) : null}
      {detail.canReview && !detail.sealed ? (
        <form action={`/api/transactions/${detail.id}/asiento`} method="post" className="mt-3 space-y-2">
          <input type="hidden" name="next" value={stay(filter, q, accountId, `movimiento=${detail.id}`)} />
          <CategoryField tree={categories} value={detail.subcategoryId} name="subcategoryId" testId="asiento-category" />
          <div className="grid grid-cols-[minmax(0,1fr)_88px_88px] gap-2 text-xs text-slate-500">
            <span>Cuenta del catálogo</span>
            <span>Débito, centavos</span>
            <span>Crédito, centavos</span>
          </div>
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="grid grid-cols-[minmax(0,1fr)_88px_88px] gap-2">
              <select name="accountName" defaultValue={index === 0 ? "Combustible" : index === 1 ? "Servicios" : ""} className="h-10 rounded-xl border border-border bg-white px-2 text-sm">
                <option value="">—</option>
                {detail.catalog.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
              <Input name="debitCents" inputMode="numeric" placeholder="0" defaultValue={index === 0 ? String(Math.abs(detail.amountCents)) : ""} aria-label={`Débito ${index + 1}`} />
              <Input name="creditCents" inputMode="numeric" placeholder="0" defaultValue={index === 1 ? String(Math.abs(detail.amountCents)) : ""} aria-label={`Crédito ${index + 1}`} />
            </div>
          ))}
          <Input name="justification" placeholder="Justificación del asiento" required />
          <Button type="submit" data-testid="save-asiento">Guardar asiento</Button>
        </form>
      ) : null}
    </section>
  );
}

