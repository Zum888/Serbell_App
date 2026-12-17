export const VISTAS = ["cobrar", "pagar", "rentabilidad"] as const;
export type Vista = (typeof VISTAS)[number];

export function asVista(value: string | string[] | undefined): Vista | null {
  return typeof value === "string" && (VISTAS as readonly string[]).includes(value) ? (value as Vista) : null;
}

export const SECCIONES = [
  { id: "resumen", label: "Resumen" },
  { id: "pnl", label: "P&L" },
  { id: "balance", label: "Balance" },
] as const;
export type Seccion = (typeof SECCIONES)[number]["id"];

export function asSeccion(value: string | string[] | undefined): Seccion {
  return SECCIONES.find((item) => item.id === value)?.id ?? "resumen";
}
