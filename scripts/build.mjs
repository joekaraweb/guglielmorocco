// Rigenera le pagine HTML da content.json: node scripts/build.mjs
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {renderSite} from '../gestione/render.js';
const root=new URL('../',import.meta.url);
const files=renderSite(JSON.parse(readFileSync(new URL('content.json',root),'utf8')));
mkdirSync(new URL('it/',root),{recursive:true});
for(const [name,html] of files)writeFileSync(new URL(name,root),html);
console.log(files.size+' pagine generate');
