import { currentUser, isCrossOrigin } from "../_lib/auth.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const categories=["질문·고민","건강·영양","훈련·산책","일상·놀이","미용·용품","입양·생활팁","기타"];
export async function onRequest({request,env}) {
  if(isCrossOrigin(request))return json({error:"허용되지 않은 요청 출처입니다."},403);
  if(request.method==="GET"){
    const url=new URL(request.url), q=(url.searchParams.get("q")||"").trim().slice(0,80), category=url.searchParams.get("category");
    const me=await currentUser(request,env);
    let sql="SELECT p.id,p.user_id,p.category,p.title,p.body,p.created_at,u.display_name,(SELECT COUNT(*) FROM comments c WHERE c.post_id=p.id) comment_count,(SELECT COUNT(*) FROM reactions r WHERE r.post_id=p.id) reaction_count FROM posts p JOIN users u ON u.id=p.user_id";
    const clauses=[], binds=[];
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
    const postId=crypto.randomUUID();
    await env.DB.prepare("INSERT INTO posts(id,user_id,category,title,body) VALUES(?,?,?,?,?)").bind(postId,user.id,category,title,body).run();
    return json({ok:true,id:postId},201);
  }
  if(request.method==="PATCH"||request.method==="DELETE"){
    let b={};try{b=await request.json()}catch{}
    const id=String(b.id||new URL(request.url).searchParams.get("id")||"");
    const post=await env.DB.prepare("SELECT id,user_id FROM posts WHERE id=?").bind(id).first();
    if(!post)return json({error:"글을 찾을 수 없어요."},404);
    if(post.user_id!==user.id)return json({error:"내 글만 수정·삭제할 수 있어요."},403);
    if(request.method==="DELETE"){
      await env.DB.batch([
        env.DB.prepare("DELETE FROM comments WHERE post_id=?").bind(id),
        env.DB.prepare("DELETE FROM reactions WHERE post_id=?").bind(id),
        env.DB.prepare("DELETE FROM reports WHERE post_id=?").bind(id),
        env.DB.prepare("DELETE FROM posts WHERE id=?").bind(id)
      ]);
      return json({ok:true});
    }
    const title=String(b.title||"").trim(), body=String(b.body||"").trim(), category=String(b.category||"기타");
    if(title.length<2||title.length>100||body.length<2||body.length>5000||!categories.includes(category))return json({error:"제목, 내용 또는 카테고리를 확인해 주세요."},400);
    await env.DB.prepare("UPDATE posts SET category=?,title=?,body=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(category,title,body,id).run();
    return json({ok:true,id});
  }
  return json({error:"Method not allowed"},405);
}