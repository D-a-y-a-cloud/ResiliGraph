import test from 'node:test';
import assert from 'node:assert/strict';
const elements=new Map(), handlers={};
const element=key=>{
 if(!elements.has(key))elements.set(key,{innerHTML:'',className:'',querySelector:element,focus(){},showModal(){this.open=true},close(){this.open=false}});
 return elements.get(key);
};
globalThis.document={querySelector:element,addEventListener:(key,fn)=>handlers[key]=fn};
globalThis.window={scrollTo(){},addEventListener:(key,fn)=>handlers[key]=fn};
globalThis.location={hash:'#overview'};
const go=name=>{location.hash='#'+name;handlers.hashchange()};
const click=(action,data={})=>handlers.click({target:{closest:selector=>selector==='[data-action]'?{dataset:{action,...data}}:null}});
const html=()=>element('#app').innerHTML;
await import('../web/app.js');
test('overview contains all 15 interactive facilities and a replay control',()=>{
 assert.equal(html().match(/class="pin"/g).length,15);
 assert.match(html(),/data-action="replay"/);
 assert.match(html(),/31%/);
 assert.doesNotMatch(html(),/undefined|NaN/);
});
test('every navigation destination renders',()=>{
 for(const page of ['graph','map','risk','scenarios','reports','recovery','overview']){
  go(page);assert.match(html(),/<h1>/);assert.doesNotMatch(html(),/undefined|NaN/);
 }
});
test('switch between network and map with the current simulation',()=>{
 click('switch',{view:'graph'});assert.match(element('.map-panel').outerHTML,/dependency graph/);
 click('switch',{view:'map'});assert.match(element('.map-panel').outerHTML,/class="pin"/);
 click('frame',{frame:'0'});assert.match(html(),/Round 0 \/ 2/);
 click('replay');assert.match(element('.map-panel').outerHTML,/Pause/);click('replay');
});
test('overview node opens detail and supports direct restoration',()=>{
 handlers.click({target:{closest:sel=>sel==='[data-node]'?{dataset:{node:'plant'}}:null}});
 assert.equal(element('#dialog').open,true);assert.match(element('#dialog-content').innerHTML,/Treatment plant/);
 click('restore-one',{id:'plant'});assert.equal(element('#dialog').open,false);assert.match(html(),/53%/);
});
test('preset reload, plan application and reset',()=>{
 handlers.change({target:{id:'preset',value:'flood'}});
 go('recovery');assert.match(html(),/17.0 pts advantage/);click('apply-plan');assert.match(html(),/52[.]6%/);
 go('overview');click('reset');assert.match(html(),/100%/);assert.match(html(),/0 selected/);
});
test('challenge hides answers, compares a personal plan and supports undo',()=>{
 go('overview');click('challenge');go('recovery');
 assert.match(html(),/Recovery challenge/);assert.doesNotMatch(html(),/91[.]8%/);
 click('pick',{id:'backup'});click('pick',{id:'bypass'});click('reveal');
 assert.match(html(),/35[.]1 pts over greedy/);assert.match(html(),/91[.]8%/);assert.match(html(),/56[.]7%/);
 click('mine');assert.match(html(),/Undo plan/);click('undo');assert.match(html(),/4 units left/);
 click('pick',{id:'grid'});click('reveal');assert.match(html(),/highest available capacity/);
 click('apply-plan');assert.match(html(),/to 91[.]8%/);click('undo');
 handlers.change({target:{id:'budget',value:'0',dataset:{}}});click('reveal');
 assert.match(html(),/1 affordable set/);assert.match(html(),/data-action="apply-plan" disabled/);
});
