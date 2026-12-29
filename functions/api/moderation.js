import { ensureSchema } from "../_lib/schema.js";
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
export async function onRequest({request,env}){
 await ensureSchema(env);
 if(request.method!=="GET")return json({error:"Method not allowed"},405);
 const rows=await env.DB.prepare("SELECT target_type,action,expires_at,created_at FROM moderation_actions ORDER BY created_at DESC LIMIT 50").all();
 return json({notices:rows.results||[],note:"임시조치는 최대 30일이며, 신청인과 게시자에게 처리 결과를 알리고 이의제기를 받습니다."});
}
