const OPEN_CAPTURE = "serbell:open-capture";

/** Opens the "+" capture sheet from any screen inside the tabs. */
export function openCapture() {
  window.dispatchEvent(new Event(OPEN_CAPTURE));
}

export function onOpenCapture(listener: () => void) {
  window.addEventListener(OPEN_CAPTURE, listener);
  return () => window.removeEventListener(OPEN_CAPTURE, listener);
}
