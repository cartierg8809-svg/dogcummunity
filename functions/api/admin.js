import { currentUser, isAdminUser, isCrossOrigin } from "../_lib/auth.js";
import { ensureSchema, deleteImageRow } from "../_lib/schema.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

export async function onRequest({ request, env }) {
  await ensureSchema(env);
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
    env.DB.prepare("SELECT COUNT(*) count FROM reports").first()
  ]);

  const where = q ? "WHERE u.display_name LIKE ? OR u.email LIKE ?" : "";
  const memberQuery = `SELECT u.id, u.display_name, u.email, u.created_at,
    p.age_group, p.gender, p.occupation, p.region,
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
  const postSql = `SELECT p.id, p.category, p.title, p.created_at,
    u.display_name AS author_name, u.email AS author_email,
    (SELECT COUNT(*) FROM comments c WHERE c.post_id=p.id) comment_count,
    (SELECT COUNT(*) FROM reactions r WHERE r.post_id=p.id) reaction_count,
    (SELECT COUNT(*) FROM reports rp WHERE rp.post_id=p.id) report_count
    FROM posts p JOIN users u ON u.id=p.user_id
    ${postWhere} ORDER BY p.created_at DESC LIMIT 100`;
  const postStmt = env.DB.prepare(postSql);
  const posts = postQ
    ? await postStmt.bind(`%${postQ}%`, `%${postQ}%`, `%${postQ}%`).all()
    : await postStmt.all();

  const recentReports = await env.DB.prepare(`SELECT r.id, r.reason, r.created_at, r.post_id, r.comment_id,
    p.title AS post_title, c.body AS comment_body,
    CASE WHEN r.comment_id IS NOT NULL THEN 'comment' ELSE 'post' END AS target_type,
    reporter.display_name AS reporter_name
    FROM reports r
    LEFT JOIN posts p ON p.id=r.post_id
    LEFT JOIN comments c ON c.id=r.comment_id
    JOIN users reporter ON reporter.id=r.reporter_id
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
    await env.DB.prepare("DELETE FROM reports WHERE id=?").bind(id).run();
    return json({ ok: true, action });
  }

  return json({ error: "지원하지 않는 관리자 작업입니다." }, 400);
}
