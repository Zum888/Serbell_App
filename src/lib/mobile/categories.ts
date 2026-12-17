import type { Day } from "@/lib/mobile/dates";
import type { Invoice, Transaction, TxKind } from "@/lib/mobile/demo";

export type CategoryGroup = "ingresos" | "costos" | "gastos" | "activos" | "pasivos" | "capital";

export type Category = { id: string; name: string; group: CategoryGroup };

/** What the owner changed on one bank movement; the bank data stays untouched underneath. */
export type TxEdit = { category?: string; projectId?: string | null };

export type TxEdits = Record<string, TxEdit>;

export const CATEGORY_GROUPS: { id: CategoryGroup; label: string; hint: string }[] = [
  { id: "ingresos", label: "Ingresos", hint: "Lo que te pagan" },
  { id: "costos", label: "Costos de obra", hint: "Lo que gastas para hacer cada trabajo" },
  { id: "gastos", label: "Gastos del negocio", hint: "Lo que cuesta tener el negocio abierto" },
  { id: "activos", label: "Activos", hint: "Compras que se quedan en el negocio: equipo, vehículos" },
  { id: "pasivos", label: "Pasivos", hint: "Préstamos que recibes y los pagos que les haces" },
  { id: "capital", label: "Capital", hint: "Dinero que el dueño mete o saca del negocio" },
];

/** Groups that go to the balance sheet instead of the income statement. */
export const BALANCE_GROUPS: CategoryGroup[] = ["activos", "pasivos", "capital"];

const KIND_OF: Record<CategoryGroup, TxKind> = { ingresos: "income", costos: "cost", gastos: "opex", activos: "balance", pasivos: "balance", capital: "balance" };

function seed(group: CategoryGroup, names: string[]): Category[] {
  return names.map((name) => ({ id: `cat_${slug(name)}`, name, group }));
}

export const DEFAULT_CATEGORIES: Category[] = [
  ...seed("ingresos", ["Cobro de cliente", "Otros ingresos"]),
  ...seed("costos", ["Materiales", "Mano de obra", "Subcontratistas", "Renta de equipo", "Herramientas"]),
  ...seed("gastos", ["Renta", "Seguros", "Combustible", "Teléfono e internet", "Software", "Comidas", "Publicidad", "Otro"]),
  ...seed("activos", ["Equipo y maquinaria", "Vehículos"]),
  ...seed("pasivos", ["Préstamos"]),
  ...seed("capital", ["Aportación del dueño", "Retiro del dueño"]),
];

/** Saved category lists from before the balance groups existed get their default balance categories. */
export function withBalanceGroups(categories: Category[]): Category[] {
  const missing = DEFAULT_CATEGORIES.filter((item) => BALANCE_GROUPS.includes(item.group) && !categories.some((own) => own.group === item.group) && !categories.some((own) => own.id === item.id));
  return missing.length ? [...categories, ...missing] : categories;
}

const FAMILY: Record<CategoryGroup, string> = { ingresos: "in", costos: "out", gastos: "out", activos: "balance", pasivos: "balance", capital: "balance" };

/** Whether movements of one category can move to the other without changing their meaning. */
export function sameFamily(a: Category, b: Category) {
  return FAMILY[a.group] === FAMILY[b.group];
}

function slug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

const same = (a: string, b: string) => slug(a) === slug(b);

/** Bank movements as the owner classified them. Picking a category from another group also moves it, e.g. from a project cost to an overhead expense, or out of the income statement into the balance sheet. */
export function applyTxEdits(transactions: Transaction[], edits: TxEdits, categories: Category[]): Transaction[] {
  return transactions.map((tx) => {
    const edit = edits[tx.id];
    if (!edit) return tx;
    const category = edit.category ?? tx.category;
    const known = categories.find((item) => item.name === category);
    const fits = known && (BALANCE_GROUPS.includes(known.group) || (known.group === "ingresos") === tx.amountCents > 0);
    const kind = fits ? KIND_OF[known.group] : tx.kind;
    return { ...tx, category, kind, projectId: edit.projectId === undefined ? tx.projectId : edit.projectId };
  });
}

/** Categories a movement can take: a deposit is income, a loan or an owner contribution; a charge is a cost, an expense, an asset bought, a loan payment or an owner draw. */
export function choicesFor(tx: Pick<Transaction, "amountCents">, categories: Category[]) {
  const groups: CategoryGroup[] = tx.amountCents > 0 ? ["ingresos", "pasivos", "capital"] : ["costos", "gastos", "activos", "pasivos", "capital"];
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
