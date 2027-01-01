import config from './config.js';
import {connect} from './github.js';
import {renderPage,visible,formPart,formKey,captionAt,captionAlign,labels,statement,aboutText,safeLink,youtubeId,gateParts,gateText,gateKeys,privacyDefault,localize,itLabels,itFormParts,itGateParts,itPrivacy} from './render.js';
import {hashPassword,newSalt,derive,seal,newToken,tokenHash} from '../theme/gate.js';
import {slugify,merge3,changes,problems,same} from './model.js';
import {prepare,still} from './media.js';
import * as draft from './draft.js';

const root=new URL('../',location.href), KEY='gr-chiave';
const app=document.querySelector('#app'), toasts=document.querySelector('#toasts');
const S={hub:null,base:null,content:null,files:new Map(),view:{kind:'projects'},undo:[],lastEdit:null,publishing:false,phone:false,preview:false};
const urls=new Map();

/* Piccoli aiuti */
function h(tag,props={},...kids){
 const el=document.createElement(tag);
 for(const [k,v] of Object.entries(props??{})){
  if(v==null||v===false)continue;
  if(k.startsWith('on'))el.addEventListener(k.slice(2),v);
  else if(k==='class')el.className=v;
  else if(k in el&&k!=='list'&&!k.includes('-'))el[k]=v;
  else el.setAttribute(k,v===true?'':v);
 }
 el.append(...kids.flat(3).filter(k=>k!=null&&k!==false));
 return el;
}
const button=(text,onclick,cls='',more={})=>h('button',{type:'button',class:cls,onclick,...more},text);
function toast(text,{kind='',action,time=6000}={}){
 const el=h('div',{class:'toast '+kind+(action?.[1]===undo?' undo':'')},h('span',{},text),action&&button(action[0],()=>{el.remove();action[1]();}),button('×',()=>el.remove(),'close',{'aria-label':'Chiudi avviso'}));
 toasts.append(el);
 if(time)setTimeout(()=>el.remove(),time);
 return el;
}
// Finestra di domanda: restituisce il valore del pulsante scelto, o null.
function ask(title,body,actions){
 return new Promise(done=>{
  const d=h('dialog',{'aria-label':title},h('h2',{},title),body,h('div',{class:'actions'},actions.map(([text,value,cls])=>button(text,()=>{done(typeof value==='function'?value():value);d.close();},cls))));
  d.addEventListener('close',()=>{done(null);d.remove();});
  document.body.append(d);d.showModal();
  d.querySelector('input:not([type=range]),textarea')?.focus();
 });
}
const src=path=>{
 const blob=S.files.get(path);
 if(!blob)return path?new URL(path,root).href:'';
 if(!urls.has(path))urls.set(path,URL.createObjectURL(blob));
 return urls.get(path);
};
const project=slug=>S.content.projects.find(p=>p.slug===slug);

/* Bozza e modifiche */
let saveTimer;
async function saveNow(){
 clearTimeout(saveTimer);saveTimer=null;
 try{await draft.saveState({base:S.base,content:S.content});S.saveError=false;}
 catch{if(!S.saveError)toast('Questo browser non riesce a salvare la bozza. Pubblica prima di chiudere la pagina.',{kind:'bad',time:0});S.saveError=true;}
 bar();
}
function changed(){
 clearTimeout(saveTimer);saveTimer=setTimeout(saveNow,250);
 bar();showPreview();
}
// Ogni modifica passa da qui: così si può annullare. "field" raggruppa le lettere scritte di seguito.
function edit(fn,field){
 const now=Date.now(), before=JSON.stringify(S.content);
 fn(S.content);
 if(before===JSON.stringify(S.content))return;
 if(!field||S.lastEdit?.field!==field||now-S.lastEdit.at>1500){S.undo.push({content:before,view:S.view});if(S.undo.length>80)S.undo.shift();}
 S.lastEdit={field,at:now};
 oldUndo();
 changed();
 if(!field)pane();
}
// Un avviso “Annulla” vale solo finché la sua è l'ultima modifica.
const oldUndo=()=>toasts.querySelectorAll('.undo').forEach(t=>t.remove());
function undo(){
 oldUndo();
 const last=S.undo.pop();if(!last)return;
 S.content=JSON.parse(last.content);S.view=last.view;S.lastEdit=null;
 changed();pane();
}
async function addFile(made){
 S.files.set(made.path,made.blob);
 try{await draft.saveFile(made.path,made.blob);}
 catch{toast('Non c’è spazio per salvare questo file nella bozza. Pubblica prima di chiudere la pagina.',{kind:'bad',time:0});}
}
function pickFiles(accept,multiple){
 return new Promise(done=>{
  const i=h('input',{type:'file',accept,multiple,hidden:true});
  i.addEventListener('change',()=>{done([...i.files]);i.remove();});
  i.addEventListener('cancel',()=>{done([]);i.remove();});
  document.body.append(i);i.click();
 });
}
async function prepareAll(files,slug){
 const out=[], wait=files.length?toast(files.length>1?`Preparo ${files.length} file…`:'Preparo il file…',{time:0}):null;
 for(const f of files){
  try{const m=await prepare(f,slug);await addFile(m);out.push({type:m.type,src:m.path,w:m.w,h:m.h});}
  catch(e){toast(e.message,{kind:'bad',time:12000});}
 }
 wait?.remove();
 return out;
}
const ACCEPT='image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm';

