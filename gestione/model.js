// Regole sui contenuti: indirizzi, differenze, unione delle modifiche, controlli.
const reserved=['index','home','about','work','contact','gestione','content','theme','media','scripts','404','versione','package'];
export function slugify(title,taken){
 const base=String(title).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60).replace(/-+$/,'')||'progetto';
 const used=new Set([...reserved,...taken]);
 let slug=base;
 for(let n=2;used.has(slug);n++)slug=base+'-'+n;
 return slug;
}
const key=x=>JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).filter(([,y])=>y!==undefined).sort(([a],[b])=>a<b?-1:1)):v);
export const same=(a,b)=>key(a)===key(b);
const sections=[['home','Home'],['about','About'],['contact','Contatti'],['site','Impostazioni']];
const bySlug=c=>new Map(c.projects.map(p=>[p.slug,p]));
const label=p=>p.title?.trim()||'Progetto senza titolo';

// L'ordine conta solo tra i progetti presenti in entrambe le versioni.
function reordered(from,to){
 const a=bySlug(from),b=bySlug(to);
 return !same(from.projects.map(p=>p.slug).filter(s=>b.has(s)),to.projects.map(p=>p.slug).filter(s=>a.has(s)));
}
export function changes(from,to){
 const out=sections.filter(([k])=>!same(from[k],to[k])).map(([,l])=>l);
 const a=bySlug(from),b=bySlug(to);
 for(const p of to.projects){const old=a.get(p.slug);if(!old)out.push(label(p)+' (nuovo)');else if(!same(old,p))out.push(label(p));}
 for(const p of from.projects)if(!b.has(p.slug))out.push(label(p)+' (eliminato)');
 if(reordered(from,to))out.push('Ordine dei progetti');
 return out;
}
// Unisce le modifiche del pannello (mine) a quelle già online (theirs), partendo da base.
export function merge3(base,mine,theirs,prefer){
 const conflicts=[];
 const pick=(b,m,t,name)=>{
  if(same(m,t)||same(b,t))return m;
  if(same(b,m))return t;
  if(prefer==='theirs')return t;
  if(prefer!=='mine')conflicts.push(name);
  return m;
 };
 const content={...theirs};
 for(const [k,l] of sections)content[k]=pick(base[k],mine[k],theirs[k],l);
 const B=bySlug(base),M=bySlug(mine),T=bySlug(theirs),kept=new Map();
 for(const slug of new Set([...T.keys(),...M.keys(),...B.keys()])){
  const b=B.get(slug),p=pick(b,M.get(slug),T.get(slug),label(b??M.get(slug)??T.get(slug)));
  if(p)kept.set(slug,p);
 }
 const [lead,other]=reordered(base,mine)?[mine,theirs]:[theirs,mine];
 const order=lead.projects.map(p=>p.slug).filter(s=>kept.has(s));
 other.projects.forEach((p,i)=>{
  if(!kept.has(p.slug)||order.includes(p.slug))return;
  let at=0;
  for(let j=i-1;j>=0;j--){const k=order.indexOf(other.projects[j].slug);if(k>=0){at=k+1;break;}}
  order.splice(at,0,p.slug);
 });
 content.projects=order.map(s=>kept.get(s));
 return {content,conflicts};
}
export function problems(content){
 const out=[];
 for(const p of content.projects){
  if(p.hidden)continue;
  if(!p.title?.trim())out.push('Un progetto non ha il titolo.');
  if(!p.cover)out.push(`${label(p)}: manca l’immagine per la home.`);
 }
 return out;
}
