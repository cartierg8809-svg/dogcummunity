import { ensureSchema, expireModeration } from "../_lib/schema.js";
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
export async function onRequest({request,env}){
 await ensureSchema(env);
 await expireModeration(env);
 if(request.method!=="GET")return json({error:"Method not allowed"},405);
 const rows=await env.DB.prepare("SELECT target_type,action,expires_at,created_at FROM moderation_actions ORDER BY created_at DESC LIMIT 50").all();
 return json({notices:rows.results||[],note:"임시조치는 최대 30일이며 기간이 지나면 자동 복원됩니다. 조치 사실은 이 공시에 게시하고, 신청인과 게시자는 문의 이메일로 처리 결과 확인과 이의제기를 할 수 있습니다."});
}
