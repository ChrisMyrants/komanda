-- One row for each group. The keys themselves are never stored, only their SHA-256 hashes.
CREATE TABLE groups (
  -- A short number, for the games that will belong to the group.
  id INTEGER PRIMARY KEY,
  -- UNIQUE lets the database refuse a second group with the same code, even if two
  -- requests arrive at the same moment.
  code_hash TEXT NOT NULL UNIQUE,
  -- The next three are empty (NULL) after the group was deleted. The row itself stays, so
  -- that a late request cannot make the group again.
  maker_hash TEXT,
  recovery_hash TEXT,
  -- Milliseconds since 1970, as in the app.
  made_at INTEGER,
  -- A group is complete or deleted, never something in between.
  CHECK (
    (maker_hash IS NULL) = (recovery_hash IS NULL)
    AND (maker_hash IS NULL) = (made_at IS NULL)
  )
) STRICT;
