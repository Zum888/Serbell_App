"use client";

import { ArrowUp, ArrowUpRight, Check, ChevronLeft, ChevronRight, Copy, FileText, Link2, SquarePen } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { noteReplace, useBack } from "@/components/mobile/back";
import { Isotipo } from "@/components/mobile/brand";
import { editDraftInForm } from "@/components/mobile/invoice-screen";
import { MenuButton, SidebarProvider, useNewChat } from "@/components/mobile/sidebar";
import { useCompany, type ActiveCompany } from "@/components/mobile/use-company";
import { answer, SUGGESTIONS, topicIntro, type Topic } from "@/lib/mobile/chat";
import { invoiceCardTotal, type ChatCard, type ChatContext, type InvoiceCard, type LinkCard, type ReminderCard } from "@/lib/mobile/chat-actions";
import { conversationTitle, newConversationId, type ChatMessage } from "@/lib/mobile/conversations";
import { formatShortDay } from "@/lib/mobile/dates";
import { invoiceDueOn, newInvoiceId, nextInvoiceNumber, type IssuedInvoice } from "@/lib/mobile/invoicing";
import { formatMoney } from "@/lib/mobile/money";
import { followUps } from "@/lib/mobile/sidebar";
import { saveConversation, updateApp, useAppState } from "@/lib/mobile/store";
import { cn } from "@/lib/utils";

const TONE_DOT = { error: "bg-(--m-error)", warning: "bg-(--m-warning)", neutral: "bg-(--m-primary)" } as const;

