"use client";

import { Building2, Calendar, Check, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CategoryField } from "@/components/category-field";
import { categoryPath } from "@/lib/category-path";
import type { CategoryNode } from "@/lib/category-path";
import { TicketMatch } from "@/components/ticket-match";
import { formatCentsPlain } from "@/lib/money";

export function MovementMatch({
  detail,
  categories,
  closeHref,
  next,
}: {
  detail: {
    id: string;
    merchant: string;
    amountCents: number;
    institution: string;
    productName: string;
    mask: string;
    sealed: boolean;
    categoryId: string;
    subcategoryId: string;
    match: {
      linked: boolean;
      documentId: string;
      fileName: string;
      postedDay: string;
      checks: { id: string; label: string }[];
      suggested: boolean;
    };
  };
  categories: CategoryNode[];
  closeHref: string;
  next: string;
}) {
  const [subcategoryId, setSubcategoryId] = useState(detail.subcategoryId);
  const match = detail.match;
  const amount = `${detail.amountCents < 0 ? "-" : ""}$${formatCentsPlain(detail.amountCents)}`;

  return (
    <aside data-testid="movement-match" className="w-fade-in rounded-2xl border border-border bg-white p-5 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:overscroll-contain [scrollbar-width:thin]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-3xl font-semibold tracking-tight tabular-nums">{amount}</p>
          <h2 className="mt-0.5 truncate text-lg font-semibold">{detail.merchant}</h2>
        </div>
        <Link href={closeHref} aria-label="Cerrar" className="rounded-md p-1 text-slate-500 hover:bg-slate-100">
          <X className="size-4" />
        </Link>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <p className="inline-flex items-center gap-1.5">
          <Building2 className="size-3.5 text-slate-400" />
          {detail.institution} {detail.productName} ··· {detail.mask}
        </p>
        <p className="inline-flex items-center gap-1.5">
          <Calendar className="size-3.5 text-slate-400" />
          {longDay(match.postedDay)}
        </p>
      </div>

      <div className="mt-4">
        <TicketMatch
          merchant={detail.merchant}
          day={match.postedDay}
          totalCents={detail.amountCents}
          fileName={match.fileName}
          documentId={match.documentId}
          category={categoryPath(categories, subcategoryId)}
          checks={match.checks.map((check) => check.label)}
          linked={match.linked}
          mask={detail.mask}
        />
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Categoría</h3>
        {match.suggested ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Sparkles className="size-3" /> Sugerida por Serbell
          </span>
        ) : null}
      </div>
      <div className="mt-2">
        <CategoryField tree={categories} value={detail.subcategoryId} onChange={setSubcategoryId} disabled={detail.sealed} testId="match-category" />
      </div>

      {match.linked ? null : (
        <form action={`/api/documents/${match.documentId}/link`} method="post" className="mt-4">
          <input type="hidden" name="transactionId" value={detail.id} />
          <input type="hidden" name="subcategoryId" value={subcategoryId} />
          <input type="hidden" name="next" value={next} />
          <button
            type="submit"
            data-testid="confirm-link"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-(--w-brand) py-3 text-sm font-semibold text-(--w-on-brand) transition hover:opacity-90 active:scale-[0.99]"
          >
            <Check className="size-4" /> Confirmar y vincular
          </button>
        </form>
      )}
    </aside>
  );
}

function longDay(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month || !date) return day;
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, date, 12)));
}
