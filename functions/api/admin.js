import { currentUser } from "../_lib/auth.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

const allowed = (value, choices) => value && choices.includes(value) ? value : null;

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);

  const user = await currentUser(request, env);
  if (!user) return json({ error: "관리자 로그인이 필요합니다." }, 401);

  const adminEmail = String(env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (!adminEmail || user.email.toLowerCase() !== adminEmail) {
    return json({ error: "관리자 권한이 없습니다." }, 403);
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 60);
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
  const memberQuery = `SELECT u.id, u.display_name, u.created_at,
    p.age_group, p.gender, p.occupation, p.region,
    (SELECT COUNT(*) FROM pets x WHERE x.user_id=u.id) pet_count
    FROM users u LEFT JOIN member_profiles p ON p.user_id=u.id
    ${where} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`;
  const memberStmt = env.DB.prepare(memberQuery);
  const members = q
    ? await memberStmt.bind(`%${q}%`, `%${q}%`, limit, offset).all()
    : await memberStmt.bind(limit, offset).all();

  const memberTotal = q
    ? await env.DB.prepare("SELECT COUNT(*) count FROM users WHERE display_name LIKE ? OR email LIKE ?").bind(`%${q}%`, `%${q}%`).first()
    : { count: totals.members };

  const recentReports = await env.DB.prepare(`SELECT r.id, r.reason, r.created_at, p.title,
    reporter.display_name AS reporter_name
    FROM reports r
    LEFT JOIN posts p ON p.id=r.post_id
    JOIN users reporter ON reporter.id=r.reporter_id
    ORDER BY r.created_at DESC LIMIT 20`).all();

  return json({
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
    reports: recentReports.results || []
  });
}
