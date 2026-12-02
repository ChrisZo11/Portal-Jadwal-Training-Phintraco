/**
 * Validates that a string is a non-empty valid `https://` URL
 * (prevents `javascript:` / `data:` XSS payloads and bare `https://`).
 */
export function isValidHttpsUrl(url: string | null | undefined): boolean {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    return new URL(trimmed).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validates that a string is either empty/whitespace or a valid `https://` URL.
 */
export function isValidOptionalHttpsUrl(url: string | null | undefined): boolean {
  if (url == null) return true;
  const trimmed = url.trim();
  return trimmed === "" || isValidHttpsUrl(trimmed);
}
