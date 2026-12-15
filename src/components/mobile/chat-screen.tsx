"use client";

import { ArrowUp, ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Isotipo } from "@/components/mobile/brand";
import { useCompany } from "@/components/mobile/use-company";
import { answer, SUGGESTIONS, topicIntro, type ChatReply, type Topic } from "@/lib/mobile/chat";
import { useAppState } from "@/lib/mobile/store";
import { cn } from "@/lib/utils";

type Message = { id: number; role: "user" | "assistant"; text: string; reply?: ChatReply };

export function ChatScreen({ topic }: { topic: Topic | null }) {
  const router = useRouter();
  const { onboarded } = useAppState();
  const company = useCompany();
  const [messages, setMessages] = useState<Message[]>(() => {
    if (!topic) return [];
    const reply = topicIntro(topic, company, company.today);
    return [{ id: 1, role: "assistant", text: reply.text, reply }];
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
    if (!topic) input.current?.focus();
  }, [topic]);

  function send(text: string) {
    const question = text.trim();
    if (!question || thinking) return;
    setDraft("");
    setMessages((list) => [...list, { id: list.length + 1, role: "user", text: question }]);
    setThinking(true);
    setTimeout(() => {
      const reply = answer(question, company, company.today);
      setMessages((list) => [...list, { id: list.length + 1, role: "assistant", text: reply.text, reply }]);
      setThinking(false);
    }, 550);
  }

  if (!onboarded) return null;
  return (
    <div className="flex h-full flex-col" data-testid="chat-screen">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-(--m-border) px-3">
        <Link href="/app" aria-label="Volver a Inicio" className="grid size-11 place-items-center rounded-full" data-testid="chat-back">
          <ChevronLeft className="size-6" />
        </Link>
        <Isotipo className="h-[15px] w-auto" />
        <span className="min-w-0">
          <span className="display block text-[16px] font-semibold leading-tight">Serbell</span>
          <span className="block truncate text-[12px] text-(--m-muted)">{company.legalName}</span>
        </span>
      </header>
      <div className="scroll-area min-h-0 flex-1 overflow-y-auto px-5 py-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-end pb-2">
            <h1 className="display text-[26px] font-semibold leading-tight">¿En qué te ayudo, {company.ownerName}?</h1>
            <p className="mt-1 text-[14px] text-(--m-muted)">Respondo con los datos de {company.legalName}. Si me falta algo, te lo digo.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button key={suggestion} type="button" onClick={() => send(suggestion)} className="rounded-full border border-(--m-border) bg-(--m-surface) px-3.5 py-2 text-left text-[14px]" data-testid="chat-suggestion">
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {messages.map((message) =>
              message.role === "user" ? (
                <p key={message.id} className="rise ml-auto w-fit max-w-[80%] rounded-[20px] rounded-br-md bg-(--m-select) px-4 py-2.5 text-[15.5px]">{message.text}</p>
              ) : (
                <div key={message.id} className="rise" data-testid="chat-answer">
                  <p className="text-[15.5px] leading-relaxed">{message.text}</p>
                  {message.reply?.rows?.length ? (
                    <ul className="mt-3 divide-y divide-(--m-border) rounded-[18px] border border-(--m-border) bg-(--m-surface) px-4">
                      {message.reply.rows.map((row, index) => (
                        <li key={`${row.label}-${index}`} className="py-2.5 text-[14px]">
                          <span className="block text-(--m-text)">{row.label}</span>
                          <span className={cn("num block text-(--m-muted)", row.tone === "error" && "text-(--m-error)", row.tone === "warning" && "text-(--m-warning)", row.tone === "positive" && "text-(--m-positive)")}>{row.value}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {message.reply?.actions?.map((action) => (
                    <Link key={action.href} href={action.href} className="mt-3 inline-flex h-10 items-center rounded-full border border-(--m-border) bg-(--m-surface) px-4 text-[14px] font-medium text-(--m-primary)">
                      {action.label}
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
  );
}
