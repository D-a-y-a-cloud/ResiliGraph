import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from '../dist/server/index.js';
import {analyze} from '../web/analysis.js';
import {simulate,CITY} from '../web/model.js';
const sql=new DatabaseSync(':memory:');
const DB={prepare(q){
 const query=sql.prepare(q);
 let args=[];
 return {bind(...values){args=values;return this},run(){return query.run(...args)},all(){return {results:query.all(...args)}}};
},batch:queries=>queries.map(q=>q.run())};
const config={outages:['grid','plant','bridge'],budget:3,chance:60,seed:42};
const call=(path,body,key='a'.repeat(64),method=body?'POST':'GET')=>worker.fetch(new Request('https://demo/api/'+path,{method,body:body&&JSON.stringify(body),headers:{'Content-Type':'application/json','X-Workspace':key}}),{DB});
test('probability endpoints and paired protection effect',()=>{
 assert.equal(analyze({...config,chance:0}).mean,1);
 const r=analyze({...config,chance:100});
 assert.ok(Math.abs(r.mean-r.simulation.metrics.capacity)<1e-10);
 for(const n of r.risks)assert.ok(Math.abs(n.gain-(simulate(CITY,config.outages.filter(x=>x!==n.id)).metrics.capacity-r.mean))<1e-9);
 assert.equal(analyze({...config,budget:0}).protection,null);
});
test('Worker validates input, streams trials, saves per workspace and generates PDF',async()=>{
 assert.equal((await call('health')).status,200);
 assert.equal((await call('analysis',config,'')).status,401);
 for(const invalid of [{chance:101},{seed:-1},{outages:['missing']},{outages:['grid','grid']},{budget:21}])
  assert.equal((await call('analysis',{...config,...invalid})).status,422);
 assert.deepEqual(await (await call('simulate',config)).json(),simulate(CITY,config.outages));
 const rows=(await (await call('analysis',config)).text()).trim().split('\n').map(s=>JSON.parse(s));
 assert.equal(rows.length,11);
 assert.deepEqual(rows.at(-1).result,analyze(config));
 assert.equal((await (await call('history')).json()).length,1);
 assert.deepEqual(await (await call('history',null,'b'.repeat(64))).json(),[]);
 assert.match(await (await call('report',config)).text(),/^%PDF/);
 await call('history',null,undefined,'DELETE');
 assert.deepEqual(await (await call('history')).json(),[]);
});
