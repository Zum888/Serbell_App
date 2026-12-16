import type { Day } from "@/lib/mobile/dates";
import type { Transaction } from "@/lib/mobile/demo";

/** taxCents is optional because captures saved before taxes were tracked do not have it. */
export type Reading = { merchant: string; day: Day; totalCents: number; category: string; taxCents?: number };

export const CATEGORIES = ["Materiales", "Combustible", "Comidas", "Herramientas", "Renta de equipo", "Otro"];

export type ReceiptLine = { description: string; quantity: number; unitCents: number };

export type SampleReceipt = {
  id: string;
  merchant: string;
  storeLines: string[];
  fileName: string;
  time: string;
  receiptNumber: string;
  card: string;
  lines: ReceiptLine[];
  /** Fuel is sold with tax already included, so its tax is 0 and the label says so. */
  taxCents: number;
  taxLabel: string;
  accent: string;
  category: string;
  /** Simulates a faded thermal print: the reading comes back with this total and asks the owner to check it. */
  misreadTotalCents?: number;
};

/** Fictitious receipts in the formats US contractors usually photograph; totals match the demo's purchases without a receipt. */
export const SAMPLE_RECEIPTS: SampleReceipt[] = [
  {
    id: "smp_home_depot",
    merchant: "Home Depot",
    storeLines: ["THE HOME DEPOT #6177", "585 Hamilton Ave, Brooklyn NY 11232", "(718) 555-0142"],
    fileName: "IMG_4821.jpg",
    time: "07:42 AM",
    receiptNumber: "6177 00042 81930",
    card: "VISA •••• 4821",
    lines: [
      { description: "2X4X8 STUD PRIME KD", quantity: 40, unitCents: 418 },
      { description: "1/2 IN 4X8 DRYWALL PANEL", quantity: 30, unitCents: 1_498 },
      { description: "QUIKRETE 80LB CONCRETE MIX", quantity: 10, unitCents: 648 },
      { description: "GRIP-RITE 3IN FRAMING NAILS 5LB", quantity: 2, unitCents: 1_751 },
    ],
    taxCents: 6_358,
    taxLabel: "SALES TAX 8.875%",
    accent: "#f96302",
    category: "Materiales",
  },
  {
    id: "smp_lowes",
    merchant: "Lowe's",
    storeLines: ["LOWE'S HOME CENTERS #3312", "118 2nd Ave, Brooklyn NY 11215", "(718) 555-0187"],
    fileName: "IMG_4835.jpg",
    time: "02:15 PM",
    receiptNumber: "S3312T07 R1184",
    card: "MASTERCARD •••• 1093",
    lines: [
      { description: "OWENS CORNING R-13 INSULATION", quantity: 8, unitCents: 4_898 },
      { description: "ROMEX 12/2 NM-B WIRE 250FT", quantity: 1, unitCents: 12_800 },
      { description: "LEVITON 15A OUTLET 10PK", quantity: 3, unitCents: 1_998 },
      { description: "3M ELECTRICAL TAPE 3PK", quantity: 1, unitCents: 1_264 },
    ],
    taxCents: 5_258,
    taxLabel: "SALES TAX 8.875%",
    accent: "#004990",
    category: "Materiales",
  },
  {
    id: "smp_shell",
    merchant: "Shell",
    storeLines: ["SHELL", "4th Ave & 9th St, Brooklyn NY 11215", "PUMP 07"],
    fileName: "IMG_4840.jpg",
    time: "06:58 AM",
    receiptNumber: "TRAN 004417",
    card: "VISA •••• 7710",
    lines: [
      { description: "DIESEL 64.350 GAL @ $4.399", quantity: 1, unitCents: 28_307 },
      { description: "DEF FLUID 2.5 GAL", quantity: 1, unitCents: 2_193 },
    ],
    taxCents: 0,
    taxLabel: "TAX INCLUDED",
    accent: "#dd1d21",
    category: "Combustible",
    misreadTotalCents: 36_500,
  },
];

export function subtotalCents(receipt: SampleReceipt) {
  return receipt.lines.reduce((sum, line) => sum + line.quantity * line.unitCents, 0);
}

export function totalCents(receipt: SampleReceipt) {
  return subtotalCents(receipt) + receipt.taxCents;
}

export function sampleById(id: string | null | undefined) {
  return SAMPLE_RECEIPTS.find((receipt) => receipt.id === id);
}

/** The bank purchase a receipt belongs to: same merchant and exact amount, still without a receipt. */
export function matchTransaction(receipt: SampleReceipt, transactions: Transaction[]) {
  const total = totalCents(receipt);
  return transactions.find((tx) => tx.merchant === receipt.merchant && tx.amountCents === -total && !tx.hasReceipt);
}

