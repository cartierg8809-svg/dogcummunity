import { currentUser, isCrossOrigin, isAdminUser } from "../_lib/auth.js";
import { ensureSchema, deleteImageRow, consumeContentRateLimit, createContentIpRateLimitKey, cleanupExpiredContentRateLimits, expireModeration } from "../_lib/schema.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const categories=["질문·고민","건강·영양","훈련·산책","일상·놀이","미용·용품","입양·생활팁","기타"];
export async function onRequest({request,env}) {
  await ensureSchema(env);
  await expireModeration(env);
  if(isCrossOrigin(request))return json({error:"허용되지 않은 요청 출처입니다."},403);
  if(request.method==="GET"){
    const url=new URL(request.url), q=(url.searchParams.get("q")||"").trim().slice(0,80), category=url.searchParams.get("category");
    const me=await currentUser(request,env);
    let sql="SELECT p.id,p.user_id,p.category,p.title,p.body,p.image_id,p.created_at,u.display_name,(SELECT COUNT(*) FROM comments c WHERE c.post_id=p.id AND c.hidden_at IS NULL) comment_count,(SELECT COUNT(*) FROM reactions r WHERE r.post_id=p.id) reaction_count FROM posts p JOIN users u ON u.id=p.user_id";
    const clauses=[], binds=[];
    if(!isAdminUser(me,env))clauses.push("p.hidden_at IS NULL");
    if(q){clauses.push("(p.title LIKE ? OR p.body LIKE ?)");binds.push(`%${q}%`,`%${q}%`);}
    if(category && categories.includes(category)){clauses.push("p.category=?");binds.push(category);}
    if(clauses.length)sql+=" WHERE "+clauses.join(" AND ");
    sql+=" ORDER BY p.created_at DESC LIMIT 50";
    const rows=await env.DB.prepare(sql).bind(...binds).all();
    return json({posts:(rows.results||[]).map(r=>({...r,is_mine:!!(me&&me.id===r.user_id),user_id:undefined}))});
  }
  const user=await currentUser(request,env);
  if(!user)return json({error:"글을 작성하려면 로그인해 주세요."},401);
  if(request.method==="POST"){
    let b;try{b=await request.json()}catch{return json({error:"잘못된 요청입니다."},400)}
    const title=String(b.title||"").trim(), body=String(b.body||"").trim(), category=String(b.category||"기타");
    if(title.length<2||title.length>100||body.length<2||body.length>5000||!categories.includes(category))return json({error:"제목, 내용 또는 카테고리를 확인해 주세요."},400);
    // 중복 등록 방지: 같은 회원이 같은 제목·내용·카테고리를 60초 안에 다시 보내면
    // (연달아 누르기, 네트워크 재시도) 새 글을 만들지 않고 먼저 등록된 글을 돌려줍니다.
    // 도배 제한 횟수도 소모하지 않습니다.
    const duplicate=await env.DB.prepare("SELECT id FROM posts WHERE user_id=? AND category=? AND title=? AND body=? AND created_at>=datetime('now','-60 seconds') ORDER BY created_at DESC LIMIT 1").bind(user.id,category,title,body).first();
    if(duplicate)return json({ok:true,id:duplicate.id,duplicate:true});
    const rate = await consumeContentRateLimit(env, user.id, "post_create", 5, 600);
    if (!rate.allowed) return json({error:"게시글 작성이 너무 잦아요. 잠시 후 다시 시도해 주세요.",retryAfterSeconds:rate.retryAfterSeconds},429);
    const ipKey = await createContentIpRateLimitKey(env, request.headers.get("CF-Connecting-IP"));
    if (ipKey !== null) {
      const ipRate = await consumeContentRateLimit(env, ipKey, "post_create_ip", 20, 600);
      if (!ipRate.allowed) return json({error:"이 네트워크에서 게시글 작성 요청이 너무 많아요. 잠시 후 다시 시도해 주세요.",retryAfterSeconds:ipRate.retryAfterSeconds},429);
    }
    await cleanupExpiredContentRateLimits(env);
    const imageId=b.imageId?String(b.imageId):null;
    if(imageId){
      const img=await env.DB.prepare("SELECT id FROM post_images WHERE id=? AND user_id=? AND post_id IS NULL").bind(imageId,user.id).first();
      if(!img)return json({error:"첨부한 사진을 확인해 주세요."},400);
    }
    const postId=crypto.randomUUID();
    // 동시 중복 요청 경합 방지: 같은 내용의 최근 글이 없을 때만 한 문장으로 삽입합니다.
    const inserted=await env.DB.prepare("INSERT INTO posts(id,user_id,category,title,body,image_id) SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM posts WHERE user_id=? AND category=? AND title=? AND body=? AND created_at>=datetime('now','-60 seconds')) RETURNING id").bind(postId,user.id,category,title,body,imageId,user.id,category,title,body).first();
    if(!inserted){
      const existing=await env.DB.prepare("SELECT id FROM posts WHERE user_id=? AND category=? AND title=? AND body=? AND created_at>=datetime('now','-60 seconds') ORDER BY created_at DESC LIMIT 1").bind(user.id,category,title,body).first();
      if(existing)return json({ok:true,id:existing.id,duplicate:true});
      return json({error:"글을 등록하지 못했어요. 잠시 후 다시 시도해 주세요."},500);
    }
    if(imageId)await env.DB.prepare("UPDATE post_images SET post_id=? WHERE id=? AND user_id=? AND post_id IS NULL").bind(postId,imageId,user.id).run();
    return json({ok:true,id:postId},201);
  }
  if(request.method==="PATCH"||request.method==="DELETE"){
    let b={};try{b=await request.json()}catch{}
    const id=String(b.id||new URL(request.url).searchParams.get("id")||"");
    const post=await env.DB.prepare("SELECT id,user_id,image_id,hidden_at FROM posts WHERE id=?").bind(id).first();
    if(post&&post.hidden_at)return json({error:"임시조치(숨김) 중인 글은 수정·삭제할 수 없어요. 이의제기는 문의 이메일로 보내 주세요."},409);
    if(!post)return json({error:"글을 찾을 수 없어요."},404);
    if(post.user_id!==user.id)return json({error:"내 글만 수정·삭제할 수 있어요."},403);
    if(request.method==="DELETE"){
      if(post.image_id){
        const img=await env.DB.prepare("SELECT id,storage,r2_key FROM post_images WHERE id=?").bind(post.image_id).first();
        if(img)await deleteImageRow(env,img);
      }
      await env.DB.batch([
        env.DB.prepare("DELETE FROM reports WHERE comment_id IN (SELECT id FROM comments WHERE post_id=?)").bind(id),
        env.DB.prepare("DELETE FROM comments WHERE post_id=?").bind(id),
        env.DB.prepare("DELETE FROM reactions WHERE post_id=?").bind(id),
        env.DB.prepare("DELETE FROM reports WHERE post_id=?").bind(id),
        env.DB.prepare("DELETE FROM posts WHERE id=?").bind(id)
      ]);
      return json({ok:true});
    }
    const title=String(b.title||"").trim(), body=String(b.body||"").trim(), category=String(b.category||"기타");
    if(title.length<2||title.length>100||body.length<2||body.length>5000||!categories.includes(category))return json({error:"제목, 내용 또는 카테고리를 확인해 주세요."},400);
    let nextImageId=post.image_id||null;
    if(Object.prototype.hasOwnProperty.call(b,"imageId")){
      nextImageId=b.imageId?String(b.imageId):null;
      if(nextImageId&&nextImageId!==post.image_id){
        const img=await env.DB.prepare("SELECT id FROM post_images WHERE id=? AND user_id=? AND post_id IS NULL").bind(nextImageId,user.id).first();
        if(!img)return json({error:"첨부한 사진을 확인해 주세요."},400);
      }
    }
    const stmts=[env.DB.prepare("UPDATE posts SET category=?,title=?,body=?,image_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(category,title,body,nextImageId,id)];
    if(nextImageId&&nextImageId!==post.image_id)stmts.push(env.DB.prepare("UPDATE post_images SET post_id=? WHERE id=? AND user_id=? AND post_id IS NULL").bind(id,nextImageId,user.id));
    await env.DB.batch(stmts);
    if(post.image_id&&post.image_id!==nextImageId){
      const old=await env.DB.prepare("SELECT id,storage,r2_key FROM post_images WHERE id=?").bind(post.image_id).first();
      if(old)await deleteImageRow(env,old);
    }
    return json({ok:true,id});
  }
  return json({error:"Method not allowed"},405);
}