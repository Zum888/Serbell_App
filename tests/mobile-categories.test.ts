import { describe, expect, it } from "vitest";
import {
  addCategory,
  applyTxEdits,
  categoryUsage,
  choicesFor,
  DEFAULT_CATEGORIES,
  invoiceForDeposit,
  removeCategory,
  renameCategory,
  withBalanceGroups,
} from "@/lib/mobile/categories";
import { buildDemo } from "@/lib/mobile/demo";

const TODAY = "2026-12-16";
const demo = buildDemo(TODAY);
const tx = (merchant: string) => demo.transactions.find((row) => row.merchant === merchant)!;

describe("movement categories", () => {
  it("covers every category the demo bank data uses", () => {
    const names = new Set(DEFAULT_CATEGORIES.map((item) => item.name));
    for (const row of demo.transactions) expect(names.has(row.category)).toBe(true);
  });

  it("offers income, loans and owner money for deposits, and every spending or balance group for charges", () => {
    expect(choicesFor(tx("Park Slope Residence"), DEFAULT_CATEGORIES).map((group) => group.id)).toEqual(["ingresos", "pasivos", "capital"]);
    expect(choicesFor(tx("Shell"), DEFAULT_CATEGORIES).map((group) => group.id)).toEqual(["costos", "gastos", "activos", "pasivos", "capital"]);
  });

  it("moves a movement out of the income statement when it is classified as equipment, a loan or owner money", () => {
    const shell = tx("Shell");
    const [asset] = applyTxEdits([shell], { [shell.id]: { category: "Equipo y maquinaria" } }, DEFAULT_CATEGORIES);
    expect(asset.kind).toBe("balance");
    const [back] = applyTxEdits([asset], { [shell.id]: { category: "Combustible" } }, DEFAULT_CATEGORIES);
    expect(back.kind).toBe("opex");
  });

  it("adds the balance groups to category lists saved before they existed", () => {
    const old = DEFAULT_CATEGORIES.filter((item) => ["ingresos", "costos", "gastos"].includes(item.group));
    expect(withBalanceGroups(old).filter((item) => item.group === "pasivos").map((item) => item.name)).toEqual(["Préstamos"]);
    expect(withBalanceGroups(DEFAULT_CATEGORIES)).toBe(DEFAULT_CATEGORIES);
  });

  it("moves a charge to overhead when the owner picks an overhead category", () => {
    const shell = tx("Shell");
    const lowes = tx("Lowe's");
    const edited = applyTxEdits(demo.transactions, { [lowes.id]: { category: "Herramientas", projectId: null }, [shell.id]: { category: "Materiales" } }, DEFAULT_CATEGORIES);
    expect(edited.find((row) => row.id === lowes.id)).toMatchObject({ category: "Herramientas", kind: "cost", projectId: null });
    expect(edited.find((row) => row.id === shell.id)).toMatchObject({ category: "Materiales", kind: "cost" });
    expect(edited.find((row) => row.id === tx("Procore").id)).toMatchObject({ category: "Software", kind: "opex" });
  });

  it("counts movements and money per category", () => {
    const usage = categoryUsage(DEFAULT_CATEGORIES, demo.transactions);
    expect(usage.get("cat_renta")).toEqual({ count: 3, totalCents: 840_000 });
    expect(usage.get("cat_publicidad")).toEqual({ count: 0, totalCents: 0 });
  });

  it("adds a category and refuses duplicates or empty names", () => {
    const added = addCategory(DEFAULT_CATEGORIES, {}, "  Permisos   de obra ", "costos");
    expect(added.ok && added.categories.at(-1)).toEqual({ id: "cat_permisos_de_obra", name: "Permisos de obra", group: "costos" });
    expect(addCategory(DEFAULT_CATEGORIES, {}, "materiales", "costos")).toEqual({ ok: false, error: "Ya existe «materiales»." });
    expect(addCategory(DEFAULT_CATEGORIES, {}, " ", "costos").ok).toBe(false);
  });

  it("renames a category and its movements follow", () => {
    const result = renameCategory(DEFAULT_CATEGORIES, {}, demo.transactions, "cat_renta", "Renta de oficina");
    if (!result.ok) throw new Error(result.error);
    const edited = applyTxEdits(demo.transactions, result.edits, result.categories);
    expect(edited.filter((row) => row.category === "Renta de oficina")).toHaveLength(3);
    expect(edited.filter((row) => row.category === "Renta")).toHaveLength(0);
  });

  it("only removes a category in use after its movements move", () => {
    expect(removeCategory(DEFAULT_CATEGORIES, {}, demo.transactions, "cat_renta", null)).toEqual({ ok: false, error: "Elige a qué categoría pasan sus movimientos." });
    const result = removeCategory(DEFAULT_CATEGORIES, {}, demo.transactions, "cat_renta", "cat_otro");
    if (!result.ok) throw new Error(result.error);
    expect(result.categories.some((item) => item.id === "cat_renta")).toBe(false);
    expect(applyTxEdits(demo.transactions, result.edits, result.categories).filter((row) => row.category === "Otro")).toHaveLength(3);
    expect(removeCategory(DEFAULT_CATEGORIES, {}, demo.transactions, "cat_publicidad", null).ok).toBe(true);
  });
});

describe("deposit invoices", () => {
  it("finds the invoice each customer deposit paid", () => {
    const deposits = demo.transactions.filter((row) => row.kind === "income");
    const numbers = deposits.map((row) => invoiceForDeposit(row, demo.invoices)?.number);
    expect(numbers).toEqual(["INV-1054", "INV-1042", "INV-1039", "INV-1030", "INV-1021", "INV-1012"]);
  });

  it("never links a charge to a customer invoice", () => {
    expect(invoiceForDeposit(tx("Home Depot"), demo.invoices)).toBeNull();
  });
});
