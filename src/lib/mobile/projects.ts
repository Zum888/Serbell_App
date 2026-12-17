import type { Project, Transaction } from "@/lib/mobile/demo";

export type ProjectDraft = { name: string; customer: string; budget: string; openingCost: string };

export type ProjectResult = { ok: true; projects: Project[]; project: Project } | { ok: false; error: string };

const isProjectCost = (tx: Transaction) => tx.kind === "cost" || tx.kind === "opex";

/** Movements assigned to a project, newest first. */
export function projectMovements(projectId: string, transactions: Transaction[]) {
  return transactions.filter((tx) => tx.projectId === projectId).sort((a, b) => b.day.localeCompare(a.day));
}

/** Each project's direct cost, from its opening cost plus the cost and expense movements the owner assigned to it. */
export function withProjectCosts(projects: Project[], transactions: Transaction[]): Project[] {
  return projects.map((project) => ({
    ...project,
    directCostCents: project.openingCostCents + transactions.filter((tx) => tx.projectId === project.id && isProjectCost(tx)).reduce((sum, tx) => sum - tx.amountCents, 0),
  }));
}

function toCents(value: string): number | null {
  const clean = value.replace(/[$,\s]/g, "");
  if (!clean) return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

function slug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

type Checked = { ok: false; error: string } | { ok: true; name: string; customer: string; budgetCents: number; openingCostCents: number };

function check(draft: ProjectDraft, projects: Project[], editingId: string | null): Checked {
  const name = draft.name.trim().replace(/\s+/g, " ");
  const customer = draft.customer.trim().replace(/\s+/g, " ");
  if (name.length < 2) return { ok: false, error: "Escribe el nombre del proyecto." };
  if (projects.some((item) => item.id !== editingId && slug(item.name) === slug(name))) return { ok: false, error: `Ya tienes un proyecto llamado «${name}».` };
  if (customer.length < 2) return { ok: false, error: "Escribe para qué cliente es." };
  const budgetCents = toCents(draft.budget);
  if (budgetCents === null || budgetCents <= 0) return { ok: false, error: "Escribe el presupuesto de costos, por ejemplo 25000." };
  const openingCostCents = toCents(draft.openingCost);
  if (openingCostCents === null) return { ok: false, error: "El costo ya gastado debe ser una cantidad, por ejemplo 4000." };
  return { ok: true, name, customer, budgetCents, openingCostCents };
}

export function addProject(projects: Project[], draft: ProjectDraft): ProjectResult {
  const value = check(draft, projects, null);
  if (!value.ok) return value;
  let id = `prj_${slug(value.name) || "nuevo"}`;
  while (projects.some((item) => item.id === id)) id += "_2";
  const project: Project = { id, name: value.name, customer: value.customer, status: "active", budgetCents: value.budgetCents, openingCostCents: value.openingCostCents, directCostCents: value.openingCostCents };
  return { ok: true, projects: [project, ...projects], project };
}

export function updateProject(projects: Project[], id: string, draft: ProjectDraft): ProjectResult {
  const current = projects.find((item) => item.id === id);
  if (!current) return { ok: false, error: "Ese proyecto ya no existe." };
  const value = check(draft, projects, id);
  if (!value.ok) return value;
  const project: Project = { ...current, name: value.name, customer: value.customer, budgetCents: value.budgetCents, openingCostCents: value.openingCostCents };
  return { ok: true, projects: projects.map((item) => (item.id === id ? project : item)), project };
}

export function setProjectStatus(projects: Project[], id: string, status: Project["status"]): Project[] {
  return projects.map((item) => (item.id === id ? { ...item, status } : item));
}

export function draftOf(project: Project | null): ProjectDraft {
  if (!project) return { name: "", customer: "", budget: "", openingCost: "" };
  return { name: project.name, customer: project.customer, budget: String(project.budgetCents / 100), openingCost: project.openingCostCents ? String(project.openingCostCents / 100) : "" };
}
