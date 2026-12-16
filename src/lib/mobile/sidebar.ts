import type { Conversation } from "@/lib/mobile/conversations";
import { formatShortDay, type Day } from "@/lib/mobile/dates";
import type { DemoCompany } from "@/lib/mobile/demo";
import { missingReceipts, openCents, payables } from "@/lib/mobile/finance";
import { formatMoney } from "@/lib/mobile/money";
import type { Capture } from "@/lib/mobile/store";

export type FollowUp = { id: string; title: string; detail: string; href: string; tone: "error" | "warning" | "neutral"; prompt?: string };

/** What Serbell left open with the owner: drafts to review, receipts to send, budgets to check. */
export function followUps(company: Pick<DemoCompany, "invoices" | "transactions" | "projects" | "currency">, captures: Capture[], today: Day): FollowUp[] {
  const money = (cents: number) => formatMoney(cents, company.currency);
  const items: FollowUp[] = [];

  const overdue = new Map<string, { cents: number; numbers: string[] }>();
  for (const invoice of company.invoices) {
    if (openCents(invoice) === 0 || invoice.dueOn >= today) continue;
    const entry = overdue.get(invoice.customer) ?? { cents: 0, numbers: [] };
    entry.cents += openCents(invoice);
    entry.numbers.push(invoice.number);
    overdue.set(invoice.customer, entry);
  }
  for (const [customer, entry] of [...overdue].sort((a, b) => b[1].cents - a[1].cents)) {
    items.push({
      id: `reminder-${customer}`,
      title: `Recordatorio a ${customer}`,
      detail: `Listo para revisar · ${money(entry.cents)} vencido`,
      href: "/app/finanzas?vista=cobrar",
      tone: "error",
      prompt: "¿Quién me debe?",
    });
  }

  const receipts = missingReceipts(company.transactions);
  if (receipts.count > 0) {
    items.push({
      id: "receipts",
      title: `${receipts.count === 1 ? "1 compra" : `${receipts.count} compras`} sin comprobante`,
      detail: `${money(receipts.totalCents)} · manda la foto y la ligo`,
      href: "/app/chat?tema=comprobantes",
      tone: "neutral",
      prompt: "¿Qué compras no tienen comprobante?",
    });
  }

  const illegible = captures.filter((capture) => capture.status === "ilegible").length;
  if (illegible > 0) {
    items.push({
      id: "illegible",
      title: illegible === 1 ? "1 foto que no pude leer" : `${illegible} fotos que no pude leer`,
      detail: "Tómala de nuevo con más luz",
      href: "/app/documentos",
      tone: "warning",
    });
  }

  for (const project of company.projects) {
    const over = project.directCostCents - project.budgetCents;
    if (over <= 0) continue;
    items.push({
      id: `budget-${project.id}`,
      title: `${project.name} sobre presupuesto`,
      detail: `${money(over)} arriba de lo previsto`,
      href: "/app/finanzas?vista=rentabilidad",
      tone: "warning",
      prompt: "¿Cuál proyecto es más rentable?",
    });
  }
  return items;
}

export type SearchItem = { id: string; title: string; detail: string; href: string };
export type SearchSection = { label: string; items: SearchItem[] };

function normalize(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

const PER_SECTION = 4;

/** One search across conversations, documents, bank movements, contacts and projects. */
export function searchAll(query: string, company: DemoCompany, conversations: Conversation[], today: Day): SearchSection[] {
  const q = normalize(query.trim());
  if (q.length < 2) return [];
  const has = (...fields: (string | null | undefined)[]) => fields.some((field) => field && normalize(field).includes(q));
  const money = (cents: number) => formatMoney(cents, company.currency);

  const chats = conversations
    .filter((conversation) => has(conversation.title, ...conversation.messages.map((message) => message.text)))
    .sort((a, b) => b.at - a.at)
    .map((conversation) => ({ id: conversation.id, title: conversation.title, detail: "Conversación", href: `/app/chat?c=${conversation.id}` }));

  const documents = company.documents
    .filter((doc) => has(doc.title, doc.party, doc.category))
    .map((doc) => ({
      id: doc.id,
      title: doc.title,
      detail: [doc.party, formatShortDay(doc.day), doc.amountCents != null ? money(doc.amountCents) : null].filter(Boolean).join(" · "),
      href: `/app/documentos/${doc.id}`,
    }));

  const movements = company.transactions
    .filter((tx) => has(tx.merchant, tx.category))
    .sort((a, b) => b.day.localeCompare(a.day))
    .map((tx) => ({
      id: tx.id,
      title: tx.merchant,
      detail: `${formatShortDay(tx.day)} · ${tx.amountCents < 0 ? "−" : "+"}${money(Math.abs(tx.amountCents))}`,
      href: "/app/finanzas?vista=movimientos",
    }));

  const customers = [...new Set(company.invoices.map((invoice) => invoice.customer))]
    .filter((name) => has(name))
    .map((name) => {
      const open = company.invoices.filter((invoice) => invoice.customer === name).reduce((sum, invoice) => sum + openCents(invoice), 0);
      return { id: `customer-${name}`, title: name, detail: open > 0 ? `Cliente · te debe ${money(open)}` : "Cliente · al corriente", href: "/app/finanzas?vista=cobrar" };
    });

  const due = payables(company.bills, today);
  const vendors = [...new Set(company.bills.map((bill) => bill.vendor))]
    .filter((name) => has(name))
    .map((name) => {
      const open = due.open.filter((bill) => bill.vendor === name).reduce((sum, bill) => sum + openCents(bill), 0);
      return { id: `vendor-${name}`, title: name, detail: open > 0 ? `Proveedor · le debes ${money(open)}` : "Proveedor · al corriente", href: "/app/finanzas?vista=pagar" };
    });

  const projects = company.projects
    .filter((project) => has(project.name, project.customer))
    .map((project) => ({ id: project.id, title: project.name, detail: `Proyecto · ${project.customer}`, href: "/app/finanzas?vista=rentabilidad" }));

  return [
    { label: "Conversaciones", items: chats },
    { label: "Documentos", items: documents },
    { label: "Movimientos", items: movements },
    { label: "Contactos", items: [...customers, ...vendors] },
    { label: "Proyectos", items: projects },
  ]
    .map((section) => ({ ...section, items: section.items.slice(0, PER_SECTION) }))
    .filter((section) => section.items.length > 0);
}
