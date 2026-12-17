import { answer, titleFor, topicIntro, TOPIC_TITLES, type ChatReply, type Topic } from "@/lib/mobile/chat";
import { addDays, daysBetween, type Day } from "@/lib/mobile/dates";
import type { DemoCompany } from "@/lib/mobile/demo";

export type ChatMessage = { role: "user" | "assistant"; text: string; reply?: ChatReply };

export type Conversation = {
  id: string;
  title: string;
  topic: Topic | null;
  day: Day;
  at: number;
  messages: ChatMessage[];
};

export function newConversationId(): string {
  return `chat_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function conversationTitle(messages: ChatMessage[], topic: Topic | null, company: Pick<DemoCompany, "transactions">): string {
  if (topic) return TOPIC_TITLES[topic];
  const first = messages.find((message) => message.role === "user");
  return first ? titleFor(first.text, company) : "Nuevo chat";
}

export type ConversationGroup = { label: string; items: Conversation[] };

export function groupConversations(list: Conversation[], today: Day): ConversationGroup[] {
  const groups: ConversationGroup[] = [
    { label: "Hoy", items: [] },
    { label: "Ayer", items: [] },
    { label: "Últimos 7 días", items: [] },
    { label: "Anteriores", items: [] },
  ];
  for (const conversation of [...list].sort((a, b) => b.at - a.at)) {
    const age = daysBetween(conversation.day, today);
    const index = age <= 0 ? 0 : age === 1 ? 1 : age <= 7 ? 2 : 3;
    groups[index].items.push(conversation);
  }
  return groups.filter((group) => group.items.length > 0);
}

/** A short history so the sidebar is not empty on a fresh demo. Answers use today's data. */
export function demoConversations(company: DemoCompany, today: Day, now: number): Conversation[] {
  const hour = 3_600_000;
  const asked = (question: string, daysAgo: number, hoursAgo: number, id: string): Conversation => {
    const reply = answer(question, company, today);
    return {
      id,
      title: titleFor(question, company),
      topic: null,
      day: addDays(today, -daysAgo),
      at: now - hoursAgo * hour,
      messages: [
        { role: "user", text: question },
        { role: "assistant", text: reply.text, reply },
      ],
    };
  };
  const weekly = topicIntro("semanal", company, today);
  return [
    asked("¿Cuánto gasté en Home Depot?", 1, 26, "chat_demo_home_depot"),
    {
      id: "chat_demo_semanal",
      title: TOPIC_TITLES.semanal,
      topic: "semanal",
      day: addDays(today, -3),
      at: now - 74 * hour,
      messages: [{ role: "assistant", text: weekly.text, reply: weekly }],
    },
    asked("¿Cuál proyecto es más rentable?", 5, 122, "chat_demo_rentabilidad"),
  ];
}
