import { BanksScreen } from "@/components/mobile/banks-screen";

export default async function BanksPage({ searchParams }: { searchParams: Promise<{ cuenta?: string | string[] }> }) {
  const { cuenta } = await searchParams;
  return <BanksScreen accountId={typeof cuenta === "string" ? cuenta : null} />;
}
