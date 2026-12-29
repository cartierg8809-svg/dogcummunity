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
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS moderation_actions (id TEXT PRIMARY KEY,target_type TEXT NOT NULL,target_id TEXT NOT NULL,action TEXT NOT NULL,expires_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`),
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
      await ensureColumn(env.DB, "reports", "status", "TEXT");
      await ensureColumn(env.DB, "reports", "processed_at", "TEXT");
      await ensureColumn(env.DB, "posts", "hidden_at", "TEXT");
      await ensureColumn(env.DB, "comments", "hidden_at", "TEXT");
      await ensureColumn(env.DB, "posts", "hidden_expires_at", "TEXT");
      await ensureColumn(env.DB, "comments", "hidden_expires_at", "TEXT");
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_reports_comment ON reports(comment_id)").run();
      // 신고 중복 방지 부분 유니크 인덱스. 기존 중복 행이 있으면 생성만 실패시키고
      // 앱 요청은 계속 진행합니다(중복 차단은 createReport의 NOT EXISTS가 맡음).
      for (const [name, column] of [["idx_reports_unique_post", "post_id"], ["idx_reports_unique_comment", "comment_id"]]) {
        try {
          await env.DB.prepare(
            `CREATE UNIQUE INDEX IF NOT EXISTS ${name} ON reports(reporter_id, ${column}) WHERE ${column} IS NOT NULL`
          ).run();
        } catch (error) {
          console.error(`[schema] 신고 중복 방지 인덱스 생성 실패: ${name}`, error);
        }
      }
      // 도배 제한 만료 정리용 인덱스. 실패해도 앱 요청은 계속합니다.
      try {
        await env.DB.prepare(
          "CREATE INDEX IF NOT EXISTS idx_content_rate_limits_window_start ON content_rate_limits(window_start)"
        ).run();
      } catch (error) {
        console.error("[schema] 도배 제한 만료 인덱스 생성 실패", error);
      }
      // 인증 시도 제한 만료 정리용 인덱스. 실패해도 앱 요청은 계속합니다.
      try {
        await env.DB.prepare(
          "CREATE INDEX IF NOT EXISTS idx_auth_rate_limits_window_start ON auth_rate_limits(window_start)"
        ).run();
      } catch (error) {
        console.error("[schema] 인증 시도 제한 만료 인덱스 생성 실패", error);
      }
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

// 신고 중복 확인·도배 제한·저장을 D1 batch 한 묶음으로 처리합니다.
// batch에는 prepared statement만 넘깁니다(.all()을 넣으면 즉시 실행돼 원자성이 깨짐).
// 이미 신고한 대상은 제한 횟수를 소모하지 않고, 유니크 인덱스가 없어도
// 두 번째 문장의 NOT EXISTS가 순차·동시 중복 저장을 막습니다.
export async function createReport(env, { userId, targetId, targetColumn, action, reason, limit = 5, windowSeconds = 3600 }) {
  if (!["post_id", "comment_id"].includes(targetColumn)) {
    throw new Error("Invalid report target");
  }
  const now = Math.floor(Date.now() / 1000);
  const resetBefore = now - windowSeconds;
  const results = await env.DB.batch([
    env.DB.prepare(`
      INSERT INTO content_rate_limits(user_id, action, window_start, count)
      SELECT ?, ?, ?, 1
      WHERE NOT EXISTS (
        SELECT 1 FROM reports WHERE reporter_id = ? AND ${targetColumn} = ?
      )
      ON CONFLICT(user_id, action) DO UPDATE SET
        window_start = CASE WHEN content_rate_limits.window_start <= ? THEN excluded.window_start ELSE content_rate_limits.window_start END,
        count = CASE WHEN content_rate_limits.window_start <= ? THEN 1 ELSE content_rate_limits.count + 1 END
      RETURNING count
    `).bind(userId, action, now, userId, targetId, resetBefore, resetBefore),
    env.DB.prepare(`
      INSERT INTO reports(id, reporter_id, ${targetColumn}, reason)
      SELECT ?, ?, ?, ?
      WHERE EXISTS (
        SELECT 1 FROM content_rate_limits WHERE user_id = ? AND action = ? AND count <= ?
      )
      AND NOT EXISTS (
        SELECT 1 FROM reports WHERE reporter_id = ? AND ${targetColumn} = ?
      )
      ON CONFLICT DO NOTHING
      RETURNING id
    `).bind(crypto.randomUUID(), userId, targetId, reason, userId, action, limit, userId, targetId)
  ]);
  if (results[1]?.results?.length) return { created: true };
  const duplicate = await env.DB.prepare(
    `SELECT id FROM reports WHERE reporter_id = ? AND ${targetColumn} = ? LIMIT 1`
  ).bind(userId, targetId).first();
  if (duplicate) return { already: true };
  return { limited: true };
}

// 임시조치(숨김)는 최대 30일입니다. 만료 시각이 지난 숨김은 다음 조회
// 요청에서 자동으로 복원하고, 복원 기록을 moderation_actions에 남깁니다.
// 만료 시각이 없는 기존 숨김 행은 숨긴 시각+30일로 채워 같은 규칙을 적용합니다.
// 정리가 실패해도 본 요청은 막지 않습니다.
export async function expireModeration(env) {
  try {
    for (const [table, type] of [["posts", "post"], ["comments", "comment"]]) {
      await env.DB.prepare(
        `UPDATE ${table} SET hidden_expires_at=datetime(hidden_at,'+30 days') WHERE hidden_at IS NOT NULL AND hidden_expires_at IS NULL`
      ).run();
      const restored = await env.DB.prepare(
        `UPDATE ${table} SET hidden_at=NULL, hidden_expires_at=NULL WHERE hidden_at IS NOT NULL AND hidden_expires_at<=datetime('now') RETURNING id`
      ).all();
      const rows = restored.results || [];
      if (rows.length) {
        const col = type === "post" ? "post_id" : "comment_id";
        const stmts = [];
        for (const row of rows) {
          stmts.push(env.DB.prepare(
            "INSERT INTO moderation_actions(id,target_type,target_id,action,expires_at) VALUES(?,?,?,'restore',NULL)"
          ).bind(crypto.randomUUID(), type, row.id));
          stmts.push(env.DB.prepare(
            `UPDATE reports SET status='restored',processed_at=CURRENT_TIMESTAMP WHERE ${col}=? AND status='temporary_action'`
          ).bind(row.id));
        }
        await env.DB.batch(stmts);
      }
    }
  } catch (error) {
    console.warn("[moderation] expired temporary hide cleanup failed", error instanceof Error ? error.name : "Unknown");
  }
}

// 이미지 행 삭제 + R2 객체 정리 (실패해도 DB 삭제는 진행)
export async function deleteImageRow(env, image) {
  if (!image) return;
  if (image.storage === "r2" && image.r2_key && env.PHOTOS) {
    try { await env.PHOTOS.delete(image.r2_key); } catch {}
  }
  await env.DB.prepare("DELETE FROM post_images WHERE id=?").bind(image.id).run();
}

// 도배 제한 IP 식별값은 기존 비밀키에서 용도 전용 파생키를 만들어 HMAC으로 변환합니다.
// 루트 키를 교체하면 인증·도배 제한 기록이 함께 초기화되는 것을 감수합니다.
// 비밀키가 없거나 짧으면 약한 해시로 되돌아가지 않고 IP 제한만 건너뜁니다.
let lastContentIpSecretWarningAt = 0;
function warnContentIpSecret() {
  const now = Date.now();
  if (now - lastContentIpSecretWarningAt < 60 * 60 * 1000) return;
  lastContentIpSecretWarningAt = now;
  console.warn("[content-rate-limit] IP restriction skipped: secret unavailable");
}
export async function createContentIpRateLimitKey(env, ip) {
  if (!ip) return null;
  const secret = env.AUTH_RATE_LIMIT_HMAC_SECRET;
  const encoder = new TextEncoder();
  if (typeof secret !== "string" || encoder.encode(secret).length < 32) {
    warnContentIpSecret();
    return null;
  }
  try {
    const rootKey = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const derivedBytes = await crypto.subtle.sign("HMAC", rootKey, encoder.encode("dogcommunity:content-ip-rate-limit:v1"));
    const derivedKey = await crypto.subtle.importKey("raw", derivedBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const digest = await crypto.subtle.sign("HMAC", derivedKey, encoder.encode(ip));
    const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    return "content-ip-v2:" + hex;
  } catch {
    warnContentIpSecret();
    return null;
  }
}

// 도배 제한 만료 기록을 요청 처리 과정에서 최대 100행씩 정리합니다.
// 임계값은 가장 긴 제한 창(신고 3600초)의 2배라 활성 제한을 조기 초기화하지 않습니다.
// 정리가 실패해도 본 요청은 막지 않습니다.
const CONTENT_RATE_LIMIT_MAX_WINDOW_SECONDS = 3600;
export async function cleanupExpiredContentRateLimits(env) {
  const cutoff = Math.floor(Date.now() / 1000) - CONTENT_RATE_LIMIT_MAX_WINDOW_SECONDS * 2;
  try {
    await env.DB.prepare(`
      DELETE FROM content_rate_limits
      WHERE (user_id, action) IN (
        SELECT user_id, action FROM content_rate_limits
        WHERE window_start <= ?
        ORDER BY window_start ASC
        LIMIT 100
      )
    `).bind(cutoff).run();
  } catch {
    console.warn("[content-rate-limit] expired record cleanup failed");
  }
}
