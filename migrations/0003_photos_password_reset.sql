PRAGMA foreign_keys = ON;

-- 사진 첨부: R2 바인딩(PHOTOS)이 있으면 r2_key에, 없으면 D1 data에 저장합니다.
CREATE TABLE IF NOT EXISTS post_images (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id TEXT REFERENCES posts(id) ON DELETE CASCADE,
  storage TEXT NOT NULL DEFAULT 'd1',
  r2_key TEXT,
  content_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  data BLOB,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_post_images_user ON post_images(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_post_images_post ON post_images(post_id);

-- posts.image_id 컬럼은 배포 환경에 따라 이미 있을 수 있어
-- functions/_lib/schema.js의 ensureSchema가 없을 때만 추가합니다.

CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id, expires_at);

CREATE TABLE IF NOT EXISTS auth_rate_limits (
  key_hash TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0
);
