import { FinanceScreen } from "@/components/mobile/finance-screen";
import { asVista } from "@/lib/mobile/routes";

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ vista?: string | string[]; cuenta?: string | string[] }> }) {
  const { vista, cuenta } = await searchParams;
  return <FinanceScreen vista={asVista(vista)} cuenta={typeof cuenta === "string" ? cuenta : null} />;
}
