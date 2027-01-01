import { Refusal } from "./refusal";

/** What decides about a request. Both are null if the group was deleted. */
interface GroupRow {
  readonly maker_hash: string | null;
  readonly recovery_hash: string | null;
}

/** Makes the group. Repeating the same request changes nothing. */
export async function makeGroup(
  db: D1Database,
  groupCode: string,
  phoneKey: string,
  recoveryCode: string,
): Promise<void> {
  const codeHash = await hash(groupCode);
  const makerHash = await hash(phoneKey);
  const recoveryHash = await hash(recoveryCode);

  const { group } = await changeGroup(
    db,
    codeHash,
    db
      .prepare(
        `INSERT INTO groups (code_hash, maker_hash, recovery_hash, made_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT (code_hash) DO NOTHING`,
      )
      .bind(codeHash, makerHash, recoveryHash, Date.now()),
  );
  if (group?.maker_hash === null) throw new Refusal(410, "group-deleted");
  if (group?.maker_hash !== makerHash || group.recovery_hash !== recoveryHash) {
    throw new Refusal(409, "code-in-use");
  }
}

/** Empties the group, if this phone is its maker. Only the hash of its code stays. */
export async function deleteGroup(
  db: D1Database,
  groupCode: string,
  phoneKey: string,
): Promise<void> {
  const codeHash = await hash(groupCode);
  const { changed, group } = await changeGroup(
    db,
    codeHash,
    db
      .prepare(
        `UPDATE groups
         SET maker_hash = NULL, recovery_hash = NULL, made_at = NULL
         WHERE code_hash = ? AND maker_hash = ?`,
      )
      .bind(codeHash, await hash(phoneKey)),
  );
  if (!changed) throw whyNot(group);
}

/** Makes this phone the maker of the group, if the recovery code is right. */
export async function changeMaker(
  db: D1Database,
  groupCode: string,
  phoneKey: string,
  recoveryCode: string,
): Promise<void> {
  const codeHash = await hash(groupCode);
  const { changed, group } = await changeGroup(
    db,
    codeHash,
    db
      .prepare(
        `UPDATE groups
         SET maker_hash = ?
         WHERE code_hash = ? AND recovery_hash = ?`,
      )
      .bind(await hash(phoneKey), codeHash, await hash(recoveryCode)),
  );
  if (!changed) throw whyNot(group);
}

/**
 * Runs one change, and then reads the group to explain the result. The condition is part of
 * the change itself. Reading first and changing later would leave a gap, in which another
 * request could change the group. A batch is one transaction, so nothing comes in between.
 */
async function changeGroup(
  db: D1Database,
  codeHash: string,
  change: D1PreparedStatement,
): Promise<{ changed: boolean; group: GroupRow | undefined }> {
  const [result, found] = await db.batch<GroupRow>([
    change,
    db
      .prepare(
        "SELECT maker_hash, recovery_hash FROM groups WHERE code_hash = ?",
      )
      .bind(codeHash),
  ]);
  return { changed: result.meta.changes > 0, group: found.results[0] };
}

function whyNot(group: GroupRow | undefined): Refusal {
  if (!group) return new Refusal(401, "unknown-group");
  if (group.maker_hash === null) return new Refusal(410, "group-deleted");
  return new Refusal(403, "not-allowed");
}

/**
 * SHA-256 as hexadecimal text. A slow hash, as for passwords, is not needed: nobody can guess
 * 32 random bytes.
 */
async function hash(key: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
