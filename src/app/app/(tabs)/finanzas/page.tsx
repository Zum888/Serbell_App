import { FinanceScreen } from "@/components/mobile/finance-screen";
import { asVista } from "@/lib/mobile/routes";

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ vista?: string | string[] }> }) {
  const { vista } = await searchParams;
  return <FinanceScreen vista={asVista(vista)} />;
}
