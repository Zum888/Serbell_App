import type { BankAccount } from "@/lib/mobile/demo";
import { cn } from "@/lib/utils";

const LOGO: Record<BankAccount["institution"], { bg: string; fg: string; mark: string }> = {
  Chase: { bg: "#117aca", fg: "#ffffff", mark: "C" },
  "Bank of America": { bg: "#e8eef6", fg: "#c8102e", mark: "B" },
  Mercury: { bg: "#1c1c1e", fg: "#ffffff", mark: "M" },
};

export function BankLogo({ institution, size = 22, ring = false }: { institution: BankAccount["institution"]; size?: number; ring?: boolean }) {
  const logo = LOGO[institution];
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-full font-semibold", ring && "ring-2 ring-(--m-surface)")}
      style={{ width: size, height: size, background: logo.bg, color: logo.fg, fontSize: size * 0.45, boxShadow: ring ? undefined : "inset 0 0 0 1px var(--m-border)" }}
      aria-hidden
    >
      {logo.mark}
    </span>
  );
}
