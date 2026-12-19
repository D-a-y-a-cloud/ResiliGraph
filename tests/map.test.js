import test from 'node:test';
import assert from 'node:assert/strict';
const elements=new Map(), handlers={};
const element=key=>{
 if(!elements.has(key))elements.set(key,{innerHTML:'',className:'',querySelector:element,focus(){},showModal(){this.open=true},close(){this.open=false}});
 return elements.get(key);
};
globalThis.document={querySelector:element,addEventListener:(key,fn)=>handlers[key]=fn};
const viewport={matches:true,addEventListener(_,fn){this.change=fn}};
globalThis.window={matchMedia:()=>viewport,scrollTo(){},addEventListener:(key,fn)=>handlers[key]=fn};
globalThis.location={hash:'#overview'};
const go=name=>{location.hash='#'+name;handlers.hashchange()};
const click=(action,data={})=>handlers.click({target:{closest:selector=>selector==='[data-action]'?{dataset:{action,...data}}:null}});
const html=()=>element('.map-panel').outerHTML;
await import('../web/app.js');
test('all facility labels fit in portrait and landscape after resize',()=>{
 click('switch',{view:'map'}); 
 for(const [width,height] of [[520,657],[970,520]]){
  viewport.matches=width===520;
  viewport.change();click('switch',{view:'map'})
  assert.ok(html().includes('viewBox="0 0 '+width+' '+height+'"'));
  const pins=html().split('<g class="pin"').slice(1);
  assert.equal(pins.length,15);
  const boxes=[];
  for(const pin of pins){
   const [,x,y]=pin.match(/translate\((\d+) (\d+)\)/).map(Number);
   const half=Number(pin.match(/<rect x="-[\d.]+" y="25" width="([\d.]+)"/)[1])/2;
   assert.ok(x>=half && x+half<=width && y>=23 && y+49<=height, x+','+y);
   for(const b of boxes)assert.ok(Math.abs(x-b.x)>=half+b.half || Math.abs(y-b.y)>=24);
   boxes.push({x,y,half});
  }
 }
});

import {cityScene} from '../web/city.js';
import {CITY,simulate} from '../web/model.js';
test('all three camera positions keep 15 labeled facilities inside both layouts',()=>{
 const r=simulate(CITY,['grid','plant','bridge']);
 for(const portrait of [true,false])for(const angle of [.51,-.51,.16]){
  const svg=cityScene(CITY,r,null,portrait,1,angle);
  assert.doesNotMatch(svg,/NaN|undefined/);
  const [,width,height]=svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
  const pins=svg.split('<g class="pin"').slice(1);
  assert.equal(pins.length,15);
  for(const pin of pins){
   const [,x,y]=pin.match(/translate\((\d+) (\d+)\)/).map(Number);
   const half=Number(pin.match(/class="label" x="-([\d.]+)"/)[1]);
   assert.ok(x>=half&&x+half<=width&&y+73<=height);
  }
 }
});
test('3D replay updates indirect outages and retains directly damaged sites',()=>{
 const r=simulate(CITY,['grid','plant','bridge']);
 const at=i=>cityScene(CITY,r,i,false,1,.51);
 assert.match(at(0),/City hospital, 100% capacity/);
 assert.match(at(null),/City hospital, 0% capacity/);
 assert.match(at(0),/River crossing, direct outage, 0% capacity/);
});
