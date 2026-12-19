import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
const files={'city.js':'text/javascript','index.html':'text/html','style.css':'text/css','app.js':'text/javascript','model.js':'text/javascript','analysis.js':'text/javascript'};
const assets=Object.fromEntries(Object.entries(files).map(([p,t])=>['/'+p,[t,read('web/'+p)]]));
const inline=path=>read('web/'+path).replace(/^import .*$/gm,'').replace(/^export /gm,'');
const shared=inline('model.js')+'\n'+inline('analysis.js');
fs.mkdirSync('dist/server',{recursive:true});
fs.writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+'; assets["/"]=assets["/index.html"];\n'+shared+'\n'+read('backend/worker.js'));
fs.writeFileSync('ResiliGraph-v6.html',read('web/index.html').replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+read('web/style.css')+'</style>').replace('<script type="module" src="./app.js"></script>',()=>'<script type="module">'+shared+'\n'+inline('city.js')+'\n'+inline('app.js')+'</script>'));
