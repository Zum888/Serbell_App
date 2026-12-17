"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-web-theme"] });
  return () => observer.disconnect();
}

function current() {
  return document.documentElement.dataset.webTheme === "dark" ? "dark" : "light";
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, current, () => "light");
  const dark = theme === "dark";
  function toggle() {
    const next = dark ? "light" : "dark";
    const root = document.documentElement;
    root.classList.add("web-theme-switching");
    root.dataset.webTheme = next;
    try {
      localStorage.setItem("serbell-web-theme", next);
    } catch {}
    window.setTimeout(() => root.classList.remove("web-theme-switching"), 260);
  }
  return (
    <button
      type="button"
      data-testid="theme-toggle"
      onClick={toggle}
      aria-label={dark ? "Usar tema claro" : "Usar tema oscuro"}
      title={dark ? "Tema claro" : "Tema oscuro"}
      className="grid size-9 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}
