import { currentUser, isCrossOrigin } from "../../../_lib/auth.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const reasons=["광고·홍보","비방·혐오","개인정보 노출","의료 단정·위험 정보","기타"];
export async function onRequest({request,env,params}){
 if(request.method!=="POST")return json({error:"Method not allowed"},405);
 if(isCrossOrigin(request))return json({error:"허용되지 않은 요청 출처입니다."},403);
 const user=await currentUser(request,env);if(!user)return json({error:"신고하려면 로그인해 주세요."},401);
 const postId=String(params.id||"");
 let b;try{b=await request.json()}catch{return json({error:"잘못된 요청입니다."},400)}
 const reason=reasons.includes(String(b.reason||""))?String(b.reason):"기타";
 const post=await env.DB.prepare("SELECT id,user_id FROM posts WHERE id=?").bind(postId).first();
 if(!post)return json({error:"게시글을 찾을 수 없습니다."},404);
 if(post.user_id===user.id)return json({error:"내 글은 신고할 수 없어요."},400);
 const dup=await env.DB.prepare("SELECT id FROM reports WHERE reporter_id=? AND post_id=?").bind(user.id,postId).first();
 if(dup)return json({ok:true,already:true});
 await env.DB.prepare("INSERT INTO reports(id,reporter_id,post_id,reason) VALUES(?,?,?,?)").bind(crypto.randomUUID(),user.id,postId,reason).run();
 return json({ok:true},201);
}
