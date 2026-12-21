// Legge e pubblica il sito su GitHub. Ogni pubblicazione è un solo salvataggio: o entra tutta o niente.
import {renderSite} from './render.js';
import {merge3,changes,same} from './model.js';

export class HubError extends Error{constructor(code,message,status){super(message);this.code=code;this.status=status;}}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function base64(blob){
 const bytes=new Uint8Array(await blob.arrayBuffer());
 let s='';
 for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));
 return btoa(s);
}

export function connect({api='https://api.github.com',owner,repo,branch='main',token,author,fetch:send=globalThis.fetch.bind(globalThis)}){
 const home=`${api}/repos/${owner}/${repo}`;
 async function call(path,{method='GET',body,raw,quiet}={}){
  let r;
  try{
   r=await send(home+path,{method,cache:'no-store',headers:{Authorization:'Bearer '+token,Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)});
  }catch{throw new HubError('network','Connessione assente. Le modifiche restano salvate qui.');}
  if(r.ok)return raw?r.text():r.json();
  if(quiet?.includes(r.status))return null;
  if(r.status===401)throw new HubError('auth','La chiave di pubblicazione non è valida o è scaduta.',401);
  if(r.status===403||r.status===404)throw new HubError('auth','La chiave non ha il permesso di modificare questo sito.',r.status);
  throw new HubError('server',`GitHub ha risposto con un errore (${r.status}). Riprova tra poco.`,r.status);
 }
 const head=async()=>(await call('/git/ref/heads/'+branch)).object.sha;
 async function load(ref){
  const sha=ref??await head();
  return {head:sha,content:JSON.parse(await call('/contents/content.json?ref='+sha,{raw:true}))};
 }
 async function attempt({base,content,files,prefer,onStep,uploaded}){
  const {head:parent,content:online}=await load();
  const merged=merge3(base,content,online,prefer);
  if(merged.conflicts.length)return {status:'conflict',conflicts:merged.conflicts,online};
  const next=merged.content;
  if(same(next,online))return {status:'same',content:online};
  const what=changes(online,next), text=JSON.stringify(next,null,1)+'\n';
  const before=renderSite(online), after=renderSite(next), version=crypto.randomUUID();
  const tree=[{path:'content.json',content:text},{path:'versione.json',content:JSON.stringify({id:version})+'\n'}];
  for(const [path,html] of after)if(before.get(path)!==html)tree.push({path,content:html});
  const entries=tree.map(e=>({...e,mode:'100644',type:'blob'}));
  for(const path of before.keys())if(!after.has(path))entries.push({path,mode:'100644',type:'blob',sha:null});
  const needed=[...files].filter(([path])=>text.includes(JSON.stringify(path)));
  for(const [i,[path,blob]] of needed.entries()){
   if(!uploaded.has(path)){
    onStep?.(`Carico foto e video: ${i+1} di ${needed.length}`);
    uploaded.set(path,(await call('/git/blobs',{method:'POST',body:{content:await base64(blob),encoding:'base64'}})).sha);
   }
   entries.push({path,mode:'100644',type:'blob',sha:uploaded.get(path)});
  }
  onStep?.('Salvo le pagine');
  const {tree:{sha:baseTree}}=await call('/git/commits/'+parent);
  const {sha:newTree}=await call('/git/trees',{method:'POST',body:{base_tree:baseTree,tree:entries}});
  const message='Pannello: '+(what.join(', ')||'aggiornamento').slice(0,200);
  const {sha}=await call('/git/commits',{method:'POST',body:{message,tree:newTree,parents:[parent],...(author?{author,committer:author}:{})}});
  const moved=await call('/git/refs/heads/'+branch,{method:'PATCH',body:{sha,force:false},quiet:[409,422]});
  return moved?{status:'ok',content:next,version,head:sha}:null;
 }
 return {
  load,
  async check(){
   const r=await call('');
   if(!r.permissions?.push)throw new HubError('auth','La chiave può leggere il sito ma non modificarlo: serve il permesso “Contents: Read and write”.');
  },
  async history(){
   return (await call('/commits?per_page=30&path=content.json&sha='+branch)).map(c=>({sha:c.sha,message:c.commit.message.split('\n')[0],date:c.commit.committer.date}));
  },
  async publish(job){
   const uploaded=new Map();
   for(let i=0;i<3;i++){
    const r=await attempt({...job,uploaded});
    if(r)return r;
    await pause(300);
   }
   throw new HubError('busy','Il sito sta ricevendo altre modifiche. Riprova tra poco.');
  },
 };
}
