import { hashPassword, verifyPassword, sha256, sessionCookie, currentUser, isAdminUser, adminEmails, isCrossOrigin, SESSION_SECONDS } from "../../_lib/auth.js";
import { ensureSchema } from "../../_lib/schema.js";

const json = (data, status=200, headers={}) => new Response(JSON.stringify(data), { status, headers: { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", ...headers } });
const id = () => crypto.randomUUID();
const oneOf = (value, choices) => choices.includes(String(value || "")) ? String(value) : null;
const ageGroups = ["10대","20대","30대","40대","50대","60대 이상"];
const genders = ["남성","여성","기타","응답하지 않음"];
const occupations = ["학생","직장인","자영업","프리랜서","전업·가사","은퇴","기타"];
const regions = ["서울","부산","대구","인천","광주","대전","울산","세종","경기","강원","충북","충남","전북","전남","경북","경남","제주","해외"];
const species = ["dog","cat","other"];
const petAgeGroups = ["1세 미만","1~3세","4~7세","8~10세","11세 이상","모름"];

const RESET_SECONDS = 60 * 30;
function randomToken() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return [...b].map(v => v.toString(16).padStart(2, "0")).join("");
}
// 복구 코드: 혼동되는 글자(0/O, 1/I/L)를 뺀 31자 알파벳 20자 = 약 99비트.
// 원문은 발급 응답으로 한 번만 나가고 서버에는 해시만 저장합니다.
const RECOVERY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function generateRecoveryCode() {
  // 31자 알파벳이라 248(=31*8) 이상 바이트는 버려 편향을 없앱니다.
  let raw = "";
  while (raw.length < 20) {
    for (const v of crypto.getRandomValues(new Uint8Array(32))) {
      if (v < 248 && raw.length < 20) raw += RECOVERY_ALPHABET[v % 31];
    }
  }
  return raw.match(/.{4}/g).join("-");
}
function normalizeRecoveryCode(value) {
  return String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}
async function recoveryCodeHash(userId, normalized) {
  return sha256("recovery-code:" + userId + ":" + normalized);
}
function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
// 인증 시도 제한 키는 비밀키 HMAC-SHA-256으로 변환해 저장합니다.
// 시크릿(AUTH_RATE_LIMIT_HMAC_SECRET)이 없거나 UTF-8 32바이트 미만이면
// 약한 해시로 떨어지지 않고 제한 경로만 503으로 막습니다(fail closed).
// 구 SHA-256 행은 코드로 지우지 않습니다. 새 코드 배포가 적용된 시각을
// 기록해 두고, 그 시각 이전(window_start < 적용 시각) 행만 운영 DB에서
// 조건부로 삭제합니다(전환 뒤 생긴 HMAC 행은 남김).
async function prepareRateLimitHashes(env, keys) {
  const secret = env.AUTH_RATE_LIMIT_HMAC_SECRET;
  const encoder = new TextEncoder();
  if (typeof secret !== "string" || encoder.encode(secret).length < 32) {
    console.error("[auth] AUTH_RATE_LIMIT_HMAC_SECRET 미설정/길이 부족");
    return null;
  }
  try {
    const cryptoKey = await crypto.subtle.importKey(
      "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
    );
    const hashes = [];
    // 첫 집계 전에 모든 해시를 준비해 카운터가 일부만 오르는 일을 막습니다.
    for (const key of keys) {
      const signature = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(key));
      hashes.push([...new Uint8Array(signature)].map(v => v.toString(16).padStart(2, "0")).join(""));
    }
    return hashes;
  } catch (error) {
    console.error("[auth] 시도 제한 해시 준비 실패", error instanceof Error ? error.name : "Unknown");
    return null;
  }
}
async function rateLimited(env, keyHash, limit, windowSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const resetBefore = now - windowSeconds;
  // 한 번의 UPSERT로 시도 횟수를 원자적으로 증가시켜 동시 요청의 제한 우회를 막습니다.
  const row = await env.DB.prepare(`
    INSERT INTO auth_rate_limits(key_hash, window_start, count)
    VALUES(?,?,1)
    ON CONFLICT(key_hash) DO UPDATE SET
      window_start = CASE WHEN auth_rate_limits.window_start <= ? THEN excluded.window_start ELSE auth_rate_limits.window_start END,
      count = CASE WHEN auth_rate_limits.window_start <= ? THEN 1 ELSE auth_rate_limits.count + 1 END
    RETURNING count
  `).bind(keyHash, now, resetBefore, resetBefore).first();
  return Number(row?.count || 0) > limit;
}
// 만료된 시도 제한 기록을 요청마다 최대 100개 정리합니다.
// 정리가 실패해도 본 요청(로그인 등)은 계속 진행합니다.
async function cleanupAuthRateLimits(env) {
  const cutoff = Math.floor(Date.now() / 1000) - 3600;
  try {
    await env.DB.prepare(`
      DELETE FROM auth_rate_limits
      WHERE key_hash IN (
        SELECT key_hash FROM auth_rate_limits
        WHERE window_start <= ?
        ORDER BY window_start ASC
        LIMIT 100
      )
    `).bind(cutoff).run();
  } catch (error) {
    console.error("[auth] 시도 제한 만료 기록 정리 실패", error instanceof Error ? error.name : "Unknown");
  }
}
async function sendResetMail(env, email, link) {
  // 메일 발송은 Resend 연동(RESEND_API_KEY + MAIL_FROM)이 설정된 경우에만 동작합니다.
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return false;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.MAIL_FROM, to: [email],
      subject: "[구르미의 하루] 비밀번호 재설정 안내",
      text: `비밀번호를 다시 설정하려면 아래 링크를 열어 주세요. 링크는 30분 동안 한 번만 쓸 수 있어요.\n\n${link}\n\n요청하지 않으셨다면 이 메일을 무시해 주세요.`
    })
  });
  return r.ok;
}

