import { FinanceScreen } from "@/components/mobile/finance-screen";
import { asSeccion, asVista } from "@/lib/mobile/routes";

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ vista?: string | string[]; seccion?: string | string[] }> }) {
  const { vista, seccion } = await searchParams;
  return <FinanceScreen vista={asVista(vista)} seccion={asSeccion(seccion)} />;
}
