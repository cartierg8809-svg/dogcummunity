import { hashPassword, verifyPassword, sha256, sessionCookie, currentUser, SESSION_SECONDS } from "../../_lib/auth.js";

const json = (data, status=200, headers={}) => new Response(JSON.stringify(data), { status, headers: { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", ...headers } });
const id = () => crypto.randomUUID();
export async function onRequest({ request, env, params }) {
  if (request.method !== "POST" && !(params.action === "me" && request.method === "GET")) return json({error:"Method not allowed"},405);
  const action = params.action;
  if (action === "me") {
    const user = await currentUser(request, env);
    return json({ user });
  }
  if (action === "logout") {
    const user = await currentUser(request, env);
    const cookie = request.headers.get("Cookie") || "";
    const match = cookie.match(/(?:^|;\s*)__Host-dog_session=([^;]+)/);
    if (match) {
      const token = decodeURIComponent(match[1]);
      await env.DB.prepare("DELETE FROM sessions WHERE id_hash=?").bind(await sha256(token)).run();
    }
    return json({ok:true},200,{ "Set-Cookie":sessionCookie("",0) });
  }
  let body;
  try { body = await request.json(); } catch { return json({error:"올바른 JSON 요청이 아닙니다."},400); }
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 10 || password.length > 128) return json({error:"올바른 이메일과 10~128자의 비밀번호를 입력해 주세요."},400);
  let user;
  if (action === "register") {
    const displayName = String(body.displayName || "").trim().slice(0,40);
    if (displayName.length < 2) return json({error:"닉네임은 2자 이상 입력해 주세요."},400);
    const existing = await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first();
    if (existing) return json({error:"이미 가입된 이메일입니다."},409);
    user = {id:id(),email,display_name:displayName};
    try {
      await env.DB.prepare("INSERT INTO users(id,email,password_hash,display_name) VALUES(?,?,?,?)").bind(user.id,email,await hashPassword(password),displayName).run();
    } catch { return json({error:"회원가입을 완료하지 못했습니다. 다시 시도해 주세요."},500); }
  } else if (action === "login") {
    user = await env.DB.prepare("SELECT id,email,display_name,password_hash FROM users WHERE email=?").bind(email).first();
    if (!user || !(await verifyPassword(password,user.password_hash))) return json({error:"이메일 또는 비밀번호를 확인해 주세요."},401);
  } else return json({error:"Not found"},404);
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = [...tokenBytes].map(v=>v.toString(16).padStart(2,"0")).join("");
  await env.DB.prepare("INSERT INTO sessions(id_hash,user_id,expires_at) VALUES(?,?,?)").bind(await sha256(token),user.id,Math.floor(Date.now()/1000)+SESSION_SECONDS).run();
  return json({user:{id:user.id,email:user.email,display_name:user.display_name}},200,{ "Set-Cookie":sessionCookie(token) });
}