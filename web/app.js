import {cityScene} from './city.js';
import {analyze,makePDF} from './analysis.js';
import {optimize,CITY,SECTORS,PRESETS,ESC,status,statusKey,pct,simulate,explain,compareRepairs,recoveryPlan,criticalNodes} from './model.js';
const root=document.querySelector('#app'),nav=document.querySelector('#nav'),toast=document.querySelector('#toast'),dialog=document.querySelector('#dialog');
const icon=(name)=>{const paths={pause:'<path d="M8 5v14M16 5v14"/>',overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',graph:'<circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M7 8l4 7m6-7-4 7M8 6h8"/>',map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',recover:'<path d="M3 12h4l3-7 4 14 3-7h4"/><path d="M3 3v18h18"/>',scenario:'<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="17" r="2" fill="currentColor"/>',reports:'<path d="M6 3h9l4 4v14H6zM15 3v5h4M9 12h7m-7 4h7"/>',bolt:'<path d="m13 2-9 12h7l-1 8 10-12h-8z"/>',droplet:'<path d="M12 3c-2 4-7 9-7 13a7 7 0 0 0 14 0c0-4-5-9-7-13z"/>',radio:'<circle cx="12" cy="10" r="2"/><path d="M8 7a5 5 0 0 0 0 6m8-6a5 5 0 0 1 0 6M5 4a9 9 0 0 0 0 12m14-12a9 9 0 0 1 0 12M12 12v9"/>',road:'<path d="M8 3 4 21m12-18 4 18m-8-18v4m0 3v4m0 3v4"/>',cross:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',shield:'<path d="M12 3 4 6v6c0 4 3 7 8 9 5-2 8-5 8-9V6z"/><path d="m8 12 3 3 5-6"/>',activity:'<path d="M3 12h4l3-7 4 14 3-7h4"/>',alert:'<path d="m12 3 10 17H2zM12 9v4m0 3v1"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',play:'<path d="m8 5 11 7-11 7z"/>',reset:'<path d="M3 12a9 9 0 1 1 3 7M3 4v8h8"/>',plus:'<path d="M12 5v14M5 12h14"/>',check:'<path d="m5 12 4 4 10-10"/>'};return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.activity)+'</svg>';};
const pages=[['overview','Overview','overview'],['graph','Dependencies','graph'],['map','City map','map'],['recovery','Recovery','recover'],['scenarios','Scenarios','scenario'],['risk','Risk lab','scenario'],['reports','Reports','reports']];
const clone=p=>({...p,outages:[...p.outages]});
const storageKey='resiligraph.saved.v1';
function readSaved(){try{const raw=JSON.parse(localStorage.getItem(storageKey)||'[]');return Array.isArray(raw)?raw.filter(x=>x&&typeof x.name==='string'&&x.name.trim()&&typeof x.id==='string'&&x.id.startsWith('custom-')&&Array.isArray(x.outages)&&Number.isInteger(x.budget)).slice(0,40).map(x=>({...x,name:x.name.slice(0,70),description:'Saved local simulation.',outages:[...new Set(x.outages.filter(id=>CITY.some(n=>n.id===id)))],budget:Math.min(20,Math.max(0,x.budget))})):[]}catch{return [];}}
const sectorInk={Power:'#3d59be',Water:'#127eae',Communications:'#7654a1',Transport:'#9c6000',Healthcare:'#b44463',Emergency:'#007661'};
const state={page:'overview',scenario:clone(PRESETS[0]),draft:[...PRESETS[0].outages],budget:PRESETS[0].budget,selected:'hospital',frame:null,saved:readSaved(),filter:'All',search:'',applied:[]};
const result=()=>verified&&same(verified.direct,state.scenario.outages)?verified:simulate(CITY,state.scenario.outages);
const scenarios=()=>[...PRESETS,...state.saved,...(state.scenario.id==="history"?[state.scenario]:[])];
const cap=v=>pct(v)+'%';
const gain=v=>(v>=0?'+':'')+(v*100).toFixed(1)+' pts';
const badge=v=>'<span class="tag '+statusKey(v)+'">'+status(v)+'</span>';
const bar=(v,c='var(--teal)')=>'<div class="mini-bar"><span style="width:'+Math.max(0,Math.min(100,v*100))+'%;background:'+c+'"></span></div>';
const button=(action,label,kind='secondary',ico='',data='')=>'<button type="button" class="'+kind+'" data-action="'+action+'" '+data+'>'+ (ico?icon(ico):'')+ESC(label)+'</button>';
const pagehead=(title,desc,actions='',kicker='City resilience simulator')=>'<div class="page-head"><div><div class="eyebrow">'+ESC(kicker)+'</div><h1>'+ESC(title)+'</h1><p>'+ESC(desc)+'</p></div>'+(actions?'<div class="btn-group">'+actions+'</div>':'')+'</div>';
const panelTitle=(title,desc='',actions='')=>'<div class="panel-title"><div><h2>'+ESC(title)+'</h2>'+(desc?'<p>'+ESC(desc)+'</p>':'')+'</div>'+actions+'</div>';
function showToast(msg){toast.textContent=msg;toast.className='toast visible';clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.className='toast',3600);}
function selectScenario(p){clearTrial();undo=null;state.scenario=clone(p);state.draft=[...p.outages];state.budget=p.budget;state.frame=null;state.applied=[];render();}
function setPage(p){const dest=pages.find(x=>x[0]===p)?p:'overview';state.page=dest;state.frame=null;render();window.scrollTo({top:0,behavior:'instant'});}
function saveLocal(){try{localStorage.setItem(storageKey,JSON.stringify(state.saved));return true;}catch{return false;}}
function saveScenario(name){const s={id:'custom-'+Date.now().toString(36),name:name.trim().slice(0,70),description:'Saved local simulation.',outages:[...state.scenario.outages],budget:state.budget};if(!s.name)return false;if(state.saved.length>=40){showToast('Saved scenario limit reached. Delete an old scenario first.');return false;}state.saved.push(s);const persisted=saveLocal();showToast(persisted?'Scenario saved on this device.':'Saved for this session only; storage unavailable.');return true;}
const coordinates={
  grid:[282,78],plant:[491,77],reservoir:[98,148],clinic:[106,323],supplies:[187,450],
  pump:[302,205],tower:[696,114],network:[504,211],hospital:[432,335],
  backup:[872,69],bypass:[852,216],shelter:[826,391],bridge:[267,307],dispatch:[610,439],rescue:[657,307]
};
const palette=['#d43e30','#a96a08','#007864'];
const tone=v=>palette[v*2];
const symbols={grid:'bolt',backup:'bolt',reservoir:'droplet',plant:'droplet',pump:'droplet',bridge:'road',bypass:'road',dispatch:'road',tower:'radio',network:'graph',clinic:'cross',hospital:'cross',rescue:'shield',supplies:'box',shelter:'home'};
const glyph=(name)=>({
 box:'<path d="M3 7 12 2l9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10"/>',
 home:'<path d="m2 11 10-9 10 9M5 9v12h14V9M10 21v-7h4v7"/>',
})[name]||icon(name).split('aria-hidden="true">')[1].split('</svg>')[0];
const phone=window.matchMedia?.('(max-width: 640px)');
const compactPoints={
 grid:[88,61],plant:[258,53],backup:[431,72],
 reservoir:[89,188],pump:[255,209],tower:[427,180],
 bridge:[92,321],network:[265,343],bypass:[437,312],
 clinic:[83,455],hospital:[243,466],rescue:[425,451],
 supplies:[95,584],dispatch:[263,594],shelter:[436,575]
};
function streetPlan(compact){
 const width=compact?520:970,height=compact?657:520;
 let seed=417;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 let out='<rect width="100%" height="100%" fill="#fbfaf3"/>';
 for(let i=0;i<16;i++){
   const w=width/4,h=height/4,x=i%4*w,y=Math.floor(i/4)*h;
   const angle=[-18,-18,8,23,-11,-18,8,23,28,28,-9,-9,10,28,-9,-9][i];
   out+='<svg x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" overflow="hidden"><g transform="rotate('+angle+' '+w/2+' '+h/2+')">';
   for(let a=-80;a<w+80;a+=42)for(let b=-80;b<h+80;b+=28){
     let color=rand()<.07?'#d2e5cd':['#ecebe1','#eeeae2','#e9e7df','#e5e5db'][Math.floor(rand()*4)];
     out+='<rect x="'+a+'" y="'+b+'" width="38" height="24" rx="3" fill="'+color+'"/>';
     if(rand()>.45)out+='<path d="M'+(a+5)+' '+(b+18)+'v-12h25" fill="none" stroke="#dcdcd2" stroke-width="4"/>';
   }
   out+='</g></svg>';
 }
 const parks=compact?['M-4 102L109 127 51 228H-4Z','M300 501Q358 455 411 512L404 551 309 562Z','M400 0H530V125L449 97Z']:['M-4 -4H207L142 80 67 67 30 146H-4Z','M570 0H643L633 67 549 122 529 64Z','M728 165L796 136 841 181 797 239 728 226Z','M0 377L81 402 165 526H0Z','M489 380L564 426 490 525 438 525Z','M762 482L941 427 976 533 720 530Z'];
 for(const d of parks)out+='<path d="'+d+'" fill="#c6dfbf" stroke="#bbd4b5" stroke-width="2"/>';
 const roads=compact?['M-5 45L120 127 272 121 530 206','M36 -10Q162 151 85 328T106 690','M300 -8Q224 149 282 306T246 680','M525 364Q348 369 270 471T-10 531','M-10 570L159 526 371 555 540 467','M372 -20L485 322 402 671']:['M-40 132 Q175 53 303 158 T567 126 T1000 127','M-20 380 Q151 408 300 338 T560 320 T1000 252','M115 -25 Q158 110 187 218 T124 550','M344 -20 Q307 121 365 239 T326 550','M618 -20 Q548 118 616 195 T674 540','M818 -35 Q769 165 829 315 T904 570','M-40 486 Q197 399 403 464 T996 444','M-40 41 L280 134 Q444 226 691 209 L997 291'];
 const road=d=>'<path d="'+d+'" stroke="#c8c8bd" stroke-width="10" fill="none"/><path d="'+d+'" stroke="#fffefa" stroke-width="8" fill="none"/>';
 out+=roads.map(road).join('');
 const river=compact?'M-10 268Q15 260 92 321T217 308T373 269T554 273':'M-20 232 C117 188 155 239 261 296 S410 247 503 277 S681 421 752 328 S896 294 1000 355';
 out+='<path d="'+river+'" stroke="#8bbfd9" stroke-width="42" fill="none"/><path d="'+river+'" stroke="#a6d7ee" stroke-width="39" fill="none"/>';
 out+=(compact?['M62 367l58-93','M298 213l17 130','M450 225l-16 104']:['M244 344l42-88','M477 232l-6 87','M723 307l72 52','M81 174l23 91']).map(road).join('');
 if(!compact)out+='<g font-size="13" font-weight="700" letter-spacing="3" fill="#7b857e"><text x="154" y="38">NORTH</text><text x="24" y="290">WEST</text><text x="391" y="176">CENTRAL</text><text x="884" y="154">EAST</text><text x="338" y="472">SOUTH</text></g>';
 return out;
}
const plans=[streetPlan(false),streetPlan(true)];
let angle=.51,zoom=1,view='city',timer=null;
function cityMap(r){
 const compact=!!phone?.matches;
 const points=compact?compactPoints:coordinates,basemap=plans[+compact];
 const h=r.frames[state.frame??r.frames.length-1].health;
 let lines='',markers='';
 for(const n of CITY){
   const [x,y]=points[n.id],color=tone(h[n.id]),direct=r.direct.includes(n.id);
   for(const dep of n.deps)for(const source of dep.providers){
    const [a,b]=points[source.id];
    if(h[source.id]===1||h[n.id]===1||direct)continue;
    lines+='<path d="M'+a+' '+b+' L'+x+' '+y+'" fill="none" stroke="'+tone(h[source.id])+'" stroke-width="1.8" opacity=".64" stroke-dasharray="5 6" class="flow"/>';
   }
   const labelWidth=n.name.length*7.9+22;
   markers+='<g class="pin" role="button" tabindex="0" data-node="'+n.id+'" aria-label="'+ESC(n.name+', '+status(h[n.id])+', '+cap(h[n.id])+' capacity')+'" transform="translate('+x+' '+y+')" style="color:'+color+'"><title>'+ESC(n.name)+' · '+status(h[n.id])+(direct?' · Direct outage':'')+'</title>'+
    (direct?'<circle r="37" fill="currentColor" opacity=".10"/><circle class="halo" r="29" stroke="currentColor" fill="none"/>':'')+
    '<circle r="23" fill="currentColor" opacity=".15"/><circle class="rim" r="20" fill="currentColor" stroke="#ffffff" stroke-width="3"/>'+
    '<g transform="translate(-11 -11) scale(.92)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+glyph(symbols[n.id])+'</g>'+
    '<rect x="'+(-labelWidth/2)+'" y="25" width="'+labelWidth+'" height="24" rx="4" fill="#fffefa" stroke="#d9dbd1" opacity=".98"/><text text-anchor="middle" fill="#172821" y="42" font-size="15" font-weight="700">'+ESC(n.name)+'</text></g>';
 }
 return '<div class="city-scroll"><svg role="group" aria-label="Fictional city facilities" viewBox="0 0 '+(compact?'520 657':'970 520')+'"  style="width:'+zoom*100+'%">'+basemap+lines+markers+'</svg></div>';
}
function replayBar(r){
 const index=state.frame??r.frames.length-1;
 return '<div class="playbar">'+button('replay',timer?'Pause':'Replay','ghost',timer?'pause':'play',r.frames.length===1?'disabled':'')+
 '<div class="track">'+r.frames.map((f,i)=>'<button data-action="frame" data-frame="'+i+'" class="'+(i<=index?'passed ':'')+(index===i?'now':'')+'" aria-label="View round '+i+'" title="Round '+i+'"></button>').join('')+'</div><span>Round '+index+' / '+(r.frames.length-1)+'</span></div><div class="round-note" aria-live="polite">'+(index===0?(r.direct.length?r.direct.length+' direct outages at the start of the simulation.':'All facilities are operational.'):'Round '+index+' affected '+r.frames[index].changed.map(id=>ESC(CITY.find(n=>n.id===id).name)).join(', ')+'.')+'</div>';
}
function mapPanel(r){
 return '<section class="panel map-panel"><div class="map-top"><h2>City network</h2><div class="switch">'+
 ['city','map','graph'].map(k=>button('switch',k==='city'?'3D city':k==='map'?'2D map':'Graph',view===k?'active':'','','data-view="'+k+'" aria-pressed="'+(view===k)+'"')).join('')+'</div></div>'+
 '<div class="map-body">'+(view==='city'?cityScene(CITY,r,state.frame,!!phone?.matches,zoom,angle):view==='map'?cityMap(r):graph(r))+(view!=='graph'?'<div class="zoom">'+(view==='city'?button('rotate','↻','ghost','','aria-label="Change camera angle" title="Change camera angle"'):'')+button('in','+','ghost','','aria-label="Zoom in"')+button('out','−','ghost','','aria-label="Zoom out"')+'</div>':'')+'</div>'+
 (view!=='graph'?'<div class="legend"><span><i class="dot operational-dot"></i>Operational</span><span><i class="dot degraded-dot"></i>Degraded</span><span><i class="dot offline-dot"></i>Offline</span><span><i class="ring-key"></i>Direct outage</span></div>':'')+replayBar(r)+'</section>';
}
function stopReplay(){clearInterval(timer);timer=null}
function updateMap(){
 const r=result(),prev=document.querySelector('.city-scroll,.graph-wrap');
 const left=prev?.scrollLeft||0,top=prev?.scrollTop||0;
 document.querySelector('.map-panel').outerHTML=mapPanel(r);
 const next=document.querySelector('.city-scroll,.graph-wrap');
 if(next){next.scrollLeft=left;next.scrollTop=top}
}
function play(){
 if(timer){stopReplay();updateMap();return}
 const end=result().frames.length-1;
 if(state.frame===null||state.frame>=end)state.frame=0;
 timer=setInterval(()=>{
  state.frame++;
  if(state.frame>=end)stopReplay();
  updateMap();
 },1500);
 updateMap();
}
function stats(r){
 const m=r.metrics;
 const parts=[
 ['Service capacity',cap(m.capacity),'Weighted across sectors','activity','teal'],
 ['Affected facilities',m.affected+'<em> / '+CITY.length+'</em>',m.offline+' offline · '+m.degraded+' degraded','alert','amber'],
 ['Indirect disruptions',m.indirect,m.direct+' direct '+(m.direct===1?'outage':'outages'),'graph','red'],
 ['Critical sites affected',m.critical,'Criticality score ≥ 8','shield','purple']];
 return '<div class="stat-grid">'+parts.map(([title,value,sub,symbol,color],i)=>'<section class="stat '+color+'"><div class="stat-top">'+title+'</div><div class="stat-value">'+value+'</div><small>'+sub+'</small>'+
 '<div class="stat-art">'+icon(symbol)+'</div>'+'</section>').join('')+'</div>';
}
function overview(r){
 return '<div class="page-head hero"><div><div class="edition">City resilience simulator</div><h1>'+ESC(state.scenario.name)+'</h1></div><div class="btn-group">'+button('go-risk','Risk lab','secondary','scenario')+button('challenge','Try the challenge','ghost featured','bolt')+button('go-recovery','Plan recovery','primary','recover')+'</div></div>'+
 stats(r)+'<div class="workspace-grid home">'+mapPanel(r)+controls()+'</div><div class="split"><section class="panel">'+panelTitle('Sector health','Weighted service capacity by sector')+sectorChart(r)+'</section><section class="panel">'+panelTitle('Single-repair estimates','Ranked by service gain per unit of repair effort')+repairs(r)+button('go-recovery','Compare strategies','ghost full')+'</section></div>';
}

const tooltip=n=>ESC(n.name+' · '+n.sector);
function graph(r,mode='dependency'){if(mode==='map')return cityMap(r)+'<div class="legend">Double rings mark direct outages. Dashed lines show disrupted supply.</div>';
 const frame=state.frame===null?r.frames.at(-1):r.frames[Math.min(state.frame,r.frames.length-1)],health=frame.health;
 const pos=n=>mode==='map'?districtPosition(n):{x:20+n.x*207,y:45+n.y*80};
 const positions=Object.fromEntries(CITY.map(n=>[n.id,pos(n)]));const w=810,h=455;
 const svg= '<svg viewBox="0 0 '+w+' '+h+'" role="group" aria-label="'+(mode==='map'?'Fictional infrastructure map':'Interactive infrastructure dependency graph')+'"><defs><marker id="arrow" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#6b879d"/></marker><pattern id="mapGrid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" stroke="#253b50" stroke-width="1" fill="none"/></pattern></defs>'+
 (mode==='map'?'<rect width="810" height="455" fill="#0e1e2b"/><rect width="810" height="455" fill="url(#mapGrid)"/><path d="M0 218 Q180 145 358 235 T810 220" fill="none" stroke="#23516c" stroke-width="36" opacity=".72"/><path d="M0 218 Q180 145 358 235 T810 220" fill="none" stroke="#387e9b" stroke-width="2" stroke-dasharray="5 7"/><path d="M50 80H730 M90 365H755 M240 30V420 M570 30V420" stroke="#33495b" stroke-width="8" fill="none" opacity=".55"/><text x="26" y="26" font-size="12" fill="#a8bfd2">FICTIONAL DISTRICT PLAN · NOT TO SCALE</text>':'<g font-size="11" font-weight="700" fill="#475a58" letter-spacing="1"><text x="20" y="24">SOURCE</text><text x="227" y="24">PROCESSING</text><text x="434" y="24">DISTRIBUTION</text><text x="641" y="24">ESSENTIAL SERVICES</text></g>')+
 CITY.flatMap(n=>n.deps.flatMap(dep=>dep.providers.map(p=>{const a=positions[p.id],b=positions[n.id];const degraded=health[p.id]<1;const selected=n.id===state.selected||p.id===state.selected;const x1=a.x+154,y1=a.y+26,x2=b.x,y2=b.y+26;const d=mode==='map'?'M'+(a.x+77)+' '+(a.y+26)+' L'+(b.x+77)+' '+(b.y+26):'M'+x1+' '+y1+' C'+(x1+23)+' '+y1+' '+(x2-23)+' '+y2+' '+x2+' '+y2;return '<path d="'+d+'" fill="none" stroke="'+(degraded?'#ee817d':'#5a8393')+'" stroke-width="'+(selected?2.5:1.5)+'" stroke-opacity="'+(selected?.95:.48)+'" '+(p.cap===0.5?'stroke-dasharray="5 5"':'')+' marker-end="url(#arrow)"><title>'+ESC(CITY.find(m=>m.id===p.id).name+' supplies '+n.name+' ('+dep.label+(p.cap===0.5?', partial backup':'')+')')+'</title></path>';}))).join('')+
 CITY.map(n=>{const {x,y}=positions[n.id],v=health[n.id],color=v===0?'#af2e21':v<1?'#875100':'#02644d',fill=v===0?'#fff0ec':v<1?'#fff3d6':'#e2f6ed',selected=n.id===state.selected;return '<g class="node" data-node="'+n.id+'" role="button" tabindex="0" aria-label="'+ESC(n.name+', '+status(v)+', '+cap(v)+' capacity')+'" transform="translate('+x+' '+y+')"><title>'+tooltip(n)+'</title><rect width="154" height="53" rx="8" fill="'+fill+'" stroke="'+(selected?'#184bc4':color)+'" stroke-width="'+(selected?2.2:1)+'"/><circle cx="13" cy="16" r="4" fill="'+color+'"/><text x="23" y="20" fill="#152421" font-size="12.5" font-weight="650">'+ESC(n.name)+'</text><text x="11" y="38" fill="'+color+'" font-size="11">'+status(v)+' '+cap(v)+'</text>'+(r.direct.includes(n.id)?'<rect x="126" y="28" width="20" height="17" rx="4" fill="#9b4955"/><text x="136" y="40" text-anchor="middle" font-size="9" fill="#fff">D</text>':'')+'</g>';}).join('')+'</svg>';
 return '<div class="graph-wrap">'+svg+'</div><div class="legend"><span><i class="dot operational-dot"></i> Operational</span><span><i class="dot degraded-dot"></i> Degraded</span><span><i class="dot offline-dot"></i> Offline</span><span>D = direct outage</span><span>Dashed = partial backup</span></div>';
}
const mapCoordinates={grid:[34,40],plant:[225,40],reservoir:[34,120],clinic:[34,300],supplies:[33,380],pump:[420,40],tower:[420,120],network:[420,285],hospital:[420,370],backup:[638,40],bypass:[638,120],shelter:[638,300],bridge:[225,220],dispatch:[225,300],rescue:[225,380]};
const districtPosition=n=>({x:mapCoordinates[n.id][0],y:mapCoordinates[n.id][1]});
function sectorChart(r){return '<div>'+r.metrics.sectors.map(s=>'<div class="sector-row"><div class="sector-label"><i class="dot" style="background:'+sectorInk[s.name]+'"></i>'+s.name+'</div>'+bar(s.capacity,s.capacity===0?'var(--red)':s.capacity<1?'var(--amber)':'var(--teal)')+'<b>'+cap(s.capacity)+'</b></div>').join('')+'</div>';}
function repairs(r){const a=compareRepairs(CITY,state.scenario.outages);return a.length?a.slice(0,4).map((x,i)=>'<div class="repair-row"><span class="rank">'+(i+1)+'</span><div class="repair-copy"><strong>'+ESC(x.name)+'</strong><small>'+x.effort+' effort '+(x.effort===1?'unit':'units')+' · '+x.improved.length+(x.improved.length===1?' facility':' facilities')+' improved</small></div><span class="repair-gain">'+gain(x.gain)+'</span></div>').join(''):'<p class="empty">No direct outages to restore.</p>';}
function controls(){return '<section class="panel controls-panel">'+panelTitle('Scenario settings','',button('reset','Reset','ghost','reset'))+'<div class="control-field"><label for="preset">Scenario</label><select id="preset">'+scenarios().map(p=>'<option value="'+ESC(p.id)+'" '+(p.id===state.scenario.id?'selected':'')+'>'+ESC(p.name)+'</option>').join('')+'</select><p class="scenario-info">'+ESC(state.scenario.description)+'</p></div><div class="hr"></div><div class="two-line"><h3>Direct outages</h3><span class="tag offline" id="draft-count">'+state.draft.length+' selected</span></div><div class="list-scroll check-list">'+CITY.map(n=>'<label class="check-row"><input type="checkbox" data-outage="'+n.id+'" '+(state.draft.includes(n.id)?'checked':'')+'><span>'+ESC(n.name)+'</span><span class="sector">'+ESC(n.sector)+'</span></label>').join('')+'</div><div class="hr"></div>'+button('run','Run simulation','primary full','play')+'<div class="btn-group" style="margin-top:9px">'+button('save','Save scenario','ghost full')+'</div><p class="section-note">Select direct outages, then run to update the network.</p></section>';}
function inspector(r){
 const n=CITY.find(n=>n.id===state.selected)||CITY[0],health=r.health[n.id],reason=explain(CITY,r,n.id),downstream=CITY.filter(x=>x.deps.some(g=>g.providers.some(p=>p.id===n.id)));
 return '<section class="panel inspector">'+panelTitle('Facility detail','Final state after propagation')+'<div class="facility-top"><span class="tag" style="color:'+(sectorInk[n.sector]||'#29463b')+'">'+ESC(n.sector)+'</span>'+badge(health)+'</div><h2 style="margin-top:12px">'+ESC(n.name)+'</h2><p class="small">'+ESC(n.district)+' district · '+ESC(n.description)+'</p><div class="big-health '+(health===0?'red':health<1?'amber':'green')+'">'+cap(health)+'</div>'+bar(health,health===0?'var(--red)':health<1?'var(--amber)':'var(--teal)')+'<div class="details-grid"><div class="detail"><small>Criticality weight</small><strong>'+n.weight+' / 10</strong></div><div class="detail"><small>Repair effort</small><strong>'+n.effort+(n.effort===1?' unit':' units')+'</strong></div></div><h3>Why this status?</h3>'+(r.direct.includes(n.id)?'<div class="callout"><strong>Direct outage</strong> registered by the scenario.</div>':!reason.length?'<p class="section-note">Independent source; no upstream dependencies in this model.</p>':reason.map(g=>'<div class="reason"><div class="reason-title"><span>'+ESC(g.label)+'</span><span class="'+(g.value===0?'red':g.value<1?'amber':'green')+'">'+cap(g.value)+'</span></div>'+g.items.map(p=>'<p>'+ESC(p.name)+' — '+cap(p.v)+(p.cap<1?' (backup cap)':'')+'</p>').join('')+'</div>').join(''))+'<h3 style="margin-top:15px">Direct downstream dependents</h3><p class="section-note">'+(downstream.length?downstream.map(x=>ESC(x.name)).join(', '):'No downstream facilities in this model.')+'</p><div class="btn-group" style="margin-top:15px">'+(r.direct.includes(n.id)?button('restore-one','Restore direct outage','primary','','data-id="'+n.id+'"'):button('damage-one','Register direct outage','danger','','data-id="'+n.id+'"'))+'</div></section>';
}

function graphPage(r,mode='dependency'){const currentFrame=state.frame===null?r.frames.length-1:Math.min(state.frame,r.frames.length-1);return pagehead(mode==='map'?'Infrastructure map':'Dependency graph',mode==='map'?'A schematic district plan of the fictional city. Select an asset to understand service impacts.':'Trace cascading outages round by round. Select a facility to inspect the logic behind its status.',button('go-overview','Manage outages','secondary'))+stats(r)+'<div class="workspace-grid"><section class="panel">'+panelTitle(mode==='map'?'Fictional city layout':'Live network state',mode==='map'?'Schematic only, not a geographic navigation map.':'Each arrow points from provider to dependent facility.')+graph(r,mode)+'<div class="hr"></div><div class="two-line" style="margin-bottom:10px"><h3>Propagation timeline</h3><span class="tag">Round '+currentFrame+' / '+(r.frames.length-1)+'</span></div><div class="timeline">'+r.frames.map((f,i)=>'<button class="'+(i===currentFrame?'active':'')+'" data-action="frame" data-frame="'+i+'">'+(i===0?'Direct':i===r.frames.length-1?'Round '+i+' · Final':'Round '+i)+'</button>').join('')+'</div><p class="section-note">'+(currentFrame===0?'Direct outages form the initial state.':r.frames[currentFrame].changed.map(id=>ESC(CITY.find(n=>n.id===id).name)).join(', ')+' changed status in this round.')+' Inspector and KPI summaries show the final state.</p></section>'+inspector(r)+'</div><section class="panel section-gap">'+panelTitle('Critical-node analysis','Isolated failure sensitivity from the healthy baseline; ranked by weighted service-capacity loss.')+criticalTable()+'</section>';}
function criticalTable(){return '<div class="table-wrap"><table><thead><tr><th>Facility</th><th>Sector</th><th>Capacity loss</th><th>Facilities affected</th><th>Indirect</th></tr></thead><tbody>'+criticalNodes(CITY).map(x=>'<tr><td>'+ESC(x.name)+'</td><td>'+ESC(CITY.find(n=>n.id===x.id).sector)+'</td><td class="num red">'+(x.loss*100).toFixed(1)+' pts</td><td class="num">'+x.affected+'</td><td class="num">'+x.indirect+'</td></tr>').join('')+'</tbody></table></div>';}
const facility=id=>CITY.find(n=>n.id===id);
const namesOf=ids=>ids.map(id=>ESC(facility(id).name)).join(' + ')||'No repairs';
const precision=v=>(100*v).toFixed(1)+'%';
let picks=[],revealed=false,undo=null;
function clearTrial(){picks=[];revealed=false}
function challenge(){
 const exercise=PRESETS.find(p=>p.id==='challenge');
 selectScenario(exercise);
 if(state.page!=='recovery')location.hash='recovery';
}
function scoreboard(r,exact,greedy,baseline,personal){
 const rows=[['Starting capacity',r.metrics.capacity,0,[],'#627280'],
  ['Lowest effort first',baseline.end,baseline.used,baseline.steps.map(x=>x.id),'#4766aa'],
  ['Greedy',greedy.end,greedy.used,greedy.steps.map(x=>x.id),'#7961ac']];
 if(personal)rows.push(['Your plan',personal.metrics.capacity,effort(picks),picks,'#ae6610']);
 rows.push(['Best affordable set',exact.end,exact.used,exact.best,'#08715a']);
 const gap=exact.end-greedy.end;
 return '<div class="scores">'+rows.map(([label,v,cost,ids,color])=>
  '<div class="score"><div><strong>'+label+'</strong><b style="color:'+color+'">'+precision(v)+'</b></div>'+bar(v,color)+
  (label==='Starting capacity'?'':'<p>'+namesOf(ids)+' · '+cost+' effort used</p>')+'</div>').join('')+'</div>'+
  '<div class="callout"><strong>'+ (gap>1e-9?gain(gap)+' over greedy':'Greedy matches the best capacity')+'</strong> · '+exact.checked+' affordable '+(exact.checked===1?'set':'sets')+' evaluated, including no repairs.</div>'+
  (personal?'<p class="verdict">'+(Math.abs(personal.metrics.capacity-exact.end)<1e-9?'Your plan achieved the highest available capacity.':'Your plan finished '+((exact.end-personal.metrics.capacity)*100).toFixed(1)+' points below the best capacity.')+'</p>':'');
}
function effort(ids){return ids.reduce((sum,id)=>sum+facility(id).effort,0)}
function lab(r){
 const exact=optimize(CITY,r.direct,state.budget),greedy=recoveryPlan(CITY,r.direct,state.budget),baseline=recoveryPlan(CITY,r.direct,state.budget,'baseline');
 const isGame=state.scenario.id==='challenge'&&!undo&&r.direct.length===3&&PRESETS.find(p=>p.id==='challenge').outages.every(x=>r.direct.includes(x));
 const visible=!isGame||revealed;
 const used=effort(picks),left=state.budget-used;
 const person=revealed?simulate(CITY,r.direct.filter(id=>!picks.includes(id))):null;
 const options=r.direct.map(id=>{
   const n=facility(id),on=picks.includes(id);
   return '<button class="choice '+(on?'chosen':'')+'" data-action="pick" data-id="'+id+'" aria-pressed="'+on+'" '+(!on&&n.effort>left?'disabled':'')+'><i>'+ (on?'✓':'+')+'</i><span>'+ESC(n.name)+'</span><b>'+n.effort+(n.effort===1?' unit':' units')+'</b></button>';
 }).join('');
 const improved=CITY.filter(n=>exact.final.health[n.id]>r.health[n.id]);
 const delta=exact.end-baseline.end;
 const why=improved.map(n=>'<div class="change"><span>'+ESC(n.name)+'</span><span>'+cap(r.health[n.id])+' → <b>'+cap(exact.final.health[n.id])+'</b></span></div>').join('');
 return pagehead(isGame?'Recovery challenge':'Recovery planner','Choose repairs under a fixed budget. Maximize the city’s weighted service capacity.',
 button('go-overview','Overview','ghost')+(isGame?'':button('go-risk','Risk lab','secondary','scenario')+button('challenge','Try the challenge','secondary','play')))+
 (undo?'<div class="callout two-line"><span>Applied '+namesOf(undo.ids)+'. Capacity changed from '+precision(undo.before)+' to '+precision(r.metrics.capacity)+'.</span>'+button('undo','Undo plan','ghost','reset')+'</div>':'')+
 '<div class="lab"><section class="panel">'+panelTitle(state.scenario.name,'Select the facilities you would repair together.')+
 '<div class="control-field"><label for="budget">Effort budget <strong id="budget-label">'+state.budget+' units</strong></label><input type="range" min="0" max="20" id="budget" value="'+state.budget+'" aria-label="Recovery budget"></div>'+
 '<div class="allowance"><strong>'+left+' units left</strong><span>'+used+' of '+state.budget+' used</span></div>'+bar(state.budget?used/state.budget:0)+
 '<div class="choices">'+(options||'<p>All services are available. Choose an outage on Overview to start again.</p>')+'</div>'+
 (options?button('reveal',isGame&&!revealed?'Reveal results':'Compare my plan','primary full','activity'):'')+
 '<p class="section-note">Each repair costs a fixed number of effort units. A repaired facility can still depend on a disrupted service.</p>'+
 (isGame?'<p class="callout">The river crossing remains open. The local microgrid can keep some services running at half capacity. Check the network before you choose.</p>':'')+
 '</section><section class="panel best">'+panelTitle(visible?'Service capacity by plan':'Can you beat the greedy plan?',visible?'All plans start from the same outages and budget.':'Choose a repair set, then reveal the comparison.')+
 (visible?scoreboard(r,exact,greedy,baseline,person)+
 '<div class="btn-group">'+button('apply-plan','Apply best set','primary','check',exact.best.length?'':'disabled')+(revealed&&picks.length?button('mine','Apply my plan','secondary'):'')+'</div>'+
 '<p class="section-note">'+(delta>1e-9?gain(delta)+' advantage over lowest effort first. ':'')+'The search maximizes final weighted capacity and breaks ties by lower effort. Repair order and elapsed time are outside this model.</p>':
 '<div class="blind"><div class="dial" style="--arc:'+r.metrics.capacity*360+'deg"><strong>'+precision(r.metrics.capacity)+'</strong></div><h3>Starting service capacity</h3><p>'+r.metrics.affected+' of '+CITY.length+' facilities affected</p></div>')+
 '</section></div>'+
 (visible?'<div class="split"><section class="panel">'+panelTitle('What the best set changes',improved.length+' facilities improve after the selected repairs.')+(why||'<p>No further improvement within this budget.</p>')+'</section><section class="panel">'+panelTitle('Why these plans differ','How the simulator evaluates the options')+
 '<p>Greedy chooses the biggest immediate gain per effort unit, then checks again. Exact search tests every affordable set together.</p>'+
 (isGame&&state.budget===4?'<p class="callout">The microgrid offers a strong first gain. Repairing it leaves too little budget for the main supply. Restoring the main supply alone brings more dependent services back to full capacity.</p>':'')+
 button('report','Download analysis','ghost','download')+'</section></div>':'');
}
function applySet(ids){
 const r=result(),cost=effort(ids);if(!ids.length||cost>state.budget||!ids.every(id=>r.direct.includes(id)))return;
 undo={scenario:clone(state.scenario),budget:state.budget,before:r.metrics.capacity,ids:[...ids]};
 state.scenario={...state.scenario,description:'Remaining outages after simulated repairs.',outages:r.direct.filter(id=>!ids.includes(id))};
 state.budget-=cost;state.draft=[...state.scenario.outages];state.frame=null;clearTrial();render();
 window.scrollTo({top:0,behavior:'instant'});
}
function scenariosPage(r){return pagehead('Scenario manager','Choose a ready-made exercise or save your current simulation locally.',button('save','Save current scenario','primary','plus'))+'<div class="three-col">'+scenarios().map(p=>'<section class="scenario-card '+(p.id===state.scenario.id?'current':'')+'"><div class="two-line"><span class="tag">'+(p.id.startsWith('custom-')?'Saved locally':'Preset')+'</span>'+(p.id===state.scenario.id?'<span class="small teal">Selected</span>':'')+'</div><h2>'+ESC(p.name)+'</h2><p>'+ESC(p.description)+'</p><div class="details-grid"><div class="detail"><small>Direct outages</small><strong>'+p.outages.length+'</strong></div><div class="detail"><small>Effort budget</small><strong>'+p.budget+'</strong></div></div><div class="btn-group">'+button('load','Load scenario','secondary','','data-id="'+ESC(p.id)+'"')+(p.id.startsWith('custom-')?button('delete','Delete','danger','','data-id="'+ESC(p.id)+'"'):'')+'</div></section>').join('')+'</div><section class="panel">'+panelTitle('Custom scenario editor','Adjust the direct-outage checklist, run it and save it under your own name.')+controls().replace('<section class="panel controls-panel">','<div class="controls-panel">').replace('</section>','</div>')+'</section>';}
function reports(r){const exact=optimize(CITY,r.direct,state.budget),a=recoveryPlan(CITY,r.direct,state.budget),b=recoveryPlan(CITY,r.direct,state.budget,'baseline');return pagehead('Simulation report','A reproducible summary of the current scenario and recovery comparison.',button('csv','CSV','secondary','download')+button('report','JSON','secondary','download')+button('print','Print / PDF','primary','reports'))+'<div class="print-only"><h2>ResiliGraph — '+ESC(state.scenario.name)+'</h2><p>Synthetic simulation, not real emergency guidance.</p></div>'+stats(r)+'<div class="split"><section class="panel">'+panelTitle('Incident summary',state.scenario.name)+'<p>'+ESC(state.scenario.description)+'</p><div class="hr"></div><h3>Registered direct outages</h3><p class="section-note">'+(r.direct.map(id=>ESC(CITY.find(n=>n.id===id).name)).join(', ')||'None')+'</p><div class="hr"></div><h3>Recovery comparison</h3><p class="section-note">Budget: '+state.budget+' effort units. Best set '+precision(exact.end)+' ('+namesOf(exact.best)+'). Greedy '+precision(a.end)+' vs lowest-effort baseline '+precision(b.end)+'.</p><p class="section-note">Greedy sequence: '+(a.steps.map(x=>ESC(x.name)).join(' → ')||'No affordable repairs')+'</p><p class="section-note">Model uses relative service weights and three discrete service states.</p></section><section class="panel">'+panelTitle('Sector health','Weighted service capacity')+sectorChart(r)+'</section></div><section class="panel section-gap">'+panelTitle('Facility status register','All facilities, direct and indirect effects.')+'<div class="table-wrap"><table><thead><tr><th>Facility</th><th>Sector</th><th>District</th><th>Capacity</th><th>Status</th><th>Direct outage</th></tr></thead><tbody>'+CITY.map(n=>'<tr><td>'+ESC(n.name)+'</td><td>'+ESC(n.sector)+'</td><td>'+ESC(n.district)+'</td><td class="num">'+cap(r.health[n.id])+'</td><td>'+badge(r.health[n.id])+'</td><td>'+(r.direct.includes(n.id)?'Yes':'No')+'</td></tr>').join('')+'</tbody></table></div></section>';}
let backend=null,key='',recent=[],risk=null,running=false,progress=0,notice='',where='',verified=null;
const riskInput={chance:60,seed:42};
const settings=()=>({...riskInput,outages:[...state.scenario.outages],budget:state.budget});
const online=()=>location.protocol==='https:'||location.protocol==='http:';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const headersForRun=()=>({'X-Workspace':key,'Content-Type':'application/json'});
async function api(path,method='GET',config){
 const response=await fetch('/api/'+path,{method,headers:headersForRun(),body:config?JSON.stringify(config):undefined,cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error('API unavailable');
 return response;
}
async function connect(){
 if(!online())return;
 try{
  if(!key){
   try{key=localStorage.getItem('rg.v5.key')||''}catch{}
   if(!/^[a-f0-9]{64}$/.test(key)){
    key=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
    try{localStorage.setItem('rg.v5.key',key)}catch{}
   }
  }
  const check=await (await api('health')).json();
  if(check.version!==5)throw Error();
  backend=check;
  recent=await (await api('history')).json();
 }catch{backend=null}
 if(state.page==='risk'&&!running)render();
}
async function verifySimulation(){
 verified=null;
 if(!online())return;
 const config=settings();
 try{
  if(!backend)await connect();
  if(!backend)throw Error();
  const data=await (await api('simulate','POST',config)).json();
  if(same(config.outages,state.scenario.outages)&&state.page==='overview'){
   verified=data;render();showToast('Server simulation complete · '+data.metrics.affected+' affected facilities');
  }
 }catch{showToast('Simulation ran locally. Server unavailable.')}
}
const valuePct=n=>(n*100).toFixed(1)+'%';
const riskNames=ids=>ids.map(id=>CITY.find(n=>n.id===id).name).join(', ')||'None';
function riskPage(){
 const x=risk&&same(risk.config.outages,state.scenario.outages)&&risk.config.budget===state.budget&&risk.config.seed===riskInput.seed&&risk.config.chance===riskInput.chance?risk:null;
 const p=x?.protection;
 const input=(id,label,value,max)=>'<label>'+label+'<input type="number" id="risk-'+id+'" min="0" step="1" max="'+max+'" value="'+value+'" required></label>';
 return pagehead('Risk lab','Test how a disruption could spread across the city.',button('go-overview','Edit outages'))+
 '<div class="risk-grid"><section class="panel risk-form"><h2>'+ESC(state.scenario.name)+'</h2><p>Exposed facilities · '+ESC(riskNames(state.scenario.outages))+'</p><form id="trial-form"><fieldset '+(running?'disabled':'')+'>'+
 input('chance','Independent outage chance per site (%)',riskInput.chance,100)+input('budget','Repair budget (effort units)',state.budget,20)+input('seed','Random seed',riskInput.seed,4294967295)+
 '<button class="primary full" type="submit">'+(running?'Running trials…':'Run 1,000 trials')+'</button></fieldset></form><p role="status" id="run-status">'+(running?progress+' / 1,000 trials':ESC(notice||(backend?'Connected · '+backend.storage+' history':'Local mode · history unavailable')))+'</p><small>Only exposed sites receive random direct damage. Other sites can fail through dependencies. Reuse the seed to repeat a run. These are hypothetical probabilities.</small></section>'+
 '<section class="panel risk-output">'+(x?'<div class="two-line"><h2>Trial results</h2>'+button('risk-pdf','PDF','secondary','download')+'</div><p>'+ESC(where)+' · Seed '+x.config.seed+' · '+x.config.chance+'% chance per site</p>'+
 '<div class="risk-summary"><div>Mean service<strong>'+valuePct(x.mean)+'</strong></div><div>Chance of service below 50%<strong>'+valuePct(x.below)+'</strong></div></div>'+
 '<div class="callout">'+(p?'<strong>Protect '+ESC(p.name)+'</strong> for an estimated '+(p.gain*100).toFixed(1)+' percentage point gain in mean service. Best single option within budget at '+p.effort+' effort units.':'No affordable single protection improves these trials.')+' Protection blocks direct damage and costs the same as repair in this model.</div>'+
 '<h3>With all exposed sites down</h3><p>Repair '+ESC(riskNames(x.exact.best))+'. Optimal service '+valuePct(x.exact.end)+' vs. greedy '+valuePct(x.greedy.end)+' across '+x.exact.checked+' affordable repair sets.</p>'+
 '<h3>Facility risk across trials</h3><table><thead><tr><th>Facility</th><th>Offline</th><th>Affected</th></tr></thead><tbody>'+x.risks.map(n=>'<tr><td>'+ESC(n.name)+'</td><td>'+valuePct(n.offline)+'</td><td>'+valuePct(n.affected)+'<div class="mini-bar"><div style="height:100%;background:#2049cd;width:'+100*n.affected+'%"></div></div></td></tr>').join('')+'</tbody></table><p>Affected includes partial and complete outages.</p>':
 '<div class="edition">Monte Carlo simulation</div><h2>Where would prevention help most?</h2><p>Run the same disaster 1,000 times with different combinations of damage. Compare each trial with a version where one facility is protected.</p><h3>Current service if every exposed site fails</h3><div class="risk-base">'+valuePct(result().metrics.capacity)+'</div>'+sectorChart(result()))+'</section></div>'+
 '<section class="panel risk-history"><div class="two-line"><h2>Recent runs</h2>'+(recent.length?button('risk-clear','Clear history'):online()?button('risk-sync','Refresh'):'')+'</div><p>Last 20 server runs for this browser. Load a run to repeat its settings.</p>'+recent.map((v,i)=>'<div class="history-row"><div><b>'+ESC(riskNames(v.config.outages))+'</b><br>'+ESC(new Date(v.created).toLocaleString())+' · Seed '+v.config.seed+' · '+v.config.chance+'% · Budget '+v.config.budget+' · Mean '+valuePct(v.mean)+'</div>'+button('risk-load','Load','secondary','','data-index="'+i+'"')+'</div>').join('')+'</section>';
}
async function remoteAnalysis(config){
 const receive=m=>{
  if(m.error)throw Error();
  if(m.progress){
   progress=m.progress;
   if(state.page==='risk')document.querySelector('#run-status').textContent=progress+' / 1,000 trials';
  }
  return m.result;
 };
 if(backend.transport==='websocket')return new Promise((resolve,reject)=>{
  const socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/live');
  const timeout=setTimeout(()=>{reject(Error());socket.close()},20000);
  socket.onopen=()=>socket.send(JSON.stringify({config,key}));
  socket.onmessage=e=>{try{const data=receive(JSON.parse(e.data));if(data)resolve(data)}catch{reject(Error())}};
  socket.onclose=()=>{clearTimeout(timeout);reject(Error())};
  socket.onerror=()=>reject(Error());
 });
 const response=await api('analysis','POST',config);
 const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
 let tail='',output;
 for(;;){
  const {value,done}=await reader.read();if(done)break;
  const lines=(tail+value).split('\n');tail=lines.pop();
  for(const line of lines)output=receive(JSON.parse(line))||output;
 }
 if(!output)throw Error();
 return output;
}
async function runTrials(){
 if(running)return;
 riskInput.chance=Number(document.querySelector('#risk-chance').value);
 riskInput.seed=Number(document.querySelector('#risk-seed').value);
 const budget=Number(document.querySelector('#risk-budget').value);
 if(state.budget!==budget){state.budget=budget;clearTrial()}
 const config=settings();
 running=true;progress=0;notice='';risk=null;render();
 try{
  if(!backend)await connect();
  if(!backend)throw Error();
  risk=await remoteAnalysis(config);where='Server · '+backend.storage;
  notice='Saved to server history';
  try{recent=await (await api('history')).json()}catch{notice='Run complete. Refresh to load history.'}
 }catch{
  backend=null;where='Local calculation';notice='Local result · server save unconfirmed';
  risk=analyze(config);
 }finally{running=false;if(state.page==='risk')render()}
}
async function riskAction(action,btn){
 if(action==='risk-sync')return connect();
 if(action==='risk-load'){
  const {chance,seed,budget,outages}=recent[Number(btn.dataset.index)].config;
  Object.assign(riskInput,{chance,seed});risk=null;notice='Settings loaded';
  selectScenario({id:'history',name:'Saved run',description:'Loaded from risk history.',budget,outages});return;
 }
 if(action==='risk-clear'&&window.confirm('Delete this browser’s saved analysis history?')){
  try{recent=await (await api('history','DELETE')).json();notice='History cleared';render()}catch{showToast('Could not clear history')}
 }
 if(action==='risk-pdf'&&risk){
  const snapshot=risk;
  let file;
  try{if(!backend)throw Error();file=await (await api('report','POST',snapshot.config)).blob()}catch{file=new Blob([makePDF(snapshot)],{type:'application/pdf'})}
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='ResiliGraph.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 }
}

function render(){
 stopReplay();
 const r=result(),p=state.page;document.querySelector('#crumb').textContent=pages.find(x=>x[0]===p)[1];
 nav.innerHTML=pages.map(([id,label,ico])=>'<a class="nav-link '+(p===id?'active':'')+'" href="#'+id+'" '+(p===id?'aria-current="page"':'')+'>'+icon(ico)+ESC(label)+'</a>').join('');
 root.innerHTML='<div class="page">'+(p==='risk'?riskPage():p==='graph'?graphPage(r):p==='map'?graphPage(r,'map'):p==='recovery'?lab(r):p==='scenarios'?scenariosPage(r):p==='reports'?reports(r):overview(r))+'</div>';
}
function exportData(format){
 const r=result(),a=recoveryPlan(CITY,r.direct,state.budget),b=recoveryPlan(CITY,r.direct,state.budget,'baseline');
 let data,mime,ext;const safeCell=x=>'"'+String(x).replace(/"/g,'""')+'"';
 if(format==='csv'){data=[['Facility','Sector','District','Health percent','Status','Direct outage','Criticality weight','Repair effort'],...CITY.map(n=>[n.name,n.sector,n.district,pct(r.health[n.id]),status(r.health[n.id]),r.direct.includes(n.id)?'Yes':'No',n.weight,n.effort])].map(row=>row.map(safeCell).join(',')).join('\r\n');mime='text/csv';ext='csv';}
 else{data=JSON.stringify({project:'ResiliGraph',simulationOnly:true,generatedAt:new Date().toISOString(),scenario:{...state.scenario,budget:state.budget},budget:state.budget,model:{states:[0,.5,1],criticality:'Relative weights; not population',dependencyRule:'OR within each provider group; AND across groups; partial backup caps service at 0.5',recovery:'Compare exact affordable subsets by weighted capacity, greedy gain per effort, and cheapest first'},facilities:CITY,result:r,comparison:{exact:optimize(CITY,r.direct,state.budget),greedy:a,baseline:b},criticalNodes:criticalNodes(CITY)},null,2);mime='application/json';ext='json';}
 const blob=new Blob([data],{type:mime});const url=URL.createObjectURL(blob),aEl=document.createElement('a');aEl.href=url;aEl.download='resiligraph-simulation.'+ext;document.body.append(aEl);aEl.click();aEl.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);showToast('Simulation '+ext.toUpperCase()+' exported.');
}
function showDialog(kind){
 if(kind==='save'){document.querySelector('#dialog-content').innerHTML='<button type="button" class="ghost icon-btn dialog-close" data-action="close" aria-label="Close">×</button><h2>Save current scenario</h2><p>Store the current direct outages and recovery budget on this device.</p><form id="save-form"><div class="control-field"><label for="scenario-name">Scenario name</label><input type="text" id="scenario-name" name="name" maxlength="70" required placeholder="Enter scenario name"></div><div class="btn-group"><button class="primary" type="submit">Save scenario</button><button class="ghost" type="button" data-action="close">Cancel</button></div></form>';dialog.showModal();dialog.querySelector('input').focus();}
 else{document.querySelector('#dialog-content').innerHTML='<button type="button" class="ghost icon-btn dialog-close" data-action="close" aria-label="Close">×</button><h2>How the model works</h2><p>ResiliGraph is a fictional city simulation for HACKDAY 2.0 DIS04. It is not real emergency advice.</p><ul class="model-points"><li>Each facility has three possible service levels: 0%, 50% and 100%.</li><li>Alternative providers use the maximum available capacity, with backup caps. Essential dependency groups use the minimum.</li><li>Repeated synchronous updates propagate disruption until statuses stabilize. Recovery recomputes from direct damage.</li><li>Weighted service capacity uses synthetic relative weights, not people, probability or actual throughput.</li><li>Exact search compares every affordable repair set. Greedy recovery ranks marginal capacity gain per effort and recomputes after repair. The baseline picks lowest effort first.</li></ul><button class="primary" type="button" data-action="close">Understood</button>';dialog.showModal();}
}
document.addEventListener('click',e=>{
 const node=e.target.closest('[data-node]');if(node){state.selected=node.dataset.node;if(state.page==='overview'){
  stopReplay();updateMap();
  document.querySelector('#dialog-content').innerHTML='<button class="ghost icon-btn dialog-close" data-action="close" aria-label="Close">×</button>'+inspector(result());
  dialog.showModal();
 }else{render();const el=root.querySelector('[data-node="'+state.selected+'"]');el?.focus({preventScroll:true});}return;}
 const btn=e.target.closest('[data-action]');if(!btn||btn.disabled)return;
 const action=btn.dataset.action;
 if(action.startsWith('risk-')){riskAction(action,btn);return}
 if(action==='challenge'){challenge();window.scrollTo({top:0,behavior:'instant'});return}
 if(action==='pick'){
  const id=btn.dataset.id;
  if(!state.scenario.outages.includes(id))return;
  if(picks.includes(id))picks=picks.filter(x=>x!==id);
  else if(effort(picks)+facility(id).effort<=state.budget)picks.push(id);
  revealed=false;render();root.querySelector('[data-id="'+id+'"]')?.focus({preventScroll:true});return;
 }
 if(action==='reveal'){revealed=true;render();root.querySelector('.best')?.scrollIntoView?.({block:'start'});return}
 if(action==='mine'){applySet(picks);return}
 if(action==='undo'&&undo){const snapshot=undo;selectScenario({...snapshot.scenario,budget:snapshot.budget});return}
 if(['run','restore-one','damage-one'].includes(action)){clearTrial();undo=null}
 
 if(action==='rotate'){angle=angle===.51?-.51:angle===-.51?.16:.51;updateMap();return}
 if(action==='switch'){view=btn.dataset.view;updateMap();return}
 if(action==='replay'){play();return}
 if(action==='in'||action==='out'){
  const scroller=document.querySelector('.city-scroll'),old=scroller.scrollWidth;
  const cx=(scroller.scrollLeft+scroller.clientWidth/2)/old,cy=(scroller.scrollTop+scroller.clientHeight/2)/scroller.scrollHeight;
  zoom=Math.min(2.5,Math.max(1,zoom+(action==='in'?.5:-.5)));updateMap();
  const el=document.querySelector('.city-scroll');el.scrollLeft=el.scrollWidth*cx-el.clientWidth/2;el.scrollTop=el.scrollHeight*cy-el.clientHeight/2;return
 }
 if(action.startsWith('go-')){location.hash=action.slice(3);return;}
 if(action==='run'){state.scenario={...state.scenario,outages:[...state.draft],description:scenarios().find(p=>p.id===state.scenario.id&&JSON.stringify(p.outages)===JSON.stringify(state.draft))?.description||'Custom outage configuration based on this scenario.'};state.frame=null;state.applied=[];render();verifySimulation();showToast('Simulation complete. '+result().metrics.indirect+' indirect disruptions calculated.');}
 else if(action==='reset'){selectScenario(PRESETS.at(-1));showToast('Healthy baseline loaded.');}
 else if(action==='save'||action==='help'){
  if(action==='save'&&JSON.stringify([...state.draft].sort())!==JSON.stringify([...state.scenario.outages].sort())){showToast('Run the simulation before saving your changes.');return}
  showDialog(action);
 }
 else if(action==='close')dialog.close();
 else if(action==='load'){const s=scenarios().find(x=>x.id===btn.dataset.id);if(s){selectScenario(s);location.hash='overview';showToast(s.name+' loaded.');}}
 else if(action==='delete'){state.saved=state.saved.filter(x=>x.id!==btn.dataset.id);const ok=saveLocal();if(state.scenario.id===btn.dataset.id)selectScenario(PRESETS[0]);else render();showToast(ok?'Scenario deleted.':'Removed for this session; local storage unavailable.');}
 else if(action==='frame'){if(Number.isFinite(+btn.dataset.frame)){state.frame=+btn.dataset.frame;render();root.querySelector('[data-frame="'+state.frame+'"]')?.focus({preventScroll:true});}}
 else if(action==='restore-one'||action==='damage-one'){if(dialog.open)dialog.close();const id=btn.dataset.id;if(!CITY.some(n=>n.id===id))return;state.scenario={...state.scenario,description:"Custom outage configuration. Results reflect the active facility selection.",outages:action==='restore-one'?state.scenario.outages.filter(x=>x!==id):[...new Set([...state.scenario.outages,id])]};state.draft=[...state.scenario.outages];state.frame=null;render();showToast(action==='restore-one'?'Restoration simulated.':'Direct outage registered.');}
 else if(action==='apply-plan'){applySet(optimize(CITY,state.scenario.outages,state.budget).best);}
 else if(action==='report')exportData('json');else if(action==='csv')exportData('csv');else if(action==='print')window.print();
});
document.addEventListener('keydown',e=>{const node=e.target.closest('[data-node]');if(node&&(e.key==='Enter'||e.key===' ')){e.preventDefault();node.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
document.addEventListener('change',e=>{
 if(e.target.id==='preset'){const p=scenarios().find(x=>x.id===e.target.value);if(p){selectScenario(p);showToast(p.name+' loaded.');}}
 else if(e.target.dataset.outage){const id=e.target.dataset.outage;state.draft=e.target.checked?[...new Set([...state.draft,id])]:state.draft.filter(x=>x!==id);document.querySelector('#draft-count').textContent=state.draft.length+' selected';}
 else if(e.target.id==='budget'){clearTrial();state.budget=+e.target.value;render();root.querySelector('#budget')?.focus({preventScroll:true});}
});
document.addEventListener('input',e=>{if(e.target.id==='budget'){const t=document.querySelector('#budget-label');if(t)t.textContent=e.target.value+' effort units (release to compare)';}});
document.addEventListener('submit',e=>{if(e.target.id==="trial-form"){e.preventDefault();return runTrials()}if(e.target.id==="save-form"){e.preventDefault();if(saveScenario(new FormData(e.target).get('name'))){dialog.close();render();}}});
phone?.addEventListener?.('change',()=>{zoom=1;render()});
window.addEventListener('hashchange',()=>setPage(location.hash.slice(1)));
setPage(location.hash.slice(1));

connect();
