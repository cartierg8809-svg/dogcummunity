import { currentUser, isCrossOrigin, isAdminUser, sha256 } from "../../../_lib/auth.js";
import { ensureSchema, consumeContentRateLimit } from "../../../_lib/schema.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
export async function onRequest({request,env,params}){
 await ensureSchema(env);
 if(isCrossOrigin(request))return json({error:"허용되지 않은 요청 출처입니다."},403);
 const postId=String(params.id||"");
 if(request.method==="GET"){
  const me=await currentUser(request,env);
  const rows=await env.DB.prepare("SELECT c.id,c.body,c.created_at,c.user_id,u.display_name FROM comments c JOIN users u ON u.id=c.user_id WHERE c.post_id=? ORDER BY c.created_at ASC LIMIT 100").bind(postId).all();
  const admin=isAdminUser(me,env);
  return json({comments:(rows.results||[]).map(({user_id,...c})=>({...c,is_mine:!!me&&user_id===me.id,can_delete:!!me&&(user_id===me.id||admin),can_report:!!me&&user_id!==me.id&&!admin}))});
 }
 if(request.method==="POST"){
  const user=await currentUser(request,env);if(!user)return json({error:"댓글을 작성하려면 로그인해 주세요."},401);
  let b;try{b=await request.json()}catch{return json({error:"잘못된 요청입니다."},400)}
  if (b.action === "report") {
   const commentId=String(b.commentId||"");
   const reason=["광고·홍보","비방·혐오","개인정보 노출","의료 단정·위험 정보","기타"].includes(String(b.reason||""))?String(b.reason):"기타";
   const detail=String(b.detail||"").trim().slice(0,500);
   const comment=await env.DB.prepare("SELECT id,user_id FROM comments WHERE id=? AND post_id=?").bind(commentId,postId).first();
   if(!comment)return json({error:"댓글을 찾을 수 없습니다."},404);
   if(comment.user_id===user.id)return json({error:"내 댓글은 신고할 수 없어요."},400);
   const dup=await env.DB.prepare("SELECT id FROM reports WHERE reporter_id=? AND comment_id=?").bind(user.id,commentId).first();
   if(dup)return json({ok:true,already:true});
   const rate=await consumeContentRateLimit(env,user.id,"comment_report",5,3600);
   if(!rate.allowed)return json({error:"신고가 너무 잦아요. 잠시 후 다시 시도해 주세요."},429);
   await env.DB.prepare("INSERT INTO reports(id,reporter_id,comment_id,reason) VALUES(?,?,?,?)").bind(crypto.randomUUID(),user.id,commentId,detail?reason+" — "+detail:reason).run();
   return json({ok:true},201);
  }
  const body=String(b.body||"").trim();if(body.length<1||body.length>1500)return json({error:"댓글은 1~1500자로 입력해 주세요."},400);
  const post=await env.DB.prepare("SELECT id FROM posts WHERE id=?").bind(postId).first();if(!post)return json({error:"게시글을 찾을 수 없습니다."},404);
  const rate=await consumeContentRateLimit(env,user.id,"comment_create",8,300);
  if(!rate.allowed)return json({error:"댓글 작성이 너무 잦아요. 잠시 후 다시 시도해 주세요.",retryAfterSeconds:rate.retryAfterSeconds},429);
  const ip=request.headers.get("CF-Connecting-IP");
  if(ip){
   const ipRate=await consumeContentRateLimit(env,"ip:"+await sha256("content-ip:"+ip),"comment_create_ip",40,300);
   if(!ipRate.allowed)return json({error:"이 네트워크에서 댓글 작성 요청이 너무 많아요. 잠시 후 다시 시도해 주세요.",retryAfterSeconds:ipRate.retryAfterSeconds},429);
  }
  const commentId=crypto.randomUUID();await env.DB.prepare("INSERT INTO comments(id,post_id,user_id,body) VALUES(?,?,?,?)").bind(commentId,postId,user.id,body).run();
  return json({ok:true,id:commentId},201);
 }
 if(request.method==="DELETE"){
  const user=await currentUser(request,env);if(!user)return json({error:"로그인이 필요합니다."},401);
  let b;try{b=await request.json()}catch{b={}}
  const commentId=String(b.id||b.commentId||"");
  if(!commentId)return json({error:"삭제할 댓글을 확인해 주세요."},400);
  const comment=await env.DB.prepare("SELECT id,user_id FROM comments WHERE id=? AND post_id=?").bind(commentId,postId).first();
  if(!comment)return json({error:"댓글을 찾을 수 없습니다."},404);
  if(comment.user_id!==user.id && !isAdminUser(user,env))return json({error:"내 댓글만 삭제할 수 있어요."},403);
  await env.DB.batch([
   env.DB.prepare("DELETE FROM reports WHERE comment_id=?").bind(commentId),
   env.DB.prepare("DELETE FROM comments WHERE id=? AND post_id=?").bind(commentId,postId)
  ]);
  return json({ok:true});
 }
 return json({error:"Method not allowed"},405);
}