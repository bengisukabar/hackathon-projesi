-- SQLite (better-sqlite3). Uygulama açılışında `CREATE TABLE IF NOT EXISTS` ile çalıştırılır.
-- JSON alanlar TEXT olarak saklanır (JSON.stringify / JSON.parse).
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,          -- bcrypt hash
  role          TEXT NOT NULL CHECK (role IN ('teacher','student')),
  display_name  TEXT NOT NULL,
  student_name  TEXT                    -- yalnızca öğrenci: submissions.student_name ile eşleşir
);
-- Bir öğrenci adı yalnızca bir kez kayıt olabilir (NULL'lar SQLite'ta farklı sayılır → hocalar etkilenmez).
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_student_name ON users(student_name);

CREATE TABLE IF NOT EXISTS assignments (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  description  TEXT NOT NULL,
  rubric       TEXT NOT NULL,          -- JSON: RubricItem[]
  hidden_tests TEXT NOT NULL,          -- test_hidden.py içeriği
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS submissions (
  id              TEXT PRIMARY KEY,
  assignment_id   TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_name    TEXT NOT NULL,
  source          TEXT NOT NULL CHECK (source IN ('repo','paste')),
  repo_url        TEXT,
  code            TEXT,                -- paste ise kod; repo ise ana dosya içeriği
  status          TEXT NOT NULL DEFAULT 'queued',  -- queued | grading | graded | failed
  test_result     TEXT,                -- JSON: TestResult
  grader_score    REAL,
  breakdown       TEXT,                -- JSON: CriterionScore[]  (kriter bazlı puan + kanıt)
  error_tags      TEXT NOT NULL DEFAULT '[]',  -- JSON: string[]
  grader_summary  TEXT,
  approval_status TEXT NOT NULL DEFAULT 'pending', -- pending | approved
  final_score     REAL,
  teacher_note    TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  approved_at     TEXT
);

CREATE TABLE IF NOT EXISTS agent_traces (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id TEXT REFERENCES submissions(id) ON DELETE CASCADE,  -- analyzer için NULL
  assignment_id TEXT NOT NULL,
  agent_name    TEXT NOT NULL,         -- grader | analyzer | coach
  kind          TEXT NOT NULL,         -- thought | tool_call | tool_result | final | error
  tool_name     TEXT,
  status        TEXT NOT NULL,         -- running | ok | error
  summary       TEXT NOT NULL,
  input         TEXT,                  -- JSON: tool argümanları
  output        TEXT,                  -- JSON: tool sonucu (kırpılmış)
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_traces_sub ON agent_traces(submission_id, id);
CREATE INDEX IF NOT EXISTS idx_traces_asg ON agent_traces(assignment_id, id);

CREATE TABLE IF NOT EXISTS class_analysis (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  data          TEXT NOT NULL,         -- JSON: ClassAnalysis (clusters, flags, nextLesson)
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
-- En güncel analiz: ORDER BY id DESC LIMIT 1. Eski kayıtlar silinmez (geçmiş).

CREATE TABLE IF NOT EXISTS coach_feedback (
  submission_id TEXT PRIMARY KEY REFERENCES submissions(id) ON DELETE CASCADE,
  data          TEXT NOT NULL,         -- JSON: CoachFeedback
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
