// Prova locale completa, senza toccare il sito vero: node scripts/prova.mjs [porta] [--salva]
// Con --salva ciò che si pubblica nella prova viene scritto nei file di questa cartella
// Il finto GitHub vive in memoria; la chiave da usare nel pannello è: prova
import {createServer} from 'node:http';
import {readFileSync,readdirSync,writeFileSync,rmSync} from 'node:fs';
import {extname} from 'node:path';
import {fakeGitHub} from './finto-github.mjs';
const root=new URL('../',import.meta.url), port=+process.argv[2]||8130, base='/guglielmorocco/';
const files={};
for(const f of readdirSync(root,{recursive:true,withFileTypes:true}))if(f.isFile()){
 const path=(f.parentPath.replaceAll('\\','/')+'/'+f.name).slice(decodeURIComponent(root.pathname).replace(/^\/(?=\w:)/,'').length).replace(/^\//,'');
 if(!/(^|\/)(node_modules|\.git)\//.test(path))files[path]=readFileSync(f.parentPath+'/'+f.name);
}
files['gestione/config.js']=`export default {owner:'prova',repo:'guglielmorocco',branch:'main',api:location.origin+'/api'};`;
const gh=fakeGitHub(files), types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp4':'video/mp4','.gif':'image/gif','.woff2':'font/woff2'};
// Come GitHub Pages: il sito pubblico si aggiorna qualche secondo dopo il salvataggio.
let live=gh.head, offline=false;
setInterval(()=>{const h=gh.head;setTimeout(()=>{live=h;},2500);},500).unref();
const keep=process.argv.includes('--salva');
function saveToDisk(before){
 const old=new Set(gh.paths(before)), mine=p=>/^(content\.json|versione\.json|[\w-]+\.html|media\/[\w.-]+)$/.test(p);
 for(const p of gh.paths()){if(mine(p)&&(!old.has(p)||!gh.read(p,before).equals(gh.read(p))))writeFileSync(new URL(p,root),gh.read(p));old.delete(p);}
 for(const p of old)if(/^[\w-]+\.html$/.test(p))rmSync(new URL(p,root),{force:true});
}
createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/prova/offline'){offline=url.searchParams.get('on')==='1';return res.end('ok');}
 if(url.pathname==='/prova/chat'){const c=JSON.parse(gh.read('content.json'));c.home.description=url.searchParams.get('bio');gh.commit({'content.json':JSON.stringify(c,null,1)+'\n'});return res.end('ok');}
 if(url.pathname.startsWith('/api/')){
  if(offline)return req.socket.destroy();
  const body=[];for await(const b of req)body.push(b);
  const before=gh.head;
  const r=await gh.fetch(url.href.replace('/api/','/'),{method:req.method,headers:req.headers,body:body.length?Buffer.concat(body):undefined});
  if(keep&&gh.head!==before)saveToDisk(before);
  res.writeHead(r.status,{'Content-Type':r.headers.get('Content-Type')??'text/plain','Cache-Control':'no-store'});return res.end(Buffer.from(await r.arrayBuffer()));
 }
 if(!url.pathname.startsWith(base)){res.writeHead(302,{Location:base});return res.end();}
 let path=decodeURIComponent(url.pathname.slice(base.length));if(path===''||path.endsWith('/'))path+='index.html';
 const name=[path,path+'.html'].find(p=>gh.read(p,live)), data=gh.read(name??'404.html',live), range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range??'');
 const head={'Content-Type':types[extname(name??'404.html')]??'application/octet-stream','Cache-Control':'no-cache','Accept-Ranges':'bytes'};
 if(range&&name){const a=+range[1],b=range[2]?+range[2]:data.length-1;res.writeHead(206,{...head,'Content-Range':`bytes ${a}-${b}/${data.length}`,'Content-Length':b-a+1});return res.end(data.subarray(a,b+1));}
 res.writeHead(name?200:404,head);res.end(data);
}).listen(port,'127.0.0.1',()=>console.log(`http://localhost:${port}${base}gestione/`));
