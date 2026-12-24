import { currentUser, isCrossOrigin } from "../_lib/auth.js";
import { ensureSchema, deleteImageRow } from "../_lib/schema.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

// D1 단일 행 한도 2,000,000바이트보다 낮게 잡아 저장 실패를 막습니다.
// R2 전환 후에도 같은 제한을 유지해 악성·대용량 업로드를 막습니다.
const MAX_BYTES = 1900000;
const MAX_D1_TOTAL_BYTES = 400 * 1024 * 1024;
const MAX_PER_DAY = 20;
const MAX_PIXELS = 40 * 1000 * 1000;

// 확장자·Content-Type을 믿지 않고 파일 앞부분(매직 바이트)으로 형식을 판정합니다.
// SVG·HTML 등 스크립트가 섞일 수 있는 형식은 받지 않습니다.
function sniff(bytes) {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return { type: "image/jpeg", ext: "jpg" };
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
    return { type: "image/png", ext: "png" };
  if (bytes.length > 12 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50)
    return { type: "image/webp", ext: "webp" };
  return null;
}

// 과도한 해상도(압축 폭탄) 방지용 크기 판독. 판독 실패 시 null.
function dimensions(bytes, type) {
  try {
    if (type === "image/png" && bytes.length > 24) {
      const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      return { w: v.getUint32(16), h: v.getUint32(20) };
    }
    if (type === "image/jpeg") {
      let i = 2;
      while (i + 9 < bytes.length) {
        if (bytes[i] !== 0xff) { i++; continue; }
        const marker = bytes[i + 1];
        const len = (bytes[i + 2] << 8) + bytes[i + 3];
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          return { h: (bytes[i + 5] << 8) + bytes[i + 6], w: (bytes[i + 7] << 8) + bytes[i + 8] };
        }
        if (len < 2) break;
        i += 2 + len;
      }
    }
    if (type === "image/webp" && bytes.length > 30) {
      const fourcc = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
      if (fourcc === "VP8X") {
        const w = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
        const h = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
        return { w, h };
      }
      if (fourcc === "VP8L") {
        const b = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24);
        return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 };
      }
      if (fourcc === "VP8 ") {
        return { w: (bytes[26] | (bytes[27] << 8)) & 0x3fff, h: (bytes[28] | (bytes[29] << 8)) & 0x3fff };
      }
    }
  } catch {}
  return null;
}

export async function onRequest({ request, env }) {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (isCrossOrigin(request)) return json({ error: "허용되지 않은 요청 출처입니다." }, 403);
  const user = await currentUser(request, env);
  if (!user) return json({ error: "사진을 올리려면 로그인해 주세요." }, 401);
  await ensureSchema(env);

  const declared = Number(request.headers.get("Content-Length") || 0);
  if (declared > MAX_BYTES + 65536) return json({ error: "사진은 1.9MB 이하만 올릴 수 있어요." }, 413);

  let form;
  try { form = await request.formData(); } catch { return json({ error: "사진 파일을 확인해 주세요." }, 400); }
  const file = form.get("file");
  if (!file || typeof file.arrayBuffer !== "function") return json({ error: "사진 파일을 선택해 주세요." }, 400);
  if (file.size === 0 || file.size > MAX_BYTES) return json({ error: "사진은 1.9MB 이하만 올릴 수 있어요." }, 413);

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const kind = sniff(bytes);
  if (!kind) return json({ error: "JPG·PNG·WebP 사진만 올릴 수 있어요." }, 415);
  const dim = dimensions(bytes, kind.type);
  if (dim && (dim.w > 8000 || dim.h > 8000 || dim.w * dim.h > MAX_PIXELS))
    return json({ error: "사진 해상도가 너무 커요. 조금 줄여서 올려 주세요." }, 413);

  const today = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM post_images WHERE user_id=? AND created_at >= datetime('now','-1 day')"
  ).bind(user.id).first();
  if ((today?.n || 0) >= MAX_PER_DAY)
    return json({ error: "하루에 올릴 수 있는 사진 수를 넘었어요. 내일 다시 시도해 주세요." }, 429);

  // 글에 붙지 않은 채 하루 지난 내 임시 사진 정리
  const orphans = await env.DB.prepare(
    "SELECT id, storage, r2_key FROM post_images WHERE user_id=? AND post_id IS NULL AND created_at < datetime('now','-1 day') LIMIT 20"
  ).bind(user.id).all();
  for (const o of orphans.results || []) await deleteImageRow(env, o);

  if (!env.PHOTOS) {
    const total = await env.DB.prepare("SELECT COALESCE(SUM(size),0) AS n FROM post_images WHERE storage='d1'").first();
    if ((total?.n || 0) + bytes.length > MAX_D1_TOTAL_BYTES)
      return json({ error: "사진 저장 공간이 가득 찼어요. 운영자에게 문의해 주세요." }, 507);
  }
  const id = crypto.randomUUID();
  if (env.PHOTOS) {
    // R2 바인딩이 연결되면 자동으로 R2에 저장합니다.
    const key = `posts/${user.id}/${id}.${kind.ext}`;
    await env.PHOTOS.put(key, buffer, { httpMetadata: { contentType: kind.type } });
    await env.DB.prepare(
      "INSERT INTO post_images(id,user_id,storage,r2_key,content_type,size) VALUES(?,?,'r2',?,?,?)"
    ).bind(id, user.id, key, kind.type, bytes.length).run();
  } else {
    await env.DB.prepare(
      "INSERT INTO post_images(id,user_id,storage,content_type,size,data) VALUES(?,?,'d1',?,?,?)"
    ).bind(id, user.id, kind.type, bytes.length, buffer).run();
  }
  return json({ ok: true, id, url: `/api/images/${id}` }, 201);
}
