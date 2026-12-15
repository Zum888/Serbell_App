import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { MenuButton } from "@/components/mobile/sidebar";
import { cn } from "@/lib/utils";

export function ScreenTitle({ title, back, children }: { title: string; back?: string; children?: React.ReactNode }) {
  return (
    <div className="px-6 pb-4 pt-3">
      {back ? (
        <Link href={back} className="-ml-3 mb-1 flex h-11 w-fit items-center gap-0.5 pr-3 text-[15px] text-(--m-primary)" data-testid="screen-back">
          <ChevronLeft className="size-5" /> Atrás
        </Link>
      ) : <MenuButton className="-ml-3 mb-1" />}
      <div className="flex items-end justify-between gap-3">
        <h1 className="display text-[30px] font-semibold leading-tight">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h2 className="px-6 pb-1 pt-6 text-[14px] font-medium text-(--m-muted)">{children}</h2>;
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mx-5 rounded-[22px] border border-(--m-border) bg-(--m-surface) shadow-(--m-shadow)", className)}>{children}</div>;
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
    <Link href={href} className="flex min-h-[64px] items-center gap-3.5 px-4 py-3" data-testid={testId}>
      {icon ? <span className="grid size-9 shrink-0 place-items-center rounded-full bg-(--m-sunken) text-(--m-primary)">{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-medium">{title}</span>
        {detail ? (
          <span className={cn("num block text-[13px]", tone === "error" ? "text-(--m-error)" : tone === "warning" ? "text-(--m-warning)" : tone === "positive" ? "text-(--m-positive)" : "text-(--m-muted)")}>
            {detail}
          </span>
        ) : null}
      </span>
      {value ? <span className="num text-[15px] font-semibold">{value}</span> : null}
      <ChevronRight className="size-5 shrink-0 text-[#a3aab0]" />
    </Link>
  );
}

export function SoonRow({ title, phase }: { title: string; phase: string }) {
  return (
    <div className="flex h-12 items-center justify-between px-4 text-[15px] text-(--m-muted)" aria-disabled="true">
      {title}
      <span className="rounded-full bg-(--m-sunken) px-2.5 py-1 text-[12px]">{phase}</span>
    </div>
  );
}

export function Pill({ children, tone }: { children: React.ReactNode; tone?: "error" | "warning" | "positive" | "neutral" }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-medium",
        tone === "error" && "bg-[#f6e6e2] text-(--m-error)",
        tone === "warning" && "bg-[#f5ece2] text-(--m-warning)",
        tone === "positive" && "bg-[#e3efe8] text-(--m-positive)",
        (!tone || tone === "neutral") && "bg-(--m-sunken) text-(--m-muted)",
      )}
    >
      {children}
    </span>
  );
}
