import { addDays, type Day } from "@/lib/mobile/dates";
import type { Currency } from "@/lib/mobile/money";

/**
 * Demonstration data for the mobile app. It lives only in the browser and is
 * never written to the web lab's database. Every amount is in cents.
 */

export type BankAccount = {
  id: string;
  institution: "Chase" | "Bank of America" | "Mercury";
  name: string;
  mask: string;
  kind: "checking" | "credit";
  balanceCents: number;
  syncedMinutesAgo: number;
};

/** `balance` movements (equipment bought, loans, owner contributions and draws) stay out of the income statement. */
export type TxKind = "income" | "cost" | "opex" | "balance";

export type Transaction = {
  id: string;
  day: Day;
  merchant: string;
  amountCents: number;
  kind: TxKind;
  category: string;
  accountId: string;
  hasReceipt: boolean;
  projectId: string | null;
};

export type InvoiceStatus = "sent" | "partially_paid" | "paid" | "overdue";

export type Invoice = {
  id: string;
  number: string;
  customer: string;
  projectId: string | null;
  issuedOn: Day;
  dueOn: Day;
  totalCents: number;
  paidCents: number;
};

export type Bill = {
  id: string;
  vendor: string;
  concept: string;
  projectId: string | null;
  dueOn: Day;
  totalCents: number;
  paidCents: number;
};

export type Project = {
  id: string;
  name: string;
  customer: string;
  status: "active" | "closed";
  /** Direct costs spent before the banks were connected, which no movement shows. */
  openingCostCents: number;
  /** Opening cost plus every cost or expense movement assigned to the project. */
  directCostCents: number;
  budgetCents: number;
};

export type DocType = "invoice" | "bill" | "ticket" | "statement" | "contract" | "quote";

export type VaultDocument = {
  id: string;
  type: DocType;
  title: string;
  party: string;
  day: Day;
  amountCents: number | null;
  projectId: string | null;
  category: string | null;
  status: "conciliado" | "pendiente" | "sin_movimiento" | "archivado";
  transactionId: string | null;
};

export type Member = { name: string; email: string; role: "Owner" | "Administrator" | "Employee" | "Accountant"; note: string };

export type DemoCompany = {
  id: string;
  legalName: string;
  industry: string;
  currency: Currency;
  state: string;
  accounts: BankAccount[];
  transactions: Transaction[];
  invoices: Invoice[];
  bills: Bill[];
  projects: Project[];
  documents: VaultDocument[];
  team: Member[];
};

export const DEMO_COMPANY_ID = "co_constructora_ny";
export const DEMO_OWNER = "Padrino";
export const DEMO_COMPANY_NAME = "Constructora New York";

export const DEMO_BANKS = ["Chase", "Bank of America", "Mercury"] as const;

type TxSeed = [daysAgo: number, merchant: string, dollars: number, kind: TxKind, category: string, account: string, receipt: boolean, project: string | null];

const TX: TxSeed[] = [
  [1, "Park Slope Residence", 8_500, "income", "Cobro de cliente", "acct_chase", true, null],
  [2, "Home Depot", -780, "cost", "Materiales", "acct_chase", false, "prj_casa_x"],
  [3, "Lowe's", -645, "cost", "Materiales", "acct_boa", false, "prj_casa_x"],
  [4, "Shell", -305, "opex", "Combustible", "acct_mercury", false, null],
  [5, "Gusto · Nómina", -2_240, "cost", "Mano de obra", "acct_chase", true, null],
  [6, "Home Depot", -410, "cost", "Materiales", "acct_chase", false, "prj_casa_y"],
  [9, "Hudson Yards Homes", 2_200, "income", "Cobro de cliente", "acct_chase", true, "prj_casa_x"],
  [10, "Ferguson Plumbing Supply", -1_980, "cost", "Materiales", "acct_boa", true, "prj_casa_y"],
  [12, "Renta de oficina", -2_800, "opex", "Renta", "acct_chase", true, null],
  [14, "Queens Dental Group", 6_000, "income", "Cobro de cliente", "acct_boa", true, null],
  [16, "Gusto · Nómina", -2_240, "cost", "Mano de obra", "acct_chase", true, null],
  [18, "Brooklyn Lumber Co.", -3_150, "cost", "Materiales", "acct_boa", true, "prj_casa_x"],
  [20, "Hudson Insurance", -1_150, "opex", "Seguros", "acct_chase", true, null],
  [22, "Verizon Business", -240, "opex", "Teléfono e internet", "acct_mercury", true, null],
  [25, "Hudson Yards Homes", 19_200, "income", "Cobro de cliente", "acct_chase", true, "prj_casa_x"],
  [27, "NY Equipment Rental", -1_250, "cost", "Renta de equipo", "acct_boa", true, "prj_casa_y"],
  [29, "Procore", -375, "opex", "Software", "acct_mercury", true, null],
  [40, "Brooklyn Family Trust", 25_000, "income", "Cobro de cliente", "acct_chase", true, "prj_casa_y"],
  [42, "Renta de oficina", -2_800, "opex", "Renta", "acct_chase", true, null],
  [45, "Atlantic Concrete", -12_400, "cost", "Subcontratistas", "acct_boa", true, "prj_casa_x"],
  [70, "Brooklyn Family Trust", 15_200, "income", "Cobro de cliente", "acct_chase", true, "prj_casa_y"],
  [72, "Renta de oficina", -2_800, "opex", "Renta", "acct_chase", true, null],
  [75, "Atlantic Concrete", -9_600, "cost", "Subcontratistas", "acct_boa", true, "prj_casa_y"],
  [60, "SBA Loan · Chase", 40_000, "balance", "Préstamos", "acct_chase", true, null],
  [58, "Bobcat of New York", -28_500, "balance", "Equipo y maquinaria", "acct_chase", true, null],
  [31, "SBA Loan · Pago", -850, "balance", "Préstamos", "acct_chase", true, null],
  [33, "Retiro · Padrino", -3_000, "balance", "Retiro del dueño", "acct_chase", true, null],
];

