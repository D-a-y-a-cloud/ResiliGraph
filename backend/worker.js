// Bundled with the shared model and static assets by build.mjs.
const headers={'cache-control':'no-store','x-content-type-options':'nosniff'};
const json=(data,status=200)=>Response.json(data,{headers,status});
const schema='CREATE TABLE IF NOT EXISTS runs (owner TEXT NOT NULL, id TEXT NOT NULL, created INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(owner,id))';
async function database(env){
 await env.DB.prepare(schema).run();
 return env.DB;
}
async function save(db,owner,r){
 const data=JSON.stringify({config:r.config,mean:r.mean,end:r.exact.end});
 await db.batch([
  db.prepare('INSERT INTO runs VALUES (?,?,?,?)').bind(owner,crypto.randomUUID(),Date.now(),data),
  db.prepare('DELETE FROM runs WHERE owner=? AND id IN (SELECT id FROM runs WHERE owner=? ORDER BY created DESC,id DESC LIMIT -1 OFFSET 20)').bind(owner,owner)
 ]);
}
async function handle(req,env){
 const url=new URL(req.url),path=url.pathname;
 if(Object.hasOwn(assets,path)&&req.method==='GET'){
  const [type,content]=assets[path];
  return new Response(content,{headers:{'content-type':type+'; charset=utf-8','cache-control':'no-cache','x-content-type-options':'nosniff'}});
 }
 if(path==='/api/health'&&req.method==='GET'){
  await database(env);
  return json({ok:true,storage:'D1',transport:'stream',version:5});
 }
 if(!['/api/history','/api/analysis','/api/report','/api/simulate'].includes(path))return json({error:'Not found'},404);
 const owner=req.headers.get('x-workspace')||'';
 if(!/^[0-9a-f]{64}$/.test(owner))return json({error:'Workspace key required'},401);
 if(path==='/api/history'){
  const db=await database(env);
  if(req.method==='DELETE'){await db.prepare('DELETE FROM runs WHERE owner=?').bind(owner).run();return json([])}
  if(req.method!=='GET')return json({error:'Method not allowed'},405);
  const rows=await db.prepare('SELECT created,data FROM runs WHERE owner=? ORDER BY created DESC,id DESC LIMIT 20').bind(owner).all();
  return json(rows.results.map(row=>({created:row.created,...JSON.parse(row.data)})));
 }
 if(req.method!=='POST')return json({error:'POST required'},405);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'Expected JSON'},415);
 if(Number(req.headers.get('content-length'))>2048)return json({error:'Request too large'},413);
 let config;
 try{
  const reader=req.body.getReader(),decoder=new TextDecoder();
  let raw='',size=0;
  for(;;){const {value,done}=await reader.read();if(done)break;
   if((size+=value.length)>2048){await reader.cancel();return json({error:'Request too large'},413)}
   raw+=decoder.decode(value,{stream:true});
  }
  config=validateRun(JSON.parse(raw+decoder.decode()));
 }catch{return json({error:'Invalid simulation settings'},422)}
 if(path==='/api/simulate')return json(simulate(CITY,config.outages));
 if(path==='/api/report')return new Response(makePDF(analyze(config)),{headers:{...headers,'content-type':'application/pdf','content-disposition':'attachment; filename="ResiliGraph.pdf"'}});
 const db=await database(env);
 const stream=new ReadableStream({async start(controller){
  const send=obj=>controller.enqueue(new TextEncoder().encode(JSON.stringify(obj)+'\n'));
  try{
   const result=analyze(config,progress=>send({progress}));
   await save(db,owner,result);
   send({result});
  }catch{send({error:'Could not complete run'})}
  finally{controller.close()}
 }});
 return new Response(stream,{headers:{...headers,'content-type':'application/x-ndjson'}});
}
export default {async fetch(req,env){
 try{return await handle(req,env)}catch{return json({error:'Service unavailable'},503)}
}};
