import { ISOTIPO_PATH, ISOTIPO_VIEWBOX } from "@/components/mobile/isotipo-path";
import { cn } from "@/lib/utils";

export function Isotipo({ className, thinking = false, title }: { className?: string; thinking?: boolean; title?: string }) {
  return (
    <svg
      viewBox={ISOTIPO_VIEWBOX}
      className={cn("shrink-0 text-(--m-primary)", thinking && "thinking", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path fill="currentColor" fillRule="evenodd" d={ISOTIPO_PATH} />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <Isotipo className="h-[15px] w-auto" />
      <span className="display text-[18px] font-semibold text-(--m-text)">Serbell</span>
    </span>
  );
}
