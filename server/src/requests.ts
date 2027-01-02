import { Refusal } from "./refusal";

/** Most requests only carry keys, so 1 KB is plenty. */
export const maxKeysBytes = 1024;

/**
 * For a request with a game. One row of the database holds 2 MB, so a game that fits in a
 * request also fits in a row.
 */
export const maxGameBytes = 1_500_000;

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
  return checkKey(readFields(bytes).recoveryCode);
}

/** The fields of a body, which can still be anything. */
export function readFields(
  bytes: Uint8Array,
): Partial<Record<string, unknown>> {
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    // Without the original error, because its message quotes the body.
    throw new Refusal(400, "not-valid");
  }
  if (typeof body !== "object" || body === null) {
    throw new Refusal(400, "not-valid");
  }
  return body;
}

/** The number in `GET /games?after=…`. A phone that has nothing yet asks with 0. */
export function readAfter(params: URLSearchParams): number {
  const [text, ...rest] = params.getAll("after");
  const after = Number(text);
  // Number() also reads "", " 1" and "0x1", so the form is checked too.
  if (
    rest.length > 0 ||
    !/^\d+$/.test(text ?? "") ||
    !Number.isSafeInteger(after)
  ) {
    throw new Refusal(400, "not-valid");
  }
  return after;
}

/**
 * Counts while reading, because the header Content-Length can be missing. What is over the
 * limit is read too, but not kept. If the server stopped reading, the connection could break
 * before the phone gets the answer, and the phone would send the same again and again.
 */
export async function readBody(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array> {
  const body = new Uint8Array(maxBytes);
  let size = 0;
  for await (const chunk of request.body ?? []) {
    if (size + chunk.length <= maxBytes) body.set(chunk, size);
    size += chunk.length;
  }
  if (size > maxBytes) throw new Refusal(413, "too-large");
  return body.subarray(0, size);
}
