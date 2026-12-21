/**
 * Returns `raw` only when it is a path on this site; otherwise `fallback`.
 * Parsing against a throwaway origin catches tricks such as "/\evil.example"
 * or "/\t/evil.example", which browsers read as "//evil.example".
 */
export function safeRedirectPath(raw: unknown, fallback = "/account"): string {
  if (typeof raw !== "string") return fallback;
  const s = raw.trim();
  if (!s.startsWith("/") || s.startsWith("//") || /[\\\u0000-\u001f]/.test(s)) return fallback;
  let url: URL;
  try {
    url = new URL(s, "http://local.invalid");
  } catch {
    return fallback;
  }
  if (url.origin !== "http://local.invalid") return fallback;
  if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return fallback;
  return url.pathname + url.search + url.hash;
}