/* Navigazione */
const pageOf=v=>v.kind==='project'?v.slug:v.kind==='about'||v.kind==='contact'?v.kind:v.kind==='it'?v.page??'home':'home';
function go(view){
 S.view=view;S.lastEdit=null;pane();showPreview(true);
 document.querySelector('.pane').scrollTop=0;
}
function goPage(id){
 id=id.replace(/^\.\//,'').replace(/\.html$/,'');
 // EN / IT nell'anteprima: it/… apre la sezione Italiano, ../… torna alle sezioni normali.
 // Dentro la sezione Italiano gli altri collegamenti restano in italiano.
 const toIt=id.startsWith('it/'), toEn=id.startsWith('../');id=id.replace(/^(\.\.\/|it\/)/,'');
 if(toIt||(S.view.kind==='it'&&!toEn)){
  const page=id===''||id==='index'||id==='work'?'home':id;
  if(['home','about','contact','privacy'].includes(page)||project(page)){S.view={kind:'it',page};pane();showPreview(true);}
  return;
 }
 if(id===''||id==='index'||id==='work')go({kind:'projects'});
 else if(id==='about'||id==='contact')go({kind:id});
 else if(id==='privacy')go({kind:'more'});
 else if(project(id))go({kind:'project',slug:id});
}

/* Anteprima */
const frame=h('iframe',{title:'Anteprima del sito'});
let shown=null, previewTimer;
const hints={role:'Scrivi il tuo ruolo',description:'Scrivi un testo su questo lavoro'};
function html(id){
 // Nell'anteprima i campi del modulo restano cliccabili, così portano al loro testo.
 let out=renderPage(S.view.kind==='it'?localize(S.content,'it'):S.content,id,S.view.kind==='it'?{}:{hints}).replace(/<script data-gate>.*?<\/script>\n/,'').replace(/<script data-lang>.*?<\/script>\n/,'').replace('<head>',`<head><base href="${root.href}">`).replace(/ disabled>/g,' tabindex="-1" readonly>');
 for(const path of S.files.keys())out=out.replaceAll(`"${path}"`,`"${src(path)}"`);
 return out;
}
function showPreview(now){clearTimeout(previewTimer);previewTimer=setTimeout(drawPreview,now?0:120);}
function drawPreview(){
 const id=pageOf(S.view);
 if(S.view.kind==='project'&&!project(S.view.slug))return;
 const doc=frame.contentDocument, main=doc?.querySelector('main');
 if(shown!==id||!main){shown=id;frame.srcdoc=html(id);return;}
 const next=new DOMParser().parseFromString(html(id),'text/html');
 for(const part of ['main','footer','.top .name','.top nav'])morph(doc.querySelector(part),next.querySelector(part));
 doc.body.setAttribute('style',next.body.getAttribute('style'));
 doc.dispatchEvent(new Event('site:update'));
}
// Aggiorna solo ciò che cambia, così la pagina non lampeggia e resta dov'era.
function morph(a,b){
 // I filmati della home ricevono l'indirizzo quando si vedono: non va tolto a ogni lettera scritta.
 const film=a.nodeName==='VIDEO'&&a.dataset.src;
 if(film&&film!==b.dataset.src)return a.replaceWith(a.ownerDocument.importNode(b,true));
 for(const {name} of [...a.attributes])if(!b.hasAttribute(name)&&!(film&&(name==='src'||name==='poster')))a.removeAttribute(name);
 for(const {name,value} of b.attributes)if(a.getAttribute(name)!==value)a.setAttribute(name,value);
 const from=[...a.childNodes], to=[...b.childNodes];
 to.forEach((n,i)=>{
  const old=from[i];
  if(!old)a.append(a.ownerDocument.importNode(n,true));
  else if(old.nodeType!==n.nodeType||old.nodeName!==n.nodeName)old.replaceWith(a.ownerDocument.importNode(n,true));
  else if(n.nodeType===1)morph(old,n);
  else if(old.data!==n.data)old.data=n.data;
 });
 from.slice(to.length).forEach(n=>n.remove());
}
frame.addEventListener('load',()=>{
 const doc=frame.contentDocument;if(!doc?.head)return;
 // Passando sopra un testo si capisce che si può scrivere.
 const texts='.statement,.head h1,.big,.bio,.text,.role,.year,.label,figcaption,footer,[data-part]';
 doc.head.append(Object.assign(doc.createElement('style'),{textContent:`:is(${texts}){cursor:text}:is(${texts}):hover{outline:1px dashed #8a8a8a;outline-offset:6px;border-radius:2px}.next .big{cursor:pointer}[data-hint]{color:#7c7c7c}[data-hint]::before{content:"+ "}`}));
 doc.addEventListener('click',e=>{
  const t=e.target, link=t.closest('a[href]'), on=s=>t.closest(s);
  if(!on('video[controls]'))e.preventDefault();
  e.stopPropagation();
  if(on('[data-filter]')){go({kind:'home'});return focusField('word-'+on('[data-filter]').dataset.filter);}
  if(on('.statement')){go({kind:'home'});return focusField('description');}
  if(on('footer')){go({kind:'more'});return focusField('footer');}
  if(on('.next .label')){go({kind:'more'});return focusField('label-next');}
  if(link)return goPage(link.getAttribute('href'));
  if(on('[data-part]'))return focusField('form-'+on('[data-part]').dataset.part);
  if(on('[data-b]'))return focusField('block-'+on('[data-b]').dataset.b);
  if(on('.role'))focusField('role');
  else if(on('.year'))focusField('year');
  else if(on('.head h1,.big'))focusField('title');
  else if(on('.text,.bio'))focusField('description');
 },true);
});
function focusField(name){
 const el=document.querySelector(`[data-field="${name}"]`);if(!el)return;
 S.preview=false;app.classList.remove('show-preview');
 el.scrollIntoView({block:'center'});
 (el.matches('input,textarea')?el:el.querySelector('textarea,input:not([type=checkbox])')??el.querySelector('input,button'))?.focus({preventScroll:true});
 el.classList.add('found');setTimeout(()=>el.classList.remove('found'),1200);
}
// Quando lavori su un testo o un blocco, l'anteprima lo porta in vista.
const places={title:'.head h1,.big',role:'.role',description:'.statement,.bio,.head .text',footer:'footer'};
app.addEventListener('focusin',e=>{
 const name=e.target.closest('.block')?.dataset.field??e.target.dataset.field??'', i=/^block-(\d+)$/.exec(name)?.[1], find=i?`[data-b="${i}"]`:places[name];if(!find)return;
 setTimeout(()=>{
  const el=frame.contentDocument?.querySelector(find), r=el?.getBoundingClientRect(), tall=frame.clientHeight;
  if(r&&(r.bottom<80||r.top>tall-80))frame.contentWindow.scrollTo({top:frame.contentWindow.scrollY+r.top-Math.max(80,(tall-r.height)/2)});
 },200);
});
const stage=h('div',{class:'stage'},frame);
function fit(){
 const r=stage.getBoundingClientRect(), phone=S.phone||matchMedia('(max-width:900px)').matches, w=phone?390:1280;if(!r.width)return;
 const k=Math.min(1,r.width/w);
 Object.assign(frame.style,{width:(phone?w:Math.max(w,r.width))+'px',height:r.height/k+'px',transform:`scale(${k})`,left:phone?Math.max(0,(r.width-w*k)/2)+'px':'0'});
}
new ResizeObserver(fit).observe(stage);

/* Struttura della pagina */
function layout(){
 app.replaceChildren(
  h('header',{class:'top'},h('nav',{'aria-label':'Sezioni del sito'}),h('div',{class:'state'})),
  h('main',{class:'pane'}),
  h('section',{class:'preview','aria-label':'Anteprima'},stage));
 pane();bar();showPreview(true);fit();
}
function bar(){
 const nav=app.querySelector('.top nav'), state=app.querySelector('.state');if(!nav)return;
 const kind=S.view.kind==='project'?'projects':S.view.kind;
 nav.replaceChildren(...[['projects','Progetti'],['home','Home'],['about','About'],['contact','Contatti'],['it','Italiano'],['more','Altro']].map(([k,l])=>button(l,()=>go({kind:k}),'',{'aria-current':kind===k?'page':null})));
 const list=changes(S.base,S.content), n=list.length;
 const label=S.publishing?S.step||'Pubblico…':n?`Pubblica ${n===1?'1 modifica':n+' modifiche'}`:'Tutto pubblicato';
 state.replaceChildren(
  h('span',{class:'note'},n?(saveTimer?'Salvo la bozza…':S.saveError?'Bozza non salvata':'Bozza salvata'):''),
  button('Annulla',undo,'quiet',{disabled:!S.undo.length,title:'Annulla l’ultima modifica'}),
  button(S.phone?'Vista computer':'Vista telefono',()=>{S.phone=!S.phone;fit();bar();},'quiet wide-only'),
  button(S.preview?'Modifica':'Anteprima',()=>{S.preview=!S.preview;app.classList.toggle('show-preview',S.preview);fit();bar();},'quiet narrow-only'),
  button(label,publish,'publish',{disabled:S.publishing||!n,title:list.join(', ')}));
}
function pane(){
 const el=app.querySelector('.pane');if(!el)return;
 if(S.view.kind==='project'&&!project(S.view.slug))S.view={kind:'projects'};
 const top=el.scrollTop;
 el.replaceChildren(...{projects:projectsPane,project:projectPane,home:homePane,about:aboutPane,contact:contactPane,it:italianPane,more:morePane}[S.view.kind]().flat(3).filter(Boolean));
 el.querySelectorAll('textarea').forEach(grow);
 el.scrollTop=top;bar();
}
const grow=t=>{t.style.height='auto';t.style.height=t.scrollHeight+2+'px';};
function field(label,value,set,{name,area,hint,...more}={}){
 const input=h(area?'textarea':'input',{value:value??'',rows:area?2:null,'data-field':name,oninput:e=>{if(area)grow(e.target);edit(()=>set(e.target.value),name);},...more});
 return h('label',{class:'field'},h('span',{},label),input,hint&&h('small',{},hint));
}
const check=(label,on,set)=>h('label',{class:'check'},h('input',{type:'checkbox',checked:on,onchange:e=>edit(()=>set(e.target.checked))}),h('span',{},label));

// Trascinamento per riordinare: griglia dei progetti e blocchi di una pagina.
let dragged=null;
function sortable(el,group,index,move){
 el.draggable=true;
 el.addEventListener('dragstart',e=>{
  if(e.target!==el||el.contains(document.activeElement)&&document.activeElement.matches('input,textarea')){e.preventDefault();return;}
  dragged={group,index};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','');setTimeout(()=>el.classList.add('moving'));
 });
 el.addEventListener('dragend',()=>{dragged=null;el.classList.remove('moving');});
 el.addEventListener('dragover',e=>{if(dragged?.group===group){e.preventDefault();el.classList.toggle('drop',dragged.index!==index);}});
 el.addEventListener('dragleave',()=>el.classList.remove('drop'));
 el.addEventListener('drop',e=>{el.classList.remove('drop');if(dragged?.group===group){e.preventDefault();e.stopPropagation();const from=dragged.index;dragged=null;if(from!==index)move(from,index);}});
 return el;
}
const reorder=(list,from,to)=>list.splice(to,0,...list.splice(from,1));

/* Progetti */
function projectsPane(){
 const all=S.content.projects;
 return [
  h('div',{class:'head'},h('h1',{},'Progetti'),button('Nuovo progetto',newProject,'main')),
  h('p',{class:'help'},'Tocca un progetto per modificarlo. Trascina le immagini per cambiare l’ordine. Nell’anteprima puoi cliccare qualsiasi testo per riscriverlo.'),
  h('ul',{class:'covers'},all.map((p,i)=>sortable(h('li',{class:p.hidden?'off':''},
   h('button',{type:'button',onclick:()=>go({kind:'project',slug:p.slug})},
    p.cover?h('img',{src:src(p.cover.poster??p.cover.src),alt:'',loading:'lazy',draggable:false}):h('span',{class:'empty'},'Manca l’immagine'),
    h('span',{class:'name'},p.title||'Senza titolo',p.hidden?h('em',{},'nascosto'):null))),
   'covers',i,(a,b)=>edit(c=>reorder(c.projects,a,b))))),
 ];
}
async function newProject(){
 const input=h('input',{'aria-label':'Titolo del progetto',maxLength:120});
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();input.closest('dialog').querySelector('.main').click();}});
 const title=await ask('Come si chiama il progetto?',h('div',{},input,h('p',{class:'help'},'Da qui nasce anche il suo indirizzo. Il titolo potrai cambiarlo, l’indirizzo resta.')),[['Annulla',null],['Crea progetto',()=>input.value.trim(),'main']]);
 if(title===null)return;
 if(!title){toast('Scrivi un titolo per creare il progetto.');return;}
 // Anche gli indirizzi già online contano: un progetto eliminato in bozza non va sovrascritto.
 const slug=slugify(title,[...S.content.projects,...S.base.projects].map(p=>p.slug));
 edit(c=>c.projects.unshift({slug,title,role:'',year:String(new Date().getFullYear()),description:'',cover:null,tags:[],blocks:[]}));
 go({kind:'project',slug});
}
function projectPane(){
 const {slug}=S.view, p=project(slug), i=S.content.projects.indexOf(p), last=S.content.projects.length;
 const set=k=>v=>{project(slug)[k]=v;};
 const flag=(k,on)=>{if(on)project(slug)[k]=true;else delete project(slug)[k];};
 const words=S.content.home.words;
 return [
  h('div',{class:'head'},button('Tutti i progetti',()=>go({kind:'projects'}),'back')),
  field('Titolo',p.title,set('title'),{name:'title'}),
  field('Testo',p.description,set('description'),{name:'description',area:true,placeholder:'Racconta il lavoro in una o due righe',hint:'Didascalia piccola in fondo alla pagina. Se è vuoto non si vede.'}),
  field('Ruolo',p.role,set('role'),{name:'role',area:true,placeholder:'Per esempio: 3D artist, motion design',hint:'Compare sotto la didascalia, in fondo alla pagina. Puoi andare a capo e aggiungere cliente, luogo o collaboratori.'}),
  h('h2',{},'Immagine in home'),
  h('div',{class:'coverbox','data-field':'cover'},
   p.cover?h('img',{src:src(p.cover.poster??p.cover.src),alt:'Immagine attuale in home'}):h('span',{class:'empty'},'Nessuna immagine'),
   h('div',{},button(p.cover?'Cambia':'Scegli foto o filmato',async()=>{const [m]=await prepareAll((await pickFiles(ACCEPT)).slice(0,1),slug);if(m)useAsCover(slug,m);},p.cover?'':'main'),h('small',{},p.cover?.type==='video'?'È un filmato: in home gira da solo, senza audio.':'Si vede intera, senza tagli.'))),
  check('A tutta larghezza nella vecchia home (/v1)',!!p.wide,v=>flag('wide',v)),
  h('h2',{},'Foto, video e testi della pagina'),
  blocks(()=>project(slug),slug),
  h('h2',{},'Impostazioni del progetto'),
  check('Visibile sul sito',!p.hidden,v=>flag('hidden',!v)),
  check('Mostra l’anno nella pagina',!!p.showYear,v=>flag('showYear',v)),
  p.showYear&&field('Anno',p.year,set('year'),{name:'year',inputMode:'numeric',class:'short'}),
  words.length>0&&h('div',{class:'field'},h('span',{},'Tipo di lavoro, accanto al titolo in home'),words.map(w=>check(w.text||'Parola vuota',!!p.tags?.includes(w.id),v=>tag(slug,w.id,v)))),
  h('label',{class:'field short'},h('span',{},'Posizione in home'),h('select',{onchange:e=>edit(c=>reorder(c.projects,i,+e.target.value))},Array.from({length:last},(_,n)=>h('option',{value:String(n),selected:n===i},`${n+1} di ${last}`)))),
  h('p',{class:'help'},`Indirizzo: ${root.host}${root.pathname}${slug}`),
  button('Elimina progetto',()=>{const t=p.title;edit(c=>{c.projects=c.projects.filter(x=>x.slug!==slug);});go({kind:'projects'});toast(`${t||'Progetto'} eliminato dalla bozza.`,{action:['Annulla',undo],time:10000});},'danger'),
 ];
}
const tag=(slug,id,on)=>{const p=project(slug);p.tags=(p.tags??[]).filter(t=>t!==id);if(on)p.tags.push(id);};
// Un filmato in home ha bisogno anche di un fermo immagine, da mostrare finché non parte.
async function useAsCover(slug,{type,src:path,w,h:tall}){
 const made={type,src:path,w,h:tall};
 if(type==='video'){
  const wait=toast('Preparo il filmato…',{time:0});
  try{
   const blob=S.files.get(path)??await fetch(src(path)).then(r=>r.ok?r.blob():Promise.reject(Error('Non riesco a leggere questo filmato. Controlla la connessione.')));
   const shot=await still(blob,slug);await addFile(shot);made.poster=shot.path;
  }catch(e){toast(e.message,{kind:'bad',time:12000});return;}
  finally{wait.remove();}
 }
 edit(()=>{const p=project(slug);if(p)p.cover=made;});
}

