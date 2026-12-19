import {analyze,makePDF} from '../web/analysis.js';
import {CITY,simulate} from '../web/model.js';
import {readFileSync} from 'node:fs';
const print=x=>console.log(JSON.stringify(x));
const {mode,config}=JSON.parse(readFileSync(0,'utf8'));
if(mode==='city')print(CITY);
else if(mode==='simulate')print(simulate(CITY,config.outages));
else if(mode==='report')process.stdout.write(makePDF(analyze(config)));
else print({result:analyze(config,progress=>print({progress}))});
