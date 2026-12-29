import { currentUser, isAdminUser, isCrossOrigin } from "../_lib/auth.js";
import { ensureSchema, deleteImageRow, expireModeration } from "../_lib/schema.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

export async function onRequest({ request, env }) {
  await ensureSchema(env);
  await expireModeration(env);
  if (request.method !== "GET" && request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (isCrossOrigin(request)) return json({ error: "허용되지 않은 요청 출처입니다." }, 403);

  const user = await currentUser(request, env);
  if (!user) return json({ error: "관리자 로그인이 필요합니다." }, 401);

  if (!isAdminUser(user, env)) {
    return json({ error: "관리자 권한이 없습니다. 관리자 계정으로 로그인해 주세요." }, 403);
  }

  if (request.method === "POST") return handleAction({ request, env });

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 60);
  const postQ = (url.searchParams.get("postQ") || "").trim().slice(0, 60);
  const page = Math.max(1, Math.min(1000, Number(url.searchParams.get("page") || 1)));
  const limit = 25;
  const offset = (page - 1) * limit;

  const [totals, ageGroups, genders, occupations, regions, petStats, reportCount] = await Promise.all([
    env.DB.prepare(`SELECT
      (SELECT COUNT(*) FROM users) AS members,
      (SELECT COUNT(*) FROM users WHERE created_at >= datetime('now','-7 days')) AS new_members_7d,
      (SELECT COUNT(*) FROM posts) AS posts,
      (SELECT COUNT(*) FROM comments) AS comments,
      (SELECT COUNT(*) FROM pets) AS pets
    `).first(),
    env.DB.prepare("SELECT COALESCE(age_group,'미입력') label, COUNT(*) count FROM member_profiles WHERE demographics_consent=1 GROUP BY age_group ORDER BY count DESC").all(),
    env.DB.prepare("SELECT COALESCE(gender,'미입력') label, COUNT(*) count FROM member_profiles WHERE demographics_consent=1 GROUP BY gender ORDER BY count DESC").all(),
    env.DB.prepare("SELECT COALESCE(occupation,'미입력') label, COUNT(*) count FROM member_profiles WHERE demographics_consent=1 GROUP BY occupation ORDER BY count DESC").all(),
    env.DB.prepare("SELECT COALESCE(region,'미입력') label, COUNT(*) count FROM member_profiles WHERE demographics_consent=1 GROUP BY region ORDER BY count DESC LIMIT 15").all(),
    env.DB.prepare("SELECT species, COUNT(*) count FROM pets GROUP BY species ORDER BY count DESC").all(),
    env.DB.prepare("SELECT COUNT(*) count FROM reports WHERE status IS NULL").first()
  ]);

  const where = q ? "WHERE u.display_name LIKE ? OR u.email LIKE ?" : "";
  const memberQuery = `SELECT u.id, u.display_name, u.email, u.created_at,
    CASE WHEN p.demographics_consent=1 THEN p.age_group END age_group, CASE WHEN p.demographics_consent=1 THEN p.gender END gender, CASE WHEN p.demographics_consent=1 THEN p.occupation END occupation, CASE WHEN p.demographics_consent=1 THEN p.region END region,
    (SELECT COUNT(*) FROM pets x WHERE x.user_id=u.id) pet_count,
    (SELECT COUNT(*) FROM posts x WHERE x.user_id=u.id) post_count,
    (SELECT COUNT(*) FROM comments x WHERE x.user_id=u.id) comment_count
    FROM users u LEFT JOIN member_profiles p ON p.user_id=u.id
    ${where} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`;
  const memberStmt = env.DB.prepare(memberQuery);
  const members = q
    ? await memberStmt.bind(`%${q}%`, `%${q}%`, limit, offset).all()
    : await memberStmt.bind(limit, offset).all();

  const memberTotal = q
    ? await env.DB.prepare("SELECT COUNT(*) count FROM users WHERE display_name LIKE ? OR email LIKE ?").bind(`%${q}%`, `%${q}%`).first()
    : { count: totals.members };

  const postWhere = postQ ? "WHERE p.title LIKE ? OR p.body LIKE ? OR u.display_name LIKE ?" : "";
  const postSql = `SELECT p.id, p.category, p.title, p.created_at, p.hidden_at,
    u.display_name AS author_name, u.email AS author_email,
    (SELECT COUNT(*) FROM comments c WHERE c.post_id=p.id) comment_count,
    (SELECT COUNT(*) FROM reactions r WHERE r.post_id=p.id) reaction_count,
    (SELECT COUNT(*) FROM reports rp WHERE rp.post_id=p.id AND rp.status IS NULL) report_count
    FROM posts p JOIN users u ON u.id=p.user_id
    ${postWhere} ORDER BY p.created_at DESC LIMIT 100`;
  const postStmt = env.DB.prepare(postSql);
  const posts = postQ
    ? await postStmt.bind(`%${postQ}%`, `%${postQ}%`, `%${postQ}%`).all()
    : await postStmt.all();

  const recentReports = await env.DB.prepare(`SELECT r.id, r.reason, r.created_at, r.post_id, r.comment_id,
    p.title AS post_title, p.hidden_at AS post_hidden_at, c.body AS comment_body, c.hidden_at AS comment_hidden_at,
    CASE WHEN r.comment_id IS NOT NULL THEN 'comment' ELSE 'post' END AS target_type,
    reporter.display_name AS reporter_name
    FROM reports r
    LEFT JOIN posts p ON p.id=r.post_id
    LEFT JOIN comments c ON c.id=r.comment_id
    JOIN users reporter ON reporter.id=r.reporter_id
    WHERE r.status IS NULL
    ORDER BY r.created_at DESC LIMIT 50`).all();

  return json({
    admin: { email: user.email, display_name: user.display_name },
    stats: { ...totals, reports: reportCount?.count || 0 },
    demographics: {
      ageGroups: ageGroups.results || [],
      genders: genders.results || [],
      occupations: occupations.results || [],
      regions: regions.results || [],
      pets: petStats.results || []
    },
    members: members.results || [],
    memberTotal: memberTotal.count || 0,
    page,
    pageSize: limit,
    posts: posts.results || [],
    reports: recentReports.results || []
  });
}

