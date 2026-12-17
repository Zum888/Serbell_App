export type LedgerSide = "receivable" | "payable";
export type LedgerStatus = "pagada" | "parcial" | "vigente" | "por-vencer" | "vencida";

export type LedgerInvoice = {
  id: string;
  side: LedgerSide;
  folio: string;
  counterparty: string;
  contact: string;
  concept: string;
  issueDate: string;
  dueDate: string;
  terms: string;
  lines: { description: string; quantity: number; unitCents: number }[];
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  paidCents: number;
  openCents: number;
  status: LedgerStatus;
  daysOverdue: number;
  history: { date: string; text: string }[];
};

type Seed = {
  counterparty: string;
  contact: string;
  concept: string;
  issuedDaysAgo: number;
  termDays: number;
  lines: [string, number, number][];
  paidShare: number;
};

const RECEIVABLE: Seed[] = [
  { counterparty: "Constructora Ruiz", contact: "pagos@constructoraruiz.com", concept: "Avance de obra, etapa 2", issuedDaysAgo: 12, termDays: 30, lines: [["Mano de obra, etapa 2", 1, 1_450_000], ["Materiales instalados", 1, 380_000]], paidShare: 0 },
  { counterparty: "Hotel Mirador", contact: "cuentas@hotelmirador.com", concept: "Mantenimiento mensual", issuedDaysAgo: 41, termDays: 30, lines: [["Mantenimiento preventivo", 1, 260_000], ["Refacciones", 4, 18_500]], paidShare: 0 },
  { counterparty: "Grupo Altavista", contact: "ap@grupoaltavista.com", concept: "Remodelación de oficinas", issuedDaysAgo: 27, termDays: 15, lines: [["Remodelación, anticipo 50%", 1, 920_000]], paidShare: 0.4 },
  { counterparty: "Escuela Montessori del Valle", contact: "admin@montessorivalle.org", concept: "Instalación eléctrica", issuedDaysAgo: 74, termDays: 30, lines: [["Cableado y tableros", 1, 315_000], ["Luminarias LED", 24, 4_200]], paidShare: 0 },
  { counterparty: "Clínica San Rafael", contact: "finanzas@clinicasanrafael.com", concept: "Impermeabilización", issuedDaysAgo: 5, termDays: 30, lines: [["Impermeabilizante, m²", 180, 1_150]], paidShare: 0 },
  { counterparty: "Restaurante La Terraza", contact: "gerencia@laterraza.com", concept: "Adecuación de cocina", issuedDaysAgo: 103, termDays: 30, lines: [["Campana y ductos", 1, 188_000]], paidShare: 0.25 },
  { counterparty: "Inmobiliaria Cumbres", contact: "pagos@cumbres.mx", concept: "Acabados, lote 14", issuedDaysAgo: 33, termDays: 45, lines: [["Acabados interiores", 1, 640_000], ["Pintura exterior", 1, 95_000]], paidShare: 1 },
];

const PAYABLE: Seed[] = [
  { counterparty: "Home Depot Pro", contact: "pro@homedepot.com", concept: "Material de obra", issuedDaysAgo: 9, termDays: 30, lines: [["Block y cemento", 1, 284_000], ["Varilla", 40, 2_150]], paidShare: 0 },
  { counterparty: "Ferguson Supply", contact: "billing@ferguson.com", concept: "Plomería y conexiones", issuedDaysAgo: 36, termDays: 30, lines: [["Tubería PEX", 12, 6_400], ["Válvulas", 18, 2_900]], paidShare: 0 },
  { counterparty: "United Rentals", contact: "ar@unitedrentals.com", concept: "Renta de equipo", issuedDaysAgo: 20, termDays: 15, lines: [["Minicargador, 2 semanas", 1, 168_000]], paidShare: 0.5 },
  { counterparty: "Sherwin-Williams", contact: "cuentas@sherwin.com", concept: "Pintura", issuedDaysAgo: 3, termDays: 30, lines: [["Pintura vinílica, cubeta", 14, 7_800]], paidShare: 0 },
  { counterparty: "Transportes del Norte", contact: "facturas@tdn.com", concept: "Flete de material", issuedDaysAgo: 58, termDays: 30, lines: [["Flete, 3 viajes", 3, 42_000]], paidShare: 0 },
  { counterparty: "Seguros Atlas", contact: "cobranza@atlas.com", concept: "Póliza de responsabilidad civil", issuedDaysAgo: 15, termDays: 20, lines: [["Prima trimestral", 1, 196_000]], paidShare: 1 },
];

