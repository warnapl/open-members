import "server-only";

/**
 * The browser-storage key for one account's appearance choice (appearance-switch spec, Q2):
 * the first 16 hex characters of SHA-256("appearance:" + userId). It keeps the raw user id
 * out of storage that someone else on a shared browser can read. It is no secret, and needs
 * to be none: the stored value is only a colour preference. Web Crypto runs in Node and in
 * the Worker build.
 */
export async function appearanceKey(userId: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`appearance:${userId}`),
  );
  return Array.from(new Uint8Array(digest).subarray(0, 8), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
