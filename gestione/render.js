// Genera le pagine del sito a partire da content.json.
// Lo usano sia il pannello (nel browser) sia scripts/build.mjs (in Node).
import {widths,sizes} from '../theme/wall.js';
export const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const lines=s=>esc(s).replace(/\r?\n/g,'<br>');
const v='29';

// Testi fissi: in content.json si salva solo ciò che cambia.
export const labels={name:'Guglielmo Rocco',work:'Work',about:'About',contact:'Contact',next:'Next project',all:'Show all',one:'project',many:'projects',pick:'Pick a project'};
export const label=(content,k)=>content.site.labels?.[k]??labels[k];
export const formParts={note:'The contact form is temporarily unavailable.',hello:'Hi Guglielmo, my name is',name:'your name',reach:'and you can reach me at',email:'your email',about:'I’d like to talk about',message:'a project, an idea, a collaboration…',submit:'Submit',sent:'Thank you. Your message has been sent.',error:'Your message was not sent. Please try again.'};
// Codice pubblico di Web3Forms: dice solo a chi recapitare i messaggi, non è una password.
export const formKey=s=>String(s??'').match(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/i)?.[0]??'';
export const formPart=(form,k)=>({off:!!form?.[k]?.off,text:form?.[k]?.text??(k==='note'&&formKey(form?.key)?'':formParts[k])});
// Posizioni della didascalia diverse da quella normale (sotto, a sinistra nei progetti e al centro nel ritratto).
export const captionAt={above:'Sopra la foto','in-bottom':'Sulla foto, in basso','in-top':'Sulla foto, in alto'};
export const captionAlign={left:'A sinistra',center:'Al centro',right:'A destra'};
// Schermata con la password: si accende quando il pannello ha salvato l'impronta della password.
export const gateParts={tag:'3D artist & motion designer',note:'This portfolio is private. Type the password and press Enter.',field:'Password',button:'Enter',error:'Wrong password. Try again.'};
const hex=s=>/^[0-9a-f]+$/i.test(s??'')?s:'';
export const gateOn=content=>{const g=content.site.gate;return !!(g&&!g.off&&hex(g.hash)&&hex(g.salt));};
// Le password personali accese: impronta e nome cifrato. La prima della lista è sempre quella generale.
export const gateKeys=content=>{const g=content.site.gate;return [{hash:g.hash,box:'-'},...(g.keys??[]).filter(k=>!k.off&&hex(k.hash)&&hex(k.box))];};
const gateNotify=content=>content.site.gate.notify?formKey(content.contact?.form?.key):'';
export const gateText=(content,k)=>content.site.gate?.[k]??(k==='title'?label(content,'name'):gateParts[k]);
function gate(content){
 const g=content.site.gate, t=k=>esc(gateText(content,k));
 const keys=gateKeys(content), notify=gateNotify(content);
 return `<form class="gate" aria-label="${t('field')}" data-hash="${keys.map(k=>k.hash).join(' ')}" data-box="${keys.map(k=>k.box).join(' ')}" data-salt="${g.salt}"${hex(g.me)?` data-me="${g.me}"`:''}${notify?` data-notify="${notify}"`:''} data-error="${t('error')}">
<div class="gate-top"><h1 class="gate-title">${t('title')}</h1>${gateText(content,'tag')?`<span class="gate-tag">${t('tag')}</span>`:''}</div>
<input class="gate-field" type="password" name="password" aria-label="${t('field')}" placeholder="${t('field')}" autocomplete="current-password" autocapitalize="off" spellcheck="false" required>
<div class="gate-foot"><p class="result" role="alert"></p>${gateText(content,'note')?`<p class="gate-note">${lines(gateText(content,'note'))}</p>`:''}<button type="submit">${t('button')}</button></div>
</form>
`;
}
export const visible=content=>content.projects.filter(p=>!p.hidden);
export const aboutText=content=>content.about.description??content.home.description;

