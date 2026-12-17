import { InvoiceComposer } from "@/components/invoice-composer";
import { StateView } from "@/components/state-view";
import { todayKey } from "@/lib/aging";
import { nextInvoiceNumber } from "@/lib/invoice-draft";
import { db } from "@/server/db";
import { pageContext } from "@/server/context";

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await pageContext();
  const params = await searchParams;
  if (!session.companyId) return <StateView variant="empty" title="Selecciona una empresa para facturar." />;
  const database = await db();
  const [invoices, parties] = await Promise.all([
    database.invoice.findMany({ where: { companyId: session.companyId }, select: { number: true } }),
    database.party.findMany({
      where: { companyId: session.companyId, invoices: { some: { direction: "receivable" } } },
      select: { name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  const company = session.companies.find((item) => item.id === session.companyId);
  return (
    <InvoiceComposer
      companyName={company?.name ?? "Mi empresa"}
      number={nextInvoiceNumber(invoices.map((invoice) => invoice.number))}
      today={todayKey()}
      customers={parties.map((party) => party.name)}
      error={params.error}
    />
  );
}