/* Blocchi: foto, video, testi */
function blocks(owner,slug){
 const list=owner().blocks, change=(fn,name)=>edit(()=>fn(owner().blocks),name);
 const inProject=S.view.kind==='project';
 const add=async files=>{
  const made=await prepareAll(files,slug);if(!made.length)return;
  for(const m of made)if(m.type==='video'&&m.w/m.h>1.2)m.wide=true;
  change(b=>{
   b.push(...made);
   // La prima foto di un progetto nuovo diventa la sua immagine in home, finché non ne scegli un'altra.
   const p=inProject&&project(slug), first=made.find(m=>m.type==='image');
   if(p&&!p.cover&&first)p.cover={type:'image',src:first.src,w:first.w,h:first.h};
  });
 };
 const box=h('div',{class:'blocks'},
  list.map((b,i)=>sortable(blockRow(b,i,list.length,change,slug),'blocks',i,(x,y)=>change(l=>reorder(l,x,y)))),
  !list.length&&h('p',{class:'empty'},'La pagina è vuota. Aggiungi foto, video o testo, oppure trascina qui i file.'),
  h('div',{class:'row'},
   button('Aggiungi foto o video',async()=>add(await pickFiles(ACCEPT,true)),'main'),
   button('Aggiungi testo',()=>{change(l=>l.push({type:'text',text:''}));focusField('block-'+(list.length-1));}),
   inProject&&button('Aggiungi video YouTube',()=>{change(l=>l.push({type:'youtube',src:'',w:16,h:9,wide:true}));focusField('block-'+(list.length-1));}),
   !inProject&&button('Aggiungi elenco (CV)',()=>{change(l=>l.push({type:'cv',title:'',rows:[{year:'',text:''}]}));focusField('block-'+(list.length-1));})));
 box.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();box.classList.add('drop');}});
 box.addEventListener('dragleave',e=>{if(!box.contains(e.relatedTarget))box.classList.remove('drop');});
 box.addEventListener('drop',e=>{box.classList.remove('drop');if(e.dataTransfer.files.length){e.preventDefault();add([...e.dataTransfer.files]);}});
 return box;
}
const thumb=b=>b.type==='youtube'?h('img',{src:youtubeId(b.src)?`https://i.ytimg.com/vi/${youtubeId(b.src)}/hqdefault.jpg`:'',alt:'',loading:'lazy',draggable:false}):b.type==='video'?h('video',{src:src(b.src),preload:'metadata',muted:true}):h('img',{src:src(b.src),alt:'',loading:'lazy',draggable:false});
const kept=['caption','captionLink','captionAt','captionAlign','size','wide'];
// Elenco del CV: un titolo e righe con anno, voce e link facoltativo.
function cvRows(b,i,change){
 const row=(r,j)=>{
  const set=(k,name)=>e=>{const v=e.target.value;if(k==='link')e.target.classList.toggle('bad',!!v.trim()&&!safeLink(v));change(l=>{const t=l[i].rows[j];if(k!=='link'||v.trim())t[k]=k==='link'?v.trim():v;else delete t.link;},`cv-${i}-${j}-${k}`);};
  return h('div',{class:'cv-row'},
   h('input',{value:r.year??'','aria-label':`Anno, riga ${j+1}`,placeholder:'Anno',class:'when',oninput:set('year')}),
   h('input',{value:r.text??'','aria-label':`Voce, riga ${j+1}`,placeholder:'Voce',oninput:set('text')}),
   h('input',{value:r.link??'',type:'url','aria-label':`Link, riga ${j+1}`,placeholder:'Link https:// (facoltativo)',class:r.link&&!safeLink(r.link)?'bad':'',oninput:set('link')}),
   button('×',()=>change(l=>{l[i].rows.splice(j,1);}),'',{'aria-label':`Elimina riga ${j+1}`,title:'Elimina riga'}));
 };
 return [
  h('input',{value:b.title??'','aria-label':'Titolo dell’elenco',placeholder:'Titolo, per esempio Experience',oninput:e=>change(l=>{l[i].title=e.target.value;},'cv-title-'+i)}),
  h('div',{class:'cv-rows'},(b.rows??[]).map(row)),
  h('small',{class:'hint'},'Il link funziona solo se inizia con https:// e si apre in un’altra scheda.'),
  h('div',{class:'row'},button('Aggiungi riga',()=>change(l=>{(l[i].rows??=[]).push({year:'',text:''});})))];
}
function blockRow(b,i,count,change,slug){
 const names={image:'Foto',video:'Video',youtube:'Video YouTube',text:'Testo',cv:'Elenco'}, media=b.type==='image'||b.type==='video', yt=b.type==='youtube', inProject=S.view.kind==='project', portrait=!inProject&&!i&&b.type==='image';
 const put=(k,v,name)=>change(l=>{if(v)l[i][k]=v;else delete l[i][k];},name);
 const replace=async()=>{const [m]=await prepareAll(await pickFiles(ACCEPT),slug);if(m)change(l=>{const t=l[i], old=Object.fromEntries(kept.filter(k=>t[k]).map(k=>[k,t[k]]));for(const k of Object.keys(t))delete t[k];Object.assign(t,m,old);});};
 const place=(k,label,normal,options)=>h('select',{'aria-label':label,onchange:e=>put(k,e.target.value,k+i)},[['',normal],...Object.entries(options)].map(([v,t])=>h('option',{value:v,selected:(b[k]??'')===v},t)));
 // Accanto al ritratto la didascalia parte dal centro, nelle altre foto da sinistra.
 const {[portrait?'center':'left']:normal,...sides}=captionAlign, size=b.size??100;
 return h('div',{class:'block '+b.type,'data-field':'block-'+i},
  (media||yt)&&thumb(b),
  h('div',{class:'body'},
   b.type==='cv'?cvRows(b,i,change):b.type==='text'?[
    h('textarea',{value:b.text,rows:2,'aria-label':'Testo',placeholder:'Scrivi qui',oninput:e=>{grow(e.target);change(l=>{l[i].text=e.target.value;},'text-'+i);}}),
    check('Titoletto',!!b.heading,v=>{const l=(inProject?project(slug):S.content[S.view.kind]).blocks;if(v)l[i].heading=true;else delete l[i].heading;})]
   :[
    yt&&h('input',{value:b.src??'',type:'url','aria-label':'Link del video YouTube',placeholder:'Link YouTube, per esempio https://www.youtube.com/watch?v=…',class:b.src&&!youtubeId(b.src)?'bad':'',oninput:e=>{const v=e.target.value.trim();e.target.classList.toggle('bad',!!v&&!youtubeId(v));change(l=>{l[i].src=v;},'yt-'+i);}}),
    h('input',{value:b.caption??'','aria-label':'Didascalia',placeholder:'Didascalia (facoltativa)',oninput:e=>{e.target.nextSibling.hidden=!e.target.value;put('caption',e.target.value,'caption-'+i);}}),
    h('div',{class:'place',hidden:!b.caption},place('captionAt','Posizione della didascalia',b.type==='video'?'Sotto il video':'Sotto la foto',captionAt),place('captionAlign','Allineamento della didascalia',normal,sides),
     h('input',{value:b.captionLink??'',type:'url','aria-label':'Link della didascalia',placeholder:'Link https:// (facoltativo)',class:b.captionLink&&!safeLink(b.captionLink)?'bad':'',oninput:e=>{const v=e.target.value.trim();e.target.classList.toggle('bad',!!v&&!safeLink(v));put('captionLink',v,'caption-link-'+i);}})),
    portrait?h('label',{class:'range'},h('span',{},'Larghezza'),h('input',{type:'range',min:'10',max:'100',step:'1',value:String(size),oninput:e=>{e.target.nextSibling.textContent=e.target.value+'%';put('size',+e.target.value<100&&+e.target.value,'size-'+i);}}),h('output',{},size+'%'))
     :h('label',{class:'check'},h('input',{type:'checkbox',checked:!!b.wide,onchange:e=>put('wide',e.target.checked)}),h('span',{},'Da sola sulla riga'))],
   h('div',{class:'row tools'},
    button('↑',()=>{change(l=>reorder(l,i,i-1));focusField('block-'+(i-1));},'',{disabled:!i,'aria-label':`Sposta su: ${names[b.type]} ${i+1}`}),
    button('↓',()=>{change(l=>reorder(l,i,i+1));focusField('block-'+(i+1));},'',{disabled:i===count-1,'aria-label':`Sposta giù: ${names[b.type]} ${i+1}`}),
    button('Testo sotto',()=>{change(l=>l.splice(i+1,0,{type:'text',text:''}));focusField('block-'+(i+1));},'',{title:'Aggiungi un testo subito dopo'}),
    media&&button('Sostituisci',replace),
    media&&inProject&&button('Usa in home',()=>useAsCover(slug,b)),
    button('Elimina',()=>{change(l=>l.splice(i,1));toast(names[b.type]+': eliminato dalla bozza.',{action:['Annulla',undo]});},'danger'))));
}

