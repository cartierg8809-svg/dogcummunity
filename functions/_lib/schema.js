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
        )`)
      ]);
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

// 이미지 행 삭제 + R2 객체 정리 (실패해도 DB 삭제는 진행)
export async function deleteImageRow(env, image) {
  if (!image) return;
  if (image.storage === "r2" && image.r2_key && env.PHOTOS) {
    try { await env.PHOTOS.delete(image.r2_key); } catch {}
  }
  await env.DB.prepare("DELETE FROM post_images WHERE id=?").bind(image.id).run();
}
