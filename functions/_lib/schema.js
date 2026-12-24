// 배포(GitHub→Pages)와 D1 마이그레이션 적용 시점이 어긋나도
// 핵심 흐름이 깨지지 않도록, 필요한 테이블·컬럼을 없을 때만 만듭니다.
let ready = null;

async function ensureColumn(db, table, column, type) {
  const readColumns = async () => {
    const result = await db.prepare(`PRAGMA table_info(${table})`).all();
    return (result.results || []).map((item) => item.name);
  };
  if ((await readColumns()).includes(column)) return;
  try {
    await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`).run();
  } catch (error) {
    // 여러 Worker 인스턴스가 동시에 첫 요청을 받아도 다른 인스턴스가
    // 먼저 컬럼을 만든 경우에만 안전하게 통과시킵니다.
    if (!(await readColumns()).includes(column)) throw error;
  }
}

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
        )`)
      ]);
      await ensureColumn(env.DB, "reports", "comment_id", "TEXT");
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_reports_comment ON reports(comment_id)").run();
      await ensureColumn(env.DB, "posts", "image_id", "TEXT");
      // 회원가입 화면에서 선택한 반려동물 나이대를 보관합니다.
      await ensureColumn(env.DB, "pets", "age_group", "TEXT");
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
