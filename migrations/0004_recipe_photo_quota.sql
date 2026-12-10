CREATE TABLE IF NOT EXISTS recipe_photo_quota (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  day TEXT NOT NULL,
  used INTEGER NOT NULL CHECK (used >= 0)
);
