/**
 * A browser cannot forge Sec-Fetch-Site: same-origin and none are this lab, any
 * other value is another site. Without that header there is no trustworthy way
 * to compare origins (on the host, Host names the provider, not the public
 * address), so the request needs at least a real Origin; the host already drops
 * this lab's cookies from any request another site sends.
 */
export function requestIsSameOrigin(headers: Headers): boolean {
  const site = headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (site) return site === "same-origin" || site === "none";
  const origin = headers.get("origin")?.trim().toLowerCase();
  return Boolean(origin) && origin !== "null";
}
