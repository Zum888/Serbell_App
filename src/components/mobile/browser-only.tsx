"use client";

import { use } from "react";
import { browser } from "react-dom";

/** The app keeps its demo state in localStorage, so it renders only in the browser. */
export function BrowserOnly({ children }: { children: React.ReactNode }) {
  use(browser("Serbell móvil guarda la demostración en este navegador."));
  return <>{children}</>;
}
