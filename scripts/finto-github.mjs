// Finto GitHub in memoria per prove locali: solo le chiamate usate dal pannello.
import {createHash} from 'node:crypto';
const sha=(kind,data)=>createHash('sha1').update(kind+'\0').update(data).digest('hex');
export function fakeGitHub(initial,{token='prova',branch='main'}={}){
 const blobs=new Map(), trees=new Map(), commits=new Map();
 const addBlob=buf=>{const id=sha('blob',buf);blobs.set(id,buf);return id;};
 const addTree=map=>{const id=sha('tree',JSON.stringify([...map].sort()));trees.set(id,map);return id;};
 const addCommit=(tree,parents,message)=>{const date=new Date(Date.UTC(2026,11,21,12,0,commits.size)).toISOString();const id=sha('commit',JSON.stringify([tree,parents,message,date]));commits.set(id,{tree,parents,message,date});return id;};
 let head=addCommit(addTree(new Map(Object.entries(initial).map(([p,c])=>[p,addBlob(Buffer.from(c))]))),[],'Inizio');
 const files=(ref=head)=>trees.get(commits.get(ref).tree);
 const gh={
  get head(){return head;},
  read:(path,ref)=>{const id=files(ref).get(path);return id&&blobs.get(id);},
  paths:ref=>[...files(ref).keys()],
  commit(changes,message='Modifica dalla chat'){const t=new Map(files());for(const [p,c] of Object.entries(changes))c===null?t.delete(p):t.set(p,addBlob(Buffer.from(c)));head=addCommit(addTree(t),[head],message);return head;},
  beforeRefUpdate:null,
  log:[],
 };
 const json=(d,status=200)=>new Response(JSON.stringify(d),{status,headers:{'Content-Type':'application/json'}});
 gh.fetch=async(url,init={})=>{
  const u=new URL(url), method=init.method??'GET', auth=new Headers(init.headers).get('Authorization');
  gh.log.push(method+' '+u.pathname);
  if(auth!=='Bearer '+token)return json({message:'Bad credentials'},401);
  const m=/\/repos\/[^/]+\/[^/]+(.*)$/.exec(u.pathname);if(!m)return json({message:'Not Found'},404);
  const path=m[1], body=init.body?JSON.parse(typeof init.body==='string'?init.body:Buffer.from(init.body).toString()):null;
  if(method==='GET'&&path==='')return json({permissions:{push:true}});
  if(method==='GET'&&path==='/git/ref/heads/'+branch)return json({object:{sha:head}});
  let r;
  if(method==='GET'&&(r=/^\/git\/commits\/(\w+)$/.exec(path)))return commits.has(r[1])?json({sha:r[1],tree:{sha:commits.get(r[1]).tree}}):json({},404);
  if(method==='GET'&&(r=/^\/contents\/(.+)$/.exec(path))){const b=gh.read(decodeURIComponent(r[1]),u.searchParams.get('ref')??head);return b?new Response(b):json({message:'Not Found'},404);}
  if(method==='GET'&&path==='/commits'){
   const p=u.searchParams.get('path'),out=[];
   for(let c=head;c;c=commits.get(c).parents[0]){const par=commits.get(c).parents[0];if(!par||files(c).get(p)!==files(par).get(p))out.push({sha:c,commit:{message:commits.get(c).message,committer:{date:commits.get(c).date}}});}
   return json(out);
  }
  if(method==='POST'&&path==='/git/blobs')return json({sha:addBlob(Buffer.from(body.content,body.encoding==='base64'?'base64':'utf8'))},201);
  if(method==='POST'&&path==='/git/trees'){
   const t=new Map(trees.get(body.base_tree));
   for(const e of body.tree){
    if(e.sha===null){if(!t.has(e.path))return json({message:'tree.sha non valido: '+e.path},422);t.delete(e.path);}
    else{const id=e.sha??addBlob(Buffer.from(e.content));if(!blobs.has(id))return json({message:'blob mancante'},422);t.set(e.path,id);}
   }
   return json({sha:addTree(t)},201);
  }
  if(method==='POST'&&path==='/git/commits')return json({sha:addCommit(body.tree,body.parents,body.message)},201);
  if(method==='PATCH'&&path==='/git/refs/heads/'+branch){
   const hook=gh.beforeRefUpdate;gh.beforeRefUpdate=null;hook?.();
   if(!body.force&&commits.get(body.sha)?.parents[0]!==head)return json({message:'Update is not a fast forward'},422);
   head=body.sha;return json({object:{sha:head}});
  }
  return json({message:'Not Found'},404);
 };
 return gh;
}
