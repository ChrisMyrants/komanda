import { Refusal } from "./refusal";

/** The requests so far only carry keys, so 1 KB is plenty. */
const maxBodyBytes = 1024;

/**
 * 32 bytes as base64url. The last character holds only 4 bits, so just 16 characters are
 * possible there.
 */
const keyForm = /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/;

function checkKey(value: unknown): string {
  if (typeof value !== "string" || !keyForm.test(value)) {
    throw new Refusal(400, "not-valid");
  }
  return value;
}

export function readGroupCode(request: Request): string {
  const [scheme, code, ...rest] = (
    request.headers.get("Authorization") ?? ""
  ).split(" ");
  if (scheme !== "Bearer" || rest.length > 0) {
    throw new Refusal(400, "not-valid");
  }
  return checkKey(code);
}

export function readPhoneKey(request: Request): string {
  return checkKey(request.headers.get("Komanda-Phone"));
}

export function readRecoveryCode(bytes: Uint8Array): string {
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    // Without the original error, because its message quotes the body.
    throw new Refusal(400, "not-valid");
  }
  if (typeof body !== "object" || body === null || !("recoveryCode" in body)) {
    throw new Refusal(400, "not-valid");
  }
  return checkKey(body.recoveryCode);
}

/**
 * Counts while reading, because the header Content-Length can be missing. What is over the
 * limit is read too, but not kept. If the server stopped reading, the connection could break
 * before the phone gets the answer, and the phone would send the same again and again.
 */
export async function readBody(request: Request): Promise<Uint8Array> {
  const body = new Uint8Array(maxBodyBytes);
  let size = 0;
  for await (const chunk of request.body ?? []) {
    if (size + chunk.length <= maxBodyBytes) body.set(chunk, size);
    size += chunk.length;
  }
  if (size > maxBodyBytes) throw new Refusal(413, "too-large");
  return body.subarray(0, size);
}