const ratio=b=>b?.w>0&&b?.h>0?b.w/b.h:1.5;
// Larghezza di ogni elemento della parete su computer, tablet e telefono.
function wallStyle(items){
 const all=Object.entries(sizes).map(([k,[target,max]])=>[k,widths(items,target,max)]);
 return i=>`--ar:${items[i].ar.toFixed(4)};`+all.map(([k,a])=>`--${k}:${a[i].share.toFixed(5)};--${k}n:${a[i].n}`).join(';');
}
function caption(b){
 if(!b.caption)return '';
 const cls=[captionAt[b.captionAt]&&b.captionAt,captionAlign[b.captionAlign]&&b.captionAlign].filter(Boolean).join(' ');
 const u=safeLink(b.captionLink), text=lines(b.caption);
 return `<figcaption${cls?` class="${cls}"`:''}>${u?`<a href="${esc(u)}" target="_blank" rel="noopener">${text}</a>`:text}</figcaption>`;
}
// Versioni leggere (scripts/leggere.py): media/t copertina piccola, media/m media, media/s video da telefono, media/p fotogramma.
// Il nome viene dall'originale: se dal pannello si cambia l'immagine, la versione vecchia non combacia più e si usa l'originale.
export const stem=s=>String(s??'').split('/').pop().replace(/\.[^.]+$/,'');
export const variant=(dir,src,ext)=>`media/${dir}/${stem(src)}.${ext}`;
const fit=(v,dir,src,ext)=>v&&src&&v===variant(dir,src,ext)?v:'';
const still=c=>c?.type==='video'?c.poster:c?.src;
const thumb=c=>fit(c?.thumb,'t',still(c),'webp')||still(c);
// L'immagine di un progetto in home: foto intera, oppure filmato muto che gira da solo.
function coverMedia(c,alt,lazy,sizes=''){
 if(!c)return '<span class="media"></span>';
 const mid=fit(c.mid,'m',still(c),'webp');
 if(c.type==='video'){const sm=fit(c.sm,'s',c.src,'mp4'), poster=mid||c.poster;return `<video class="media" muted loop playsinline preload="none"${poster?` data-poster="${esc(poster)}"`:''} data-src="${esc(c.src)}"${sm?` data-sm="${esc(sm)}"`:''} aria-label="${esc(alt)}"></video>`;}
 const set=mid&&sizes&&c.w>720?` srcset="${esc(mid)} 720w, ${esc(c.src)} ${c.w}w" sizes="${sizes}"`:'';
 return `<img class="media" src="${esc(c.src)}"${set} alt="${esc(alt)}"${lazy?' loading="lazy" decoding="async"':''}>`;
}

