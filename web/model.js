/** ResiliGraph's synthetic city and deterministic infrastructure model.
 * Dependencies point provider -> consumer. Each group is OR (max), groups are AND (min).
 * A backup can cap its contribution at 0.5. All capacities are fractions of nominal service.
 */
const g=(label,...providers)=>({label,providers:providers.map(p=>typeof p==='string'?{id:p,cap:1}:{id:p[0],cap:p[1]})});
const n=(id,name,sector,district,weight,effort,x,y,deps=[],description='')=>({id,name,sector,district,weight,effort,x,y,deps,description});
export const SECTORS={
  Power:{color:'#60a5fa',symbol:'bolt'},Water:{color:'#38bdf8',symbol:'droplet'},
  Communications:{color:'#a78bfa',symbol:'radio'},Transport:{color:'#fbbf24',symbol:'road'},
  Healthcare:{color:'#f472b6',symbol:'cross'},Emergency:{color:'#34d399',symbol:'shield'}
};
export const CITY=[
 n('grid','North substation','Power','North',8,4,0,0,[],'Primary fictional grid supply.'),
 n('backup','Local microgrid','Power','East',5,2,0,1,[],'Independent simulated backup; partial service where specified.'),
 n('reservoir','Reservoir','Water','West',3,2,0,2,[],'Raw water source.'),
 n('bridge','River crossing','Transport','South',4,1,0,3,[],'One of two modeled access routes.'),
 n('bypass','Ring road','Transport','East',3,2,0,4,[],'Alternative transport corridor.'),
 n('plant','Treatment plant','Water','North',8,3,1,0,[g('Electricity','grid',['backup',0.5]),g('Raw water','reservoir')],'Processes water for downstream services.'),
 n('tower','Mobile tower','Communications','Central',6,2,1,1,[g('Electricity','grid','backup')],'Independent backup keeps the tower online.'),
 n('dispatch','Transit depot','Transport','South',5,2,1,3,[g('Road access','bridge','bypass'),g('Power','grid',['backup',0.5])],'Coordinates modeled local transit.'),
 n('pump','Water pumping','Water','Central',8,3,2,0,[g('Treated water','plant'),g('Electricity','grid',['backup',0.5])],'Distributes treated water.'),
 n('network','Data hub','Communications','Central',7,3,2,1,[g('Network','tower'),g('Electricity','grid',['backup',0.5])],'Connects essential services.'),
 n('clinic','Community clinic','Healthcare','West',7,2,3,0,[g('Water','pump'),g('Communication','network'),g('Power','grid',['backup',0.5])],'Neighborhood healthcare facility.'),
 n('hospital','City hospital','Healthcare','Central',10,4,3,1,[g('Water','pump'),g('Power','grid','backup'),g('Communication','network')],'Critical simulated healthcare service.'),
 n('shelter','Relief shelter','Emergency','East',8,2,3,2,[g('Water','pump'),g('Access','dispatch'),g('Communication','tower')],'Simulated temporary relief center.'),
 n('rescue','Response center','Emergency','South',9,3,3,3,[g('Communications','network'),g('Access','dispatch')],'Coordinates modeled response operations.'),
 n('supplies','Supply hub','Emergency','West',6,1,3,4,[g('Access','dispatch'),g('Power','grid',['backup',0.5])],'Simulated resource distribution site.')
];
export const PRESETS=[
 {id:'flood',name:'River flood',description:'A fictional flood damages the primary electrical supply, treatment plant and river crossing.',outages:['grid','plant','bridge'],budget:3},
 {id:'power',name:'Grid disruption',description:'Primary grid supply fails; the independent microgrid provides limited backup.',outages:['grid'],budget:4},
 {id:'storm',name:'Severe storm',description:'Simultaneous fictional power, communications and transportation failures.',outages:['grid','tower','bypass'],budget:5},
 {id:'dual',name:'Compound outage',description:'Two power sources and an access route are unavailable. Test dependency redundancy.',outages:['grid','backup','bridge'],budget:4},
 {id:'challenge',name:'Four-unit challenge',description:'Two power sources and the ring road are offline. Which repairs bring back the most service?',outages:['grid','backup','bypass'],budget:4},
 {id:'clear',name:'Healthy baseline',description:'No directly damaged facilities. All modeled services are available.',outages:[],budget:4}
];
export const ESC=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const status=v=>v===0?'Offline':v<1?'Degraded':'Operational';
export const statusKey=v=>v===0?'offline':v<1?'degraded':'operational';
export const pct=v=>Math.round(v*100);
export function validate(nodes){
 const ids=new Set(nodes.map(n=>n.id));
 if(ids.size!==nodes.length) throw new Error('Duplicate facility ID');
 for(const n of nodes){
  if(!Number.isFinite(n.weight)||n.weight<=0||!Number.isInteger(n.effort)||n.effort<=0) throw new Error('Invalid weight or recovery effort');
  for(const group of n.deps){if(!group.providers.length) throw new Error('Empty dependency group');for(const p of group.providers){
   if(!ids.has(p.id)||![0.5,1].includes(p.cap)) throw new Error('Invalid dependency');
  }}
 }
}
export function simulate(nodes,damaged=[]){
 validate(nodes);
 const ids=new Set(nodes.map(n=>n.id));const direct=new Set(damaged.filter(id=>ids.has(id)));
 let health=Object.fromEntries(nodes.map(n=>[n.id,direct.has(n.id)?0:1]));
 const frames=[{health:{...health},changed:[...direct],round:0}];
 // Every transition lowers one of the three discrete states (1, 0.5, 0).
 // Synchronous monotone updates converge within 2V changes + stability check.
 for(let round=1;round<=2*nodes.length+1;round++){
  const next={...health},changed=[];
  for(const n of nodes){
   let value=direct.has(n.id)?0:1;
   for(const group of n.deps) value=Math.min(value,Math.max(...group.providers.map(p=>Math.min(health[p.id],p.cap))));
   next[n.id]=Math.min(value,health[n.id]);
   if(next[n.id]!==health[n.id]) changed.push(n.id);
  }
  if(!changed.length){return {health,frames,direct:[...direct],metrics:metrics(nodes,health,direct)};}
  health=next;frames.push({health:{...health},changed,round});
 }
 throw new Error('Unexpected non-convergence');
}
export function metrics(nodes,health,direct=new Set()){
 const total=nodes.reduce((s,n)=>s+n.weight,0);
 const service=nodes.reduce((s,n)=>s+n.weight*health[n.id],0);
 const offline=nodes.filter(n=>health[n.id]===0).length;
 const degraded=nodes.filter(n=>health[n.id]===0.5).length;
 const critical=nodes.filter(n=>n.weight>=8&&health[n.id]<1).length;
 const sectors=Object.keys(SECTORS).map(name=>{
  const group=nodes.filter(n=>n.sector===name);const w=group.reduce((s,n)=>s+n.weight,0);
  return {name,capacity:w?group.reduce((s,n)=>s+n.weight*health[n.id],0)/w:1,affected:group.filter(n=>health[n.id]<1).length,count:group.length};
 });
 return {capacity:total?service/total:1,service,total,offline,degraded,operational:nodes.length-offline-degraded,affected:offline+degraded,critical,direct:direct.size,indirect:nodes.filter(n=>health[n.id]<1&&!direct.has(n.id)).length,sectors};
}
export function explain(nodes,result,id){
 const node=nodes.find(n=>n.id===id);if(!node)return [];
 if(result.direct.includes(id))return ['Registered direct outage.'];
 const reason=node.deps.map(group=>{
 const items=group.providers.map(p=>({name:nodes.find(n=>n.id===p.id).name,v:Math.min(result.health[p.id],p.cap),cap:p.cap}));
 return {label:group.label,value:Math.max(...items.map(p=>p.v)),items};
 });
 return reason;
}
export function compareRepairs(nodes,damaged){
 const base=simulate(nodes,damaged);
 return base.direct.map(id=>{
  const node=nodes.find(n=>n.id===id);const next=simulate(nodes,base.direct.filter(x=>x!==id));
  const gain=next.metrics.capacity-base.metrics.capacity;
  return {id,name:node.name,effort:node.effort,gain,score:gain/node.effort,newCapacity:next.metrics.capacity,improved:nodes.filter(n=>next.health[n.id]>base.health[n.id]).map(n=>n.name),criticalRecovered:base.metrics.critical-next.metrics.critical};
 }).sort((a,b)=>b.score-a.score||b.gain-a.gain||a.effort-b.effort||a.id.localeCompare(b.id));
}
export function recoveryPlan(nodes,damaged,budget=4,strategy='greedy'){
 let left=simulate(nodes,damaged).direct,remaining=Math.max(0,Math.floor(budget));const steps=[];
 const start=simulate(nodes,left);let current=start;
 while(left.length&&remaining>0){
  let choices=compareRepairs(nodes,left).filter(x=>x.effort<=remaining);
  if(strategy==='baseline')choices.sort((a,b)=>a.effort-b.effort||a.id.localeCompare(b.id));
  if(!choices.length)break;
  // A zero-gain action may unlock a later action (complementarity); include it if affordable.
  const choice=choices[0];remaining-=choice.effort;left=left.filter(x=>x!==choice.id);current=simulate(nodes,left);
  steps.push({...choice,capacity:current.metrics.capacity,remaining,outages:[...left]});
 }
 return {start:start.metrics.capacity,end:current.metrics.capacity,used:Math.max(0,Math.floor(budget))-remaining,remaining,steps,final:current};
}
export function criticalNodes(nodes){
 const base=simulate(nodes,[]).metrics.capacity;
 return nodes.map(n=>{const r=simulate(nodes,[n.id]);return {id:n.id,name:n.name,loss:base-r.metrics.capacity,affected:r.metrics.affected,indirect:r.metrics.indirect};}).sort((a,b)=>b.loss-a.loss||a.id.localeCompare(b.id));
}

