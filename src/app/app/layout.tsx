import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { NavTracker } from "@/components/mobile/back";
import { Isotipo } from "@/components/mobile/brand";
import { BrowserOnly } from "@/components/mobile/browser-only";
import { THEME_SCRIPT } from "@/lib/mobile/theme";
import "./mobile.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Serbell · App móvil",
  description: "Inteligencia financiera para tu empresa.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f6f4" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0b" },
  ],
  viewportFit: "cover",
};

function Loading() {
  return (
    <div className="grid h-full place-items-center bg-(--m-bg)" data-testid="app-loading">
      <Isotipo className="thinking h-6 w-auto" title="Cargando Serbell" />
    </div>
  );
}

export default function MobileLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`serbell-app ${inter.variable} min-h-dvh bg-(--m-bg) sm:bg-(--m-desk)`} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Link
        href="/"
        className="fixed left-6 top-6 hidden items-center gap-2 rounded-full bg-(--m-surface)/70 px-4 py-2 text-sm text-(--m-muted) backdrop-blur hover:text-(--m-text) sm:flex"
        data-testid="back-to-web"
      >
        <ArrowLeft className="size-4" /> Volver a la web
      </Link>
      <div className="sm:grid sm:h-dvh sm:place-items-center sm:py-6">
        <div className="ambient relative h-dvh w-full overflow-hidden bg-(--m-bg) sm:h-[min(844px,calc(100dvh-48px))] sm:w-[390px] sm:rounded-[54px] sm:shadow-[0_0_0_10px_#1c1c1e,0_0_0_11px_#3a3a3c,0_40px_80px_-20px_rgb(0_0_0/0.35)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-50 hidden h-[47px] items-center justify-between px-8 pt-1 text-[15px] font-semibold text-(--m-text) sm:flex" aria-hidden>
            <span className="num">9:41</span>
            <span className="absolute left-1/2 top-[11px] h-[30px] w-[118px] -translate-x-1/2 rounded-full bg-black" />
            <span className="flex items-center gap-1.5">
              <svg width="18" height="11" viewBox="0 0 18 11" fill="currentColor"><rect x="0" y="7" width="3" height="4" rx="1" /><rect x="5" y="5" width="3" height="6" rx="1" /><rect x="10" y="2.5" width="3" height="8.5" rx="1" /><rect x="15" y="0" width="3" height="11" rx="1" /></svg>
              <svg width="25" height="12" viewBox="0 0 25 12" fill="none"><rect x="0.5" y="0.5" width="21" height="11" rx="3.5" stroke="currentColor" opacity="0.4" /><rect x="2" y="2" width="18" height="8" rx="2" fill="currentColor" /><rect x="23" y="4" width="1.5" height="4" rx="0.75" fill="currentColor" opacity="0.4" /></svg>
            </span>
          </div>
          <div className="h-full sm:pt-[47px]">
            <Suspense fallback={<Loading />}>
              <NavTracker />
              <BrowserOnly>{children}</BrowserOnly>
            </Suspense>
          </div>
          <div id="m-overlay" className="pointer-events-none absolute inset-0 z-40 *:pointer-events-auto" />
        </div>
      </div>
    </div>
  );
}
