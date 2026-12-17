import { BanksScreen } from "@/components/mobile/banks-screen";

export default async function BanksPage({ searchParams }: { searchParams: Promise<{ cuenta?: string | string[]; filtro?: string | string[] }> }) {
  const { cuenta, filtro } = await searchParams;
  return <BanksScreen accountId={typeof cuenta === "string" ? cuenta : null} initialFilter={typeof filtro === "string" ? filtro : null} />;
}
