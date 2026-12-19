// Orthographic projection of solid meshes. Local coordinates are in city units.
// Each block has its own origin so the portrait layout can reflow independently.
export function cityScene(nodes,r,frame,portrait,zoom,angle){
 const cols=portrait?3:5, rows=15/cols,W=cols*210,H=rows*190+(portrait?70:42);
 const sequence=portrait?
 'grid plant backup reservoir pump tower supplies bridge bypass clinic hospital network dispatch rescue shelter':
 'reservoir grid plant tower backup pump clinic bridge network bypass supplies dispatch hospital rescue shelter';
 const ids=sequence.split(' '), health=r.frames[frame??r.frames.length-1].health;
 const pos=i=>[105+(i%cols)*210+(Math.floor(i/cols)%2?10:-7),127+Math.floor(i/cols)*190];
 const middle=pos(7)[1],sign=angle<0?-1:1;
 const cos=Math.cos(angle),sin=Math.sin(angle);
 const fmt=v=>Math.round(v*10)/10;
 const P=(x,y,z=0)=>[fmt(cos*x-sin*y),fmt(.58*(sin*x+cos*y)-z)];
 const poly=(v,c)=>'<polygon points="'+v.map(a=>P(...a).join(',')).join(' ')+'" fill="'+c+'" stroke="'+c+'" stroke-width=".55" stroke-linejoin="round"/>';
 function line(a,b,c,w=2){
  return '<path d="M'+P(...a)+'L'+P(...b)+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round"/>';
 }
 const oval=(x,y,z,w,h,c)=>{const [a,b]=P(x,y,z);return '<ellipse cx="'+a+'" cy="'+b+'" rx="'+w+'" ry="'+h+'" fill="'+c+'"/>'};
 const white=['#fffefd','#dce6ff','#91a6ce'],sea=['#72ecff','#23b7ef','#1971c5'],coral=['#ffab7f','#ff6857','#d03947'],sun=['#ffef83','#ffbc35','#eb802c'],blue=['#9faeff','#6673ea','#444db0'],mint=['#8cf5ce','#20c5a2','#0f9184'],slate=['#7d93b7','#52668e','#36496d'];
 function box(x,y,z,w,d,h,colors=white){
  const [top,front,side]=colors,a=x-w/2,b=x+w/2,c=y-d/2,e=y+d/2,l=sign>0?b:a,t=z+h;
  return poly([[l,c,z],[l,e,z],[l,e,t],[l,c,t]],side)+poly([[a,e,z],[b,e,z],[b,e,t],[a,e,t]],front)+poly([[a,c,t],[b,c,t],[b,e,t],[a,e,t]],top);
 }
 function cylinder(x,y,z,radius,h,colors){
  const [cx,cy]=P(x,y,z),ry=radius*.58;
  return oval(x,y,z,radius,ry,colors[2])+'<rect x="'+(cx-radius)+'" y="'+(cy-h)+'" width="'+radius*2+'" height="'+h+'" fill="'+colors[1]+'"/><rect x="'+(cx+radius*.48)+'" y="'+(cy-h)+'" width="'+radius*.52+'" height="'+h+'" fill="'+colors[2]+'"/>'+oval(x,y,z+h,radius,ry,colors[0]);
 }
 function tree(x,y,s,k){
  const c=['#13aa80','#71c940','#11b694','#ffac42'][k%4];
  return oval(x+3,y,0,s*1.2,s*.5,'#267e7338')+line([x,y,0],[x,y,s*1.45],'#77504c',s*.28)+oval(x,y,s*1.8,s,s*1.38,c)+oval(x-s*.25,y,s*2.2,s*.72,s*.94,['#4fe38e','#b6ed55','#51dfbd','#ffdb69'][k%4]);
 }
 function building(x,y,w,d,h,color,windows=true){
  let out=box(x+6,y+5,0,w+5,d+3,1,['#617cb34a','#617cb34a','#617cb34a'])+box(x,y,1,w,d,h,white);
  if(windows)for(let i=7;i<h-3;i+=11)out+=box(x,y,i,w+1,d+1,5,['#99ebff','#51bbe4','#3272af']);
  return out+box(x,y,h+1,w+3,d+3,5,color)+box(x-w*.18,y,h+6,w*.32,d*.45,5,white);
 }
 function cross(x,y,z){
  return box(x,y,z,24,8,3,coral)+box(x,y,z,8,24,3,coral);
 }
 function van(x,y,z,color){
  return box(x,y,z,26,13,6,color)+box(x-1,y,z+6,18,12,5,slate)+box(x-1,y,z+11,18,12,2,color)+[-8,8].map(i=>oval(x+i,y+7,z+2,3,3,'#304261')).join('');
 }
 function landmark(id){
  let s='';
  switch(id){
   case 'hospital':case 'clinic':{
    const h=id==='hospital'?61:33;
    return building(-30,0,34,39,23,sea)+building(0,0,49,44,h,white)+cross(4,0,h+8)+building(33,8,26,30,23,sea)+box(0,25,0,20,12,13,coral)+van(-19,39,1,white);
   }
   case 'reservoir':case 'plant':case 'pump':
    if(id==='reservoir')return cylinder(0,0,0,48,24,white)+cylinder(0,0,24,42,2,sea)+oval(0,0,27,39,22,'#1fc7f7')+line([-22,0,28],[4,0,28],'#c2faff',3)+line([2,12,28],[20,12,28],'#c2faff',2);
    s=building(10,-21,70,26,id==='plant'?32:19,sea);
    for(const x of [-23,23])s+=cylinder(x,11,1,21,19,white)+cylinder(x,11,20,18,2,sea)+oval(x,11,23,15,8,'#21b6ef')+line([x-10,11,24],[x+10,11,24],'white');
    return s+line([-22,35,6],[22,35,6],'#167dba',6);
   case 'tower':
    s=building(0,0,41,34,15,blue);
    for(const x of [-16,16]){
     s+=line([x,0,21],[0,0,97],'#526693',4);
     for(let j=0;j<4;j++)s+=line([x*(1-j/5),0,22+j*15],[-x*(.8-j/5),0,37+j*15],'#7082a9');
     s+=box(x*.52,0,71,7,7,20,coral);
    }
    return s+oval(0,0,99,5,5,'#f54869');
   case 'grid':
    s=building(-18,-13,45,37,35,sun,false);
    for(const x of [8,32]){
     s+=cylinder(x,0,0,8,54,slate);
     for(const z of [33,44,55])s+=cylinder(x,0,z,8.4,5,sun);
    }
    for(const x of [-30,-10,10,30])s+=box(x,26,0,13,15,17,slate)+line([x,26,17],[x,26,29],'#744d51',4);
    return s;
   case 'backup':
    for(const x of [-25,22]){
     s+=line([x,0,0],[x,0,59],'#97b0c9',7)+line([x,0,0],[x,0,59],'white',4);
     const [a,b]=P(x,0,59);
     s+='<g transform="translate('+a+' '+b+')"><g class="propeller">'+[0,120,240].map(v=>'<path transform="rotate('+v+')" d="M-3 0L-2 -29Q7 -22 3 0Z" fill="white" stroke="#96b5cf"/>').join('')+'</g><circle r="5" fill="#fb7f4c"/></g>';
    }
    return s+box(0,25,0,62,23,7,blue);
   case 'bridge':
    s=box(0,0,2,42,165,7,slate)+line([0,-80,10],[0,80,10],'#fffbc2',2);
    for(const y of [-39,39]){
     for(const x of [-21,21]){
      s+=box(x,y,0,6,7,54,coral);
      for(const a of [-35,35])s+=line([x,y,51],[x,y+a,10],'#fff7e4',2);
     }
     s+=box(0,y,52,48,7,5,coral);
    }
    return s;
   case 'bypass':
    return cylinder(0,0,0,50,7,slate)+cylinder(0,0,7,32,1,mint)+tree(0,0,12,0)+van(-6,41,8,sun)+van(6,-41,8,coral);
   case 'network':
    for(const x of [-30,0,30].sort((a,b)=>sign*(a-b)))s+=building(x,0,25,40,x===0?67:44,blue);
    return s;
   case 'dispatch':
    return building(0,-13,86,39,22,sun,false)+[-30,0,30].map(x=>box(x,8,1,22,3,16,slate)+van(x,24,1,sun)).join('');
   case 'rescue':
    return building(-21,0,39,42,43,coral)+building(20,5,40,37,21,coral,false)+box(20,24,0,30,2,18,slate)+van(15,36,1,coral);
   case 'supplies':
    return building(-8,-8,76,43,27,blue,false)+[-23,0,23].map((x,i)=>box(x,25,1,21,26,15,[sun,coral,mint][i])).join('');
   default:
    for(const x of [-27,22])s+=box(x,0,0,40,42,25,white)+poly([[x-23,23,25],[x,23,45],[x+23,23,25]],'#fff6cc')+poly([[x,23,45],[x,-23,45],[x+23,-23,25],[x+23,23,25]],'#ff7752')+poly([[x,23,45],[x,-23,45],[x-23,-23,25],[x-23,23,25]],'#ffb15e')+box(x,22,0,12,2,18,mint);
    return s;
  }
 }
 const group=(x,y,v)=>'<g transform="translate('+x+' '+y+')">'+v+'</g>';
 let ground='<rect width="100%" height="100%" fill="#bdebc2"/>',town='',labels='';
 function road(path){
  return ['#effbde','#879bb2','#fef9db'].map((c,i)=>'<path d="'+path+'" stroke="'+c+'" stroke-width="'+[30,21,2][i]+'" '+(i===2?'stroke-dasharray="10 9"':'')+' fill="none"/>').join('');
 }
 for(let j=0;j<=rows;j++){
  const y=190*j+18;
  ground+=road('M-10 '+y+' l'+(W+20)+' 0');
  for(let k=0;k<cols;k++){
   ground+=group(38+210*k+(j*67)%130,y+3,van(0,0,0,[coral,white,sun,blue][(k+j)%4]));
  }
 }
 for(let i=0;i<=cols;i++){
  const x=i*210;
  ground+=road('M'+(x+8)+' -10 '+Array.from({length:rows},(_,j)=>'L'+(x+(j%2?10:-10))+' '+(j*190+115)).join(' ')+' L'+x+' '+H);
 }
 const [cx]=pos(7);
 // Channel across the central block, with the bridge deck crossing both banks.
 const stream='M-30 '+(middle-102)+' Q'+(cx*.75)+' '+(middle-130)+' '+(cx-76)+' '+(middle-23*sign)+' Q'+cx+' '+middle+' '+(cx+76)+' '+(middle+23*sign)+' T'+(cx+239)+' '+(middle+78)+' L'+(W+90)+' '+(middle+76);
 for(const [c,w] of [['#e5f5da',69],['#6bdfe8',60],['#35c6ef',48],['#39bafa',26]])ground+='<path d="'+stream+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>';
 for(let i=0;i<15;i++){
  const [x,y]=pos(i),id=ids[i],n=nodes.find(a=>a.id===id),h=health[id],direct=r.direct.includes(id);
  const color=['#e93651','#bb6500','#047c64'][h*2];
  let district='';
  if(id!=='bridge'){
   district+=box(0,0,-6,137,107,7,['#e9efea','#99b0b4','#83a2ad'])+box(0,0,1,126,96,1,['#f6f6e4','#d6e4d3','#acc5bb']);
  }
  for(const side of [-1,1]){
   if(id!=='bridge'){
    const k=(i+(side+1)*2)%5;
    district+=group(side*73,-59,building(0,0,22+k*2,23,14+7*k,[coral,blue,sea,sun,white][k]));
    district+=group(side*53,-42,building(0,0,21,19,14+5*(4-k),[sea,white,coral,blue,mint][k]));
   }
   if(id==="bridge")continue;
   district+=group(side*79,13,tree(0,0,10,(i+side+1)%3)+tree(15,8,7,i%4));
   district+=group(side*63,32,tree(0,0,8,(i+2)%3));
  }
  town+=group(x,y,district);
  const lw=Math.max(108,n.name.length*(portrait?9.4:8.2)+38);
  const pin='<rect class="label" x="'+(-lw/2)+'" y="44" width="'+lw+'" height="29" rx="10" stroke="'+(direct?color:'#ffffff')+'" stroke-width="2.5" fill="white"/>'+
   (direct?'<circle cx="'+(16-lw/2)+'" cy="58.5" r="9" stroke="'+color+'" stroke-width="1.5" fill="none"/>':'')+
   '<circle cx="'+(16-lw/2)+'" cy="58.5" r="6" fill="'+color+'"/><text y="64" x="10" text-anchor="middle" font-size="'+(portrait?18:16)+'"  font-weight="700" fill="#152b47">'+n.name+'</text>';
  labels+='<g class="pin" data-node="'+id+'" role="button" tabindex="0" aria-label="'+n.name+', '+(direct?'direct outage, ':'')+(h*100)+'% capacity" transform="translate('+x+' '+y+')"><title>'+n.name+' · '+(h*100)+'% capacity</title><g class="model">'+landmark(id)+'</g><g class="city-label">'+pin+'</g></g>';
 }
 return '<div class="city-scroll miniature"><svg role="group" aria-label="3D model of fictional city" viewBox="0 0 '+W+' '+H+'" style="width:'+zoom*100+'%">'+ground+town+labels+'</svg></div>';
}
