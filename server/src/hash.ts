/**
 * SHA-256 as hexadecimal text. A slow hash, as for passwords, is not needed: nobody can guess
 * 32 random bytes.
 */
export async function hash(key: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
