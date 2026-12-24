// 배포(GitHub→Pages)와 D1 마이그레이션 적용 시점이 어긋나도
// 핵심 흐름이 깨지지 않도록, 필요한 테이블·컬럼을 없을 때만 만듭니다.
let ready = null;

export function ensureSchema(env) {
  if (!ready) {
    ready = (async () => {
      await env.DB.batch([
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS post_images (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          post_id TEXT,
          storage TEXT NOT NULL DEFAULT 'd1',
          r2_key TEXT,
          content_type TEXT NOT NULL,
          size INTEGER NOT NULL,
          data BLOB,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`),
        env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_post_images_user ON post_images(user_id, created_at)"),
        env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_post_images_post ON post_images(post_id)"),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS password_resets (
          token_hash TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          expires_at INTEGER NOT NULL,
          used_at INTEGER,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS recovery_codes (
          user_id TEXT PRIMARY KEY,
          code_hash TEXT NOT NULL,
          created_at INTEGER NOT NULL
        )`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS auth_rate_limits (
          key_hash TEXT PRIMARY KEY,
          window_start INTEGER NOT NULL,
          count INTEGER NOT NULL DEFAULT 0
        )`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS content_rate_limits (
          user_id TEXT NOT NULL,
          action TEXT NOT NULL,
          window_start INTEGER NOT NULL,
          count INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY(user_id, action)
        )`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS content_rate_limits (
          user_id TEXT NOT NULL,
          action TEXT NOT NULL,
          window_start INTEGER NOT NULL,
          count INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY(user_id, action)
        )`),
      ]);
      const reportCols = await env.DB.prepare("PRAGMA table_info(reports)").all();
      const reportNames = (reportCols.results || []).map((c) => c.name);
      if (!reportNames.includes("comment_id")) {
        await env.DB.prepare("ALTER TABLE reports ADD COLUMN comment_id TEXT").run();
      }
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_reports_comment ON reports(comment_id)").run();
      const cols = await env.DB.prepare("PRAGMA table_info(posts)").all();
      const names = (cols.results || []).map((c) => c.name);
      if (!names.includes("image_id")) {
        await env.DB.prepare("ALTER TABLE posts ADD COLUMN image_id TEXT").run();
      }
      // 회원가입 화면에서 선택한 반려동물 나이대를 보관합니다.
      const petCols = await env.DB.prepare("PRAGMA table_info(pets)").all();
      const petNames = (petCols.results || []).map((c) => c.name);
      if (!petNames.includes("age_group")) {
        await env.DB.prepare("ALTER TABLE pets ADD COLUMN age_group TEXT").run();
      }
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

// 사용자별 콘텐츠 작성 제한을 D1 UPSERT 한 번으로 원자적으로 집계합니다.
// 동시에 여러 요청이 들어와도 제한 횟수를 우회하지 못하도록 SELECT 후 UPDATE 방식은 쓰지 않습니다.
export async function consumeContentRateLimit(env, userId, action, limit, windowSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const resetBefore = now - windowSeconds;
  const row = await env.DB.prepare(`
    INSERT INTO content_rate_limits(user_id, action, window_start, count)
    VALUES(?,?,?,1)
    ON CONFLICT(user_id, action) DO UPDATE SET
      window_start = CASE WHEN content_rate_limits.window_start <= ? THEN excluded.window_start ELSE content_rate_limits.window_start END,
      count = CASE WHEN content_rate_limits.window_start <= ? THEN 1 ELSE content_rate_limits.count + 1 END
    RETURNING count, window_start
  `).bind(userId, action, now, resetBefore, resetBefore).first();
  const retryAfterSeconds = Math.max(1, Number(row.window_start) + windowSeconds - now);
  return { allowed: Number(row.count) <= limit, count: Number(row.count), retryAfterSeconds };
}

// 이미지 행 삭제 + R2 객체 정리 (실패해도 DB 삭제는 진행)
export async function deleteImageRow(env, image) {
  if (!image) return;
  if (image.storage === "r2" && image.r2_key && env.PHOTOS) {
    try { await env.PHOTOS.delete(image.r2_key); } catch {}
  }
  await env.DB.prepare("DELETE FROM post_images WHERE id=?").bind(image.id).run();
}
