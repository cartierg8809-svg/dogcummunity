import { hashPassword, verifyPassword, sha256, sessionCookie, currentUser, isAdminUser, isCrossOrigin, SESSION_SECONDS } from "../../_lib/auth.js";

const json = (data, status=200, headers={}) => new Response(JSON.stringify(data), { status, headers: { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", ...headers } });
const id = () => crypto.randomUUID();
const oneOf = (value, choices) => choices.includes(String(value || "")) ? String(value) : null;
const ageGroups = ["10대","20대","30대","40대","50대","60대 이상"];
const genders = ["남성","여성","기타","응답하지 않음"];
const occupations = ["학생","직장인","자영업","프리랜서","전업·가사","은퇴","기타"];
const regions = ["서울","부산","대구","인천","광주","대전","울산","세종","경기","강원","충북","충남","전북","전남","경북","경남","제주","해외"];
const species = ["dog","cat","other"];
const petAgeGroups = ["1세 미만","1~3세","4~7세","8~10세","11세 이상","모름"];

async function handleAuthRequest({ request, env, params }) {
  if (request.method !== "POST" && !(params.action === "me" && request.method === "GET")) return json({error:"Method not allowed"},405);
  if (isCrossOrigin(request)) return json({error:"허용되지 않은 요청 출처입니다."},403);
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
    await env.DB.batch([
      env.DB.prepare("DELETE FROM reports WHERE reporter_id=? OR post_id IN (SELECT id FROM posts WHERE user_id=?)").bind(me.id,me.id),
      env.DB.prepare("DELETE FROM reactions WHERE user_id=? OR post_id IN (SELECT id FROM posts WHERE user_id=?)").bind(me.id,me.id),
      env.DB.prepare("DELETE FROM comments WHERE user_id=? OR post_id IN (SELECT id FROM posts WHERE user_id=?)").bind(me.id,me.id),
      env.DB.prepare("DELETE FROM posts WHERE user_id=?").bind(me.id),
      env.DB.prepare("DELETE FROM pets WHERE user_id=?").bind(me.id),
      env.DB.prepare("DELETE FROM member_profiles WHERE user_id=?").bind(me.id),
      env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(me.id),
      env.DB.prepare("DELETE FROM users WHERE id=?").bind(me.id)
    ]);
    return json({ok:true},200,{ "Set-Cookie":sessionCookie("",0) });
  }
  let body;
  try { body = await request.json(); } catch { return json({error:"올바른 JSON 요청이 아닙니다."},400); }
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 10 || password.length > 128) {
    return json({error:"올바른 이메일과 10~128자의 비밀번호를 입력해 주세요."},400);
  }

  let user;
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = [...tokenBytes].map(v=>v.toString(16).padStart(2,"0")).join("");
  const sessionHash = await sha256(token);
  const expiresAt = Math.floor(Date.now()/1000) + SESSION_SECONDS;

  if (action === "register") {
    const displayName = String(body.displayName || "").trim().slice(0,40);
    if (displayName.length < 2) return json({error:"닉네임은 2자 이상 입력해 주세요."},400);
    const existing = await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first();
    if (existing) return json({error:"이미 가입된 이메일입니다."},409);
    user = {id:id(),email,display_name:displayName};

    const consent = body.demographicsConsent === true;
    const ageGroup = consent ? oneOf(body.ageGroup, ageGroups) : null;
    const gender = consent ? oneOf(body.gender, genders) : null;
    const occupation = consent ? oneOf(body.occupation, occupations) : null;
    const region = consent ? oneOf(body.region, regions) : null;
    const petName = consent ? String(body.petName || "").trim().slice(0,40) : "";
    const petSpecies = consent ? oneOf(body.petSpecies, species) : null;
    const petBreed = consent ? String(body.petBreed || "").trim().slice(0,60) : "";

    // 회원·프로필·반려동물·세션을 하나의 D1 batch로 저장해 중간 실패 시
    // 계정만 생성되고 가입은 실패하는 불완전 상태를 방지합니다.
    const statements = [
      env.DB.prepare("INSERT INTO users(id,email,password_hash,display_name) VALUES(?,?,?,?)")
        .bind(user.id,email,await hashPassword(password),displayName),
      env.DB.prepare("INSERT INTO member_profiles(user_id,age_group,gender,occupation,region,demographics_consent) VALUES(?,?,?,?,?,?)")
        .bind(user.id,ageGroup,gender,occupation,region,consent ? 1 : 0)
    ];
    if (petName && petSpecies) {
      statements.push(env.DB.prepare("INSERT INTO pets(id,user_id,name,species,breed) VALUES(?,?,?,?,?)")
        .bind(id(),user.id,petName,petSpecies,petBreed || null));
    }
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

  return json({user:{id:user.id,email:user.email,display_name:user.display_name},isAdmin:isAdminUser(user,env)},200,{ "Set-Cookie":sessionCookie(token) });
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
