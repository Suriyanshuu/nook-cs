PRAGMA foreign_keys = ON;

CREATE TABLE user (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  is_adult INTEGER NOT NULL CHECK (is_adult = 1),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE usersession (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  last_seen TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX usersession_user_id ON usersession(user_id);

CREATE TABLE userdata (
  user_id INTEGER PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
  settings TEXT NOT NULL DEFAULT '{}',
  progress TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE resettoken (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE INDEX resettoken_user_id ON resettoken(user_id);

CREATE TABLE report (
  id INTEGER PRIMARY KEY,
  lesson_id TEXT NOT NULL,
  part INTEGER NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE contactmessage (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE eventcount (
  day TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  part INTEGER NOT NULL,
  kind TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, lesson_id, part, kind)
);

CREATE TABLE settingcount (
  day TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, key, value)
);

CREATE TABLE surveyresponse (
  id INTEGER PRIMARY KEY,
  module_id TEXT NOT NULL,
  clear INTEGER,
  next_step INTEGER,
  hardest TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE authattempt (
  key TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX authattempt_key_at ON authattempt(key, at);
