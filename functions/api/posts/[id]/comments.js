import { currentUser, isCrossOrigin, isAdminUser } from "../../../_lib/auth.js";
import { ensureSchema, consumeContentRateLimit, createReport, createContentIpRateLimitKey, cleanupExpiredContentRateLimits, expireModeration } from "../../../_lib/schema.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
export async function onRequest({request,env,params}){
 await ensureSchema(env);
 await expireModeration(env);
 if(isCrossOrigin(request))return json({error:"허용되지 않은 요청 출처입니다."},403);
 const postId=String(params.id||"");
 if(request.method==="GET"){
  const me=await currentUser(request,env);
  const admin=isAdminUser(me,env);
  const post=await env.DB.prepare("SELECT hidden_at FROM posts WHERE id=?").bind(postId).first();
  if(!post||(post.hidden_at&&!admin))return json({error:"게시글을 찾을 수 없습니다."},404);
  const rows=await env.DB.prepare("SELECT c.id,c.body,c.created_at,c.user_id,c.hidden_at,u.display_name FROM comments c JOIN users u ON u.id=c.user_id WHERE c.post_id=?"+(admin?"":" AND c.hidden_at IS NULL")+" ORDER BY c.created_at ASC LIMIT 100").bind(postId).all();
  return json({comments:(rows.results||[]).map(({user_id,...c})=>({...c,is_mine:!!me&&user_id===me.id,can_delete:!!me&&(user_id===me.id||admin),can_report:!!me&&user_id!==me.id&&!admin}))});
 }
 if(request.method==="POST"){
  const user=await currentUser(request,env);if(!user)return json({error:"댓글을 작성하려면 로그인해 주세요."},401);
  let b;try{b=await request.json()}catch{return json({error:"잘못된 요청입니다."},400)}
  if (b.action === "report") {
   const commentId=String(b.commentId||"");
   const reason=["광고·홍보","비방·혐오","개인정보 노출","의료 단정·위험 정보","기타"].includes(String(b.reason||""))?String(b.reason):"기타";
   const detail=String(b.detail||"").trim().slice(0,500);
   const comment=await env.DB.prepare("SELECT id,user_id,hidden_at FROM comments WHERE id=? AND post_id=?").bind(commentId,postId).first();
   if(!comment||comment.hidden_at)return json({error:"댓글을 찾을 수 없습니다."},404);
   if(comment.user_id===user.id)return json({error:"내 댓글은 신고할 수 없어요."},400);
   const result=await createReport(env,{userId:user.id,targetId:commentId,targetColumn:"comment_id",action:"comment_report",reason:detail?reason+" — "+detail:reason});
   if(result.already)return json({ok:true,already:true});
   if(result.limited)return json({error:"신고가 너무 잦아요. 잠시 후 다시 시도해 주세요."},429);
   await cleanupExpiredContentRateLimits(env);
   return json({ok:true},201);
  }
  const body=String(b.body||"").trim();if(body.length<1||body.length>1500)return json({error:"댓글은 1~1500자로 입력해 주세요."},400);
  const post=await env.DB.prepare("SELECT id,hidden_at FROM posts WHERE id=?").bind(postId).first();if(!post||post.hidden_at)return json({error:"게시글을 찾을 수 없습니다."},404);
  // 중복 등록 방지: 같은 회원이 같은 글에 같은 댓글을 60초 안에 다시 보내면
  // 새 댓글을 만들지 않고 먼저 등록된 댓글을 돌려줍니다(도배 제한 횟수 미소모).
  const duplicate=await env.DB.prepare("SELECT id FROM comments WHERE post_id=? AND user_id=? AND body=? AND created_at>=datetime('now','-60 seconds') ORDER BY created_at DESC LIMIT 1").bind(postId,user.id,body).first();
  if(duplicate)return json({ok:true,id:duplicate.id,duplicate:true});
  const rate=await consumeContentRateLimit(env,user.id,"comment_create",8,300);
  if(!rate.allowed)return json({error:"댓글 작성이 너무 잦아요. 잠시 후 다시 시도해 주세요.",retryAfterSeconds:rate.retryAfterSeconds},429);
  const ipKey=await createContentIpRateLimitKey(env,request.headers.get("CF-Connecting-IP"));
  if(ipKey!==null){
   const ipRate=await consumeContentRateLimit(env,ipKey,"comment_create_ip",40,300);
   if(!ipRate.allowed)return json({error:"이 네트워크에서 댓글 작성 요청이 너무 많아요. 잠시 후 다시 시도해 주세요.",retryAfterSeconds:ipRate.retryAfterSeconds},429);
  }
  await cleanupExpiredContentRateLimits(env);
  const commentId=crypto.randomUUID();
  // 동시 중복 요청 경합 방지: 같은 내용의 최근 댓글이 없을 때만 한 문장으로 삽입합니다.
  const inserted=await env.DB.prepare("INSERT INTO comments(id,post_id,user_id,body) SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM comments WHERE post_id=? AND user_id=? AND body=? AND created_at>=datetime('now','-60 seconds')) RETURNING id").bind(commentId,postId,user.id,body,postId,user.id,body).first();
  if(!inserted){
    const existing=await env.DB.prepare("SELECT id FROM comments WHERE post_id=? AND user_id=? AND body=? AND created_at>=datetime('now','-60 seconds') ORDER BY created_at DESC LIMIT 1").bind(postId,user.id,body).first();
    if(existing)return json({ok:true,id:existing.id,duplicate:true});
    return json({error:"댓글을 등록하지 못했어요. 잠시 후 다시 시도해 주세요."},500);
  }
  return json({ok:true,id:commentId},201);
 }
 if(request.method==="DELETE"){
  const user=await currentUser(request,env);if(!user)return json({error:"로그인이 필요합니다."},401);
  let b;try{b=await request.json()}catch{b={}}
  const commentId=String(b.id||b.commentId||"");
  if(!commentId)return json({error:"삭제할 댓글을 확인해 주세요."},400);
  const comment=await env.DB.prepare("SELECT id,user_id,hidden_at FROM comments WHERE id=? AND post_id=?").bind(commentId,postId).first();
  if(!comment)return json({error:"댓글을 찾을 수 없습니다."},404);
  if(comment.user_id!==user.id && !isAdminUser(user,env))return json({error:"내 댓글만 삭제할 수 있어요."},403);
  if(comment.hidden_at && !isAdminUser(user,env))return json({error:"임시조치(숨김) 중인 댓글은 삭제할 수 없어요. 이의제기는 문의 이메일로 보내 주세요."},409);
  await env.DB.batch([
   env.DB.prepare("DELETE FROM reports WHERE comment_id=?").bind(commentId),
   env.DB.prepare("DELETE FROM comments WHERE id=? AND post_id=?").bind(commentId,postId)
  ]);
  return json({ok:true});
 }
 return json({error:"Method not allowed"},405);
}