// Exhaustive repair-set search for the small fictional fixture.
// Compile the same max/min update rule to integer indices for repeated trials.
export function optimize(nodes,damaged,budget){
 validate(nodes);
 const limit=Math.max(0,Math.floor(budget));
 if(!Number.isFinite(limit))throw new Error('Invalid effort budget');
 const ids=new Map(nodes.map((n,i)=>[n.id,i]));
 const broken=nodes.filter(n=>damaged.includes(n.id));
 if(broken.length>15)throw new Error('Exact search supports up to 15 damaged facilities');
 const groups=nodes.map(n=>n.deps.map(g=>g.providers.map(p=>({i:ids.get(p.id),cap:p.cap}))));
 const start=new Float64Array(nodes.length).fill(1), work=start.slice();
 for(const n of broken)start[ids.get(n.id)]=0;
 let gain=-1,used=0,checked=0,best=[],trial=[];
 function search(first,cost){
  checked++;
  work.set(start);
  // Monotone in-place iteration reaches the same greatest fixed point.
  let changed;
  do{
   changed=false;
   for(let i=0;i<nodes.length;i++){
    if(!work[i])continue;
    for(const group of groups[i]){
     let v=0;
     for(const p of group)v=Math.max(v,Math.min(work[p.i],p.cap));
     if(v<work[i]){work[i]=v;changed=true}
    }
   }
  }while(changed);
  let score=0;
  for(let i=0;i<nodes.length;i++)score+=work[i]*nodes[i].weight;
  if(score>gain||(score===gain&&cost<used)){
   gain=score;used=cost;best=trial.slice();
  }
  for(let i=first;i<broken.length;i++){
   const n=broken[i],idx=ids.get(n.id);
   if(cost+n.effort>limit)continue;
   start[idx]=1;trial.push(n.id);search(i+1,cost+n.effort);trial.pop();start[idx]=0;
  }
 }
 search(0,0);
 const final=simulate(nodes,damaged.filter(x=>!best.includes(x)));
 if(Math.abs(final.metrics.service-gain)>1e-8)throw new Error('Disagreement between solvers');
 return {best,checked,used,remaining:limit-used,end:final.metrics.capacity,final};
}
