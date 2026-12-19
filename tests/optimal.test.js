import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CITY,PRESETS,simulate,optimize,recoveryPlan} from '../web/model.js';
test('exact search agrees with independent enumeration through the original simulator',()=>{
 for(const damaged of [...PRESETS.map(p=>p.outages),['plant','grid','backup','tower','dispatch','pump'],['grid','plant','network','bridge','backup','hospital','clinic']]){
  for(let budget=0;budget<=20;budget++){
   let best=-1,used=Infinity,count=0;
   for(let mask=0;mask<2**damaged.length;mask++){
    const left=damaged.filter((_,i)=>!(mask&(1<<i)));
    const effort=damaged.reduce((sum,id,i)=>sum+((mask&(1<<i))?CITY.find(n=>n.id===id).effort:0),0);
    if(effort>budget)continue;
    count++;
    const cap=simulate(CITY,left).metrics.capacity;
    if(cap>best||cap===best&&effort<used){best=cap;used=effort}
   }
   const p=optimize(CITY,damaged,budget);
   assert.equal(p.end,best);assert.equal(p.used,used);assert.equal(p.checked,count);
   assert.ok(p.end>=recoveryPlan(CITY,damaged,budget).end);
  }
 }
});
test('both methods spend four effort units in the challenge',()=>{
 const d=PRESETS.find(p=>p.id==='challenge').outages;
 const a=optimize(CITY,d,4),g=recoveryPlan(CITY,d,4);
 assert.equal(a.used,4);assert.equal(g.used,4);assert.equal(a.checked,5);
 assert.deepEqual(a.best,['grid']);assert.equal(((a.end-g.end)*100).toFixed(1),'35.1');
});
test('full city, zero budget and invalid duplicate outages',()=>{
 const d=CITY.map(n=>n.id);
 assert.equal(optimize(CITY,d,0).end,0);assert.equal(optimize(CITY,d,100).checked,32768);
 assert.equal(optimize(CITY,['bad','grid','grid'],4).end,1);
});
