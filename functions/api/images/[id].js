import { currentUser, isCrossOrigin, isAdminUser } from "../../_lib/auth.js";
import { ensureSchema, deleteImageRow, expireModeration } from "../../_lib/schema.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

export async function onRequest({ request, env, params }) {
  await ensureSchema(env);
  await expireModeration(env);
  const id = String(params.id || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "사진을 찾을 수 없어요." }, 404);
  const image = await env.DB.prepare(
    "SELECT id,user_id,post_id,storage,r2_key,content_type,size,data FROM post_images WHERE id=?"
  ).bind(id).first();
  if (!image) return json({ error: "사진을 찾을 수 없어요." }, 404);

  if (request.method === "DELETE") {
    if (isCrossOrigin(request)) return json({ error: "허용되지 않은 요청 출처입니다." }, 403);
    const user = await currentUser(request, env);
    if (!user || user.id !== image.user_id) return json({ error: "내 사진만 삭제할 수 있어요." }, 403);
    if (image.post_id) {
      await env.DB.prepare("UPDATE posts SET image_id=NULL WHERE id=? AND image_id=?").bind(image.post_id, id).run();
    }
    await deleteImageRow(env, image);
    return json({ ok: true });
  }
  if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "Method not allowed" }, 405);

  // 숨김(임시조치) 글의 사진은 관리자만 볼 수 있습니다.
  if (image.post_id) {
    const post = await env.DB.prepare("SELECT hidden_at FROM posts WHERE id=?").bind(image.post_id).first();
    if (!post) return json({ error: "사진을 찾을 수 없어요." }, 404);
    if (post.hidden_at) {
      const user = await currentUser(request, env);
      if (!isAdminUser(user, env)) return json({ error: "사진을 찾을 수 없어요." }, 404);
    }
  }
  // 글에 붙은 사진은 공개, 아직 붙지 않은 임시 사진은 본인만 볼 수 있습니다.
  if (!image.post_id) {
    const user = await currentUser(request, env);
    if (!user || user.id !== image.user_id) return json({ error: "사진을 찾을 수 없어요." }, 404);
  }

  let body = null;
  if (image.storage === "r2") {
    if (!env.PHOTOS || !image.r2_key) return json({ error: "사진을 찾을 수 없어요." }, 404);
    const obj = await env.PHOTOS.get(image.r2_key);
    if (!obj) return json({ error: "사진을 찾을 수 없어요." }, 404);
    body = obj.body;
  } else {
    if (!image.data) return json({ error: "사진을 찾을 수 없어요." }, 404);
    // D1 BLOB은 환경에 따라 ArrayBuffer·배열로 돌아오므로 바이트로 정규화합니다.
    body = Array.isArray(image.data) ? new Uint8Array(image.data)
      : ArrayBuffer.isView(image.data) ? new Uint8Array(image.data.buffer, image.data.byteOffset, image.data.byteLength)
      : new Uint8Array(image.data);
  }
  return new Response(request.method === "HEAD" ? null : body, {
    headers: {
      "Content-Type": image.content_type,
      "Content-Length": String(image.size),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store"
    }
  });
}