export function ChatScreen({ conversationId, topic }: { conversationId: string | null; topic: Topic | null }) {
  const router = useRouter();
  const { onboarded, chats } = useAppState();
  const company = useCompany();
  const context: ChatContext = { captures: company.app.captures, ownerName: company.ownerName };
  const newChat = useNewChat();
  const back = useBack("/app");
  const [stored] = useState(() => (conversationId ? chats.find((chat) => chat.id === conversationId) ?? null : null));
  const [id] = useState(() => stored?.id ?? newConversationId());
  const chatTopic = stored ? stored.topic : topic;
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (stored) return stored.messages;
    if (!topic) return [];
    const reply = topicIntro(topic, company, company.today, context);
    return [{ role: "assistant", text: reply.text, reply }];
  });
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const pending = followUps(company, company.app.captures, company.today).slice(0, 3);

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
    if (!window.location.search.includes(`c=${id}`)) {
      noteReplace();
      window.history.replaceState(null, "", `/app/chat?c=${id}`);
    }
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
      const reply = answer(question, company, company.today, context);
      const answered: ChatMessage[] = [...asked, { role: "assistant", text: reply.text, reply }];
      setMessages(answered);
      persist(answered);
      setThinking(false);
    }, 550);
  }

  function updateCard(messageIndex: number, cardIndex: number, card: ChatCard) {
    const list = messages.map((message, index) => {
      if (index !== messageIndex || !message.reply?.cards) return message;
      return { ...message, reply: { ...message.reply, cards: message.reply.cards.map((item, i) => (i === cardIndex ? card : item)) } };
    });
    setMessages(list);
    persist(list);
  }

  const lastAnswer = messages.at(-1)?.role === "assistant" ? messages.length - 1 : -1;

  if (!onboarded) return null;
  return (
    <SidebarProvider activeChatId={id}>
    <div className="relative flex h-full flex-col" data-testid="chat-screen">
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-[76px] items-start gap-2 bg-linear-to-b from-(--m-bg) from-55% to-transparent px-3 pt-2.5 *:pointer-events-auto">
        <button type="button" onClick={back} aria-label="Atrás" className="glass press grid size-11 shrink-0 place-items-center rounded-full" data-testid="chat-back">
          <ChevronLeft className="size-6" strokeWidth={1.8} />
        </button>
        <span className="min-w-0 flex-1 pt-1 text-center">
          <span className="display block truncate text-[16px] font-semibold leading-tight" data-testid="chat-title">
            {messages.length ? stored?.title ?? conversationTitle(messages, chatTopic, company) : "Serbell"}
          </span>
          <span className="block truncate text-[12px] text-(--m-muted)">{company.legalName}</span>
        </span>
        <span className="glass flex shrink-0 items-center rounded-full">
          <MenuButton bare />
          <button type="button" onClick={newChat} aria-label="Nuevo chat" className="press grid size-11 shrink-0 place-items-center rounded-full" data-testid="chat-new">
            <SquarePen className="size-[19px]" strokeWidth={1.8} />
          </button>
        </span>
      </header>
      <div className="scroll-area min-h-0 flex-1 overflow-y-auto px-5 pb-28 pt-20">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-end pb-2">
            <Isotipo className="mb-4 h-6 w-auto self-start" />
            <h1 className="display text-[26px] font-semibold leading-tight">¿En qué te ayudo, {company.ownerName}?</h1>
            <p className="mt-1 text-[14px] text-(--m-muted)">Pregúntame o pídeme algo, como «Factúrale $5,000 a Hudson Yards Homes».</p>
            {pending.length ? (
              <>
                <p className="mt-6 text-[13px] font-medium text-(--m-muted)">Tengo esto pendiente para ti</p>
                <ul className="mt-2 space-y-2">
                  {pending.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => (item.prompt ? send(item.prompt) : router.push(item.href))}
                        className="flex w-full items-center gap-3 rounded-2xl bg-(--m-surface) px-4 py-3 text-left shadow-(--m-shadow) active:opacity-70"
                        data-testid="chat-pending"
                      >
                        <span className={cn("size-2 shrink-0 rounded-full", TONE_DOT[item.tone])} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-medium">{item.title}</span>
                          <span className="block truncate text-[13px] text-(--m-muted)">{item.detail}</span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-(--m-faint)" />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <ul className="mt-5 border-t border-(--m-border)">
              {SUGGESTIONS.map((suggestion) => (
                <li key={suggestion}>
                  <button type="button" onClick={() => send(suggestion)} className="flex w-full items-center justify-between gap-3 border-b border-(--m-border) py-3 text-left text-[15px] active:opacity-60" data-testid="chat-suggestion">
                    {suggestion}
                    <ArrowUpRight className="size-4 shrink-0 text-(--m-faint)" />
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
                  {message.reply?.cards?.map((card, cardIndex) => (
                    <CardView key={cardIndex} card={card} company={company} onChange={(next) => updateCard(index, cardIndex, next)} />
                  ))}
                  {message.reply?.actions?.map((action) => (
                    <Link key={action.href} href={action.href} className="mt-3 flex w-fit items-center gap-0.5 text-[15px] font-medium text-(--m-primary)">
                      {action.label}
                      <ChevronRight className="size-4" />
                    </Link>
                  ))}
                  {index === lastAnswer && !thinking && message.reply?.chips?.length ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {message.reply.chips.map((chip) => (
                        <button key={chip} type="button" onClick={() => send(chip)} className="rounded-full border border-(--m-border) bg-(--m-surface) px-3.5 py-2 text-[14px] active:bg-(--m-sunken)" data-testid="chat-chip">
                          {chip}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ),
            )}
            {thinking ? <Isotipo thinking className="h-4 w-auto" title="Serbell está revisando" /> : null}
          </div>
        )}
        <div ref={end} className="scroll-mb-28" />
      </div>
      <form
        className="absolute inset-x-0 bottom-0 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-2"
        onSubmit={(event) => {
          event.preventDefault();
          send(draft);
        }}
      >
        <div className="glass flex h-[54px] items-center gap-2 rounded-full pl-5 pr-1.5">
          <input
            ref={input}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Escríbele a Serbell…"
            aria-label="Mensaje para Serbell"
            data-testid="chat-input"
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-(--m-muted)"
          />
          <button type="submit" aria-label="Enviar" disabled={!draft.trim() || thinking} className="press grid size-10 place-items-center rounded-full bg-(--m-primary) text-(--m-on-primary) shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] disabled:opacity-40" data-testid="chat-send">
            <ArrowUp className="size-[18px]" strokeWidth={2.2} />
          </button>
        </div>
      </form>
    </div>
    </SidebarProvider>
  );
}

function CardView({ card, company, onChange }: { card: ChatCard; company: ActiveCompany; onChange: (card: ChatCard) => void }) {
  if (card.kind === "invoice") return <InvoiceCardView card={card} company={company} onChange={onChange} />;
  if (card.kind === "link") return <LinkCardView card={card} onChange={onChange} />;
  return <ReminderCardView card={card} />;
}

const CARD = "mt-3 rounded-[18px] bg-(--m-surface) p-4 shadow-(--m-shadow)";
const PRIMARY = "flex h-10 items-center justify-center rounded-full bg-(--m-primary) px-5 text-[14.5px] font-medium text-(--m-on-primary) active:opacity-80";
const SECONDARY = "flex h-10 items-center justify-center rounded-full px-4 text-[14.5px] font-medium text-(--m-primary) active:bg-(--m-sunken)";

function Undo({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-[14px] font-medium text-(--m-muted) underline underline-offset-2" data-testid="card-undo">
      Deshacer
    </button>
  );
}

function InvoiceCardView({ card, company, onChange }: { card: InvoiceCard; company: ActiveCompany; onChange: (card: ChatCard) => void }) {
  const router = useRouter();
  const money = (cents: number) => formatMoney(cents, company.currency);

  function issue() {
    const number = nextInvoiceNumber(company.invoices.map((invoice) => invoice.number));
    const invoice: IssuedInvoice = { ...card.draft, id: newInvoiceId(), number };
    updateApp((state) => ({ invoices: [invoice, ...state.invoices] }));
    onChange({ ...card, number, status: "issued", invoiceId: invoice.id });
  }

  function undo() {
    updateApp((state) => ({ invoices: state.invoices.filter((invoice) => invoice.id !== card.invoiceId) }));
    onChange({ ...card, status: "undone", invoiceId: undefined });
  }

  return (
    <div className={CARD} data-testid="chat-invoice-card" data-status={card.status}>
      <div className="flex items-center gap-2 text-[13px] text-(--m-muted)">
        <FileText className="size-4" strokeWidth={1.8} /> Factura {card.number}
        {card.status === "issued" ? <span className="ml-auto flex items-center gap-1 font-medium text-(--m-positive)"><Check className="size-4" /> Emitida</span> : null}
        {card.status === "undone" ? <span className="ml-auto">Cancelada</span> : null}
      </div>
      <p className="mt-2 text-[16px] font-medium">{card.draft.customer}</p>
      <p className="text-[14px] text-(--m-muted)">{card.draft.lines[0]?.description}</p>
      <div className="mt-3 flex items-end justify-between">
        <span className="num display text-[26px] font-semibold leading-none" data-testid="chat-invoice-total">{money(invoiceCardTotal(card))}</span>
        <span className="text-[13px] text-(--m-muted)">Vence {formatShortDay(invoiceDueOn(card.draft))}</span>
      </div>
      {card.status === "draft" ? (
        <div className="mt-4 flex items-center gap-2">
          <button type="button" onClick={issue} className={PRIMARY} data-testid="chat-invoice-issue">Emitir factura</button>
          <button type="button" onClick={() => editDraftInForm(card.draft, router)} className={SECONDARY} data-testid="chat-invoice-edit">Editar</button>
        </div>
      ) : null}
      {card.status === "issued" && card.invoiceId ? (
        <div className="mt-4 flex items-center justify-between">
          <Link href={`/app/documentos/doc_${card.invoiceId}`} className="flex items-center gap-0.5 text-[15px] font-medium text-(--m-primary)" data-testid="chat-invoice-open">
            Ver factura <ChevronRight className="size-4" />
          </Link>
          <Undo onClick={undo} />
        </div>
      ) : null}
    </div>
  );
}

function LinkCardView({ card, onChange }: { card: LinkCard; onChange: (card: ChatCard) => void }) {
  function link(transactionId: string | null) {
    updateApp((state) => ({ captures: state.captures.map((capture) => (capture.id === card.captureId ? { ...capture, transactionId } : capture)) }));
  }
  return (
    <div className={CARD} data-testid="chat-link-card" data-status={card.status}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-(--m-sunken) text-(--m-muted)"><Link2 className="size-4" strokeWidth={1.8} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium">{card.title}</span>
          <span className="block text-[13.5px] text-(--m-muted)">{card.status === "linked" ? "Ligado a la compra del banco" : card.detail}</span>
        </span>
      </div>
      {card.status === "linked" ? (
        <div className="mt-3 flex items-center justify-between">
          <span className="flex items-center gap-1 text-[14px] font-medium text-(--m-positive)"><Check className="size-4" /> Listo</span>
          <Undo onClick={() => { link(null); onChange({ ...card, status: "undone" }); }} />
        </div>
      ) : (
        <button type="button" onClick={() => { link(card.transactionId); onChange({ ...card, status: "linked" }); }} className={cn(PRIMARY, "mt-3")} data-testid="chat-link">
          {card.status === "undone" ? "Ligar de nuevo" : "Ligar"}
        </button>
      )}
    </div>
  );
}

function ReminderCardView({ card }: { card: ReminderCard }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={CARD} data-testid="chat-reminder-card">
      <p className="text-[15px] font-medium">Recordatorio a {card.customer}</p>
      <p className="text-[13px] text-(--m-error)">{card.detail}</p>
      <p className="mt-2 rounded-xl bg-(--m-sunken) px-3 py-2.5 text-[14px] leading-relaxed text-(--m-text)"><span className="line-clamp-3">{card.text}</span></p>
      <button
        type="button"
        onClick={() => void navigator.clipboard?.writeText(card.text).then(() => setCopied(true), () => setCopied(false))}
        className={cn(SECONDARY, "-ml-4 mt-2 gap-1.5")}
        data-testid="chat-reminder-copy"
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copiado" : "Copiar recordatorio"}
      </button>
    </div>
  );
}
