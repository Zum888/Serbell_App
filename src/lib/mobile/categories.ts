import type { Day } from "@/lib/mobile/dates";
import type { Invoice, Transaction, TxKind } from "@/lib/mobile/demo";

export type CategoryGroup = "ingresos" | "costos" | "gastos";

export type Category = { id: string; name: string; group: CategoryGroup };

/** What the owner changed on one bank movement; the bank data stays untouched underneath. */
export type TxEdit = { category?: string; projectId?: string | null };

export type TxEdits = Record<string, TxEdit>;

export const CATEGORY_GROUPS: { id: CategoryGroup; label: string; hint: string }[] = [
  { id: "ingresos", label: "Ingresos", hint: "Lo que te pagan" },
  { id: "costos", label: "Costos de obra", hint: "Lo que gastas para hacer cada trabajo" },
  { id: "gastos", label: "Gastos del negocio", hint: "Lo que cuesta tener el negocio abierto" },
];

const KIND_OF: Record<CategoryGroup, TxKind> = { ingresos: "income", costos: "cost", gastos: "opex" };
const GROUP_OF: Record<TxKind, CategoryGroup> = { income: "ingresos", cost: "costos", opex: "gastos" };

function seed(group: CategoryGroup, names: string[]): Category[] {
  return names.map((name) => ({ id: `cat_${slug(name)}`, name, group }));
}

export const DEFAULT_CATEGORIES: Category[] = [
  ...seed("ingresos", ["Cobro de cliente", "Otros ingresos"]),
  ...seed("costos", ["Materiales", "Mano de obra", "Subcontratistas", "Renta de equipo", "Herramientas"]),
  ...seed("gastos", ["Renta", "Seguros", "Combustible", "Teléfono e internet", "Software", "Comidas", "Publicidad", "Otro"]),
];

function slug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

const same = (a: string, b: string) => slug(a) === slug(b);

export function groupOfTransaction(tx: Pick<Transaction, "kind">): CategoryGroup {
  return GROUP_OF[tx.kind];
}

/** Bank movements as the owner classified them. Picking a category from another group also moves it, e.g. from a project cost to an overhead expense. */
export function applyTxEdits(transactions: Transaction[], edits: TxEdits, categories: Category[]): Transaction[] {
  return transactions.map((tx) => {
    const edit = edits[tx.id];
    if (!edit) return tx;
    const category = edit.category ?? tx.category;
    const known = categories.find((item) => item.name === category);
    const kind = known && tx.amountCents < 0 && known.group !== "ingresos" ? KIND_OF[known.group] : tx.kind;
    return { ...tx, category, kind, projectId: edit.projectId === undefined ? tx.projectId : edit.projectId };
  });
}

/** Categories a movement can take: income stays income, and any expense can be a project cost or an overhead expense. */
export function choicesFor(tx: Pick<Transaction, "amountCents">, categories: Category[]) {
  const groups: CategoryGroup[] = tx.amountCents > 0 ? ["ingresos"] : ["costos", "gastos"];
  return CATEGORY_GROUPS.filter((group) => groups.includes(group.id)).map((group) => ({ ...group, items: categories.filter((item) => item.group === group.id) }));
}

export function categoryUsage(categories: Category[], transactions: Transaction[]) {
  const usage = new Map(categories.map((item) => [item.id, { count: 0, totalCents: 0 }]));
  for (const tx of transactions) {
    const match = categories.find((item) => item.name === tx.category);
    const row = match ? usage.get(match.id) : undefined;
    if (!row) continue;
    row.count += 1;
    row.totalCents += Math.abs(tx.amountCents);
  }
  return usage;
}

export type CategoryResult = { ok: true; categories: Category[]; edits: TxEdits } | { ok: false; error: string };

export function addCategory(categories: Category[], edits: TxEdits, name: string, group: CategoryGroup): CategoryResult {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 2) return { ok: false, error: "Escribe un nombre de al menos 2 letras." };
  if (categories.some((item) => same(item.name, clean))) return { ok: false, error: `Ya existe «${clean}».` };
  let id = `cat_${slug(clean) || "nueva"}`;
  while (categories.some((item) => item.id === id)) id += "_2";
  return { ok: true, categories: [...categories, { id, name: clean, group }], edits };
}

/** Renaming keeps every movement in the category: they move to the new name. */
export function renameCategory(categories: Category[], edits: TxEdits, transactions: Transaction[], id: string, name: string): CategoryResult {
  const current = categories.find((item) => item.id === id);
  if (!current) return { ok: false, error: "Esa categoría ya no existe." };
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 2) return { ok: false, error: "Escribe un nombre de al menos 2 letras." };
  if (categories.some((item) => item.id !== id && same(item.name, clean))) return { ok: false, error: `Ya existe «${clean}».` };
  return {
    ok: true,
    categories: categories.map((item) => (item.id === id ? { ...item, name: clean } : item)),
    edits: moveMovements(edits, transactions, current.name, clean),
  };
}

/** A category in use can only go away if its movements move to another one first. */
export function removeCategory(categories: Category[], edits: TxEdits, transactions: Transaction[], id: string, moveToId: string | null): CategoryResult {
  const current = categories.find((item) => item.id === id);
  if (!current) return { ok: false, error: "Esa categoría ya no existe." };
  const used = transactions.some((tx) => tx.category === current.name);
  const target = categories.find((item) => item.id === moveToId && item.id !== id);
  if (used && !target) return { ok: false, error: "Elige a qué categoría pasan sus movimientos." };
  return {
    ok: true,
    categories: categories.filter((item) => item.id !== id),
    edits: target ? moveMovements(edits, transactions, current.name, target.name) : edits,
  };
}

function moveMovements(edits: TxEdits, transactions: Transaction[], from: string, to: string): TxEdits {
  const next = { ...edits };
  for (const tx of transactions) if (tx.category === from) next[tx.id] = { ...next[tx.id], category: to };
  return next;
}

/** The customer invoice a deposit paid: same customer and same amount paid, issued before the money arrived; the closest one wins. */
export function invoiceForDeposit(tx: Pick<Transaction, "merchant" | "amountCents" | "day">, invoices: Invoice[]): Invoice | null {
  if (tx.amountCents <= 0) return null;
  const matches = invoices
    .filter((invoice) => same(invoice.customer, tx.merchant) && invoice.issuedOn <= (tx.day as Day) && (invoice.paidCents === tx.amountCents || invoice.totalCents === tx.amountCents))
    .sort((a, b) => b.issuedOn.localeCompare(a.issuedOn));
  return matches[0] ?? null;
}