/* Altre pagine */
const top=(title,help)=>[h('div',{class:'head'},h('h1',{},title)),help&&h('p',{class:'help'},help)];
const pageField=(kind,k,label,more)=>field(label,S.content[kind][k],v=>{S.content[kind][k]=v;},{name:k,...more});
function homePane(){
 const words=()=>S.content.home.words, count=w=>S.content.projects.filter(p=>p.tags?.includes(w.id)).length;
 const state=w=>!w.text?'Senza testo non compare accanto ai titoli.':statement(S.content).includes(w)?'':'Non è nella frase qui sopra: nella vecchia home (/v1) non è cliccabile.';
 const list=h('div',{class:'parts'}), refresh=()=>list.querySelectorAll('[data-state]').forEach((el,i)=>{el.textContent=state(words()[i]);});
 list.append(...words().map((w,i)=>{
  const total=h('summary',{},`Lavori collegati: ${count(w)}`);
  return h('div',{class:'part'},
   h('div',{class:'row'},
    h('input',{value:w.text,'data-field':'word-'+w.id,'aria-label':'Parola cliccabile',oninput:e=>{edit(()=>{words()[i].text=e.target.value;},'word-'+w.id);refresh();}}),
    button('Togli',()=>edit(c=>{c.home.words.splice(i,1);for(const p of c.projects)p.tags=(p.tags??[]).filter(t=>t!==w.id);}),'danger',{'aria-label':'Togli la parola '+w.text})),
   h('label',{class:'field'},h('span',{},'Nome accanto ai titoli in home'),h('input',{value:w.label??'',placeholder:w.text,'data-field':'word-label-'+w.id,oninput:e=>edit(()=>{const v=e.target.value.trim();if(v)words()[i].label=v;else delete words()[i].label;},'word-label-'+w.id)})),
   h('small',{class:'warn','data-state':''},state(w)),
   h('details',{},total,S.content.projects.map(p=>h('label',{class:'check'},h('input',{type:'checkbox',checked:!!p.tags?.includes(w.id),onchange:e=>{edit(()=>tag(p.slug,w.id,e.target.checked),'tag-'+w.id+p.slug);total.textContent=`Lavori collegati: ${count(w)}`;}}),h('span',{},p.title||'Senza titolo')))));
 }));
 const phrase=pageField('home','description','Frase di presentazione',{area:true});
 phrase.addEventListener('input',refresh);
 return [
  ...top('Home','In home ogni lavoro mostra accanto al titolo il suo tipo, scelto qui sotto. I lavori si gestiscono in Progetti. La frase compare in About finché About non ha un testo suo, e nella vecchia home su /v1.'),
  phrase,
  h('h2',{},'Tipi di lavoro'),
  h('p',{class:'help'},'Il tipo compare accanto ai titoli dei lavori collegati. Nella vecchia home su /v1 è anche una parola cliccabile della frase.'),
  list,
  button('Aggiungi tipo',async()=>{
   const input=h('input',{'aria-label':'Parola o espressione',maxLength:80});
   const text=await ask('Quale tipo di lavoro vuoi aggiungere?',h('div',{},input,h('p',{class:'help'},'Nella vecchia home su /v1 diventa cliccabile solo se è scritto come nella frase.')),[['Annulla',null],['Aggiungi',()=>input.value.trim(),'main']]);
   if(text)edit(c=>c.home.words.push({id:slugify(text,c.home.words.map(w=>w.id)),text}));
  }),
 ];
}
function aboutPane(){
 const own=S.content.about.description!=null;
 return [
  ...top('About'),
  pageField('about','title','Titolo',{hint:'Se è vuoto non compare.'}),
  field('Testo',aboutText(S.content),v=>{S.content.about.description=v;},{name:'description',area:true,hint:own?null:'Ora è la frase della home. Se la cambi qui, la home resta com’è.'}),
  own&&button('Usa la frase della home',()=>edit(c=>{c.about.description=null;})),
  h('h2',{},'Ritratto e altri contenuti'),
  h('p',{class:'help'},'La prima foto sta accanto al testo. I testi che la seguono continuano lì, il resto va sotto.'),
  blocks(()=>S.content.about,'about'),
 ];
}
// Italiano: accanto a ogni testo inglese, la sua traduzione. Il testo resta nello stesso oggetto, sotto "it".
const dig=(c,path,make)=>path.reduce((o,k)=>o==null?o:o[k]??(make?(o[k]={}):undefined),c);
function itField(title,path,k,{area,ready}={}){
 const o=dig(S.content,path), en=o?.[k];
 return field(title,o?.it?.[k]??ready??'',v=>{
  const t=dig(S.content,path,true), it=t.it??={};
  if(v.trim()&&v!==ready)it[k]=v;else delete it[k];
  if(!Object.keys(it).length)delete t.it;
 },{name:['it',...path,k].join('-'),area,placeholder:typeof en==='string'?en:'',hint:typeof en==='string'&&en&&!area?`In inglese: ${en}`:null});
}
function italianPane(){
 const c=S.content, page=S.view.page??'home', key=formKey(c.contact.form?.key);
 const blocksIt=(path,list)=>list.flatMap((b,i)=>b.type==='cv'?[
   itField('Titolo dell’elenco',[...path,i],'title'),
   ...(b.rows??[]).flatMap((r,j)=>[itField('Anno',[...path,i,'rows',j],'year'),itField('Voce',[...path,i,'rows',j],'text')])]
  :b.type==='text'?[itField('Testo',[...path,i],'text',{area:true})]
  :b.caption?[itField('Didascalia',[...path,i],'caption')]:[]);
 return [
  ...top('Italiano','Il sito ha anche la versione italiana: in alto c’è EN / IT. Scrivi qui la traduzione di ogni testo; se lasci vuoto, in italiano compare il testo inglese.'),
  h('div',{class:'row'},[['home','Home'],['about','Chi sono'],['contact','Contatti'],['privacy','Privacy']].map(([id,l])=>button(l,()=>{S.view={kind:'it',page:id};showPreview(true);bar();},'',{'aria-current':page===id?'page':null}))),
  h('h2',{},'Home'),
  itField('Frase di apertura',['home'],'description',{area:true}),
  ...(c.home.words??[]).flatMap((w,i)=>[itField(`Parola collegata «${w.text}»`,['home','words',i],'text'),w.label&&itField(`Nome del tipo di lavoro «${w.label}»`,['home','words',i],'label')]),
  h('p',{class:'help'},'Ogni parola collegata deve comparire uguale nella frase italiana, così diventa un link.'),
  h('h2',{},'Chi sono'),
  itField('Titolo',['about'],'title'),
  c.about.description!=null&&itField('Testo',['about'],'description',{area:true}),
  ...blocksIt(['about','blocks'],c.about.blocks??[]),
  h('h2',{},'Contatti'),
  itField('Titolo',['contact'],'title'),itField('Testo',['contact'],'description',{area:true}),
  ...blocksIt(['contact','blocks'],c.contact.blocks??[]),
  ...Object.keys(itFormParts).filter(k=>!(k==='note'&&key)).map(k=>itField({note:'Avviso sopra il modulo',hello:'Parole prima del nome',name:'Campo nome',reach:'Parole prima dell’email',email:'Campo email',about:'Parole prima del messaggio',message:'Campo messaggio',submit:'Pulsante di invio',sent:'Messaggio inviato',error:'Messaggio non partito'}[k],['contact','form',k],'text',{ready:itFormParts[k]})),
  h('h2',{},'Menu e piccole scritte'),
  ...Object.keys(itLabels).map(k=>itField({name:'Il tuo nome, in alto a sinistra',work:'Menu: lavori',about:'Menu: about',contact:'Menu: contatti',next:'In fondo a ogni progetto',all:'Pulsante per rivedere tutti i lavori',one:'Conteggio, un solo lavoro',many:'Conteggio, più lavori',pick:'Al centro della ruota',privacy:'Link alla privacy',en:'Lingua: inglese',it:'Lingua: italiano'}[k],['site','labels'],k,{ready:itLabels[k]})),
  itField('Testo a piè di pagina',['site'],'footer',{area:true}),
  c.site.gate&&[h('h2',{},'Schermata della password'),
   ...Object.keys(itGateParts).map(k=>itField({tag:'Scritta in alto a destra',note:'Frase in basso',field:'Scritta grande nel campo',button:'Pulsante',error:'Se la password è sbagliata',privacy:'Frase sugli avvisi'}[k],['site','gate'],k,{ready:itGateParts[k]}))],
  h('h2',{},'Privacy'),
  itField('Testo della pagina Privacy',['site'],'privacy',{area:true,ready:itPrivacy}),
  h('h2',{},'Progetti'),
  h('p',{class:'help'},'I titoli vuoti restano come in inglese.'),
  ...visible(c).map(p=>{const i=c.projects.indexOf(p), path=['projects',i];
   return h('details',{},h('summary',{},p.title||'Senza titolo'),
    itField('Titolo',path,'title'),itField('Ruolo',path,'role'),itField('Testo',path,'description',{area:true}),
    ...blocksIt([...path,'blocks'],p.blocks??[]));}),
 ];
}
const contactPane=()=>[
 ...top('Contatti'),
 pageField('contact','title','Titolo',{hint:'Se è vuoto non compare.'}),
 pageField('contact','description','Testo',{area:true,hint:'Se è vuoto non compare.'}),
 h('h2',{},'Foto e altri contenuti'),
 blocks(()=>S.content.contact,'contatti'),
 h('h2',{},'Modulo contatti'),...formFields(),
];
function formFields(){
 const form=()=>S.content.contact.form??={}, now=S.content.contact.form;
 const part=(k,label)=>{
  const p=formPart(now,k), set=(key,v)=>{const f=form();f[k]={...f[k],[key]:v};if(!v&&key==='off')delete f[k].off;};
  return h('div',{class:'part'+(p.off?' off':''),'data-field':'form-'+k},check(label,!p.off,v=>set('off',!v)),
   !p.off&&h('input',{value:p.text,'aria-label':'Testo: '+label,oninput:e=>edit(()=>set('text',e.target.value),'form-'+k)}));
 };
 const answer=(k,label)=>field(label,formPart(now,k).text,v=>{form()[k]={text:v};},{name:'form-'+k});
 const keyField=()=>{
  const says=()=>{const v=form().key;return !v?'Senza codice il modulo non riceve messaggi.':formKey(v)?'Codice valido. Dopo la pubblicazione i messaggi arrivano all’email collegata al codice.':'Questo codice non è completo: copialo di nuovo da Web3Forms.';};
  const note=h('small',{role:'status'},says());
  return h('div',{},h('label',{class:'field'},h('span',{},'Codice per ricevere i messaggi'),h('input',{value:now?.key??'',spellcheck:false,autocomplete:'off','data-field':'form-key',oninput:e=>{edit(()=>{const f=form(),v=e.target.value.trim();if(v)f.key=formKey(v)||v;else delete f.key;},'form-key');note.textContent=says();const n=document.querySelector('[data-field=form-note] input:not([type=checkbox])');if(n)n.value=formPart(form(),'note').text;}})),
   note,h('p',{class:'help'},'Lo trovi su ',h('a',{href:'https://web3forms.com/#start',target:'_blank',rel:'noopener'},'Web3Forms'),'. Non è una password.'));
 };
 return [
  keyField(),
  h('p',{class:'help'},'Togli la spunta a ciò che non vuoi mostrare.'),
  check('Mostra il modulo',!now?.off,v=>{const f=form();if(v)delete f.off;else f.off=true;}),
  !now?.off&&h('div',{class:'parts'},part('note','Avviso sopra il modulo'),part('hello','Parole prima del nome'),part('name','Campo nome'),part('reach','Parole prima dell’email'),part('email','Campo email'),part('about','Parole prima del messaggio'),part('message','Campo messaggio'),part('submit','Pulsante di invio')),
  !now?.off&&answer('sent','Risposta quando il messaggio parte'),!now?.off&&answer('error','Risposta se l’invio non riesce'),
 ];
}
function morePane(){
 const history=h('div',{},button('Mostra le versioni pubblicate',showHistory)), n=changes(S.base,S.content).length;
 async function showHistory(){
  history.replaceChildren(h('p',{class:'help'},'Carico…'));
  try{
   const list=await S.hub.history();
   history.replaceChildren(h('ul',{class:'history'},list.map((v,i)=>h('li',{},
    h('span',{},h('b',{},new Date(v.date).toLocaleString('it-IT',{dateStyle:'medium',timeStyle:'short'})),v.message.replace(/^Pannello: /,'')),
    i?button('Riapri',async()=>{try{const {content}=await S.hub.load(v.sha);edit(c=>{for(const k of Object.keys(c))delete c[k];Object.assign(c,content);});toast('Versione riaperta nella bozza. Il sito cambia solo quando pubblichi.',{action:['Annulla',undo],time:10000});}catch(e){problem(e);}}):h('small',{},'Online')))));
  }catch(e){history.replaceChildren(h('p',{class:'help'},e.message));}
 }
 return [
  h('div',{class:'head'},h('h1',{},'Altro')),
  field('Testo a piè di pagina',S.content.site.footer,v=>{S.content.site.footer=v;},{name:'footer',area:true}),
  field('Partita IVA',S.content.site.vat,v=>{if(v.trim())S.content.site.vat=v;else delete S.content.site.vat;},{name:'vat',placeholder:'P.IVA 01234567890',hint:'Compare a piè di pagina, accanto al link Privacy. Se è vuota non compare.'}),
  h('h2',{},'Privacy'),
  field('Testo della pagina Privacy',S.content.site.privacy??privacyDefault,v=>{if(v.trim()&&v!==privacyDefault)S.content.site.privacy=v;else delete S.content.site.privacy;},{name:'privacy',area:true,hint:'La pagina si apre anche senza password. Una riga che comincia con «# » diventa un titolo; una riga vuota separa i paragrafi. Se cancelli tutto torna il testo di partenza.'}),
  field('Nome del sito',S.content.site.name,v=>{S.content.site.name=v;},{name:'name',hint:'Compare nella scheda del browser e quando condividi un link.'}),
  h('h2',{},'Bordi delle immagini'),
  h('label',{class:'range'},h('span',{},'Smussatura'),h('input',{type:'range',min:'0',max:'60',step:'1',value:String(S.content.site.radius??0),oninput:e=>{e.target.nextSibling.textContent=e.target.value+' px';edit(c=>{c.site.radius=+e.target.value;},'radius');}}),h('output',{},(S.content.site.radius??0)+' px')),
  h('h2',{},'Menu e piccole scritte'),
  Object.entries({name:'Il tuo nome, in alto a sinistra',work:'Menu: lavori',about:'Menu: about',contact:'Menu: contatti',next:'In fondo a ogni progetto',all:'Pulsante per rivedere tutti i lavori',one:'Conteggio, un solo lavoro',many:'Conteggio, più lavori (anche al centro della ruota in home)',pick:'Al centro della ruota in home, sotto il conteggio',privacy:'Link alla privacy (piè di pagina e schermata della password)'}).map(([k,title])=>
   field(title,S.content.site.labels?.[k]??labels[k],v=>{const l=S.content.site.labels??={};if(v.trim())l[k]=v;else delete l[k];},{name:'label-'+k,placeholder:labels[k]})),
  ...passwordPart(),
  h('h2',{},'Versioni precedenti'),history,
  h('h2',{},'Bozza'),
  h('p',{class:'help'},n?'Da pubblicare: '+changes(S.base,S.content).join(', ')+'.':'Non ci sono modifiche da pubblicare.'),
  n>0&&button('Scarta la bozza',async()=>{if(await ask('Scartare tutte le modifiche non pubblicate?',h('p',{},'La bozza torna uguale al sito online.'),[['Tieni la bozza',null],['Scarta',true,'danger']])){edit(c=>{const b=structuredClone(S.base);for(const k of Object.keys(c))delete c[k];Object.assign(c,b);});}},'danger'),
  h('h2',{},'Accesso'),
  h('p',{class:'help'},'Su questo dispositivo sei già collegato. Se è di qualcun altro, scollegalo.'),
  button('Scollega questo dispositivo',async()=>{if(saveTimer)await saveNow();localStorage.removeItem(KEY);welcome();}),
 ];
}

