"use client";

import { useSyncExternalStore } from "react";
import type { Category, TxEdits } from "@/lib/mobile/categories";
import type { Project } from "@/lib/mobile/demo";
import type { Conversation } from "@/lib/mobile/conversations";
import type { Basics, Business, CompanyProfile } from "@/lib/mobile/onboarding";
import type { IssuedInvoice } from "@/lib/mobile/invoicing";
import type { Reading } from "@/lib/mobile/sample-receipts";

export type CaptureStatus = "pendiente" | "ilegible";

export type Capture = {
  id: string;
  fileName: string;
  kind: "foto" | "pdf";
  savedAt: string;
  status: CaptureStatus;
  preview: string | null;
  transactionId: string | null;
  sampleId?: string;
  /** What the owner confirmed or corrected after the reading; wins over the sample and the bank data. */
  reading?: Reading;
};

export type ManualExpense = {
  id: string;
  vendor: string;
  amountCents: number;
  day: string;
  category: string;
  paidWith: "empresa" | "personal";
  taxCents?: number;
};

export type AppState = {
  email: string | null;
  verified: boolean;
  basics: Basics | null;
  business: Business | null;
  company: CompanyProfile | null;
  connectedAccounts: string[];
  onboarded: boolean;
  captures: Capture[];
  expenses: ManualExpense[];
  invoices: IssuedInvoice[];
  chats: Conversation[];
  chatsSeeded: boolean;
  /** null until the owner edits the list; then it replaces the starting categories. */
  categories: Category[] | null;
  txEdits: TxEdits;
  /** null until the owner creates or edits a project; then it replaces the demo projects. */
  projects: Project[] | null;
};

const KEY = "serbell-app-v1";

export const EMPTY_STATE: AppState = {
  email: null,
  verified: false,
  basics: null,
  business: null,
  company: null,
  connectedAccounts: [],
  onboarded: false,
  captures: [],
  expenses: [],
  invoices: [],
  chats: [],
  chatsSeeded: false,
  categories: null,
  txEdits: {},
  projects: null,
};

let cached: AppState | null = null;
const listeners = new Set<() => void>();

function read(): AppState {
  if (cached) return cached;
  try {
    const raw = window.localStorage.getItem(KEY);
    cached = raw ? { ...EMPTY_STATE, ...(JSON.parse(raw) as Partial<AppState>) } : EMPTY_STATE;
  } catch {
    cached = EMPTY_STATE;
  }
  return cached;
}

export function updateApp(patch: Partial<AppState> | ((state: AppState) => Partial<AppState>)) {
  const current = read();
  const next = { ...current, ...(typeof patch === "function" ? patch(current) : patch) };
  cached = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full (large previews): keep the state in memory for this visit.
  }
  listeners.forEach((listener) => listener());
}

export function saveConversation(conversation: Omit<Conversation, "at">) {
  const saved = { ...conversation, at: Date.now() };
  updateApp((state) => ({ chats: [saved, ...state.chats.filter((chat) => chat.id !== conversation.id)] }));
}

export function resetApp() {
  cached = EMPTY_STATE;
  try {
    window.localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    cached = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, read, () => EMPTY_STATE);
}
