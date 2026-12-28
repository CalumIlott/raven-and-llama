CREATE TABLE IF NOT EXISTS recipe_favourites (
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  PRIMARY KEY (account_id, recipe_id)
);
CREATE INDEX IF NOT EXISTS recipe_favourites_recipe_idx ON recipe_favourites(recipe_id);
