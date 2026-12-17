import { describe, expect, it } from "vitest";
import { buildDemo, type Project } from "@/lib/mobile/demo";
import { addProject, draftOf, projectMovements, setProjectStatus, updateProject, withProjectCosts } from "@/lib/mobile/projects";

const demo = buildDemo("2026-11-14");

describe("projects", () => {
  it("keeps the demo costs, and moves them when a movement changes project", () => {
    const casaX = demo.projects.find((project) => project.id === "prj_casa_x")!;
    expect(casaX.directCostCents).toBe(3_380_000);
    const lowes = demo.transactions.find((tx) => tx.merchant === "Lowe's")!;
    const moved = demo.transactions.map((tx) => (tx.id === lowes.id ? { ...tx, projectId: "prj_casa_y" } : tx));
    const costs = withProjectCosts(demo.projects, moved);
    expect(costs.find((project) => project.id === "prj_casa_x")!.directCostCents).toBe(3_380_000 - 64_500);
    expect(costs.find((project) => project.id === "prj_casa_y")!.directCostCents).toBe(3_250_000 + 64_500);
    expect(projectMovements("prj_casa_y", moved).map((tx) => tx.id)).toContain(lowes.id);
  });

  it("does not count deposits as project costs", () => {
    const project: Project = { id: "prj_z", name: "Casa Z", customer: "Z", status: "active", budgetCents: 100, openingCostCents: 1_000, directCostCents: 0 };
    const tx = [
      { ...demo.transactions[0], id: "a", projectId: "prj_z", kind: "cost" as const, amountCents: -500 },
      { ...demo.transactions[0], id: "b", projectId: "prj_z", kind: "income" as const, amountCents: 9_000 },
    ];
    expect(withProjectCosts([project], tx)[0].directCostCents).toBe(1_500);
  });

  it("creates, validates, edits and closes a project", () => {
    expect(addProject(demo.projects, { name: "", customer: "Z", budget: "100", openingCost: "" })).toMatchObject({ ok: false });
    expect(addProject(demo.projects, { name: "alberca casa x", customer: "Z", budget: "100", openingCost: "" })).toMatchObject({ ok: false, error: expect.stringContaining("Ya tienes") });
    expect(addProject(demo.projects, { name: "Casa Z", customer: "Zeta LLC", budget: "abc", openingCost: "" })).toMatchObject({ ok: false });

    const created = addProject(demo.projects, { name: "Remodelación Casa Z", customer: "Zeta LLC", budget: "$25,000", openingCost: "4000.50" });
    if (!created.ok) throw new Error(created.error);
    expect(created.project).toMatchObject({ id: "prj_remodelacion_casa_z", status: "active", budgetCents: 2_500_000, openingCostCents: 400_050 });
    expect(created.projects[0].id).toBe("prj_remodelacion_casa_z");

    const edited = updateProject(created.projects, created.project.id, { ...draftOf(created.project), budget: "30000" });
    if (!edited.ok) throw new Error(edited.error);
    expect(edited.project.budgetCents).toBe(3_000_000);
    expect(draftOf(edited.project)).toEqual({ name: "Remodelación Casa Z", customer: "Zeta LLC", budget: "30000", openingCost: "4000.5" });

    const closed = setProjectStatus(edited.projects, created.project.id, "closed");
    expect(closed.find((project) => project.id === created.project.id)!.status).toBe("closed");
  });
});
