export const VISTAS = ["cobrar", "pagar", "bancos", "movimientos", "rentabilidad"] as const;
export type Vista = (typeof VISTAS)[number];

export function asVista(value: string | string[] | undefined): Vista | null {
  return typeof value === "string" && (VISTAS as readonly string[]).includes(value) ? (value as Vista) : null;
}
