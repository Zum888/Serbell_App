import { describe, expect, it } from "vitest";
import { answer, cashFlow, titleFor } from "@/lib/mobile/chat";
import { demoConversations, groupConversations, type Conversation } from "@/lib/mobile/conversations";
import { addDays } from "@/lib/mobile/dates";
import { buildDemo } from "@/lib/mobile/demo";
import { followUps, searchAll } from "@/lib/mobile/sidebar";
import type { Capture } from "@/lib/mobile/store";

const TODAY = "2026-12-15";
const NOW = Date.UTC(2026, 11, 15, 18);
const demo = buildDemo(TODAY);

const chat = (id: string, daysAgo: number, at: number, title = id): Conversation => ({
  id,
  title,
  topic: null,
  day: addDays(TODAY, -daysAgo),
  at,
  messages: [{ role: "user", text: title }],
});

describe("sidebar conversations", () => {
  it("names a conversation after its subject instead of echoing the question", () => {
    expect(titleFor("¿Cuánto me deben mis clientes?", demo)).toBe("Cobranza pendiente");
    expect(titleFor("¿Cuánto gasté en Home Depot?", demo)).toBe("Gastos en Home Depot");
    expect(titleFor("¿Me alcanza para la nómina?", demo)).toBe("Flujo de caja");
    expect(titleFor("¿qué opinas de abrir una oficina nueva en Queens el próximo año?", demo)).toBe("Qué opinas de abrir una oficina…");
  });

  it("groups history into Hoy, Ayer, Últimos 7 días and Anteriores, newest first", () => {
    const groups = groupConversations([chat("a", 0, 5), chat("b", 1, 4), chat("c", 4, 3), chat("d", 30, 1), chat("e", 0, 9)], TODAY);
    expect(groups.map((group) => [group.label, group.items.map((item) => item.id)])).toEqual([
      ["Hoy", ["e", "a"]],
      ["Ayer", ["b"]],
      ["Últimos 7 días", ["c"]],
      ["Anteriores", ["d"]],
    ]);
  });

  it("seeds a short demo history whose answers come from today's data", () => {
    const seeded = demoConversations(demo, TODAY, NOW);
    expect(seeded.map((item) => item.title)).toEqual(["Gastos en Home Depot", "Resumen semanal", "Rentabilidad por proyecto"]);
    expect(seeded[2].messages[1].text).toContain("Alberca Casa Y es el más rentable");
  });
});

describe("cash flow shortcut", () => {
  it("projects 7 days: $84,250 today, nothing due in, $6,800 due out", () => {
    const flow = cashFlow(demo, TODAY);
    expect(flow).toMatchObject({ cashCents: 8_425_000, inflowCents: 0, outflowCents: 680_000, projectedCents: 7_745_000, overdueInCents: 1_240_000 });
    expect(answer("¿Cómo viene mi flujo de caja?", demo, TODAY).text).toContain("cerrarías la semana con unos $77,450");
  });
});

describe("Serbell follow-ups", () => {
  it("lists reminders for overdue customers, missing receipts and over-budget projects", () => {
    const items = followUps(demo, [], TODAY);
    expect(items.map((item) => item.title)).toEqual([
      "Recordatorio a Hudson Yards Homes",
      "Recordatorio a Brooklyn Family Trust",
      "4 compras sin comprobante",
      "Alberca Casa X sobre presupuesto",
    ]);
    expect(items[0].detail).toContain("$7,600 vencido");
  });

  it("adds photos it could not read", () => {
    const capture: Capture = { id: "c1", fileName: "t.png", kind: "foto", savedAt: TODAY, status: "ilegible", preview: null, transactionId: null };
    expect(followUps(demo, [capture], TODAY).map((item) => item.id)).toContain("illegible");
  });
});

describe("search across Serbell", () => {
  it("finds documents, movements, contacts and projects, ignoring accents and case", () => {
    const sections = searchAll("hudson", demo, [], TODAY);
    const labels = sections.map((section) => section.label);
    expect(labels).toContain("Documentos");
    expect(labels).toContain("Contactos");
    expect(labels).toContain("Proyectos");
    const contacts = sections.find((section) => section.label === "Contactos")!;
    expect(contacts.items.map((item) => item.title)).toEqual(["Hudson Yards Homes", "Hudson Insurance"]);
    expect(contacts.items[0].detail).toBe("Cliente · te debe $18,600");
    expect(searchAll("BROOKLYN FAMILY", demo, [], TODAY).find((section) => section.label === "Contactos")?.items[0].title).toBe("Brooklyn Family Trust");
  });

  it("finds conversations by what was said in them", () => {
    const seeded = demoConversations(demo, TODAY, NOW);
    const sections = searchAll("margen", demo, seeded, TODAY);
    expect(sections[0].label).toBe("Conversaciones");
    expect(sections[0].items[0].href).toBe("/app/chat?c=chat_demo_rentabilidad");
  });

  it("needs two letters and says nothing for unknown terms", () => {
    expect(searchAll("h", demo, [], TODAY)).toEqual([]);
    expect(searchAll("zzzz", demo, [], TODAY)).toEqual([]);
  });
});
