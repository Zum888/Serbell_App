import { ChatScreen } from "@/components/mobile/chat-screen";
import { isTopic } from "@/lib/mobile/chat";

export default async function AppChatPage({ searchParams }: { searchParams: Promise<{ tema?: string | string[] }> }) {
  const { tema } = await searchParams;
  const topic = typeof tema === "string" && isTopic(tema) ? tema : null;
  return <ChatScreen key={topic ?? "nuevo"} topic={topic} />;
}