const TAX_RATE = 0.0825;

function shift(day: string, days: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function between(from: string, to: string) {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

function build(side: LedgerSide, seeds: Seed[], today: string): LedgerInvoice[] {
  return seeds.map((seed, index) => {
    const issueDate = shift(today, -seed.issuedDaysAgo);
    const dueDate = shift(issueDate, seed.termDays);
    const subtotalCents = seed.lines.reduce((sum, [, quantity, unit]) => sum + quantity * unit, 0);
    const taxCents = Math.round(subtotalCents * TAX_RATE);
    const totalCents = subtotalCents + taxCents;
    const paidCents = Math.round(totalCents * seed.paidShare);
    const openCents = totalCents - paidCents;
    const daysToDue = between(today, dueDate);
    const status: LedgerStatus =
      openCents === 0 ? "pagada" : daysToDue < 0 ? "vencida" : paidCents > 0 ? "parcial" : daysToDue <= 7 ? "por-vencer" : "vigente";
    const prefix = side === "receivable" ? "F" : "P";
    const history = [{ date: issueDate, text: side === "receivable" ? "Factura emitida y enviada al cliente" : "Factura recibida del proveedor" }];
    if (paidCents > 0 && openCents > 0) history.push({ date: shift(issueDate, Math.min(10, seed.termDays)), text: side === "receivable" ? "Pago parcial recibido" : "Pago parcial enviado" });
    if (openCents === 0) history.push({ date: shift(issueDate, Math.min(seed.termDays - 2, seed.issuedDaysAgo - 1)), text: "Pagada y conciliada con el banco" });
    if (status === "vencida") history.push({ date: shift(dueDate, 3), text: side === "receivable" ? "Recordatorio de pago enviado" : "El proveedor envió un recordatorio" });
    return {
      id: `${side}-${index + 1}`,
      side,
      folio: `${prefix}-${String(1040 + index * 7).padStart(5, "0")}`,
      counterparty: seed.counterparty,
      contact: seed.contact,
      concept: seed.concept,
      issueDate,
      dueDate,
      terms: `Neto ${seed.termDays} días`,
      lines: seed.lines.map(([description, quantity, unitCents]) => ({ description, quantity, unitCents })),
      subtotalCents,
      taxCents,
      totalCents,
      paidCents,
      openCents,
      status,
      daysOverdue: status === "vencida" ? -daysToDue : 0,
      history: history.sort((a, b) => a.date.localeCompare(b.date)),
    };
  });
}

export function ledgerInvoices(side: LedgerSide, today: string) {
  return build(side, side === "receivable" ? RECEIVABLE : PAYABLE, today);
}

export const AGING_BUCKETS = ["Al corriente", "1–30 días", "31–60 días", "61–90 días", "Más de 90"] as const;

export function aging(invoices: LedgerInvoice[]) {
  const totals = AGING_BUCKETS.map((label) => ({ label, cents: 0 }));
  for (const invoice of invoices) {
    if (invoice.openCents === 0) continue;
    const days = invoice.daysOverdue;
    const index = days <= 0 ? 0 : days <= 30 ? 1 : days <= 60 ? 2 : days <= 90 ? 3 : 4;
    totals[index].cents += invoice.openCents;
  }
  return totals;
}

export type BalanceLine = { label: string; cents: number; note?: string };
export type BalanceGroup = { label: string; lines: BalanceLine[]; totalCents: number };

export type BalanceSheet = {
  assets: BalanceGroup[];
  liabilities: BalanceGroup[];
  equity: BalanceGroup;
  totalAssetsCents: number;
  totalLiabilitiesCents: number;
  totalEquityCents: number;
  balanced: boolean;
  ratios: { label: string; value: string; hint: string }[];
  workingCapitalCents: number;
};

function group(label: string, lines: BalanceLine[]): BalanceGroup {
  return { label, lines, totalCents: lines.reduce((sum, line) => sum + line.cents, 0) };
}

function ratio(value: number) {
  return Number.isFinite(value) ? value.toFixed(2) : "—";
}

/**
 * Real figures: bank cash, card balances, open receivables/payables and the
 * period's profit. Inventory, fixed assets and loans are demonstration
 * amounts scaled to the company's monthly income. Prior-years earnings close
 * the equation, as they do when an opening balance is first captured.
 */
export function balanceSheet(input: {
  accounts: { kind: string; availableBalanceCents: number; net: number }[];
  receivables: LedgerInvoice[];
  payables: LedgerInvoice[];
  monthlyInflowsCents: number;
  periodNetCents: number;
}): BalanceSheet {
  const scale = Math.max(input.monthlyInflowsCents, 1_000_000);
  const demo = (factor: number) => Math.round((scale * factor) / 100) * 100;
  const cash = input.accounts.filter((account) => account.kind !== "card").reduce((sum, account) => sum + account.availableBalanceCents, 0);
  const cards = input.accounts.filter((account) => account.kind === "card").reduce((sum, account) => sum + Math.max(0, -account.net), 0);
  const receivable = input.receivables.reduce((sum, invoice) => sum + invoice.openCents, 0);
  const payable = input.payables.reduce((sum, invoice) => sum + invoice.openCents, 0);
  const salesTax = input.receivables.reduce((sum, invoice) => sum + Math.round(invoice.taxCents * (invoice.openCents / invoice.totalCents)), 0);

  const current = group("Activo circulante", [
    { label: "Efectivo y bancos", cents: cash, note: "Saldo de las cuentas bancarias" },
    { label: "Cuentas por cobrar", cents: receivable, note: "Facturas abiertas de clientes" },
    { label: "Inventario de materiales", cents: demo(0.42) },
    { label: "Pagos anticipados", cents: demo(0.08), note: "Seguros y rentas pagados por adelantado" },
  ]);
  const machinery = demo(1.6);
  const vehicles = demo(1.25);
  const computers = demo(0.18);
  const fixed = group("Activo fijo", [
    { label: "Maquinaria y equipo", cents: machinery },
    { label: "Equipo de transporte", cents: vehicles },
    { label: "Equipo de cómputo", cents: computers },
    { label: "Depreciación acumulada", cents: -Math.round((machinery * 0.32 + vehicles * 0.4 + computers * 0.55) / 100) * 100 },
  ]);
  const shortTerm = group("Pasivo a corto plazo", [
    { label: "Cuentas por pagar", cents: payable, note: "Facturas abiertas de proveedores" },
    { label: "Tarjetas de crédito", cents: cards, note: "Saldo usado en las tarjetas" },
    { label: "Impuesto sobre ventas por pagar", cents: salesTax },
    { label: "Porción circulante del préstamo", cents: demo(0.24) },
  ]);
  const longTerm = group("Pasivo a largo plazo", [{ label: "Préstamo bancario", cents: demo(0.96), note: "Equipo de transporte" }]);

  const totalAssetsCents = current.totalCents + fixed.totalCents;
  const totalLiabilitiesCents = shortTerm.totalCents + longTerm.totalCents;
  const contributed = demo(0.8);
  const retained = totalAssetsCents - totalLiabilitiesCents - contributed - input.periodNetCents;
  const equity = group("Capital contable", [
    { label: "Capital social", cents: contributed, note: "Aportaciones de los socios" },
    { label: "Resultados acumulados", cents: retained, note: "Ejercicios anteriores" },
    { label: "Utilidad del periodo", cents: input.periodNetCents },
  ]);
  const totalEquityCents = equity.totalCents;
  const quick = current.totalCents - (current.lines[2]?.cents ?? 0);
  return {
    assets: [current, fixed],
    liabilities: [shortTerm, longTerm],
    equity,
    totalAssetsCents,
    totalLiabilitiesCents,
    totalEquityCents,
    balanced: totalAssetsCents === totalLiabilitiesCents + totalEquityCents,
    ratios: [
      { label: "Razón circulante", value: ratio(current.totalCents / shortTerm.totalCents), hint: "Activo circulante ÷ pasivo a corto plazo" },
      { label: "Prueba ácida", value: ratio(quick / shortTerm.totalCents), hint: "Sin contar inventario" },
      { label: "Endeudamiento", value: `${Math.round((totalLiabilitiesCents / Math.max(totalAssetsCents, 1)) * 100)}%`, hint: "Pasivo ÷ activo" },
    ],
    workingCapitalCents: current.totalCents - shortTerm.totalCents,
  };
}