async function handleAction({ request, env }) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "올바른 요청이 아닙니다." }, 400); }
  const action = String(body.action || "");
  const id = String(body.id || "").trim();
  if (!id || id.length > 100) return json({ error: "대상 ID가 필요합니다." }, 400);

  if (action === "delete_post") {
    const post = await env.DB.prepare("SELECT id,image_id FROM posts WHERE id=?").bind(id).first();
    if (!post) return json({ error: "게시글을 찾을 수 없습니다." }, 404);
    if (post.image_id) {
      const img = await env.DB.prepare("SELECT id,storage,r2_key FROM post_images WHERE id=?").bind(post.image_id).first();
      if (img) await deleteImageRow(env, img);
    }
    await env.DB.batch([
      env.DB.prepare("DELETE FROM reports WHERE comment_id IN (SELECT id FROM comments WHERE post_id=?)").bind(id),
      env.DB.prepare("DELETE FROM reports WHERE post_id=?").bind(id),
      env.DB.prepare("DELETE FROM reactions WHERE post_id=?").bind(id),
      env.DB.prepare("DELETE FROM comments WHERE post_id=?").bind(id),
      env.DB.prepare("DELETE FROM posts WHERE id=?").bind(id)
    ]);
    return json({ ok: true, action });
  }

  if (action === "delete_comment") {
    const comment = await env.DB.prepare("SELECT id FROM comments WHERE id=?").bind(id).first();
    if (!comment) return json({ error: "댓글을 찾을 수 없습니다." }, 404);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM reports WHERE comment_id=?").bind(id),
      env.DB.prepare("DELETE FROM comments WHERE id=?").bind(id)
    ]);
    return json({ ok: true, action });
  }

  if (action === "dismiss_report") {
    const upd = await env.DB.prepare(
      "UPDATE reports SET status='dismissed', processed_at=CURRENT_TIMESTAMP WHERE id=? AND status IS NULL"
    ).bind(id).run();
    if (upd.meta?.changes) return json({ ok: true, action });
    const existing = await env.DB.prepare("SELECT status FROM reports WHERE id=?").bind(id).first();
    if (!existing) return json({ error: "신고를 찾을 수 없습니다." }, 404);
    return json({ error: "이미 처리된 신고입니다." }, 409);
  }

  if (["hide_post","unhide_post","hide_comment","unhide_comment"].includes(action)) {
    const isPost = action.endsWith("_post");
    const hide = action.startsWith("hide_");
    const table = isPost ? "posts" : "comments";
    const label = isPost ? "게시글" : "댓글";
    const upd = await env.DB.prepare(
      hide
        ? `UPDATE ${table} SET hidden_at=CURRENT_TIMESTAMP, hidden_expires_at=datetime('now','+30 days') WHERE id=? AND hidden_at IS NULL`
        : `UPDATE ${table} SET hidden_at=NULL, hidden_expires_at=NULL WHERE id=? AND hidden_at IS NOT NULL`
    ).bind(id).run();
    if (upd.meta?.changes) {
      const expires = hide ? new Date(Date.now()+30*864e5).toISOString() : null;
      const col = isPost ? "post_id" : "comment_id";
      await env.DB.batch([
        env.DB.prepare("INSERT INTO moderation_actions(id,target_type,target_id,action,expires_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),isPost?"post":"comment",id,hide?"temporary_hide":"restore",expires),
        hide
          ? env.DB.prepare(`UPDATE reports SET status='temporary_action',processed_at=CURRENT_TIMESTAMP WHERE ${col}=? AND status IS NULL`).bind(id)
          : env.DB.prepare(`UPDATE reports SET status='restored',processed_at=CURRENT_TIMESTAMP WHERE ${col}=? AND status='temporary_action'`).bind(id)
      ]);
      return json({ ok: true, action, expires_at: expires });
    }
    const existing = await env.DB.prepare(`SELECT hidden_at FROM ${table} WHERE id=?`).bind(id).first();
    if (!existing) return json({ error: `${label}을 찾을 수 없습니다.` }, 404);
    return json({ error: hide ? `이미 숨김 처리된 ${label}입니다.` : `숨김 상태가 아닌 ${label}입니다.` }, 409);
  }

  return json({ error: "지원하지 않는 관리자 작업입니다." }, 400);
}
