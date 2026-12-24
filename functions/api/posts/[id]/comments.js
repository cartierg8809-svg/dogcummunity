import { currentUser, isCrossOrigin, isAdminUser } from "../../../_lib/auth.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
export async function onRequest({request,env,params}){
 if(isCrossOrigin(request))return json({error:"허용되지 않은 요청 출처입니다."},403);
 const postId=String(params.id||"");
 if(request.method==="GET"){
  const me=await currentUser(request,env);
  const rows=await env.DB.prepare("SELECT c.id,c.body,c.created_at,c.user_id,u.display_name FROM comments c JOIN users u ON u.id=c.user_id WHERE c.post_id=? ORDER BY c.created_at ASC LIMIT 100").bind(postId).all();
  const admin=isAdminUser(me,env);
  return json({comments:(rows.results||[]).map(({user_id,...c})=>({...c,is_mine:!!me&&(user_id===me.id||admin)}))});
 }
 if(request.method==="POST"){
  const user=await currentUser(request,env);if(!user)return json({error:"댓글을 작성하려면 로그인해 주세요."},401);
  let b;try{b=await request.json()}catch{return json({error:"잘못된 요청입니다."},400)}
  const body=String(b.body||"").trim();if(body.length<1||body.length>1500)return json({error:"댓글은 1~1500자로 입력해 주세요."},400);
  const post=await env.DB.prepare("SELECT id FROM posts WHERE id=?").bind(postId).first();if(!post)return json({error:"게시글을 찾을 수 없습니다."},404);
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
  await env.DB.prepare("DELETE FROM comments WHERE id=? AND post_id=?").bind(commentId,postId).run();
  return json({ok:true});
 }
 return json({error:"Method not allowed"},405);
}