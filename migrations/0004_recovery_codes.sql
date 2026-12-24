PRAGMA foreign_keys = ON;

-- 복구 코드: 가입 시 1회만 보여주고 서버에는 해시만 저장합니다.
-- 사용하거나 재발급하면 기존 코드는 교체되어 다시 쓸 수 없습니다.
CREATE TABLE IF NOT EXISTS recovery_codes (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
