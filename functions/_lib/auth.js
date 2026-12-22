const SESSION_SECONDS = 60 * 60 * 24 * 14;

function bytesToHex(bytes) {
  return [...new Uint8Array(bytes)].map(v => v.toString(16).padStart(2, "0")).join("");
}
async function sha256(value) {
  return bytesToHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256);
  return `pbkdf2-sha256$100000$${bytesToHex(salt)}$${bytesToHex(bits)}`;
}
export async function verifyPassword(password, stored) {
  const parts = (stored || "").split("$");
  const scheme = parts[0];
  const hasIter = parts.length === 4;
  const iterations = hasIter ? Math.min(parseInt(parts[1], 10) || 100000, 100000) : 100000;
  const saltHex = hasIter ? parts[2] : parts[1];
  const expected = hasIter ? parts[3] : parts[2];
  if (scheme !== "pbkdf2-sha256" || !saltHex || !expected || !/^[0-9a-f]+$/i.test(saltHex) || saltHex.length % 2) return false;
  const salt = new Uint8Array(saltHex.match(/.{2}/g).map(v => parseInt(v, 16)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, key, 256);
  const actual = bytesToHex(bits);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
export function cookieValue(request, name) {
  const header = request.headers.get("Cookie") || "";
  const item = header.split(";").map(v => v.trim()).find(v => v.startsWith(name + "="));
  if (!item) return null;
  try { return decodeURIComponent(item.slice(name.length + 1)); } catch { return null; }
}
export function sessionCookie(token, maxAge = SESSION_SECONDS) {
  return `__Host-dog_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
// 관리자 이메일은 코드에 넣지 않고 ADMIN_EMAILS(쉼표 구분) · ADMIN_EMAIL 환경변수로만 판단합니다.
// (이메일 인증이 없어, 코드에 적힌 주소는 누구나 그 주소로 가입해 관리자가 될 수 있습니다.)
export function adminEmails(env) {
  const raw = [env?.ADMIN_EMAILS || "", env?.ADMIN_EMAIL || ""]
    .join(",")
    .split(/[,;\s]+/)
    .map(v => v.trim().toLowerCase())
    .filter(Boolean);
  return new Set(raw);
}
export function isAdminUser(user, env) {
  return !!(user && user.email && adminEmails(env).has(String(user.email).trim().toLowerCase()));
}
export async function currentUser(request, env) {
  const token = cookieValue(request, "__Host-dog_session");
  if (!token) return null;
  const row = await env.DB.prepare("SELECT u.id, u.email, u.display_name FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id_hash=? AND s.expires_at>?").bind(await sha256(token), Math.floor(Date.now()/1000)).first();
  return row || null;
}
export function isCrossOrigin(request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return false;
  const origin = request.headers.get("Origin");
  if (origin) {
    try { return new URL(origin).origin !== new URL(request.url).origin; } catch { return true; }
  }
  const site = request.headers.get("Sec-Fetch-Site");
  return !!site && !["same-origin", "same-site", "none"].includes(site);
}
export { sha256, SESSION_SECONDS };