// Password del sito: il pannello salva solo l'impronta, mai la password.
function passwordPart(){
 const g=S.content.site.gate;
 async function choose(){
  const one=h('input',{type:'password',autocomplete:'new-password',minlength:'4'}), two=h('input',{type:'password',autocomplete:'new-password'});
  const pw=await ask(g?'Nuova password del sito':'Password del sito',h('div',{},
   h('label',{class:'field'},h('span',{},'Password'),one),h('label',{class:'field'},h('span',{},'Ripetila'),two),
   h('p',{class:'help'},'Scegline una da dare solo a chi deve vedere il portfolio. Non la salvo da nessuna parte: se la dimentichi, ne metti una nuova.')),
   [['Annulla',null],['Salva',()=>one.value,'main']]);
  if(pw==null)return;
  if(pw.length<4){toast('La password deve avere almeno 4 caratteri.',{kind:'bad'});return;}
  if(pw!==two.value){toast('Le due password non sono uguali. Riprova.',{kind:'bad'});return;}
  // il sale resta lo stesso: così le password personali continuano a funzionare
  const salt=g?.salt??newSalt(), hash=await hashPassword(pw,salt);
  edit(c=>{const was=c.site.gate??{};delete was.off;c.site.gate={...was,salt,hash};});
  toast('Password pronta. Il sito la chiederà quando pubblichi.');
 }
 if(!g?.hash)return [h('h2',{},'Password del sito'),h('p',{class:'help'},'Ora chiunque può aprire il sito.'),button('Metti una password',choose)];
 // I nomi delle password personali nel sito sono cifrati: qui li ricorda questo dispositivo.
 const names=()=>{try{return JSON.parse(localStorage.getItem('gr-nomi')??'{}');}catch{return {};}};
 const remember=(hash,name)=>{const n=names();n[hash]=name;localStorage.setItem('gr-nomi',JSON.stringify(n));};
 async function addKey(){
  const words=['luna','sole','mare','vento','neve','onda','vetro','nebbia','fumo','sabbia'];
  const who=h('input',{type:'text',autocomplete:'off',placeholder:'Per esempio Agenzia X'}), pw=h('input',{type:'text',autocomplete:'off',spellcheck:false,value:words[Math.floor(Math.random()*words.length)]+'-'+(1000+Math.floor(Math.random()*9000))});
  const ok=await ask('Nuova password personale',h('div',{},
   h('label',{class:'field'},h('span',{},'Per chi è'),who),h('label',{class:'field'},h('span',{},'Password'),pw),
   h('p',{class:'help'},'Copiala e mandala tu a questa persona. Quando entra ti arriva un’email con il suo nome. La password non la salvo: se la perdi, ne fai una nuova.')),
   [['Annulla',null],['Salva',()=>true,'main']]);
  if(!ok)return;
  const name=who.value.trim(), word=pw.value.trim();
  if(!name){toast('Scrivi per chi è la password.',{kind:'bad'});return;}
  if(word.length<4){toast('La password deve avere almeno 4 caratteri.',{kind:'bad'});return;}
  const {hash,key}=await derive(word,S.content.site.gate.salt);
  if(gateKeys(S.content).some(k=>k.hash===hash)){toast('Questa password è già usata. Scegline un’altra.',{kind:'bad'});return;}
  const box=await seal(name,key);
  remember(hash,name);
  edit(c=>{(c.site.gate.keys??=[]).push({hash,box});});
  toast(`Password per ${name} pronta: «${word}». Il sito la accetta quando pubblichi.`);
 }
 async function ownLink(){
  const token=newToken(), me=await tokenHash(token), link=`${root.origin}${root.pathname}#io=${token}`;
  edit(c=>{c.site.gate.me=me;});
  const out=h('input',{value:link,readOnly:true,'aria-label':'Il tuo link',onfocus:e=>e.target.select()});
  await ask('Il tuo link personale',h('div',{},out,h('p',{class:'help'},'Funziona quando pubblichi. Aprilo una volta su ogni tuo telefono e computer, in ogni browser che usi. Salvalo adesso: non si può rivedere. Un nuovo link sostituisce il precedente, sui dispositivi già riconosciuti non cambia nulla. Non darlo a nessuno: chi lo apre entra senza password e non ti avvisa.')),[['Copia e chiudi',()=>navigator.clipboard?.writeText(link).catch(()=>{}),'main']]);
 }
 const mine=h('input',{type:'checkbox',checked:localStorage.getItem('gateMe')==='1',onchange:e=>localStorage.setItem('gateMe',e.target.checked?'1':'0')});
 const mail=formKey(S.content.contact?.form?.key);
 const text=(k,title)=>field(title,g[k]??(k==='title'?gateText(S.content,'title'):gateParts[k]),v=>{S.content.site.gate[k]=v;},{name:'gate-'+k});
 return [
  h('h2',{},'Password del sito'),
  h('p',{class:'help'},g.off?'La password è salvata ma spenta: chiunque può aprire il sito.':'Chi apre il sito deve scrivere la password. Su ogni dispositivo la chiede una volta sola.'),
  check('Chiedi la password all’apertura',!g.off,on=>{if(on)delete S.content.site.gate.off;else S.content.site.gate.off=true;}),
  h('div',{class:'row'},button('Cambia password',choose),button('Togli la password',()=>edit(c=>{delete c.site.gate;}),'danger')),
  !g.off&&[
   h('h3',{},'Avvisi'),
   check('Mandami un’email quando qualcuno entra',!!g.notify,on=>{if(on)S.content.site.gate.notify=true;else delete S.content.site.gate.notify;}),
   h('p',{class:'help'},mail?'Arrivano alla stessa email del modulo Contact: quando qualcuno entra, quando torna e al primo tentativo con una password sbagliata.':'Per gli avvisi serve il modulo Contact acceso con il suo codice Web3Forms.'),
   h('label',{class:'check'},mine,h('span',{},'Questo dispositivo è mio: non avvisarmi quando entro io')),
   h('p',{class:'help'},g.me?'Hai un link per i tuoi dispositivi: aprilo una volta su ogni tuo telefono o computer e lì non ricevi più avvisi.':'Con un link per i tuoi dispositivi entri senza password e non ricevi avvisi, anche dove il pannello non è aperto.'),
   h('div',{class:'row'},button(g.me?'Crea un nuovo link per i miei dispositivi':'Crea il link per i miei dispositivi',ownLink)),
   h('h3',{},'Password personali'),
   h('p',{class:'help'},'Una password diversa per ogni persona: nell’avviso vedi chi è entrato. La password generale resta valida per tutti gli altri.'),
   ...(g.keys??[]).map((k,i)=>h('div',{class:'row'},h('span',{},names()[k.hash]??`Password personale ${i+1} (creata su un altro dispositivo)`),
    button('Togli',()=>edit(c=>{c.site.gate.keys.splice(i,1);if(!c.site.gate.keys.length)delete c.site.gate.keys;}),'danger'))),
   h('div',{class:'row'},button('Aggiungi una password personale',addKey)),
   h('h3',{},'Testi della schermata')],
  !g.off&&[text('title','Nome in alto a sinistra'),text('tag','Scritta in alto a destra'),text('field','Scritta grande nel campo'),text('note','Frase in basso'),text('button','Pulsante'),text('error','Se la password è sbagliata'),text('privacy','Frase sugli avvisi, accanto al link Privacy (solo con gli avvisi accesi)')],
 ];
}

