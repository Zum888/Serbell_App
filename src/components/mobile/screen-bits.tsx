import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { MenuButton } from "@/components/mobile/sidebar";
import { cn } from "@/lib/utils";

export function ScreenTitle({ title, back, children }: { title: string; back?: string; children?: React.ReactNode }) {
  return (
    <div className="px-6 pb-4 pt-3">
      {back ? (
        <div className="-mx-3 mb-1 flex items-center justify-between">
          <Link href={back} className="flex h-11 w-fit items-center gap-0.5 pl-1 pr-3 text-[15px] text-(--m-text)" data-testid="screen-back">
            <ChevronLeft className="size-5" /> Atrás
          </Link>
          <MenuButton />
        </div>
      ) : <MenuButton className="-ml-3 mb-1" />}
      <div className="flex items-end justify-between gap-3">
        <h1 className="display text-[30px] font-semibold leading-tight">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h2 className="px-6 pb-2 pt-7 text-[13px] font-medium text-(--m-muted)">{children}</h2>;
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mx-5 rounded-[18px] bg-(--m-surface)", className)}>{children}</div>;
}

export function RowLink({
  href,
  icon,
  title,
  detail,
  value,
  tone,
  testId,
}: {
  href: string;
  icon?: React.ReactNode;
  title: string;
  detail?: string;
  value?: string;
  tone?: "error" | "warning" | "positive";
  testId?: string;
}) {
  return (
    <Link href={href} className="flex min-h-[60px] items-center gap-3.5 px-4 py-3 active:bg-(--m-sunken)" data-testid={testId}>
      {icon ? <span className="shrink-0 text-(--m-muted)">{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px]">{title}</span>
        {detail ? (
          <span className={cn("num block text-[13px]", tone === "error" ? "text-(--m-error)" : tone === "warning" ? "text-(--m-warning)" : tone === "positive" ? "text-(--m-positive)" : "text-(--m-muted)")}>
            {detail}
          </span>
        ) : null}
      </span>
      {value ? <span className="num text-[15px] font-medium">{value}</span> : null}
      <ChevronRight className="size-[18px] shrink-0 text-[#b8bec3]" />
    </Link>
  );
}

export function SoonRow({ title, phase }: { title: string; phase: string }) {
  return (
    <div className="flex h-12 items-center justify-between px-4 text-[15px] text-(--m-muted)" aria-disabled="true">
      {title}
      <span className="text-[13px] text-[#a3aab0]">{phase}</span>
    </div>
  );
}

export function Pill({ children, tone }: { children: React.ReactNode; tone?: "error" | "warning" | "positive" | "neutral" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[13px] font-medium",
        tone === "error" && "text-(--m-error)",
        tone === "warning" && "text-(--m-warning)",
        tone === "positive" && "text-(--m-positive)",
        (!tone || tone === "neutral") && "text-(--m-muted)",
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {children}
    </span>
  );
}

/** Quiet text tabs with an underline, used for filters and periods instead of pill buttons. */
export function FilterTabs<T extends { id: string; label: string }>({
  items,
  value,
  onChange,
  label,
  testIdPrefix,
}: {
  items: readonly T[];
  value: T;
  onChange: (item: T) => void;
  label: string;
  testIdPrefix: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="scroll-area flex gap-6 overflow-x-auto border-b border-(--m-border) px-6">
      {items.map((item) => {
        const selected = item.id === value.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item)}
            data-testid={`${testIdPrefix}-${item.id}`}
            className={cn(
              "relative h-10 shrink-0 text-[15px] transition-colors",
              selected ? "font-medium text-(--m-text) after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:rounded-full after:bg-(--m-text)" : "text-(--m-muted)",
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
