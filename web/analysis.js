import {CITY,simulate,optimize,recoveryPlan} from './model.js';

export function validateRun(x) {
 const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
 if(!x||!Array.isArray(x.outages)||x.outages.length>15||
    new Set(x.outages).size!==x.outages.length||
    x.outages.some(id=>!CITY.some(n=>n.id===id))||
    !integer(x.budget,20)||!integer(x.seed,4294967295)||!integer(x.chance,100))
   throw new Error('Invalid scenario');
 const {outages,budget,seed,chance}=x;
 return {outages,budget,seed,chance};
}

// One stream of shocks for all comparisons. Protection prevents direct damage only.
export function analyze(input,progress=()=>{}) {
 const config=validateRun(input),{outages,budget,seed,chance}=config;
 const simulation=simulate(CITY,outages);
 const exact=optimize(CITY,outages,budget);
 const greedy=recoveryPlan(CITY,outages,budget);
 const trials=1000,loss=CITY.map(()=>0),offline=CITY.map(()=>0),affected=CITY.map(()=>0);
 let state=seed,sum=0,below=0;
 const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
 const cache=new Map();
 function evaluate(ids){
  const key=ids.join(',');
  if(!cache.has(key)){
   const {metrics:{capacity},health}=simulate(CITY,ids);
   cache.set(key,{capacity,health});
  }
  return cache.get(key);
 }
 for(let t=1;t<=trials;t++){
  const damage=outages.filter(()=>random()*100<chance);
  const {capacity,health}=evaluate(damage);
  sum+=capacity;
  if(capacity<.5)below++;
  CITY.forEach(({id},i)=>{
   if(!health[id])offline[i]++;
   if(health[id]<1)affected[i]++;
   if(damage.includes(id))loss[i]+=evaluate(damage.filter(d=>d!==id)).capacity-capacity;
  });
  if(t%100===0)progress(t);
 }
 const risks=CITY.map(({id,name,effort},i)=>({id,name,effort,offline:offline[i]/trials,
  affected:affected[i]/trials,gain:loss[i]/trials})).sort((a,b)=>b.affected-a.affected||b.offline-a.offline);
 const protection=risks.filter(n=>n.effort<=budget&&n.gain>0).sort((a,b)=>b.gain-a.gain||a.effort-b.effort)[0]||null;
 return {config,simulation,exact,greedy,trials,mean:sum/trials,below:below/trials,risks,protection};
}

// ASCII-only PDF with fixed layout. All labels come from the built-in city.
export function makePDF(r){
 const percent=x=>(100*x).toFixed(1)+'%';
 let stream='';
 function line(y,text,size=11,x=36){
  stream+='BT /F '+size+' Tf '+x+' '+y+' Td ('+text.replace(/[()\\]/g,'\\$&')+') Tj ET\n';
 }
 line(790,'ResiliGraph   /   Scenario assessment',22);
 line(765,'Synthetic infrastructure   |   Planning exercise only   |   Model v5');
 line(733,'Recovery with all selected outages',15);
 line(710,'Initial capacity '+percent(r.simulation.metrics.capacity)+'     Greedy '+percent(r.greedy.end)+'     Optimal '+percent(r.exact.end));
 line(690,'Effort '+r.exact.used+' of '+r.config.budget+'    /    '+r.exact.checked+' affordable combinations');
 line(666,'Optimal repairs (facility IDs)',12);
 for(let i=0;i<r.exact.best.length;i+=6)line(647-i*3,r.exact.best.slice(i,i+6).join(', '));
 if(!r.exact.best.length)line(647,'None');
 line(580,'Risk analysis   /   1,000 trials',15);
 line(558,'Each marked facility fails independently with '+r.config.chance+'% probability. Seed '+r.config.seed);
 line(537,'Mean capacity '+percent(r.mean)+'     Chance of less than half service '+percent(r.below));
 line(513,r.protection?'Protect '+r.protection.name+' for an estimated '+(r.protection.gain*100).toFixed(1)+' point gain.':'No affordable single protection improves the sample.');
 line(493,'Assumes direct damage prevention costs the same effort as repair.',10);
 ['Facility','Exposed','Offline','Impaired or offline'].forEach((s,i)=>line(458,s,11,[36,205,305,405][i]));
 r.risks.forEach((n,i)=>[n.name,r.config.outages.includes(n.id)?'Yes':'No',percent(n.offline),percent(n.affected)].forEach((s,j)=>line(433-i*23,s,11,[36,205,305,405][j])));
 line(60,'Capacity uses relative service weights. Probabilities are hypothetical and uncalibrated.',10);
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'];
 let pdf='%PDF-1.4\n',xref='xref\n0 6\n0000000000 65535 f \n';
 objects.forEach((s,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+s+'\nendobj\n'});
 return pdf+xref+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n';
}
