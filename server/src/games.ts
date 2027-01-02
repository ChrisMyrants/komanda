import { whyNoGroup } from "./groups";
import { hash } from "./hash";
import { Refusal } from "./refusal";
import type { SentGame } from "./sentGame";

/** One answer with changes has at most this many, and at most this many bytes of UTF-8. */
const maxChanges = 20;
const maxAnswerBytes = 3_000_000;

/**
 * Room for everything in a change except the game and the note. The longest ID needs about 600
 * bytes as JSON, and the names of the fields and three numbers about 110.
 */
const otherBytes = 1000;

/** The state after a request. `phone_hash` is null for a marker, and if there is no game. */
interface StateRow {
  readonly maker_hash: string | null;
  readonly phone_hash: string | null;
}

interface ChangeRow {
  readonly game_id: string;
  readonly change: number;
  readonly revision: number | null;
  readonly version: number | null;
  readonly game: string | null;
  readonly note: string | null;
}

/**
 * Adds a game, or replaces an older revision from the same phone. An equal or older revision
 * changes nothing.
 */
export async function putGame(
  db: D1Database,
  groupCode: string,
  phoneKey: string,
  { id, revision, version, game, note }: SentGame,
): Promise<void> {
  const codeHash = await hash(groupCode);
  const phoneHash = await hash(phoneKey);
  // "excluded" is the row that could not be added, because the game is already there. In a
  // marker phone_hash is NULL, which is never equal to anything, so a marker stays.
  const state = await changeGame(
    db,
    codeHash,
    id,
    db
      .prepare(
        `INSERT INTO games
           (group_id, game_id, change, phone_hash, revision, version, game, note)
         SELECT id, ?2, last_change + 1, ?3, ?4, ?5, ?6, ?7
         FROM groups
         WHERE code_hash = ?1 AND maker_hash IS NOT NULL
         ON CONFLICT (group_id, game_id) DO UPDATE
         SET change = excluded.change, revision = excluded.revision,
           version = excluded.version, game = excluded.game, note = excluded.note
         WHERE games.phone_hash = excluded.phone_hash
           AND games.revision < excluded.revision`,
      )
      .bind(codeHash, id, phoneHash, revision, version, game, note),
  );
  if (state.phone_hash === null) throw new Refusal(410, "game-deleted");
  if (state.phone_hash !== phoneHash) throw new Refusal(403, "not-allowed");
}

/**
 * Turns a game into a marker, if this phone added it or is the maker of the group. An unknown
 * game gets a marker too, because it may still be on its way.
 */
export async function deleteGame(
  db: D1Database,
  groupCode: string,
  phoneKey: string,
  id: string,
): Promise<void> {
  const codeHash = await hash(groupCode);
  const state = await changeGame(
    db,
    codeHash,
    id,
    db
      .prepare(
        `INSERT INTO games (group_id, game_id, change)
         SELECT id, ?2, last_change + 1
         FROM groups
         WHERE code_hash = ?1 AND maker_hash IS NOT NULL
         ON CONFLICT (group_id, game_id) DO UPDATE
         SET change = excluded.change, phone_hash = NULL, revision = NULL,
           version = NULL, game = NULL, note = NULL
         WHERE games.game IS NOT NULL
           AND ?3 IN (
             games.phone_hash,
             (SELECT maker_hash FROM groups WHERE id = games.group_id)
           )`,
      )
      .bind(codeHash, id, await hash(phoneKey)),
  );
  // Whoever deleted it, now or earlier: it is gone, and that is what the phone wants.
  if (state.phone_hash !== null) throw new Refusal(403, "not-allowed");
}

/**
 * Runs one change of a game, and then reads the state, which explains the result. All conditions
 * are part of the change, and a batch is one transaction: see changeGroup in groups.ts.
 */
async function changeGame(
  db: D1Database,
  codeHash: string,
  gameId: string,
  change: D1PreparedStatement,
): Promise<StateRow> {
  const [, , found] = await db.batch<StateRow>([
    change,
    // The change took the next number. If it did nothing, no game has that number, and the
    // number is not used up.
    db
      .prepare(
        `UPDATE groups
         SET last_change = last_change + 1
         WHERE code_hash = ? AND EXISTS (
           SELECT 1 FROM games
           WHERE group_id = groups.id AND change = groups.last_change + 1
         )`,
      )
      .bind(codeHash),
    db
      .prepare(
        `SELECT groups.maker_hash, games.phone_hash
         FROM groups
         LEFT JOIN games ON games.group_id = groups.id AND games.game_id = ?
         WHERE groups.code_hash = ?`,
      )
      .bind(gameId, codeHash),
  ]);
  const state: StateRow | undefined = found.results[0];
  const problem = whyNoGroup(state);
  if (problem) throw problem;
  return state;
}

/** The games and markers that changed after a number, as JSON. The oldest change comes first. */
export async function getChanges(
  db: D1Database,
  groupCode: string,
  after: number,
): Promise<string> {
  const codeHash = await hash(groupCode);
  const [groups, changes] = (await db.batch([
    db
      .prepare("SELECT maker_hash, last_change FROM groups WHERE code_hash = ?")
      .bind(codeHash),
    // "OVER (ORDER BY change)" makes sum() a running total: each row gets the size of itself and
    // of all rows before it. octet_length counts bytes, where length would count characters: "ë"
    // is 2 bytes and most emoji are 4. The first change always fits, because a row of the
    // database has at most 2 MB. So there is always progress.
    db
      .prepare(
        `WITH
           next AS (
             SELECT group_id, change,
               ifnull(octet_length(game), 0) + ifnull(octet_length(note), 0) + ?3 AS bytes
             FROM games
             WHERE group_id = (SELECT id FROM groups WHERE code_hash = ?1) AND change > ?2
             ORDER BY change
             LIMIT ?4
           ),
           counted AS (
             SELECT group_id, change, sum(bytes) OVER (ORDER BY change) AS total FROM next
           )
         SELECT game_id, change, revision, version, game, note
         FROM counted JOIN games USING (group_id, change)
         WHERE total <= ?5
         ORDER BY change`,
      )
      .bind(codeHash, after, otherBytes, maxChanges, maxAnswerBytes),
  ])) as [
    D1Result<{ maker_hash: string | null; last_change: number }>,
    D1Result<ChangeRow>,
  ];
  const group: (typeof groups.results)[number] | undefined = groups.results[0];
  const problem = whyNoGroup(group);
  if (problem) throw problem;

  const rows = changes.results;
  const last = rows.at(-1)?.change ?? group.last_change;
  // The number of a change is never lost: a game keeps it until it gets a higher one.
  const more = last < group.last_change;
  return `{"changes":[${rows.map(writeChange).join(",")}],"last":${last},"more":${more}}`;
}

/** Puts the stored JSON into the answer as it is. Reading a long game would take too long. */
function writeChange(row: ChangeRow): string {
  const start = `{"id":${JSON.stringify(row.game_id)},"change":${row.change}`;
  if (row.game === null) return `${start},"deleted":true}`;
  const note = row.note === null ? "" : `,"note":${row.note}`;
  return `${start},"revision":${row.revision},"version":${row.version},"game":${row.game}${note}}`;
}