/* Pubblicazione */
function problem(e){
 if(e.code==='auth')toast(e.message,{kind:'bad',time:0,action:['Ricollega',async()=>{await saveNow();welcome();}]});
 else toast(e.code?e.message:'Qualcosa è andato storto. La bozza è al sicuro: riprova.',{kind:'bad',time:12000});
 if(!e.code)console.error(e);
}
async function publish(){
 if(S.publishing)return;
 const wrong=problems(S.content);
 if(wrong.length){toast(wrong.join(' '),{kind:'bad',time:12000});return;}
 S.publishing=true;S.step='Pubblico…';bar();
 let next=null;
 try{
  await saveNow();
  for(let prefer;;){
   const sent=structuredClone(S.content);
   const r=await S.hub.publish({base:S.base,content:sent,files:S.files,prefer,onStep:t=>{S.step=t;bar();}});
   if(r.status==='conflict'){
    const pick=await ask('Il sito online è cambiato nel frattempo',h('p',{},`Queste parti sono state modificate anche altrove: ${r.conflicts.join(', ')}. Quale versione tieni?`),[['Decido dopo',null],['Tieni quella online','theirs'],['Pubblica la mia','mine','main']]);
    if(!pick)break;
    if(pick==='theirs'){S.content=merge3(S.base,S.content,r.online,'theirs').content;S.base=r.online;await saveNow();}
    prefer='mine';continue;
   }
   // Quello che hai scritto mentre pubblicava resta in bozza.
   S.content=merge3(sent,S.content,r.content,'mine').content;S.base=r.content;
   await saveNow();next=r;break;
  }
 }catch(e){problem(e);}
 S.publishing=false;S.step='';pane();showPreview();
 if(next?.status==='ok')online(next.version);
 else if(next)toast('Il sito online era già aggiornato.');
}
async function online(version){
 const t=toast('Pubblicato. Sarà online tra circa un minuto.',{kind:'good',time:0});
 for(let i=0;i<72;i++){
  await new Promise(r=>setTimeout(r,i<3?1500:5000));
  if(!t.isConnected&&i>70)return;
  const now=await fetch(new URL('versione.json?'+Date.now(),root),{cache:'no-store'}).then(r=>r.json()).catch(()=>null);
  if(now?.id===version){
   t.remove();
   const page=pageOf(S.view), path=['about','contact'].includes(page)||visible(S.content).some(p=>p.slug===page)?page:'';
   toast('Le modifiche sono online.',{kind:'good',time:0,action:['Apri il sito',()=>window.open(new URL(`${path}?v=${version.slice(0,8)}`,root),'_blank','noopener')]});
   await clean();
   return;
  }
 }
 t.remove();toast('La pubblicazione è salvata, ma il sito ci sta mettendo più del solito ad aggiornarsi. Ricontrolla tra qualche minuto.',{time:0});
}
// I file già online non servono più nella bozza salvata; restano in memoria finché la pagina è aperta.
async function clean(){
 const live=JSON.stringify(S.base);
 try{await draft.dropFiles([...S.files.keys()].filter(p=>live.includes(JSON.stringify(p))));}catch{}
}

