import { z } from "zod";

export const ROLES = ["Dueño", "Administrador", "Contador", "Empleado"] as const;

export const INDUSTRIES = [
  "Construcción",
  "Plomería y mantenimiento",
  "Transporte",
  "Jardinería",
  "Salud y dental",
  "Restaurantes",
  "Consultoría",
  "Comercio",
  "Otra",
] as const;

export const US_STATES = ["New York", "New Jersey", "Florida", "Texas", "California", "Illinois", "Georgia", "Otro"] as const;

/** Amazon Cognito's default password policy. */
export function passwordProblems(password: string): string[] {
  const problems: string[] = [];
  if (password.length < 8) problems.push("8 caracteres");
  if (!/[a-z]/.test(password)) problems.push("una minúscula");
  if (!/[A-Z]/.test(password)) problems.push("una mayúscula");
  if (!/\d/.test(password)) problems.push("un número");
  if (!/[^A-Za-z0-9]/.test(password)) problems.push("un símbolo");
  return problems;
}

export const signUpSchema = z.object({
  email: z.email("Escribe un correo válido."),
  password: z.string().refine((value) => passwordProblems(value).length === 0, "La contraseña no cumple la política."),
});

export const codeSchema = z.string().regex(/^\d{6}$/, "El código tiene 6 dígitos.");

export const basicsSchema = z.object({
  firstName: z.string().trim().min(1, "Escribe tu nombre."),
  lastName: z.string().trim(),
  phone: z.string().trim().regex(/^\+?[\d\s()-]{10,}$/, "Escribe un teléfono de al menos 10 dígitos."),
  role: z.enum(ROLES, "Elige tu rol."),
});

export const businessSchema = z.object({
  industry: z.enum(INDUSTRIES, "Elige a qué se dedica tu empresa."),
  description: z.string().trim().max(140, "Máximo 140 caracteres."),
});

export const companySchema = z.object({
  legalName: z.string().trim().min(2, "Escribe el nombre de tu empresa."),
  state: z.enum(US_STATES, "Elige el estado."),
  ein: z.string().trim().refine((value) => value === "" || /^\d{2}-?\d{7}$/.test(value), "El EIN tiene 9 dígitos (12-3456789)."),
  currency: z.enum(["USD", "MXN"]),
  quickbooks: z.boolean(),
});

export type Basics = z.infer<typeof basicsSchema>;
export type Business = z.infer<typeof businessSchema>;
export type CompanyProfile = z.infer<typeof companySchema>;

export function firstError(result: { success: boolean; error?: { issues: { message: string }[] } }): string | null {
  return result.success ? null : result.error?.issues[0]?.message ?? "Revisa los datos.";
}

/** Prefilled so a demo walkthrough never needs typing; every field stays editable. */
export const DEMO_EMAIL = "padrino@constructorany.example";
export const DEMO_PASSWORD = "Serbell#2026";
export const DEMO_CODE = "123456";
export const DEMO_PLAID_USER = "user_good";
export const DEMO_PLAID_PASSWORD = "pass_good";
export const DEMO_BASICS = { lastName: "", phone: "+1 (212) 555-0142", role: "Dueño" } as const;
export const DEMO_BUSINESS = { industry: "Construcción", description: "Albercas y remodelaciones residenciales" } as const;
export const DEMO_EIN = "84-2719305";
