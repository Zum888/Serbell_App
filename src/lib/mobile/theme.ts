export type ThemePref = "system" | "light" | "dark";

export const THEME_KEY = "serbell-theme";

export const THEME_OPTIONS: { id: ThemePref; label: string }[] = [
  { id: "light", label: "Claro" },
  { id: "dark", label: "Oscuro" },
  { id: "system", label: "Automático" },
];

export function asThemePref(value: string | null | undefined): ThemePref {
  return value === "light" || value === "dark" ? value : "system";
}

/** Runs before the app paints so a saved dark theme never flashes light. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.currentScript.parentElement.dataset.theme=t}catch(e){}`;