async function handleAuthRequest({ request, env, params }) {
  await ensureSchema(env);
  if (request.method !== "POST" && !(params.action === "me" && request.method === "GET")) return json({error:"Method not allowed"},405);
  if (isCrossOrigin(request)) return json({error:"허용되지 않은 요청 출처입니다."},403);
  await cleanupAuthRateLimits(env);
  const action = params.action;
  if (action === "me") {
    const user = await currentUser(request, env);
    return json({ user, isAdmin: isAdminUser(user, env) });
  }
  if (action === "logout") {
    const cookie = request.headers.get("Cookie") || "";
    const match = cookie.match(/(?:^|;\s*)__Host-dog_session=([^;]+)/);
    if (match) {
      const token = decodeURIComponent(match[1]);
      await env.DB.prepare("DELETE FROM sessions WHERE id_hash=?").bind(await sha256(token)).run();
    }
    return json({ok:true},200,{ "Set-Cookie":sessionCookie("",0) });
  }

  if (action === "delete-optional-info" || action === "delete-account") {
    const me = await currentUser(request, env);
    if (!me) return json({error:"로그인이 필요합니다."},401);
    let b; try { b = await request.json(); } catch { b = {}; }
    const row = await env.DB.prepare("SELECT password_hash FROM users WHERE id=?").bind(me.id).first();
    if (!row || !(await verifyPassword(String(b.password||""), row.password_hash))) return json({error:"비밀번호를 확인해 주세요."},401);
    if (action === "delete-optional-info") {
      await env.DB.batch([
        env.DB.prepare("UPDATE member_profiles SET age_group=NULL,gender=NULL,occupation=NULL,region=NULL,demographics_consent=0,updated_at=CURRENT_TIMESTAMP WHERE user_id=?").bind(me.id),
        env.DB.prepare("DELETE FROM pets WHERE user_id=?").bind(me.id)
      ]);
      return json({ok:true});
    }
    const myImages = await env.DB.prepare("SELECT id,storage,r2_key FROM post_images WHERE user_id=?").bind(me.id).all();
    // 사진 파일(R2)은 DB 삭제가 끝난 뒤 지웁니다. batch가 실패하면
    // 계정·글·사진이 그대로 남아 다시 시도할 수 있습니다.
    await env.DB.batch([
      env.DB.prepare("DELETE FROM moderation_actions WHERE (target_type='post' AND target_id IN (SELECT id FROM posts WHERE user_id=?)) OR (target_type='comment' AND target_id IN (SELECT id FROM comments WHERE user_id=?))").bind(me.id,me.id),
      env.DB.prepare("DELETE FROM post_images WHERE user_id=?").bind(me.id),
      env.DB.prepare("DELETE FROM password_resets WHERE user_id=?").bind(me.id),
      env.DB.prepare("DELETE FROM recovery_codes WHERE user_id=?").bind(me.id),
      env.DB.prepare("DELETE FROM reports WHERE comment_id IN (SELECT id FROM comments WHERE user_id=? OR post_id IN (SELECT id FROM posts WHERE user_id=?))").bind(me.id,me.id),
      env.DB.prepare("DELETE FROM reports WHERE reporter_id=? OR post_id IN (SELECT id FROM posts WHERE user_id=?)").bind(me.id,me.id),
      env.DB.prepare("DELETE FROM reactions WHERE user_id=? OR post_id IN (SELECT id FROM posts WHERE user_id=?)").bind(me.id,me.id),
      env.DB.prepare("DELETE FROM comments WHERE user_id=? OR post_id IN (SELECT id FROM posts WHERE user_id=?)").bind(me.id,me.id),
      env.DB.prepare("DELETE FROM posts WHERE user_id=?").bind(me.id),
      env.DB.prepare("DELETE FROM pets WHERE user_id=?").bind(me.id),
      env.DB.prepare("DELETE FROM member_profiles WHERE user_id=?").bind(me.id),
      env.DB.prepare("DELETE FROM content_rate_limits WHERE user_id=?").bind(me.id),
      env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(me.id),
      env.DB.prepare("DELETE FROM users WHERE id=?").bind(me.id)
    ]);
    if (env.PHOTOS) {
      for (const img of myImages.results || []) {
        if (img.storage === "r2" && img.r2_key) { try { await env.PHOTOS.delete(img.r2_key); } catch {} }
      }
    }
    return json({ok:true},200,{ "Set-Cookie":sessionCookie("",0) });
  }
  if (action === "reissue-recovery-code") {
    const me = await currentUser(request, env);
    if (!me) return json({error:"로그인이 필요합니다."},401);
    let b; try { b = await request.json(); } catch { b = {}; }
    const row = await env.DB.prepare("SELECT password_hash FROM users WHERE id=?").bind(me.id).first();
    if (!row || !(await verifyPassword(String(b.password||""), row.password_hash))) return json({error:"비밀번호를 확인해 주세요."},401);
    const code = generateRecoveryCode();
    await env.DB.prepare("INSERT INTO recovery_codes(user_id,code_hash,created_at) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET code_hash=excluded.code_hash,created_at=excluded.created_at")
      .bind(me.id, await recoveryCodeHash(me.id, normalizeRecoveryCode(code)), Math.floor(Date.now()/1000)).run();
    return json({ok:true, recoveryCode: code});
  }
  if (action === "reset-password-with-recovery-code") {
    let b; try { b = await request.json(); } catch { return json({error:"올바른 JSON 요청이 아닙니다."},400); }
    const email = String(b.email || "").trim().toLowerCase();
    const code = normalizeRecoveryCode(b.recoveryCode);
    const newPassword = String(b.password || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || code.length !== 20 || newPassword.length < 10 || newPassword.length > 128)
      return json({error:"이메일, 복구 코드, 새 비밀번호(10자 이상)를 확인해 주세요."},400);
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const hashes = await prepareRateLimitHashes(env, ["recovery-email:" + email, "recovery-ip:" + ip]);
    if (!hashes) return json({error:"잠시 후 다시 시도해 주세요."},503);
    const limited = (await rateLimited(env, hashes[0], 5, 3600)) ||
                    (await rateLimited(env, hashes[1], 10, 3600));
    if (limited) return json({error:"시도가 너무 많아요. 한 시간 뒤에 다시 시도해 주세요."},429);
    // 가입 여부와 코드 일치 여부를 구분해 알려주지 않습니다.
    const genericError = {error:"이메일 또는 복구 코드가 맞지 않아요. 가입 때 저장한 코드를 확인해 주세요."};
    const user = await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first();
    if (!user) return json(genericError,401);
    const stored = await env.DB.prepare("SELECT code_hash FROM recovery_codes WHERE user_id=?").bind(user.id).first();
    if (!stored || !timingSafeEqual(stored.code_hash, await recoveryCodeHash(user.id, code))) return json(genericError,401);
    const newCode = generateRecoveryCode();
    const newHash = await recoveryCodeHash(user.id, normalizeRecoveryCode(newCode));
    // 같은 코드를 동시에 제출해도 한 번만 성공하도록, 기존 해시가 그대로일
    // 때만 새 해시로 교체하고 그 교체가 성공한 경우에만 비밀번호를 바꿉니다.
    const results = await env.DB.batch([
      env.DB.prepare("UPDATE recovery_codes SET code_hash=?,created_at=? WHERE user_id=? AND code_hash=?")
        .bind(newHash, Math.floor(Date.now()/1000), user.id, stored.code_hash),
      env.DB.prepare("UPDATE users SET password_hash=? WHERE id=? AND EXISTS (SELECT 1 FROM recovery_codes WHERE user_id=? AND code_hash=?)")
        .bind(await hashPassword(newPassword), user.id, user.id, newHash),
      env.DB.prepare("UPDATE password_resets SET used_at=? WHERE user_id=? AND used_at IS NULL AND EXISTS (SELECT 1 FROM recovery_codes WHERE user_id=? AND code_hash=?)")
        .bind(Math.floor(Date.now()/1000), user.id, user.id, newHash),
      env.DB.prepare("DELETE FROM sessions WHERE user_id=? AND EXISTS (SELECT 1 FROM recovery_codes WHERE user_id=? AND code_hash=?)")
        .bind(user.id, user.id, newHash)
    ]);
    if (!results[0]?.meta?.changes) return json(genericError,401);
    return json({ok:true, recoveryCode: newCode});
  }
  if (action === "request-password-reset" || action === "reset-password") {
    let b; try { b = await request.json(); } catch { return json({error:"올바른 JSON 요청이 아닙니다."},400); }
    if (action === "reset-password") {
      const token = String(b.token || "");
      const newPassword = String(b.password || "");
      if (!/^[0-9a-f]{64}$/.test(token) || newPassword.length < 10 || newPassword.length > 128)
        return json({error:"링크가 만료됐거나 비밀번호가 올바르지 않아요. 다시 요청해 주세요."},400);
      // 토큰 제출 자체에도 시도 제한을 둡니다(IP 시간당 5회, 계정 시간당 5회).
      // IP 제한을 토큰 조회보다 먼저 적용해 무차별 대입을 막고,
      // 계정 제한은 토큰이 계정과 연결된 경우에만 적용합니다.
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const ipHashes = await prepareRateLimitHashes(env, ["reset-submit-ip:" + ip]);
      if (!ipHashes) return json({error:"잠시 후 다시 시도해 주세요."},503);
      if (await rateLimited(env, ipHashes[0], 5, 3600))
        return json({error:"시도가 너무 많아요. 한 시간 뒤에 다시 시도해 주세요."},429);
      const tokenHash = await sha256(token);
      const row = await env.DB.prepare("SELECT user_id FROM password_resets WHERE token_hash=?").bind(tokenHash).first();
      if (row) {
        const accountHashes = await prepareRateLimitHashes(env, ["reset-submit-account:" + row.user_id]);
        if (!accountHashes) return json({error:"잠시 후 다시 시도해 주세요."},503);
        if (await rateLimited(env, accountHashes[0], 5, 3600))
          return json({error:"시도가 너무 많아요. 한 시간 뒤에 다시 시도해 주세요."},429);
      }
      // 토큰 사용 처리를 조건부 원자 업데이트로 먼저 확정합니다.
      // 같은 토큰을 동시에 제출해도 한 번만 성공하고, 나머지는 만료/사용 응답을 받습니다.
      const now = Math.floor(Date.now()/1000);
      const claimed = await env.DB.prepare(
        "UPDATE password_resets SET used_at=? WHERE token_hash=? AND used_at IS NULL AND expires_at>? RETURNING user_id"
      ).bind(now, tokenHash, now).first();
      if (!claimed)
        return json({error:"링크가 만료됐거나 이미 사용됐어요. 비밀번호 찾기를 다시 요청해 주세요."},400);
      await env.DB.batch([
        env.DB.prepare("UPDATE users SET password_hash=? WHERE id=?").bind(await hashPassword(newPassword), claimed.user_id),
        env.DB.prepare("UPDATE password_resets SET used_at=? WHERE user_id=? AND used_at IS NULL").bind(now, claimed.user_id),
        env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(claimed.user_id)
      ]);
      return json({ok:true});
    }
    const email = String(b.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
      return json({error:"올바른 이메일을 입력해 주세요."},400);
    if (!env.RESEND_API_KEY || !env.MAIL_FROM)
      return json({error:"비밀번호 찾기 메일 발송이 아직 준비 중이에요. 운영자에게 문의해 주세요."},503);
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const hashes = await prepareRateLimitHashes(env, ["reset-email:" + email, "reset-ip:" + ip]);
    if (!hashes) return json({error:"잠시 후 다시 시도해 주세요."},503);
    const limited = (await rateLimited(env, hashes[0], 3, 3600)) ||
                    (await rateLimited(env, hashes[1], 10, 3600));
    // 가입 여부를 드러내지 않도록 결과는 항상 같은 문구로 답합니다.
    const generic = { ok: true, message: "가입된 이메일이면 재설정 링크를 보냈어요. 메일함을 확인해 주세요." };
    if (limited) return json(generic);
    const user = await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first();
    if (user) {
      const token = randomToken();
      await env.DB.batch([
        env.DB.prepare("UPDATE password_resets SET used_at=? WHERE user_id=? AND used_at IS NULL").bind(Math.floor(Date.now()/1000), user.id),
        env.DB.prepare("INSERT INTO password_resets(token_hash,user_id,expires_at) VALUES(?,?,?)")
          .bind(await sha256(token), user.id, Math.floor(Date.now()/1000) + RESET_SECONDS)
      ]);
      const origin = new URL(request.url).origin;
      await sendResetMail(env, email, `${origin}/?reset=${token}`).catch(() => false);
    }
    return json(generic);
  }
  let body;
  try { body = await request.json(); } catch { return json({error:"올바른 JSON 요청이 아닙니다."},400); }
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 10 || password.length > 128) {
    return json({error:"올바른 이메일과 10~128자의 비밀번호를 입력해 주세요."},400);
  }

  let user;
  let issuedRecoveryCode = null;
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = [...tokenBytes].map(v=>v.toString(16).padStart(2,"0")).join("");
  const sessionHash = await sha256(token);
  const expiresAt = Math.floor(Date.now()/1000) + SESSION_SECONDS;

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (action === "login") {
    // IP를 바꿔가며 대입하는 경우까지 막도록 이메일 단독 상한도 둡니다.
    const hashes = await prepareRateLimitHashes(env, ["login-email-ip:" + email + ":" + ip, "login-email:" + email, "login-ip:" + ip]);
    if (!hashes) return json({error:"잠시 후 다시 시도해 주세요."},503);
    const limited = (await rateLimited(env, hashes[0], 10, 3600)) ||
                    (await rateLimited(env, hashes[1], 20, 3600)) ||
                    (await rateLimited(env, hashes[2], 30, 3600));
    if (limited) return json({error:"로그인 시도가 너무 많아요. 한 시간 뒤에 다시 시도해 주세요."},429);
  }
  if (action === "register") {
    const hashes = await prepareRateLimitHashes(env, ["register-ip:" + ip]);
    if (!hashes) return json({error:"잠시 후 다시 시도해 주세요."},503);
    if (await rateLimited(env, hashes[0], 10, 3600))
      return json({error:"가입 시도가 너무 많아요. 한 시간 뒤에 다시 시도해 주세요."},429);
    if (body.ageConfirmed !== true) return json({error:"만 14세 이상인 경우에만 가입할 수 있어요."},400);
    // 관리자 이메일은 이메일 인증이 없어 선점 가입을 막습니다(기존 계정은 아래 중복 검사와 동일 응답).
    if (adminEmails(env).has(email)) return json({error:"이미 가입된 이메일입니다."},409);
    const displayName = String(body.displayName || "").trim().slice(0,40);
    if (displayName.length < 2) return json({error:"닉네임은 2자 이상 입력해 주세요."},400);
    const existing = await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first();
    if (existing) return json({error:"이미 가입된 이메일입니다."},409);
    user = {id:id(),email,display_name:displayName};

    const consent = body.demographicsConsent === true;
    const ageGroup = consent ? oneOf(body.ageGroup, ageGroups) : null;
    const gender = null; // 수집 중단(2026-12-29 전수검토)
    const occupation = null; // 수집 중단(2026-12-29 전수검토)
    const region = null; // 수집 중단(2026-12-29 전수검토)
    const petName = consent ? String(body.petName || "").trim().slice(0,40) : "";
    const petSpecies = consent ? oneOf(body.petSpecies, species) : null;
    const petBreed = consent ? String(body.petBreed || "").trim().slice(0,60) : "";
    const petAgeGroup = consent ? oneOf(body.petAgeGroup, petAgeGroups) : null;

    // 회원·프로필·반려동물·세션을 하나의 D1 batch로 저장해 중간 실패 시
    // 계정만 생성되고 가입은 실패하는 불완전 상태를 방지합니다.
    const statements = [
      env.DB.prepare("INSERT INTO users(id,email,password_hash,display_name) VALUES(?,?,?,?)")
        .bind(user.id,email,await hashPassword(password),displayName),
      env.DB.prepare("INSERT INTO member_profiles(user_id,age_group,gender,occupation,region,demographics_consent) VALUES(?,?,?,?,?,?)")
        .bind(user.id,ageGroup,gender,occupation,region,consent ? 1 : 0)
    ];
    if (petName && petSpecies) {
      statements.push(env.DB.prepare("INSERT INTO pets(id,user_id,name,species,breed,age_group) VALUES(?,?,?,?,?,?)")
        .bind(id(),user.id,petName,petSpecies,petBreed || null,petAgeGroup));
    }
    issuedRecoveryCode = generateRecoveryCode();
    statements.push(env.DB.prepare("INSERT INTO recovery_codes(user_id,code_hash,created_at) VALUES(?,?,?)")
      .bind(user.id, await recoveryCodeHash(user.id, normalizeRecoveryCode(issuedRecoveryCode)), Math.floor(Date.now()/1000)));
    statements.push(env.DB.prepare("INSERT INTO sessions(id_hash,user_id,expires_at) VALUES(?,?,?)")
      .bind(sessionHash,user.id,expiresAt));
    try {
      await env.DB.batch(statements);
    } catch (error) {
      console.error("Registration transaction failed:", error);
      const duplicate = await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first().catch(() => null);
      if (duplicate) return json({error:"이미 가입된 이메일입니다."},409);
      return json({error:"회원가입 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요."},500);
    }
  } else if (action === "login") {
    user = await env.DB.prepare("SELECT id,email,display_name,password_hash FROM users WHERE email=?").bind(email).first();
    if (!user || !(await verifyPassword(password,user.password_hash))) return json({error:"이메일 또는 비밀번호를 확인해 주세요."},401);
    await env.DB.prepare("INSERT INTO sessions(id_hash,user_id,expires_at) VALUES(?,?,?)")
      .bind(sessionHash,user.id,expiresAt).run();
  } else {
    return json({error:"Not found"},404);
  }

  const responseBody = {user:{id:user.id,email:user.email,display_name:user.display_name},isAdmin:isAdminUser(user,env)};
  if (issuedRecoveryCode) responseBody.recoveryCode = issuedRecoveryCode;
  return json(responseBody,200,{ "Set-Cookie":sessionCookie(token) });
}

export async function onRequest(context) {
  const requestId = crypto.randomUUID();
  try {
    return await handleAuthRequest(context);
  } catch (error) {
    console.error("Auth API unhandled error", {
      requestId,
      action: context?.params?.action || "unknown",
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    });
    return json(
      { error: "인증 처리 중 서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.", requestId },
      500,
      { "X-Request-Id": requestId }
    );
  }
}
