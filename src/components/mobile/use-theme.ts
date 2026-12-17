"use client";

import { useSyncExternalStore } from "react";
import { asThemePref, THEME_KEY, type ThemePref } from "@/lib/mobile/theme";

const listeners = new Set<() => void>();

function read(): ThemePref {
  try {
    return asThemePref(window.localStorage.getItem(THEME_KEY));
  } catch {
    return "system";
  }
}

export function setThemePref(pref: ThemePref) {
  try {
    if (pref === "system") window.localStorage.removeItem(THEME_KEY);
    else window.localStorage.setItem(THEME_KEY, pref);
  } catch {
    // Without storage the choice lasts for this visit only.
  }
  for (const root of document.querySelectorAll<HTMLElement>(".serbell-app")) {
    if (pref === "system") delete root.dataset.theme;
    else root.dataset.theme = pref;
  }
  for (const listener of listeners) listener();
}

export function useThemePref(): ThemePref {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => "system",
  );
}
