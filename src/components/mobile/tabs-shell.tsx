"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Composer } from "@/components/mobile/composer";
import { SidebarProvider } from "@/components/mobile/sidebar";
import { TabBar } from "@/components/mobile/tab-bar";
import { useAppState } from "@/lib/mobile/store";

export function TabsShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { onboarded } = useAppState();
  useEffect(() => {
    if (!onboarded) router.replace("/app/bienvenida");
  }, [onboarded, router]);
  if (!onboarded) return null;
  return (
    <SidebarProvider>
      <div className="relative flex h-full flex-col">
        <main className="scroll-area min-h-0 flex-1 overflow-y-auto pb-[150px]">{children}</main>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 pt-6 *:pointer-events-auto">
          <div className="px-4 pb-2.5">
            <Composer />
          </div>
          <TabBar />
        </div>
      </div>
    </SidebarProvider>
  );
}
