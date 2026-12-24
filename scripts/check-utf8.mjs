import fs from 'node:fs';
import path from 'node:path';
const roots=['src','public'];
const suspicious=[/\u00c2[\u00a0-\u00bf]/g,/\u00e2\u20ac/g,/\u00c3[\u0080-\u00bf]/g,/\u00f0\u0178/g,/\ufffd/g];
const failures=[];
function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory()){if(!['node_modules','.next','.git','.vercel'].includes(entry.name))walk(file);continue}if(!/\.(tsx?|jsx?|css|html|json|sql|md|svg)$/.test(file))continue;const text=fs.readFileSync(file,'utf8');for(const pattern of suspicious){pattern.lastIndex=0;let match;while((match=pattern.exec(text)))failures.push(`${file}:${text.slice(0,match.index).split('\\n').length}: suspicious mojibake sequence`);}}}
for(const root of roots)walk(root);
if(failures.length){console.error(failures.join('\\n'));process.exitCode=1}else console.log('PASS UTF-8 source scan (src and public text assets)');
