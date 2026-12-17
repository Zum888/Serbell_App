"use client";

import { ChevronLeft } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect } from "react";
import { cn } from "@/lib/utils";

/**
 * Screens visited inside the app since it loaded, newest last. The browser history can hold pages
 * outside the app (or nothing at all on a fresh load), so "Atrás" only uses router.back() when this
 * stack proves the previous entry is one of ours.
 */
const visited: string[] = [];
let replacing = false;

/** Call right before a router.replace or history.replaceState so it replaces the top entry. */
export function noteReplace() {
  replacing = true;
}

export function NavTracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    const key = search ? `${pathname}?${search}` : pathname;
    if (visited.at(-1) === key) return;
    if (replacing) {
      replacing = false;
      visited[visited.length ? visited.length - 1 : 0] = key;
    } else if (visited.at(-2) === key) {
      visited.pop();
    } else {
      visited.push(key);
    }
  }, [pathname, search]);
  return null;
}

export function useBack(fallback: string) {
  const router = useRouter();
  return useCallback(() => {
    if (visited.length > 1) router.back();
    else {
      noteReplace();
      router.replace(fallback);
    }
  }, [router, fallback]);
}

export function BackButton({ fallback, label = "Atrás", iconOnly = false, className }: { fallback: string; label?: string; iconOnly?: boolean; className?: string }) {
  const back = useBack(fallback);
  return (
    <button
      type="button"
      onClick={back}
      aria-label={iconOnly ? label : undefined}
      className={cn("glass press flex h-11 shrink-0 items-center rounded-full text-[15px] font-medium text-(--m-text)", iconOnly ? "w-11 justify-center" : "w-fit gap-0.5 pl-2 pr-4", className)}
      data-testid="screen-back"
    >
      <ChevronLeft className={iconOnly ? "size-[22px]" : "size-5"} /> {iconOnly ? null : label}
    </button>
  );
}
