import { ChatScreen } from "@/components/mobile/chat-screen";
import { isTopic } from "@/lib/mobile/chat";

type Params = { tema?: string | string[]; c?: string | string[]; nuevo?: string | string[] };

const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

export default async function AppChatPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const tema = one(params.tema);
  const topic = isTopic(tema) ? tema : null;
  const conversationId = one(params.c) ?? null;
  return <ChatScreen key={`${conversationId ?? ""}|${topic ?? ""}|${one(params.nuevo) ?? ""}`} conversationId={conversationId} topic={topic} />;
}
