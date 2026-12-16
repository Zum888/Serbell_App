"use client";

import { ArrowUp, ArrowUpRight, ChevronRight, SquarePen } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Isotipo } from "@/components/mobile/brand";
import { MenuButton, SidebarProvider, useNewChat } from "@/components/mobile/sidebar";
import { useCompany } from "@/components/mobile/use-company";
import { answer, SUGGESTIONS, topicIntro, type Topic } from "@/lib/mobile/chat";
import { conversationTitle, newConversationId, type ChatMessage } from "@/lib/mobile/conversations";
import { saveConversation, useAppState } from "@/lib/mobile/store";
import { cn } from "@/lib/utils";

export function ChatScreen({ conversationId, topic }: { conversationId: string | null; topic: Topic | null }) {
  const router = useRouter();
  const { onboarded, chats } = useAppState();
  const company = useCompany();
  const newChat = useNewChat();
  const [stored] = useState(() => (conversationId ? chats.find((chat) => chat.id === conversationId) ?? null : null));
  const [id] = useState(() => stored?.id ?? newConversationId());
  const chatTopic = stored ? stored.topic : topic;
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (stored) return stored.messages;
    if (!topic) return [];
    const reply = topicIntro(topic, company, company.today);
    return [{ role: "assistant", text: reply.text, reply }];
  });
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!onboarded) router.replace("/app/bienvenida");
  }, [onboarded, router]);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, thinking]);
  useEffect(() => {
    if (!chatTopic && messages.length === 0) input.current?.focus();
  }, [chatTopic, messages.length]);

  function persist(list: ChatMessage[]) {
    saveConversation({ id, title: stored?.title ?? conversationTitle(list, chatTopic, company), topic: chatTopic, day: company.today, messages: list });
    if (!window.location.search.includes(`c=${id}`)) window.history.replaceState(null, "", `/app/chat?c=${id}`);
  }

  function send(text: string) {
    const question = text.trim();
    if (!question || thinking) return;
    setDraft("");
    const asked: ChatMessage[] = [...messages, { role: "user", text: question }];
    setMessages(asked);
    persist(asked);
    setThinking(true);
    setTimeout(() => {
      const reply = answer(question, company, company.today);
      const answered: ChatMessage[] = [...asked, { role: "assistant", text: reply.text, reply }];
      setMessages(answered);
      persist(answered);
      setThinking(false);
    }, 550);
  }

  if (!onboarded) return null;
  return (
    <SidebarProvider activeChatId={id} showHome>
    <div className="flex h-full flex-col" data-testid="chat-screen">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-(--m-border) pl-1 pr-1.5">
        <MenuButton />
        <Isotipo className="h-[15px] w-auto" />
        <span className="min-w-0 flex-1">
          <span className="display block truncate text-[16px] font-semibold leading-tight" data-testid="chat-title">
            {messages.length ? stored?.title ?? conversationTitle(messages, chatTopic, company) : "Serbell"}
          </span>
          <span className="block truncate text-[12px] text-(--m-muted)">{company.legalName}</span>
        </span>
        <button type="button" onClick={newChat} aria-label="Nuevo chat" className="grid size-11 shrink-0 place-items-center rounded-full" data-testid="chat-new">
          <SquarePen className="size-[20px]" strokeWidth={1.8} />
        </button>
      </header>
      <div className="scroll-area min-h-0 flex-1 overflow-y-auto px-5 py-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-end pb-2">
            <h1 className="display text-[26px] font-semibold leading-tight">¿En qué te ayudo, {company.ownerName}?</h1>
            <p className="mt-1 text-[14px] text-(--m-muted)">Respondo con los datos de {company.legalName}. Si me falta algo, te lo digo.</p>
            <ul className="mt-5 border-t border-(--m-border)">
              {SUGGESTIONS.map((suggestion) => (
                <li key={suggestion}>
                  <button type="button" onClick={() => send(suggestion)} className="flex w-full items-center justify-between gap-3 border-b border-(--m-border) py-3 text-left text-[15px] active:opacity-60" data-testid="chat-suggestion">
                    {suggestion}
                    <ArrowUpRight className="size-4 shrink-0 text-[#a3aab0]" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="space-y-5">
            {messages.map((message, index) =>
              message.role === "user" ? (
                <p key={index} className="rise ml-auto w-fit max-w-[80%] rounded-[20px] rounded-br-md bg-(--m-select) px-4 py-2.5 text-[15.5px]">{message.text}</p>
              ) : (
                <div key={index} className="rise" data-testid="chat-answer">
                  <p className="text-[15.5px] leading-relaxed">{message.text}</p>
                  {message.reply?.rows?.length ? (
                    <ul className="mt-3 divide-y divide-(--m-border) rounded-[18px] bg-(--m-surface) px-4">
                      {message.reply.rows.map((row, index) => (
                        <li key={`${row.label}-${index}`} className="py-2.5 text-[14px]">
                          <span className="block text-(--m-text)">{row.label}</span>
                          <span className={cn("num block text-(--m-muted)", row.tone === "error" && "text-(--m-error)", row.tone === "warning" && "text-(--m-warning)", row.tone === "positive" && "text-(--m-positive)")}>{row.value}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {message.reply?.actions?.map((action) => (
                    <Link key={action.href} href={action.href} className="mt-3 flex w-fit items-center gap-0.5 text-[15px] font-medium text-(--m-primary)">
                      {action.label}
                      <ChevronRight className="size-4" />
                    </Link>
                  ))}
                </div>
              ),
            )}
            {thinking ? <Isotipo thinking className="h-4 w-auto" title="Serbell está revisando" /> : null}
          </div>
        )}
        <div ref={end} />
      </div>
      <form
        className="shrink-0 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-2"
        onSubmit={(event) => {
          event.preventDefault();
          send(draft);
        }}
      >
        <div className="flex h-[52px] items-center gap-2 rounded-full border border-(--m-border) bg-(--m-surface) pl-5 pr-1.5 shadow-(--m-shadow)">
          <input
            ref={input}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Escríbele a Serbell…"
            aria-label="Mensaje para Serbell"
            data-testid="chat-input"
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[#8b939a]"
          />
          <button type="submit" aria-label="Enviar" disabled={!draft.trim() || thinking} className="grid size-9 place-items-center rounded-full bg-(--m-primary) text-white disabled:opacity-40" data-testid="chat-send">
            <ArrowUp className="size-[18px]" strokeWidth={2.2} />
          </button>
        </div>
      </form>
    </div>
    </SidebarProvider>
  );
}
