import { hash } from "./hash";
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
        `INSERT INTO groups (code_hash, maker_hash, recovery_hash, made_at, last_change)
         VALUES (?, ?, ?, ?, 0)
         ON CONFLICT (code_hash) DO NOTHING`,
      )
      .bind(codeHash, makerHash, recoveryHash, Date.now()),
  );
  if (group?.maker_hash === null) throw new Refusal(410, "group-deleted");
  if (group?.maker_hash !== makerHash || group.recovery_hash !== recoveryHash) {
    throw new Refusal(409, "code-in-use");
  }
}

/**
 * Empties the group and deletes its games, if this phone is its maker. Only the hash of its code
 * stays.
 */
export async function deleteGroup(
  db: D1Database,
  groupCode: string,
  phoneKey: string,
): Promise<void> {
  const codeHash = await hash(groupCode);
  const makerHash = await hash(phoneKey);
  const { changed, group } = await changeGroup(
    db,
    codeHash,
    // The games go first, because the second statement removes the proof of who the maker is.
    db
      .prepare(
        `DELETE FROM games
         WHERE group_id = (SELECT id FROM groups WHERE code_hash = ? AND maker_hash = ?)`,
      )
      .bind(codeHash, makerHash),
    db
      .prepare(
        `UPDATE groups
         SET maker_hash = NULL, recovery_hash = NULL, made_at = NULL, last_change = NULL
         WHERE code_hash = ? AND maker_hash = ?`,
      )
      .bind(codeHash, makerHash),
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
 * Runs the changes, and then reads the group to explain the result. The condition is part of
 * the change itself. Reading first and changing later would leave a gap, in which another
 * request could change the group. A batch is one transaction, so nothing comes in between.
 * `changed` is about the last change.
 */
async function changeGroup(
  db: D1Database,
  codeHash: string,
  ...changes: D1PreparedStatement[]
): Promise<{ changed: boolean; group: GroupRow | undefined }> {
  const results = await db.batch<GroupRow>([
    ...changes,
    db
      .prepare(
        "SELECT maker_hash, recovery_hash FROM groups WHERE code_hash = ?",
      )
      .bind(codeHash),
  ]);
  return {
    changed: results[changes.length - 1].meta.changes > 0,
    group: results[changes.length].results[0],
  };
}

function whyNot(group: GroupRow | undefined): Refusal {
  return whyNoGroup(group) ?? new Refusal(403, "not-allowed");
}

/** The refusal if there is no such group, or not any more. Nothing if the group exists. */
export function whyNoGroup(
  group: Pick<GroupRow, "maker_hash"> | undefined,
): Refusal | undefined {
  if (!group) return new Refusal(401, "unknown-group");
  if (group.maker_hash === null) return new Refusal(410, "group-deleted");
  return undefined;
}
