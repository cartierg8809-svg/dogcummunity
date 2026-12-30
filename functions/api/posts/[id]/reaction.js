import { currentUser, isCrossOrigin } from "../../../_lib/auth.js";
import { ensureSchema, consumeContentRateLimit, cleanupExpiredContentRateLimits } from "../../../_lib/schema.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
export async function onRequest({request,env,params}){
 await ensureSchema(env);
 if(request.method!=="POST")return json({error:"Method not allowed"},405);
 if(isCrossOrigin(request))return json({error:"허용되지 않은 요청 출처입니다."},403);
 const user=await currentUser(request,env);if(!user)return json({error:"공감하려면 로그인해 주세요."},401);
 const postId=String(params.id||"");
 const rate=await consumeContentRateLimit(env,user.id,"reaction",30,60);
 if(!rate.allowed)return json({error:"공감이 너무 잦아요. 잠시 후 다시 시도해 주세요.",retryAfterSeconds:rate.retryAfterSeconds},429);
 await cleanupExpiredContentRateLimits(env);
 const post=await env.DB.prepare("SELECT id,hidden_at FROM posts WHERE id=?").bind(postId).first();if(!post||post.hidden_at)return json({error:"게시글을 찾을 수 없습니다."},404);
 // 동시 연타 경합 방지: 삭제·삽입을 각각 원자 문장으로 처리하고,
 // 동시 요청이 먼저 삽입한 경우 기본키 충돌로 실패하지 않고 공감 상태로 답합니다.
 const deleted=await env.DB.prepare("DELETE FROM reactions WHERE user_id=? AND post_id=? RETURNING post_id").bind(user.id,postId).first();
 let liked=false;
 if(!deleted){
  const inserted=await env.DB.prepare("INSERT INTO reactions(user_id,post_id) VALUES(?,?) ON CONFLICT(user_id,post_id) DO NOTHING RETURNING post_id").bind(user.id,postId).first();
  liked=true; // 직접 삽입했거나 동시 요청이 이미 공감한 상태
  void inserted;
 }
 const count=await env.DB.prepare("SELECT COUNT(*) count FROM reactions WHERE post_id=?").bind(postId).first();
 return json({liked,count:count.count});
}