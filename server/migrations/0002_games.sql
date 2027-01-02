-- The groups get the number of their last change. SQLite cannot add a column to a CHECK that
-- exists, so this builds the table again and copies every group.
CREATE TABLE new_groups (
  id INTEGER PRIMARY KEY,
  code_hash TEXT NOT NULL UNIQUE,
  -- The next four are empty (NULL) after the group was deleted: see 0001_groups.sql.
  maker_hash TEXT,
  recovery_hash TEXT,
  made_at INTEGER,
  -- Every change of a game gets the next number, starting with 1. Phones ask for what came after
  -- the last number that they know. A time would not do, because two changes can share one.
  last_change INTEGER,
  CHECK (
    (maker_hash IS NULL) = (recovery_hash IS NULL)
    AND (maker_hash IS NULL) = (made_at IS NULL)
    AND (maker_hash IS NULL) = (last_change IS NULL)
  )
) STRICT;

INSERT INTO new_groups (id, code_hash, maker_hash, recovery_hash, made_at, last_change)
SELECT id, code_hash, maker_hash, recovery_hash, made_at, iif(maker_hash IS NULL, NULL, 0)
FROM groups;

DROP TABLE groups;
ALTER TABLE new_groups RENAME TO groups;

-- One row for each game, or for the marker of a deleted one.
CREATE TABLE games (
  group_id INTEGER NOT NULL REFERENCES groups (id),
  game_id TEXT NOT NULL,
  -- The number of the last change of this game.
  change INTEGER NOT NULL,
  -- The rest is empty (NULL) in a marker.
  -- The phone that added the game.
  phone_hash TEXT,
  -- The phone raises it with every change, so that a late request cannot bring back an old state.
  revision INTEGER,
  -- The version of the format, as in the saved records of the app.
  version INTEGER,
  -- Both are JSON, which the server sends on without reading it. A game can have no note.
  game TEXT,
  note TEXT,
  -- The same ID can be in two groups, but only once in each.
  PRIMARY KEY (group_id, game_id),
  -- Two changes never share a number. This also makes "what came after" fast to find.
  UNIQUE (group_id, change),
  -- A row is a complete game or a marker, never something in between.
  CHECK (
    (game IS NULL) = (phone_hash IS NULL)
    AND (game IS NULL) = (revision IS NULL)
    AND (game IS NULL) = (version IS NULL)
    AND (game IS NOT NULL OR note IS NULL)
  )
) STRICT;