export function buildDemo(today: Day): DemoCompany {
  const transactions: Transaction[] = TX.map(([ago, merchant, dollars, kind, category, accountId, hasReceipt, projectId], index) => ({
    id: `tx_${String(index + 1).padStart(2, "0")}`,
    day: addDays(today, -ago),
    merchant,
    amountCents: dollars * 100,
    kind,
    category,
    accountId,
    hasReceipt,
    projectId,
  }));

  const invoices: Invoice[] = [
    { id: "inv_1042", number: "INV-1042", customer: "Hudson Yards Homes", projectId: "prj_casa_x", issuedOn: addDays(today, -48), dueOn: addDays(today, -18), totalCents: 980_000, paidCents: 220_000 },
    { id: "inv_1045", number: "INV-1045", customer: "Brooklyn Family Trust", projectId: "prj_casa_y", issuedOn: addDays(today, -36), dueOn: addDays(today, -6), totalCents: 480_000, paidCents: 0 },
    { id: "inv_1048", number: "INV-1048", customer: "Hudson Yards Homes", projectId: "prj_casa_x", issuedOn: addDays(today, -21), dueOn: addDays(today, 9), totalCents: 1_100_000, paidCents: 0 },
    { id: "inv_1051", number: "INV-1051", customer: "Queens Dental Group", projectId: null, issuedOn: addDays(today, -9), dueOn: addDays(today, 21), totalCents: 900_000, paidCents: 0 },
    { id: "inv_1030", number: "INV-1030", customer: "Hudson Yards Homes", projectId: "prj_casa_x", issuedOn: addDays(today, -55), dueOn: addDays(today, -25), totalCents: 1_920_000, paidCents: 1_920_000 },
    { id: "inv_1021", number: "INV-1021", customer: "Brooklyn Family Trust", projectId: "prj_casa_y", issuedOn: addDays(today, -70), dueOn: addDays(today, -40), totalCents: 2_500_000, paidCents: 2_500_000 },
    { id: "inv_1012", number: "INV-1012", customer: "Brooklyn Family Trust", projectId: "prj_casa_y", issuedOn: addDays(today, -100), dueOn: addDays(today, -70), totalCents: 1_520_000, paidCents: 1_520_000 },
    { id: "inv_1054", number: "INV-1054", customer: "Park Slope Residence", projectId: null, issuedOn: addDays(today, -20), dueOn: addDays(today, 10), totalCents: 850_000, paidCents: 850_000 },
    { id: "inv_1039", number: "INV-1039", customer: "Queens Dental Group", projectId: null, issuedOn: addDays(today, -44), dueOn: addDays(today, -14), totalCents: 600_000, paidCents: 600_000 },
  ];

  const bills: Bill[] = [
    { id: "bill_hd", vendor: "Home Depot Pro", concept: "Materiales Casa X", projectId: "prj_casa_x", dueOn: addDays(today, 3), totalCents: 340_000, paidCents: 0 },
    { id: "bill_ferguson", vendor: "Ferguson Plumbing Supply", concept: "Tubería Casa Y", projectId: "prj_casa_y", dueOn: addDays(today, 5), totalCents: 215_000, paidCents: 0 },
    { id: "bill_rental", vendor: "NY Equipment Rental", concept: "Excavadora, 1 semana", projectId: "prj_casa_y", dueOn: addDays(today, 6), totalCents: 125_000, paidCents: 0 },
    { id: "bill_lumber", vendor: "Brooklyn Lumber Co.", concept: "Madera Casa X", projectId: "prj_casa_x", dueOn: addDays(today, 14), totalCents: 560_000, paidCents: 0 },
    { id: "bill_insurance", vendor: "Hudson Insurance", concept: "Póliza de responsabilidad civil", projectId: null, dueOn: addDays(today, 25), totalCents: 620_000, paidCents: 0 },
  ];

  const assigned = (id: string) => transactions.filter((tx) => tx.projectId === id && (tx.kind === "cost" || tx.kind === "opex")).reduce((sum, tx) => sum - tx.amountCents, 0);
  const projects: Project[] = [
    { id: "prj_casa_y", name: "Alberca Casa Y", customer: "Brooklyn Family Trust", status: "active", openingCostCents: 3_250_000 - assigned("prj_casa_y"), directCostCents: 3_250_000, budgetCents: 3_400_000 },
    { id: "prj_casa_x", name: "Alberca Casa X", customer: "Hudson Yards Homes", status: "active", openingCostCents: 3_380_000 - assigned("prj_casa_x"), directCostCents: 3_380_000, budgetCents: 3_100_000 },
  ];

  const invoiceDocs: VaultDocument[] = invoices.map((invoice) => ({
    id: `doc_${invoice.id}`,
    type: "invoice",
    title: invoice.number,
    party: invoice.customer,
    day: invoice.issuedOn,
    amountCents: invoice.totalCents,
    projectId: invoice.projectId,
    category: "Ingresos por obra",
    status: invoice.paidCents >= invoice.totalCents ? "conciliado" : "pendiente",
    transactionId: null,
  }));

  const billDocs: VaultDocument[] = bills.map((bill) => ({
    id: `doc_${bill.id}`,
    type: "bill",
    title: bill.concept,
    party: bill.vendor,
    day: addDays(bill.dueOn, -30),
    amountCents: bill.totalCents,
    projectId: bill.projectId,
    category: bill.projectId ? "Materiales" : "Seguros",
    status: "pendiente",
    transactionId: null,
  }));

  const ticketDocs: VaultDocument[] = transactions
    .filter((tx) => tx.hasReceipt && (tx.kind === "cost" || tx.kind === "opex"))
    .map((tx) => ({
      id: `doc_${tx.id}`,
      type: "ticket",
      title: tx.category,
      party: tx.merchant,
      day: tx.day,
      amountCents: -tx.amountCents,
      projectId: tx.projectId,
      category: tx.category,
      status: "conciliado",
      transactionId: tx.id,
    }));

  const otherDocs: VaultDocument[] = [
    { id: "doc_contract_x", type: "contract", title: "Contrato Alberca Casa X", party: "Hudson Yards Homes", day: addDays(today, -60), amountCents: 4_000_000, projectId: "prj_casa_x", category: null, status: "archivado", transactionId: null },
    { id: "doc_quote_y", type: "quote", title: "Cotización Alberca Casa Y", party: "Brooklyn Family Trust", day: addDays(today, -110), amountCents: 4_500_000, projectId: "prj_casa_y", category: null, status: "archivado", transactionId: null },
    { id: "doc_statement_chase", type: "statement", title: "Estado de cuenta Chase ····4412", party: "Chase", day: addDays(today, -15), amountCents: null, projectId: null, category: null, status: "archivado", transactionId: null },
  ];

  return {
    id: DEMO_COMPANY_ID,
    legalName: DEMO_COMPANY_NAME,
    industry: "Construcción",
    currency: "USD",
    state: "New York",
    accounts: [
      { id: "acct_chase", institution: "Chase", name: "Chase Business", mask: "4412", kind: "checking", balanceCents: 5_240_000, syncedMinutesAgo: 4 },
      { id: "acct_boa", institution: "Bank of America", name: "Bank of America", mask: "0918", kind: "checking", balanceCents: 2_335_000, syncedMinutesAgo: 4 },
      { id: "acct_mercury", institution: "Mercury", name: "Mercury", mask: "7720", kind: "checking", balanceCents: 850_000, syncedMinutesAgo: 6 },
      { id: "acct_chase_ink", institution: "Chase", name: "Chase Ink", mask: "3301", kind: "credit", balanceCents: 428_000, syncedMinutesAgo: 4 },
    ],
    transactions,
    invoices,
    bills,
    projects,
    documents: [...invoiceDocs, ...billDocs, ...ticketDocs, ...otherDocs].sort((a, b) => b.day.localeCompare(a.day)),
    team: [
      { name: DEMO_OWNER, email: "padrino@constructorany.example", role: "Owner", note: "Ve todo" },
      { name: "Carlos Ruiz", email: "carlos@contadores.example", role: "Accountant", note: "Revisa categorías y exporta" },
      { name: "María López", email: "maria@constructorany.example", role: "Employee", note: "Solo captura comprobantes, no ve saldos" },
    ],
  };
}
