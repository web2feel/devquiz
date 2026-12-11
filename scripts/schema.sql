-- Neon Postgres schema for senior-dev-quiz. Idempotent: safe to run on every branch.

CREATE TABLE IF NOT EXISTS module_state (
  login        text        NOT NULL,
  module_id    integer     NOT NULL,
  submitted_at timestamptz,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (login, module_id)
);

CREATE TABLE IF NOT EXISTS answers (
  login       text        NOT NULL,
  question_id text        NOT NULL,
  module_id   integer     NOT NULL,
  answer      text        NOT NULL DEFAULT '',
  score       real,
  verdict     text,
  feedback    text,
  graded_by   text,
  graded_at   timestamptz,
  PRIMARY KEY (login, question_id)
);

CREATE INDEX IF NOT EXISTS answers_module_idx ON answers (login, module_id);

CREATE TABLE IF NOT EXISTS messages (
  id          bigserial   PRIMARY KEY,
  login       text        NOT NULL,
  question_id text        NOT NULL,
  module_id   integer     NOT NULL,
  role        text        NOT NULL CHECK (role IN ('user', 'assistant')),
  content     text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS messages_thread_idx ON messages (login, question_id, id);
CREATE INDEX IF NOT EXISTS messages_recent_idx ON messages (login, created_at);
