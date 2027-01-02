// Genera le pagine del sito a partire da content.json.
// Lo usano sia il pannello (nel browser) sia scripts/build.mjs (in Node).
import {widths,sizes} from '../theme/wall.js';
export const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const lines=s=>esc(s).replace(/\r?\n/g,'<br>');
const v='33';

// Testi fissi: in content.json si salva solo ciò che cambia.
export const labels={name:'Guglielmo Rocco',work:'Work',about:'About',contact:'Contact',next:'Next project',all:'Show all',one:'project',many:'projects',pick:'Pick a project',privacy:'Privacy',en:'EN',it:'IT'};
export const label=(content,k)=>content.site.labels?.[k]??defaults(content).labels[k];
export const formParts={note:'The contact form is temporarily unavailable.',hello:'Hi Guglielmo, my name is',name:'your name',reach:'and you can reach me at',email:'your email',about:'I’d like to talk about',message:'a project, an idea, a collaboration…',submit:'Submit',sent:'Thank you. Your message has been sent.',error:'Your message was not sent. Please try again.'};
// Codice pubblico di Web3Forms: dice solo a chi recapitare i messaggi, non è una password.
export const formKey=s=>String(s??'').match(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/i)?.[0]??'';
export const formPart=(form,k,lang)=>({off:!!form?.[k]?.off,text:form?.[k]?.text??(k==='note'&&formKey(form?.key)?'':(lang==='it'?it:en).formParts[k])});
// Posizioni della didascalia diverse da quella normale (sotto, a sinistra nei progetti e al centro nel ritratto).
export const captionAt={above:'Sopra la foto','in-bottom':'Sulla foto, in basso','in-top':'Sulla foto, in alto'};
export const captionAlign={left:'A sinistra',center:'Al centro',right:'A destra'};
// Schermata con la password: si accende quando il pannello ha salvato l'impronta della password.
export const gateParts={tag:'3D artist & motion designer',note:'This portfolio is private. Type the password and press Enter.',field:'Password',button:'Enter',error:'Wrong password. Try again.',privacy:'The owner gets an email when you enter.'};
const hex=s=>/^[0-9a-f]+$/i.test(s??'')?s:'';
export const gateOn=content=>{const g=content.site.gate;return !!(g&&!g.off&&hex(g.hash)&&hex(g.salt));};
// Le password personali accese: impronta e nome cifrato. La prima della lista è sempre quella generale.
export const gateKeys=content=>{const g=content.site.gate;return [{hash:g.hash,box:'-'},...(g.keys??[]).filter(k=>!k.off&&hex(k.hash)&&hex(k.box))];};
const gateNotify=content=>content.site.gate.notify?formKey(content.contact?.form?.key):'';
export const gateText=(content,k)=>content.site.gate?.[k]??(k==='title'?label(content,'name'):defaults(content).gateParts[k]);
function gate(content,page){
 const g=content.site.gate, t=k=>esc(gateText(content,k));
 const keys=gateKeys(content), notify=gateNotify(content);
 return `<form class="gate" aria-label="${t('field')}" data-hash="${keys.map(k=>k.hash).join(' ')}" data-box="${keys.map(k=>k.box).join(' ')}" data-salt="${g.salt}"${hex(g.me)?` data-me="${g.me}"`:''}${notify?` data-notify="${notify}"`:''} data-error="${t('error')}">
<div class="gate-top"><h1 class="gate-title">${t('title')}</h1><span class="gate-side">${gateText(content,'tag')?`<span class="gate-tag">${t('tag')}</span>`:''}${switcher(content,page)}</span></div>
<input class="gate-field" type="password" name="password" aria-label="${t('field')}" placeholder="${t('field')}" autocomplete="current-password" autocapitalize="off" spellcheck="false" required>
<div class="gate-foot"><p class="result" role="alert"></p>${gateText(content,'note')?`<p class="gate-note">${lines(gateText(content,'note'))}</p>`:''}<button type="submit">${t('button')}</button></div>
${notify&&gateText(content,'privacy')?`<p class="gate-privacy">${t('privacy')} <a href="privacy">${esc(label(content,'privacy'))}</a></p>
`:''}</form>
`;
}
// Privacy policy: testo semplice. Una riga che comincia con «# » è un titolo, una riga vuota separa i paragrafi.
export const privacyDefault=`# Who is responsible
Guglielmo Rocco, 3D artist and motion designer, Milan, Italy. For anything about your data, write to me through the Contact page.

# What this site collects
Entering the portfolio. The site is private and asks for a password. When you enter, when you come back, and the first time a wrong password is typed, I get a short email with: the name of the person I gave a personal password to (if you used one), the date and time, the page, your type of device and browser, screen size, language, time zone and the website you came from. I use it only to know who has seen my work, which is my legitimate interest in a private portfolio. I keep these emails for up to 12 months.

Contact form. If you write to me, the form sends your name, your email address and your message. I use them only to reply to you, because you asked me to. I keep them for as long as our conversation needs, and no longer than 24 months.

# Who else handles the data
Web3Forms (web3forms.com) delivers the access emails and the contact form messages to my inbox. When it does, it also receives your IP address.
GitHub Pages, by GitHub, Inc., hosts the site and may keep technical logs, including IP addresses, for security.
YouTube, by Google, shows the music videos on some project pages, in its privacy-enhanced mode. Opening those pages connects your browser to YouTube, which receives your IP address. If you play a video, YouTube may store cookies or similar data on your device, under its own privacy policy.
All three are based in the United States. The transfer relies on the safeguards they offer under EU law, such as the Standard Contractual Clauses.

# Cookies and storage
This site sets no cookies of its own and uses no analytics, no advertising and no tracking pixels. Fonts and most videos are served from this site; the YouTube videos work as described above. Your browser keeps a few technical notes on your device: that you already typed the password, so it is not asked again. You can delete them by clearing your browser data for this site.

# Your rights
You can ask to see, correct or delete your data, or object to its use, by writing to me through the Contact page. You can also file a complaint with the Italian data protection authority, the Garante per la protezione dei dati personali (garanteprivacy.it).

Last updated: 1 January 2027.`;
// Italiano: ogni oggetto di content.json può avere "it" con la versione italiana dei suoi testi.
// Un testo senza traduzione resta in inglese; menu, modulo, password e privacy hanno già il loro testo italiano.
export const itLabels={name:'Guglielmo Rocco',work:'Lavori',about:'Chi sono',contact:'Contatti',next:'Progetto successivo',all:'Mostra tutti',one:'progetto',many:'progetti',pick:'Scegli un progetto',privacy:'Privacy',en:'EN',it:'IT'};
export const itFormParts={note:'Il modulo di contatto al momento non funziona.',hello:'Ciao Guglielmo, mi chiamo',name:'il tuo nome',reach:'e puoi scrivermi a',email:'la tua email',about:'Vorrei parlarti di',message:'un progetto, un’idea, una collaborazione…',submit:'Invia',sent:'Grazie. Il tuo messaggio è stato inviato.',error:'Il messaggio non è partito. Riprova.'};
export const itGateParts={tag:'3D artist e motion designer',note:'Questo portfolio è privato. Scrivi la password e premi Invio.',field:'Password',button:'Entra',error:'Password sbagliata. Riprova.',privacy:'Il proprietario riceve un’email quando entri.'};
export const itPrivacy=`# Chi è il titolare
Guglielmo Rocco, 3D artist e motion designer, Milano. Per qualsiasi cosa riguardi i tuoi dati, scrivimi dalla pagina Contatti.

# Cosa raccoglie questo sito
L’accesso al portfolio. Il sito è privato e chiede una password. Quando entri, quando torni e la prima volta che si scrive una password sbagliata, ricevo una breve email con: il nome della persona a cui ho dato una password personale (se l’hai usata), data e ora, la pagina, il tipo di dispositivo e di browser, le dimensioni dello schermo, la lingua, il fuso orario e il sito da cui arrivi. La uso solo per sapere chi ha visto i miei lavori: è il mio legittimo interesse per un portfolio privato. Tengo queste email al massimo 12 mesi.

Il modulo di contatto. Se mi scrivi, il modulo invia il tuo nome, la tua email e il tuo messaggio. Li uso solo per risponderti, perché me l’hai chiesto tu. Li tengo per il tempo che serve alla nostra conversazione, e comunque non più di 24 mesi.

# Chi altro tratta i dati
Web3Forms (web3forms.com) recapita alla mia casella le email di accesso e i messaggi del modulo. Nel farlo riceve anche il tuo indirizzo IP.
GitHub Pages, di GitHub, Inc., ospita il sito e può conservare registri tecnici, compresi gli indirizzi IP, per sicurezza.
YouTube, di Google, mostra i video musicali in alcune pagine dei progetti, in modalità privacy avanzata. Quando apri quelle pagine il tuo browser si collega a YouTube, che riceve il tuo indirizzo IP. Se fai partire un video, YouTube può salvare cookie o dati simili sul tuo dispositivo, secondo la sua informativa.
Tutti e tre hanno sede negli Stati Uniti. Il trasferimento si basa sulle garanzie previste dal diritto europeo, come le clausole contrattuali standard.

# Cookie e memoria del browser
Questo sito non imposta cookie propri e non usa statistiche, pubblicità né pixel di tracciamento. Font e quasi tutti i video arrivano da questo sito; per i video di YouTube vale quanto scritto sopra. Il tuo browser conserva sul dispositivo poche note tecniche: che hai già scritto la password, così non la chiede di nuovo, e la lingua che hai scelto. Puoi cancellarle eliminando i dati del browser per questo sito.

# I tuoi diritti
Puoi chiedere di vedere, correggere o cancellare i tuoi dati, oppure opporti al loro uso, scrivendomi dalla pagina Contatti. Puoi anche presentare un reclamo al Garante per la protezione dei dati personali (garanteprivacy.it).

Ultimo aggiornamento: 1 gennaio 2027.`;
const en={labels,formParts,gateParts,privacy:privacyDefault}, it={labels:itLabels,formParts:itFormParts,gateParts:itGateParts,privacy:itPrivacy};
export const defaults=content=>content.lang==='it'?it:en;
export const privacyText=content=>content.site.privacy??defaults(content).privacy;
// Testi con un italiano già pronto: in italiano non si usa la versione inglese scritta dal pannello.
const ready=(o,path)=>path==='site.labels'?Object.keys(itLabels):path==='site.gate'?Object.keys(itGateParts):path==='site'?['privacy']:/^contact\.form\.\w+$/.test(path)?['text']:[];
export function localize(content,lang){
 if(lang!=='it')return content;
 const walk=(o,path)=>{
  if(Array.isArray(o))return o.map(x=>walk(x,path));
  if(!o||typeof o!=='object')return o;
  const out={};
  for(const [k,v] of Object.entries(o))if(k!=='it')out[k]=walk(v,path?path+'.'+k:k);
  for(const k of ready(o,path))if(typeof out[k]==='string')delete out[k];
  for(const [k,v] of Object.entries(o.it??{}))if(typeof v==='string'&&v.trim())out[k]=v;
  return out;
 };
 return {...walk(content,''),lang:'it'};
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

// Lingua: in alto EN e IT. Le pagine italiane stanno in it/, con gli stessi nomi.
// Il browser ricorda la lingua scelta (theme/site.js) e la riapre alla visita dopo.
const other=(lang,page)=>lang==='it'?'../'+page:'it/'+page;
function switcher(content,page){
 const lang=content.lang==='it'?'it':'en', to=lang==='it'?'en':'it';
 return `<span class="lang">${['en','it'].map(l=>l===lang?`<a aria-current="true" lang="${l}">${esc(label(content,l))}</a>`:`<a href="${esc(other(lang,page))}" hreflang="${l}" lang="${l}" data-lang="${l}">${esc(label(content,l))}</a>`).join('')}</span>`;
}
const langScript=(lang,page)=>`<script data-lang>try{var l=localStorage.lang;if(l&&l!=='${lang}')location.replace(${JSON.stringify(other(lang,page))}+location.search+location.hash)}catch(e){}</script>\n`;
function shell(content,{title,description,active,cls,main,start='./',head='',open=false,page=''}){
 const locked=gateOn(content)&&!open, lang=content.lang==='it'?'it':'en';
 const a=(href,id)=>`<a href="${href}"${active===id?' aria-current="page"':''}>${esc(label(content,id))}</a>`;
 const radius=Math.min(80,Math.max(0,Number(content.site.radius)||0));
 return `<!doctype html>
<html lang="${lang}">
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
${gateOn(content)?'<meta name="robots" content="noindex, nofollow">\n':''}${locked?`<script data-gate>try{if(!${JSON.stringify(gateKeys(content).map(k=>k.hash))}.includes(localStorage.gate))throw 0}catch(e){document.documentElement.classList.add('locked')}</script>
`:''}${langScript(lang,page)}${head}<script type="module" src="theme/site.js?v=${v}"></script>
</head>
<body class="${cls}" style="--r0:${radius}px">
${locked?gate(content,page):''}<a class="skip" href="#main">Skip to content</a>
<header class="top"><a class="name" href="${start}">${esc(label(content,'name'))}</a><nav>${a(start,'work')}${a('about','about')}${a('contact','contact')}${switcher(content,page)}</nav></header>
<main id="main">
${main}
</main>
<footer>${lines(content.site.footer)}<span class="legal">${content.site.vat?.trim()?`<span class="vat">${esc(content.site.vat.trim())}</span>`:''}<a href="privacy"${active==='privacy'?' aria-current="page"':''}>${esc(label(content,'privacy'))}</a></span></footer>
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
 return shell(content,{title:content.site.name,description:content.home.description,active:'work',cls:'home',page:'v1',main:`<div class="intro"><h1 class="statement">${phrase}</h1><p class="count" aria-live="polite" data-one="${esc(label(content,'one'))}" data-many="${esc(label(content,'many'))}" hidden><span></span> <button type="button" data-all>${esc(label(content,'all'))}</button></p></div>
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
 return shell(content,{title:content.site.name,description:content.home.description,active:'work',cls:'home2',page:'v2',main:`<div class="split">
<ul class="titles">${titles}</ul>
<div class="works">
${works}
</div>
</div>`});
}

// Home (scelta da Guglielmo il 24 dicembre 2026, ridotta il 2 gennaio 2027): resta solo spot, le preview animate.
// spot: tutto spento, si accende il lavoro sotto il mouse. ring: copertine in cerchio. desk: schermo grande e provini. flow: titoli in riga.
// Le altre versioni sono sospese: per rimetterle a rotazione basta riaggiungerle qui, es. ['spot','ring','desk','flow'].
export const looks=['spot'];
const pickLook=`<script>try{var L=${JSON.stringify(looks)},s=+localStorage.look,i=s>=0&&s<L.length?(s+1)%L.length:Math.floor(Math.random()*L.length);localStorage.look=String(i);document.documentElement.dataset.look=L[i]}catch(e){}</script>\n`;
// homeMix(content, ['spot','ring','desk','flow']) rende anche le versioni sospese (le usano le prove).
export function homeMix(content,ids=looks){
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
 const parts={
  spot:()=>`<div class="spots">\n${spot}\n</div>`,
  ring:()=>`<div class="dial"><div class="wheel">${ring}</div></div><p class="hub"><span class="t">${esc(`${n} ${label(content,n===1?'one':'many')}`)}</span><span class="kind">${esc(label(content,'pick'))}</span></p>`,
  desk:()=>first?`<div class="monitor"><a class="screen" href="${esc(first.slug)}">${coverMedia(first.cover,first.title,true)}</a><p class="meta"><span class="t">${esc(first.title)}</span><span class="kind">${esc(kind(first))}</span></p></div><div class="bank">${desk}</div>`:'',
  flow:()=>`<p class="line">${flow}</p>`,
 };
 return shell(content,{title:content.site.name,description:content.home.description,active:'work',cls:'home3',head:ids.length>1?pickLook:'',main:`<div class="mix">
${ids.map(id=>look(id,parts[id]())).join('\n')}
</div>`});
}

// Video di YouTube: accetta il link in ogni forma (watch, youtu.be, embed, shorts) e tiene solo il codice del video.
export const youtubeId=u=>String(u??'').trim().match(/^https:\/\/(?:(?:www\.|m\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})(?![\w-])/)?.[1]??'';
// Modalità senza cookie di YouTube: niente cookie finché chi guarda non fa partire il video.
const youtube=(b,alt)=>{const id=youtubeId(b.src);return id&&`<div class="media yt"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0&amp;playsinline=1" title="${esc(alt)}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;};
function figure(b,i,style,{alt,first,lazy}){
 if(b.type==='youtube'){const el=youtube(b,alt);return el?`<figure class="tile" data-b="${i}" style="${style}">${el}${caption(b)}</figure>`:'';}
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
 return shell(content,{title:`${p.title} | ${label(content,'name')}`,description:p.description,cls:'project',page:p.slug,main:`<div class="head"><h1>${esc(p.title)}</h1></div>
${blocks(p.blocks,p.title)}
${facts||words?`<div class="caption">${words}${facts?`<div class="facts">${facts}</div>`:''}</div>\n`:''}${next&&next!==p?`<a class="next" href="${esc(next.slug)}"><span class="label">${esc(label(content,'next'))}</span><span class="big">${esc(next.title)}</span>${coverMedia(next.cover,next.title,true)}</a>`:''}`});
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
 return shell(content,{title:`${label(content,'about')} | ${label(content,'name')}`,description:text,active:'about',cls:'about',page:'about',main:split(list,label(content,'name'),'words',more=>
  (title?`<h1 class="big">${esc(title)}</h1>`:'')+(text?`<${title?'p':'h1'} class="bio">${lines(text)}</${title?'p':'h1'}>`:'')+more)});
}
function contact(content,{hints}={}){
 const c=content.contact, on=(k,html)=>{const p=formPart(c.form,k,content.lang);return p.off?'':html(esc(p.text));};
 const key=!formPart(c.form,'submit',content.lang).off&&formKey(c.form?.key), live=key&&!hints, off=live?' required':' disabled';
 // Il modulo si legge come una frase: le parole fra i campi si cambiano dal pannello.
 const words=k=>on(k,t=>t&&`<span data-part="${k}">${t}</span> `);
 const with_=(k,field)=>field?words(k)+field:'';
 const say=[with_('hello',on('name',t=>`<input type="text" name="name" autocomplete="name" data-part="name" aria-label="${t}" placeholder="${t}"${off}>`)),
  with_('reach',on('email',t=>`<input type="email" name="email" autocomplete="email" data-part="email" aria-label="${t}" placeholder="${t}"${off}>`))].filter(Boolean).join(' ');
 const msg=on('message',t=>`<textarea rows="3" name="message" data-part="message" aria-label="${t}" placeholder="${t}"${off}></textarea>`), ask=msg&&words('about').trim();
 const parts=c.form?.off?'':[on('note',t=>t&&`<p data-part="note">${t}</p>`),say&&`<p class="say">${say}</p>`,msg&&`<div class="say">${ask}${msg}</div>`,
  on('submit',t=>live?`<button type="submit" data-part="submit">${t}</button>`:`<button type="button" data-part="submit" disabled>${t}</button>`)].filter(Boolean).join('\n');
 const open=live?`<form aria-label="Contact" action="https://api.web3forms.com/submit" method="post">\n<input type="hidden" name="access_key" value="${key}">\n<input type="hidden" name="subject" value="Nuovo messaggio dal portfolio">\n<input type="checkbox" name="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true" hidden>\n`:'<form aria-label="Contact">\n';
 const result=live?`<p class="result" role="status" data-sent="${esc(formPart(c.form,'sent',content.lang).text)}" data-error="${esc(formPart(c.form,'error',content.lang).text)}"></p>\n`:'';
 const form=/<(input|textarea|button) |data-part="note"/.test(parts)?`${open}${parts}\n${result}</form>`:'';
 return shell(content,{title:`${label(content,'contact')} | ${label(content,'name')}`,description:c.description,active:'contact',cls:'contact',page:'contact',main:(c.title?`<h1 class="shout">${esc(c.title)}</h1>\n`:'')+split(c.blocks,label(content,'name'),'words',more=>
  (c.description?`<p class="text">${lines(c.description)}</p>`:'')+more+form)});
}

// "hints": suggerimenti al posto dei testi vuoti, usati solo dall'anteprima del pannello.
function privacy(content){
 const parts=privacyText(content).split(/\r?\n\s*\r?\n/).flatMap(p=>{const out=[];let rest=[];
  for(const l of p.split(/\r?\n/)){if(/^#\s/.test(l)){if(rest.length)out.push(`<p>${rest.map(esc).join('<br>')}</p>`);rest=[];out.push(`<h2>${esc(l.replace(/^#\s+/,''))}</h2>`);}else if(l.trim())rest.push(l);}
  if(rest.length)out.push(`<p>${rest.map(esc).join('<br>')}</p>`);return out;});
 return shell(content,{title:`${label(content,'privacy')} | ${label(content,'name')}`,active:'privacy',cls:'privacy',open:true,page:'privacy',main:`<h1 class="shout">${esc(label(content,'privacy'))}</h1>\n<div class="policy">\n${parts.join('\n')}\n</div>`});
}

export function renderPage(content,id,options){
 if(id==='privacy')return privacy(content);
 if(id==='home')return homeMix(content);
 if(id==='v2')return home2(content);
 if(id==='v1')return home(content);
 if(id==='about')return about(content);
 if(id==='contact')return contact(content,options);
 return projectPage(content,content.projects.find(p=>p.slug===id),options);
}
function pages(content){
 const first=homeMix(content), files=new Map([['index.html',first],['work.html',first],['v2.html',home2(content)],['about.html',about(content)],['contact.html',contact(content)]]);
 // L'elenco dei titoli resta su /v2, la vecchia home a griglia su /v1.
 files.set('v1.html',home(content));
 files.set('privacy.html',privacy(content));
 for(const p of visible(content))files.set(p.slug+'.html',projectPage(content,p));
 return files;
}
// Le pagine italiane stanno un livello sotto: foto, video e grafica si prendono da ../
const below=html=>html.replace(/((?:src|href|poster|data-src|data-sm|data-poster|data-v|srcset)="|, )(media|theme)\//g,'$1../$2/');
export function renderSite(content){
 const files=pages(content);
 for(const [name,html] of pages(localize(content,'it')))files.set('it/'+name,below(html));
 return files;
}
