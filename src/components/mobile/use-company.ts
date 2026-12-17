"use client";

import { useMemo } from "react";
import { applyTxEdits, DEFAULT_CATEGORIES, withBalanceGroups, type Category } from "@/lib/mobile/categories";
import { localToday } from "@/lib/mobile/dates";
import { buildDemo, DEMO_COMPANY_NAME, DEMO_OWNER, type DemoCompany } from "@/lib/mobile/demo";
import { toReceivable } from "@/lib/mobile/invoicing";
import { withProjectCosts } from "@/lib/mobile/projects";
import { useAppState, type AppState } from "@/lib/mobile/store";

export type ActiveCompany = DemoCompany & { ownerName: string; today: string; app: AppState; categories: Category[] };

/** Demo company as the signed-in owner sees it: only the bank accounts they connected. */
export function useCompany(): ActiveCompany {
  const state = useAppState();
  const today = localToday();
  const demo = useMemo(() => buildDemo(today), [today]);
  return useMemo(() => {
    const connected = new Set(state.connectedAccounts);
    const linked = new Set(state.captures.map((capture) => capture.transactionId).filter(Boolean));
    const categories = state.categories ? withBalanceGroups(state.categories) : DEFAULT_CATEGORIES;
    const withReceipts = demo.transactions.map((tx) => (linked.has(tx.id) ? { ...tx, hasReceipt: true } : tx));
    const transactions = applyTxEdits(withReceipts, state.txEdits, categories);
    return {
      ...demo,
      categories,
      transactions,
      projects: withProjectCosts(state.projects ?? demo.projects, transactions),
      invoices: [...state.invoices.map(toReceivable), ...demo.invoices],
      legalName: state.company?.legalName || DEMO_COMPANY_NAME,
      accounts: demo.accounts.filter((account) => connected.has(account.id)),
      ownerName: state.basics?.firstName || DEMO_OWNER,
      today,
      app: state,
    };
  }, [demo, state, today]);
}