function shell(content,{title,description,active,cls,main,start='./',head=''}){
 const a=(href,id)=>`<a href="${href}"${active===id?' aria-current="page"':''}>${esc(label(content,id))}</a>`;
 const radius=Math.min(80,Math.max(0,Number(content.site.radius)||0));
 return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${description?`<meta name="description" content="${esc(description)}">\n`:''}<meta name="twitter:card" content="summary_large_image">
<meta property="og:title" content="${esc(title)}">
${description?`<meta property="og:description" content="${esc(description)}">\n`:''}<link rel="icon" href="theme/icon.jpg">
<link rel="apple-touch-icon" href="theme/touch-icon.jpg">
<link rel="preload" href="theme/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="theme/site.css?v=${v}">
<title>${esc(title)}</title>
${gateOn(content)?`<meta name="robots" content="noindex, nofollow">
<script data-gate>try{if(!${JSON.stringify(gateKeys(content).map(k=>k.hash))}.includes(localStorage.gate))throw 0}catch(e){document.documentElement.classList.add('locked')}</script>
`:''}${head}<script type="module" src="theme/site.js?v=${v}"></script>
</head>
<body class="${cls}" style="--r0:${radius}px">
${gateOn(content)?gate(content):''}<a class="skip" href="#main">Skip to content</a>
<header class="top"><a class="name" href="${start}">${esc(label(content,'name'))}</a><nav>${a(start,'work')}${a('about','about')}${a('contact','contact')}</nav></header>
<main id="main">
${main}
</main>
<footer>${lines(content.site.footer)}</footer>
</body>
</html>
`;
}

// La frase di apertura è anche il menu dei lavori: ogni parola scelta diventa un collegamento.
export function statement(content){
 let parts=[content.home.description??''];
 for(const w of content.home.words??[]){
  if(!w.text)continue;
  const i=parts.findIndex(p=>typeof p==='string'&&p.includes(w.text));if(i<0)continue;
  const at=parts[i].indexOf(w.text);
  parts.splice(i,1,parts[i].slice(0,at),w,parts[i].slice(at+w.text.length));
 }
 return parts;
}
function home(content){
 const list=visible(content), items=list.map(p=>({ar:ratio(p.cover),big:p.wide})), style=wallStyle(items);
 const words=(content.home.words??[]).map(w=>w.id);
 const phrase=statement(content).map(p=>typeof p==='string'?lines(p):`<a href="#${esc(p.id)}" data-filter="${esc(p.id)}">${esc(p.text)}</a>`).join('');
 return shell(content,{title:content.site.name,description:content.home.description,active:'work',cls:'home',main:`<div class="intro"><h1 class="statement">${phrase}</h1><p class="count" aria-live="polite" data-one="${esc(label(content,'one'))}" data-many="${esc(label(content,'many'))}" hidden><span></span> <button type="button" data-all>${esc(label(content,'all'))}</button></p></div>
<div class="wall">
${list.map((p,i)=>`<a class="tile" href="${esc(p.slug)}" id="p-${esc(p.slug)}" data-ar="${items[i].ar.toFixed(4)}"${p.wide?' data-big':''} data-tags="${esc((p.tags??[]).filter(t=>words.includes(t)).join(' '))}" style="${style(i)}">${coverMedia(p.cover,p.title,i>2)}<span class="title">${esc(p.title)}</span></a>`).join('\n')}
</div>`});
}

// Home: titoli fermi a sinistra, lavori che scorrono a destra (era la v2, scelta da Guglielmo il 23 dicembre 2026).
// Il tipo di lavoro accanto al titolo: il nome scelto nel pannello per la parola della frase.
const kindOf=content=>{const words=content.home.words??[];return p=>{const w=words.find(w=>w.text&&(p.tags??[]).includes(w.id));return w?(w.label||w.text):'';};};
function home2(content){
 const list=visible(content), kind=kindOf(content);
 const titles=list.map(p=>`<li><a href="#w-${esc(p.slug)}"><span>${esc(p.title)}</span><span class="kind">${esc(kind(p))}</span></a></li>`).join('');
 const works=list.map((p,i)=>`<a class="work" id="w-${esc(p.slug)}" href="${esc(p.slug)}" style="--ar:${ratio(p.cover).toFixed(4)}">${coverMedia(p.cover,p.title,i>1)}<span class="title">${esc(p.title)}</span></a>`).join('\n');
 return shell(content,{title:content.site.name,description:content.home.description,active:'work',cls:'home2',main:`<div class="split">
<ul class="titles">${titles}</ul>
<div class="works">
${works}
</div>
</div>`});
}

// Home a rotazione (scelta da Guglielmo il 24 dicembre 2026): a ogni visita compare la versione dopo quella dell'ultima volta.
// spot: tutto spento, si accende il lavoro sotto il mouse. ring: copertine in cerchio. desk: schermo grande e provini. flow: titoli in riga.
export const looks=['spot','ring','desk','flow'];
const pickLook=`<script>try{var L=${JSON.stringify(looks)},s=+localStorage.look,i=s>=0&&s<L.length?(s+1)%L.length:Math.floor(Math.random()*L.length);localStorage.look=String(i);document.documentElement.dataset.look=L[i]}catch(e){}</script>\n`;
function homeMix(content){
 const list=visible(content), kind=kindOf(content), n=list.length;
 const img=p=>still(p.cover)?`<img class="media" src="${esc(thumb(p.cover))}" alt="" loading="lazy" decoding="async">`:'<span class="media"></span>';
 const vid=p=>p.cover?.type==='video'?` data-v="${esc(p.cover.src)}"`:'';
 const info=p=>` data-t="${esc(p.title)}" data-k="${esc(kind(p))}"`;
 const look=(id,inner)=>`<section class="look ${id}" data-look="${id}">${inner}</section>`;
 const spot=list.map(p=>`<a href="${esc(p.slug)}" style="--ar:${ratio(p.cover).toFixed(4)}">${coverMedia(p.cover,p.title,true,'(max-width:700px) 50vw, 34vw')}<span class="cap"><span>${esc(p.title)}</span><span class="kind">${esc(kind(p))}</span></span></a>`).join('\n');
 const ring=list.map((p,i)=>`<a href="${esc(p.slug)}" style="--a:${(i*360/Math.max(n,1)).toFixed(3)}deg"${info(p)} aria-label="${esc(p.title)}">${img(p)}</a>`).join('');
 const desk=list.map((p,i)=>`<a href="${esc(p.slug)}"${info(p)}${vid(p)}${i?'':' class="on"'} aria-label="${esc(p.title)}">${img(p)}</a>`).join('');
 const flow=list.map(p=>`<a href="${esc(p.slug)}"${vid(p)}><span class="t">${esc(p.title)}</span><span class="pill" style="--ar:${Math.min(1.8,Math.max(.7,ratio(p.cover))).toFixed(3)}">${img(p)}</span></a>`).join(' ');
 const first=list[0];
 return shell(content,{title:content.site.name,description:content.home.description,active:'work',cls:'home3',head:pickLook,main:`<div class="mix">
${look('spot',`<div class="spots">\n${spot}\n</div>`)}
${look('ring',`<div class="dial"><div class="wheel">${ring}</div></div><p class="hub"><span class="t">${esc(`${n} ${label(content,n===1?'one':'many')}`)}</span><span class="kind">${esc(label(content,'pick'))}</span></p>`)}
${look('desk',first?`<div class="monitor"><a class="screen" href="${esc(first.slug)}">${coverMedia(first.cover,first.title,true)}</a><p class="meta"><span class="t">${esc(first.title)}</span><span class="kind">${esc(kind(first))}</span></p></div><div class="bank">${desk}</div>`:'')}
${look('flow',`<p class="line">${flow}</p>`)}
</div>`});
}

function figure(b,i,style,{alt,first,lazy}){
 const el=b.type==='video'
  ?`<video class="media" controls ${first?'autoplay muted loop ':''}playsinline preload="metadata"${fit(b.poster,'p',b.src,'webp')?` poster="${esc(b.poster)}"`:''} src="${esc(b.src)}" aria-label="${esc(alt)}"></video>`
  :`<img class="media" src="${esc(b.src)}" alt="${esc(b.caption||alt)}"${lazy?' loading="lazy" decoding="async"':''}>`;
 return `<figure class="tile" data-b="${i}" style="${style}">${el}${caption(b)}</figure>`;
}
// Elenco del CV: anno a sinistra, voce a destra; la voce si apre in un'altra scheda se ha un indirizzo https.
export const safeLink=u=>/^https:\/\/[^\s]+$/i.test(String(u??'').trim())?String(u).trim():'';
function cv(b,i){
 const rows=(b.rows??[]).filter(r=>r.year||r.text).map(r=>{const u=safeLink(r.link), t=esc(r.text);
  return `<li><span class="when">${esc(r.year)}</span> ${u?`<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`:`<span>${t}</span>`}</li>`;});
 if(!b.title&&!rows.length)return '';
 return `<section class="cv" data-b="${i}">${b.title?`<h2>${esc(b.title)}</h2>`:''}<ul>${rows.join('')}</ul></section>`;
}
// Foto e filmati vicini compongono una parete; un testo la interrompe.
function blocks(list,alt,from=0){
 const out=[];let run=[],n=0;
 const flush=()=>{
  if(!run.length)return;
  const style=wallStyle(run.map(([b])=>({ar:ratio(b),big:b.wide})));
  out.push(`<div class="wall">${run.map(([b,i],k)=>figure(b,i,style(k),{alt,first:!n,lazy:n++>1})).join('\n')}</div>`);run=[];
 };
 list.forEach((b,i)=>{
  if(b.type==='cv'){flush();return out.push(cv(b,i+from));}
  if(b.type!=='text')return run.push([b,i+from]);
  flush();
  if(b.text)out.push(`<${b.heading?'h2':'p'} class="text" data-b="${i+from}">${lines(b.text)}</${b.heading?'h2':'p'}>`);
 });
 flush();
 return out.join('\n');
}
function projectPage(content,p,{hints={}}={}){
 const list=visible(content), next=list[(list.indexOf(p)+1)%list.length];
 const text=(k,cls)=>p[k]?`<p class="${cls}">${lines(p[k])}</p>`:hints[k]?`<p class="${cls}" data-hint>${esc(hints[k])}</p>`:'';
 const year=p.showYear&&p.year?`<p class="year">${esc(p.year)}</p>`:'', facts=text('role','role')+year, words=text('description','text');
 return shell(content,{title:`${p.title} | ${label(content,'name')}`,description:p.description,cls:'project',main:`<div class="head"><h1>${esc(p.title)}</h1>${facts||words?`<div class="about-work">${words}${facts?`<div class="facts">${facts}</div>`:''}</div>`:''}</div>
${blocks(p.blocks,p.title)}
${next&&next!==p?`<a class="next" href="${esc(next.slug)}"><span class="label">${esc(label(content,'next'))}</span><span class="big">${esc(next.title)}</span>${coverMedia(next.cover,next.title,true)}</a>`:''}`});
}

// About e Contact: la prima foto sta a sinistra, i primi testi accanto, il resto sotto.
function split(list,alt,cls,beside){
 const lead=list[0]?.type==='image'?list[0]:null, from=lead?1:0;
 let end=from;while(list[end]?.type==='text')end++;
 const size=lead?.size?` style="width:${+lead.size||100}%"`:'';
 return `<div class="split${lead?'':' alone'}">${lead?`<figure class="portrait" data-b="0"${size}><img src="${esc(lead.src)}" alt="${esc(alt)}">${caption(lead)}</figure>`:''}<div class="${cls}">${beside(blocks(list.slice(from,end),alt,from))}</div></div>
${blocks(list.slice(end),alt,end)}`;
}
function about(content){
 const {title,blocks:list}=content.about, text=aboutText(content);
 return shell(content,{title:`${label(content,'about')} | ${label(content,'name')}`,description:text,active:'about',cls:'about',main:split(list,label(content,'name'),'words',more=>
  (title?`<h1 class="big">${esc(title)}</h1>`:'')+(text?`<${title?'p':'h1'} class="bio">${lines(text)}</${title?'p':'h1'}>`:'')+more)});
}
function contact(content,{hints}={}){
 const c=content.contact, on=(k,html)=>{const p=formPart(c.form,k);return p.off?'':html(esc(p.text));};
 const key=!formPart(c.form,'submit').off&&formKey(c.form?.key), live=key&&!hints, off=live?' required':' disabled';
 // Il modulo si legge come una frase: le parole fra i campi si cambiano dal pannello.
 const words=k=>on(k,t=>t&&`<span data-part="${k}">${t}</span> `);
 const with_=(k,field)=>field?words(k)+field:'';
 const say=[with_('hello',on('name',t=>`<input type="text" name="name" autocomplete="name" data-part="name" aria-label="${t}" placeholder="${t}"${off}>`)),
  with_('reach',on('email',t=>`<input type="email" name="email" autocomplete="email" data-part="email" aria-label="${t}" placeholder="${t}"${off}>`))].filter(Boolean).join(' ');
 const msg=on('message',t=>`<textarea rows="3" name="message" data-part="message" aria-label="${t}" placeholder="${t}"${off}></textarea>`), ask=msg&&words('about').trim();
 const parts=c.form?.off?'':[on('note',t=>t&&`<p data-part="note">${t}</p>`),say&&`<p class="say">${say}</p>`,msg&&`<div class="say">${ask}${msg}</div>`,
  on('submit',t=>live?`<button type="submit" data-part="submit">${t}</button>`:`<button type="button" data-part="submit" disabled>${t}</button>`)].filter(Boolean).join('\n');
 const open=live?`<form aria-label="Contact" action="https://api.web3forms.com/submit" method="post">\n<input type="hidden" name="access_key" value="${key}">\n<input type="hidden" name="subject" value="Nuovo messaggio dal portfolio">\n<input type="checkbox" name="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true" hidden>\n`:'<form aria-label="Contact">\n';
 const result=live?`<p class="result" role="status" data-sent="${esc(formPart(c.form,'sent').text)}" data-error="${esc(formPart(c.form,'error').text)}"></p>\n`:'';
 const form=/<(input|textarea|button) |data-part="note"/.test(parts)?`${open}${parts}\n${result}</form>`:'';
 return shell(content,{title:`${label(content,'contact')} | ${label(content,'name')}`,description:c.description,active:'contact',cls:'contact',main:(c.title?`<h1 class="shout">${esc(c.title)}</h1>\n`:'')+split(c.blocks,label(content,'name'),'words',more=>
  (c.description?`<p class="text">${lines(c.description)}</p>`:'')+more+form)});
}

// "hints": suggerimenti al posto dei testi vuoti, usati solo dall'anteprima del pannello.
export function renderPage(content,id,options){
 if(id==='home')return homeMix(content);
 if(id==='v2')return home2(content);
 if(id==='v1')return home(content);
 if(id==='about')return about(content);
 if(id==='contact')return contact(content,options);
 return projectPage(content,content.projects.find(p=>p.slug===id),options);
}
export function renderSite(content){
 const first=homeMix(content), files=new Map([['index.html',first],['work.html',first],['v2.html',home2(content)],['about.html',about(content)],['contact.html',contact(content)]]);
 // L'elenco dei titoli resta su /v2, la vecchia home a griglia su /v1.
 files.set('v1.html',home(content));
 for(const p of visible(content))files.set(p.slug+'.html',projectPage(content,p));
 return files;
}