/** What the simulated reader returns, including which fields it is not sure about. */
export function readingOf(receipt: SampleReceipt, transactions: Transaction[], today: Day): { reading: Reading; doubtful: (keyof Reading)[] } {
  return {
    reading: {
      merchant: receipt.merchant,
      day: receiptDay(receipt, transactions, today),
      totalCents: receipt.misreadTotalCents ?? totalCents(receipt),
      category: receipt.category,
      taxCents: receipt.taxCents,
    },
    doubtful: receipt.misreadTotalCents ? ["totalCents"] : [],
  };
}

const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Bank purchases a reading could belong to, the exact one (same merchant and amount) first. */
export function matchReading(reading: Reading, transactions: Transaction[], linkedId: string | null = null) {
  const merchant = normalize(reading.merchant);
  const candidates = transactions.filter((tx) => tx.amountCents < 0 && (!tx.hasReceipt || tx.id === linkedId));
  const exact = merchant
    ? candidates.find((tx) => {
        const other = normalize(tx.merchant);
        return -tx.amountCents === reading.totalCents && (other.includes(merchant) || merchant.includes(other));
      })
    : undefined;
  return { exact, candidates: exact ? [exact, ...candidates.filter((tx) => tx !== exact)] : candidates };
}

/** The purchase date printed on the receipt: the matching bank day when there is one. */
export function receiptDay(receipt: SampleReceipt, transactions: Transaction[], today: Day): Day {
  return transactions.find((tx) => tx.merchant === receipt.merchant && tx.amountCents === -totalCents(receipt))?.day ?? today;
}

const usd = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/'/g, "&#39;");

function usDate(day: Day) {
  const [year, month, date] = day.split("-");
  return `${month}/${date}/${year.slice(2)}`;
}

/** A thermal-paper style rendering used as the photo in the gallery and as the saved preview. */
export function receiptSvg(receipt: SampleReceipt, day: Day) {
  const width = 300;
  const rows: string[] = [];
  let y = 0;
  const text = (value: string, opts: { x?: number; anchor?: "start" | "middle" | "end"; size?: number; weight?: number; fill?: string } = {}) => {
    const { x = 18, anchor = "start", size = 11, weight = 400, fill = "#2b2b2b" } = opts;
    rows.push(`<text x='${x}' y='${y}' text-anchor='${anchor}' font-size='${size}' font-weight='${weight}' fill='${fill}'>${escape(value)}</text>`);
  };
  y += 34;
  text(receipt.storeLines[0], { x: width / 2, anchor: "middle", size: 15, weight: 700, fill: receipt.accent });
  for (const line of receipt.storeLines.slice(1)) {
    y += 15;
    text(line, { x: width / 2, anchor: "middle", size: 10 });
  }
  y += 22;
  text(`${usDate(day)}  ${receipt.time}`);
  text(receipt.receiptNumber, { x: width - 18, anchor: "end" });
  y += 8;
  rows.push(`<line x1='18' x2='${width - 18}' y1='${y}' y2='${y}' stroke='#999' stroke-dasharray='3 3'/>`);
  for (const line of receipt.lines) {
    y += 18;
    text(line.description.slice(0, 30), { size: 10.5 });
    text(usd(line.quantity * line.unitCents), { x: width - 18, anchor: "end", size: 10.5 });
    if (line.quantity > 1) {
      y += 13;
      text(`  ${line.quantity} @ ${usd(line.unitCents)}`, { size: 9.5, fill: "#777" });
    }
  }
  y += 10;
  rows.push(`<line x1='18' x2='${width - 18}' y1='${y}' y2='${y}' stroke='#999' stroke-dasharray='3 3'/>`);
  y += 18;
  text("SUBTOTAL");
  text(usd(subtotalCents(receipt)), { x: width - 18, anchor: "end" });
  y += 15;
  text(receipt.taxLabel);
  text(usd(receipt.taxCents), { x: width - 18, anchor: "end" });
  y += 20;
  const totalFill = receipt.misreadTotalCents ? "#b9b6ae" : "#2b2b2b";
  text("TOTAL", { size: 14, weight: 700, fill: totalFill });
  text(usd(totalCents(receipt)), { x: width - 18, anchor: "end", size: 14, weight: 700, fill: totalFill });
  y += 18;
  text(receipt.card, { size: 10 });
  text("APPROVED", { x: width - 18, anchor: "end", size: 10 });
  y += 28;
  text("THANK YOU FOR SHOPPING", { x: width / 2, anchor: "middle", size: 10, fill: "#777" });
  const height = y + 26;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}' viewBox='0 0 ${width} ${height}' font-family='ui-monospace,Menlo,Consolas,monospace'><rect width='${width}' height='${height}' fill='#fdfcf8'/>${rows.join("")}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