/* Avvio */
function welcome(message){
 const make=new URL('https://github.com/settings/personal-access-tokens/new');
 for(const [k,v] of Object.entries({name:'Sito Guglielmo Rocco',description:'Pannello di gestione del sito',target_name:config.owner,expires_in:'366',contents:'write'}))make.searchParams.set(k,v);
 const input=h('input',{type:'password',autocomplete:'off',spellcheck:false,required:true,'data-field':'key'}), note=h('p',{class:'error',role:'alert'},message??''), send=h('button',{type:'submit',class:'main'},'Entra');
 app.replaceChildren(h('main',{class:'welcome'},
  h('h1',{},'Gestisci il tuo sito'),
  h('p',{},'Per pubblicare serve la tua chiave personale. La crei una volta sola e resta salvata in questo browser.'),
  h('ol',{},
   h('li',{},h('a',{href:make.href,target:'_blank',rel:'noopener'},'Apri la pagina della chiave su GitHub'),'.'),
   h('li',{},'In “Repository access” scegli “Only select repositories” e seleziona ',h('b',{},config.repo),'.'),
   h('li',{},'In “Permissions” controlla che “Contents” sia su “Read and write”.'),
   h('li',{},'Premi “Generate token”, copia la chiave e incollala qui.')),
  h('form',{onsubmit:async e=>{
   e.preventDefault();const token=input.value.trim();if(!token)return;
   send.disabled=true;note.textContent='';
   try{await start(token);localStorage.setItem(KEY,token);if(localStorage.getItem('gateMe')==null)localStorage.setItem('gateMe','1');}
   catch(err){note.textContent=err.code?err.message:'Il pannello non si è aperto. Riprova.';if(!err.code)console.error(err);send.disabled=false;}
  }},h('label',{class:'field'},h('span',{},'La tua chiave'),input),note,send)));
}
async function start(token){
 const hub=connect({...config,token});
 await hub.check();
 const {content:live}=await hub.load();
 let saved={files:new Map()};
 try{saved=await draft.read();}catch{}
 // Una bozza nata con la vecchia grafica non si può unire a questa.
 if(saved.state&&saved.state.base.version!==live.version)saved.state=null;
 Object.assign(S,{hub,files:saved.files,undo:[],base:live,content:structuredClone(live)});
 if(saved.state&&!same(saved.state.base,saved.state.content)){
  const m=merge3(saved.state.base,saved.state.content,live);
  // In caso di conflitto la bozza resta com'è: la scelta arriva quando pubblichi.
  if(m.conflicts.length)Object.assign(S,saved.state);else S.content=m.content;
 }
 layout();
 if(saved.state&&changes(S.base,S.content).length)toast('Ho ritrovato la tua bozza.');
 else await clean();
}
addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key==='z'&&!e.target.matches('input,textarea')){e.preventDefault();undo();}
});
addEventListener('beforeunload',e=>{if(S.publishing||S.saveError)e.preventDefault();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&saveTimer)saveNow();});

async function open(){
 const token=localStorage.getItem(KEY);
 if(token&&localStorage.getItem('gateMe')==null)localStorage.setItem('gateMe','1');
 if(!token)return welcome();
 try{await start(token);}
 catch(e){
  if(e.code==='auth')return welcome(e.message);
  if(!e.code)console.error(e);
  app.replaceChildren(h('main',{class:'welcome'},h('h1',{},'Il pannello non si è aperto'),h('p',{},e.code?e.message:'Riprova tra poco. La bozza è al sicuro.'),button('Riprova',()=>location.reload(),'main')));
 }
}
// Una sola scheda alla volta, altrimenti due bozze si sovrascriverebbero.
if(navigator.locks)navigator.locks.request('gr-gestione',{ifAvailable:true},lock=>{
 if(lock){open();return new Promise(()=>{});}
 app.replaceChildren(h('main',{class:'welcome'},h('h1',{},'Il pannello è già aperto'),h('p',{},'Lo stai usando in un’altra scheda. Continua lì, oppure chiudila e riprova.'),button('Riprova',()=>location.reload(),'main')));
});
else open();
