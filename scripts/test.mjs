// node --test scripts/test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {renderSite,renderPage,visible as visible2,localize,youtubeId} from '../gestione/render.js';
import {rows} from '../theme/wall.js';
import {send} from '../theme/contact.js';
import {keepStart} from '../theme/start.js';
import {angleAt,turnBy,coast} from '../theme/wheel.js';
import {hashPassword,derive,seal,unseal,notice,tokenHash,newToken,isMine} from '../theme/gate.js';
import {slugify,merge3,changes,problems} from '../gestione/model.js';
import {connect} from '../gestione/github.js';
import {fakeGitHub} from './finto-github.mjs';

const root=new URL('../',import.meta.url);
const original=JSON.parse(readFileSync(new URL('content.json',root),'utf8'));
const fresh=()=>structuredClone(original);
const blank=()=>{const c=fresh();Object.assign(c.projects.find(p=>p.slug==='tnf'),{role:'',description:'',it:{}});return c;};
const project=(c,slug)=>c.projects.find(p=>p.slug===slug);
const site=c=>({'content.json':JSON.stringify(c,null,1)+'\n',...Object.fromEntries(renderSite(c))});
const open=(gh,token='prova')=>connect({api:'https://api.test',owner:'o',repo:'r',branch:'main',token,fetch:gh.fetch});

test('le pagine salvate corrispondono a content.json',()=>{
 for(const [name,html] of renderSite(original))assert.equal(readFileSync(new URL(name,root),'utf8'),html,name);
});
test('ogni immagine e video citato esiste',()=>{
 for(const [,src] of JSON.stringify(original).matchAll(/"(media\/[^"]+)"/g))assert.ok(existsSync(new URL(src,root)),src);
});
test('i testi non possono iniettare HTML',()=>{
 const c=fresh(),x='<script>x</script>"';
 c.home.description=x;c.home.words[0].text='<b>';c.site.labels={name:x,next:x};c.site.radius='"><script>x';
 Object.assign(c.projects[0],{title:x,role:x,description:x});c.projects[0].blocks.push({type:'text',text:x});
 for(const id of ['home','about',c.projects[0].slug]){const html=renderPage(c,id);assert.ok(!html.includes('<script>x'),id);assert.ok(html.includes('&lt;script&gt;'),id);}
});
test('ogni collegamento e file citato nelle pagine esiste',()=>{
 const pages=renderSite(original);
 for(const [name,html] of pages){
  assert.ok(!/undefined|NaN|\[object/.test(html),name);
  // i collegamenti si leggono dalla cartella della pagina: le pagine italiane stanno in it/
  for(const [,u] of html.matchAll(/(?:href|src|poster|data-src|data-sm|data-poster|data-v)="([^"#]+)"/g)){if(/^https:\/\//.test(u))continue;
   const at=new URL(u.split('?')[0],new URL(name,root)), f=decodeURIComponent(at.pathname).slice(decodeURIComponent(root.pathname).length);
   assert.ok(pages.has((f===''||f.endsWith('/')?f+'index':f)+'.html')||existsSync(at),name+' -> '+u);}
 }
 assert.equal(pages.size,2*(7+original.projects.length));
});
test('un elenco del CV mostra titolo, anni e voci, con i link che si aprono a parte',()=>{
 const c=fresh();
 c.about.blocks.push({type:'cv',title:'Featured in',rows:[{year:'2022',text:'Coeval Magazine, interview',link:'https://www.coeval-magazine.com/coeval/guglielmo-ghiaccio'},{year:'2015',text:'NABA, Milano'}]});
 const html=renderPage(c,'about');
 assert.match(html,/<section class="cv"[^>]*><h2>Featured in<\/h2>/);
 assert.match(html,/<li><span class="when">2022<\/span> <a href="https:\/\/www\.coeval-magazine\.com\/coeval\/guglielmo-ghiaccio" target="_blank" rel="noopener">Coeval Magazine, interview<\/a><\/li>/);
 assert.match(html,/<li><span class="when">2015<\/span> <span>NABA, Milano<\/span><\/li>/);
});
test('un link del CV che non è un indirizzo web sicuro non diventa cliccabile',()=>{
 const c=fresh();
 c.about.blocks.push({type:'cv',title:'X',rows:[{year:'1',text:'a',link:'javascript:alert(1)'},{year:'2',text:'b',link:'http://non-sicuro.example'},{year:'3',text:'<b>c</b>',link:'https://ok.example/"x'}]});
 const html=renderPage(c,'about');
 assert.ok(!html.includes('javascript:'));assert.ok(!html.includes('href="http://'));
 assert.ok(html.includes('href="https://ok.example/&quot;x"'));assert.ok(html.includes('&lt;b&gt;c&lt;/b&gt;'));
});
test('la home ha ogni progetto una volta, nell’ordine scelto, e le righe non perdono nulla',()=>{
 const slugs=[...renderPage(original,'v1').matchAll(/class="tile" href="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(slugs,original.projects.map(p=>p.slug));
 const r=rows([{ar:.6},{ar:1.78,big:true},{ar:.6}],2.5);
 assert.equal(r.flat().length,3);assert.ok(r.some(x=>x.length===1&&x[0].big));
});
test('ogni foto, filmato e testo del progetto compare nella sua pagina',()=>{
 const c=fresh(),p=project(c,'tnf');
 Object.assign(p,{role:'Set design',description:'Riga uno\nRiga due'});p.blocks.splice(2,0,{type:'text',text:'Titoletto',heading:true},{type:'text',text:'Racconto'});
 for(const q of c.projects){const h=renderPage(c,q.slug);for(const b of q.blocks)if(b.src)assert.ok(h.includes(b.type==='youtube'?'youtube-nocookie.com/embed/'+youtubeId(b.src):b.src),q.slug);}
 const h=renderPage(c,'tnf');
 for(const t of ['Set design','Riga uno<br>Riga due','>Titoletto</h2>','>Racconto</p>'])assert.ok(h.includes(t),t);
});
test('testo e ruolo del lavoro stanno in fondo alla pagina, come didascalia, prima del lavoro seguente',()=>{
 const c=fresh(),p=project(c,'tnf');Object.assign(p,{role:'Set design',description:'Didascalia qui'});
 const h=renderPage(c,'tnf'),cap=h.indexOf('class="caption"'),last=h.lastIndexOf(p.blocks.at(-1).src);
 assert.ok(cap>last,'dopo l’ultima foto');assert.ok(cap<h.indexOf('class="next"'),'prima del lavoro seguente');
 assert.ok(h.lastIndexOf('Didascalia qui')>cap&&h.indexOf('Set design')>cap);
 assert.ok(!renderPage(blank(),'tnf').includes('class="caption"'),'vuota non compare');
});
test('ruolo e testo vuoti non lasciano spazi; l’anno compare solo se richiesto',()=>{
 const h=renderPage(blank(),'tnf');assert.ok(!h.includes('class="facts"'));assert.ok(!h.includes('>2026<'));
 const c=fresh();project(c,'tnf').showYear=true;assert.ok(renderPage(c,'tnf').includes('>2026<'));
});
test('le parole della frase diventano collegamenti solo se compaiono nella frase',()=>{
 const c=fresh();c.home.description='Set & luci per architecture';c.home.words=[{id:'a',text:'architecture'},{id:'b',text:'Set & luci'},{id:'c',text:'assente'},{id:'d',text:''}];
 const h=renderPage(c,'v1');
 assert.ok(h.includes('<a href="#a" data-filter="a">architecture</a>'));assert.ok(h.includes('data-filter="b">Set &amp; luci</a>'));
 assert.ok(!h.includes('data-filter="c"'));assert.ok(!h.includes('data-filter="d"'));
});
test('About usa la frase della home finché non ha un testo suo',()=>{
 const c=fresh();c.home.description='Frase nuova';
 assert.ok(renderPage(c,'about').includes('Frase nuova'));
 c.about.description='Testo suo';c.about.blocks.push({type:'text',text:'Altro paragrafo'});
 const h=renderPage(c,'about');assert.ok(h.includes('Testo suo'));assert.ok(!/<main[^]*Frase nuova[^]*<\/main>/.test(h));assert.ok(h.includes('Altro paragrafo'));
 assert.match(renderPage(original,'about'),/ph by Maša Stanić/);
});
test('menu, piccole scritte e bordi si cambiano',()=>{
 const c=fresh();c.site.labels={work:'Lavori',next:'Avanti'};c.site.radius=30;
 const h=renderPage(c,'tnf');assert.ok(h.includes('>Lavori</a>'));assert.ok(h.includes('Avanti'));assert.ok(h.includes('--r0:30px'));
 assert.match(renderPage(original,'home'),/--r0:16px/);assert.match(renderPage(original,'home'),/All content is protected by copyright/);
});
// La schermata della password ha un suo pulsante: queste prove guardano solo il modulo.
const contact=form=>{const c=fresh();delete c.site.gate;if(form)c.contact.form=form;else delete c.contact.form;return renderPage(c,'contact');};
test('dal modulo contatti si toglie una parte alla volta, o tutto',()=>{
 for(const t of ['temporarily unavailable','your name','your email','a project, an idea'])assert.ok(contact().includes(t),t);
 const h=contact({submit:{off:true},name:{text:'Nome <b>'}});
 assert.ok(!h.includes('<button'));assert.ok(h.includes('placeholder="Nome &lt;b&gt;"'));assert.ok(h.includes('a project, an idea'));
 assert.ok(!contact({off:true}).includes('<form'));
 assert.ok(!contact({note:{off:true},name:{off:true},email:{off:true},message:{off:true},submit:{off:true}}).includes('<form'));
});
test('il modulo è una frase: le parole si cambiano e spariscono col loro campo',()=>{
 const h=contact({hello:{text:'Ciao, sono'},reach:{text:'scrivimi a'},about:{text:'Parliamo di'}});
 assert.match(h,/Ciao, sono<\/span> <input[^>]*name="name"/);assert.match(h,/scrivimi a<\/span> <input[^>]*name="email"/);assert.ok(h.includes('Parliamo di'));
 const senza=contact({name:{off:true},message:{off:true}});
 assert.ok(!senza.includes('my name is'));assert.ok(!senza.includes('talk about'));assert.ok(senza.includes('reach me at'));
 assert.ok(!contact({hello:{off:true}}).includes('my name is'));
});
const key='12345678-90ab-4cde-8f01-234567890abc';
test('con il codice il modulo si accende e invia, senza si vede spento',()=>{
 const on=contact({key});
 assert.match(on,/<form [^>]*action="https:\/\/api\.web3forms\.com\/submit" method="post"/);
 assert.ok(on.includes(`name="access_key" value="${key}"`));
 for(const n of ['name','email','message'])assert.match(on,new RegExp(`name="${n}"[^>]* required>`),n);
 assert.match(on,/<button type="submit"/);assert.ok(!on.includes(' disabled'));assert.ok(!on.includes('temporarily unavailable'));
 assert.ok(contact({key,note:{text:'Ciao'}}).includes('Ciao'));
 for(const form of [undefined,{key:''},{key:'"><script>x'},{key,submit:{off:true}}]){const h=contact(form);assert.ok(!h.includes('web3forms'));assert.ok(!h.includes('<script>x'));assert.ok(h.includes(' disabled'));}
});
test('le risposte del modulo si riscrivono e l’anteprima non invia',()=>{
 const h=contact({key,sent:{text:'Grazie <b>'},error:{text:'Riprova'}});
 assert.ok(h.includes('data-sent="Grazie &lt;b&gt;"'));assert.ok(h.includes('data-error="Riprova"'));
 const c=fresh();c.contact.form={key};const p=renderPage(c,'contact',{hints:{}});
 assert.ok(!p.includes('web3forms'));assert.ok(p.includes(' disabled'));assert.ok(!p.includes('temporarily unavailable'));
});
test('un messaggio risulta inviato solo se il servizio lo conferma',async()=>{
 const reply=(status,body)=>async(url,o)=>{assert.equal(url,'https://x.test');assert.equal(o.method,'POST');assert.equal(JSON.parse(o.body).name,'Ada');return new Response(body,{status});};
 const go=f=>send('https://x.test',{name:'Ada'},f);
 assert.equal(await go(reply(200,'{"success":true}')),true);
 assert.equal(await go(reply(200,'{"success":false}')),false);
 assert.equal(await go(reply(429,'{"success":false}')),false);
 assert.equal(await go(reply(500,'errore')),false);
 assert.equal(await go(async()=>{throw new TypeError('rete');}),false);
});
test('la didascalia si sposta attorno o sopra la foto',()=>{
 const page=extra=>{const c=fresh();c.about.blocks=[{type:'image',src:'media/x.webp',w:900,h:900,caption:'ph by X',...extra}];return renderPage(c,'about');};
 assert.match(page({}),/<figcaption>ph by X/);
 assert.match(page({captionAt:'above',captionAlign:'left'}),/<figcaption class="above left">/);
 assert.match(page({captionAt:'"><script>',captionAlign:'x'}),/<figcaption>ph by X/);
 assert.ok(!page({caption:'',captionAt:'above'}).includes('figcaption'));
});
test('un progetto nascosto sparisce da griglia, “prossimo progetto” e pagine',()=>{
 const c=fresh();project(c,'villa').hidden=true;
 const files=renderSite(c);
 assert.ok(!files.has('villa.html'));
 for(const [n,h] of files)assert.ok(!h.includes('href="villa"'),n);
});
test('il sito regge anche con un solo progetto, vuoto o senza immagine',()=>{
 const c=fresh();c.projects=[{slug:'n',title:'N',role:'',year:'',description:'',cover:null,tags:[],blocks:[]}];
 for(const [n,h] of renderSite(c))assert.ok(!/undefined|NaN/.test(h),n);
 assert.ok(!renderPage(c,'n').includes('class="next"'));
 c.projects=[];assert.ok(renderPage(c,'home'));
});
test('i suggerimenti per i testi vuoti compaiono solo nel pannello',()=>{
 assert.ok(!renderPage(blank(),'tnf').includes('data-hint'));
 assert.match(renderPage(blank(),'tnf',{hints:{role:'Ruolo qui',description:'Testo qui'}}),/data-hint[^>]*>Ruolo qui/);
});
test('gli indirizzi nuovi sono puliti, unici e non riservati',()=>{
 assert.equal(slugify('Città & Luce, 2026!',[]),'citta-luce-2026');
 assert.equal(slugify('Villa',['villa']),'villa-2');
 assert.equal(slugify('Work',[]),'work-2');
 assert.equal(slugify('!!!',[]),'progetto');
});
test('modifiche a progetti diversi si uniscono da sole',()=>{
 const mine=fresh(),theirs=fresh();
 project(mine,'villa').title='Villa mia';project(theirs,'bmw').description='dalla chat';theirs.home.description='bio nuova';
 const r=merge3(original,mine,theirs);
 assert.deepEqual(r.conflicts,[]);
 assert.equal(project(r.content,'villa').title,'Villa mia');
 assert.equal(project(r.content,'bmw').description,'dalla chat');
 assert.equal(r.content.home.description,'bio nuova');
});
test('ordine, aggiunte ed eliminazioni si uniscono',()=>{
 const mine=fresh(),theirs=fresh(),gone=original.projects[5].slug;
 mine.projects.reverse();
 theirs.projects=theirs.projects.filter(p=>p.slug!==gone);theirs.projects.push({slug:'x',title:'X',year:'',cover:null,description:'',blocks:[]});
 const slugs=merge3(original,mine,theirs).content.projects.map(p=>p.slug);
 assert.equal(slugs[0],original.projects.at(-1).slug);assert.ok(!slugs.includes(gone));assert.ok(slugs.includes('x'));assert.equal(slugs.length,original.projects.length);
});
test('la stessa voce cambiata da entrambi è un conflitto',()=>{
 const mine=fresh(),theirs=fresh();
 project(mine,'villa').title='A';project(theirs,'villa').title='B';
 assert.deepEqual(merge3(original,mine,theirs).conflicts,[project(original,'villa').title]);
});
test('in un conflitto si può tenere la versione online senza perdere il resto',()=>{
 const mine=fresh(),theirs=fresh();
 project(mine,'villa').title='A';project(theirs,'villa').title='B';project(mine,'bmw').year='2020';
 const r=merge3(original,mine,theirs,'theirs');
 assert.deepEqual(r.conflicts,[]);assert.equal(project(r.content,'villa').title,'B');assert.equal(project(r.content,'bmw').year,'2020');
});
test('eliminare un progetto che l’altro ha modificato è un conflitto',()=>{
 const mine=fresh(),theirs=fresh();
 mine.projects=mine.projects.filter(p=>p.slug!=='villa');project(theirs,'villa').title='B';
 assert.deepEqual(merge3(original,mine,theirs).conflicts,[project(original,'villa').title]);
});
test('il riepilogo elenca cosa è cambiato',()=>{
 const c=fresh();project(c,'villa').title='V';c.home.description='x';c.projects.reverse();
 assert.deepEqual(changes(original,c),['Home','V','Ordine dei progetti']);
 assert.deepEqual(changes(original,fresh()),[]);
});
test('non si pubblica un progetto senza titolo o copertina, se visibile',()=>{
 const c=fresh();c.projects.push({slug:'n',title:' ',year:'',cover:null,description:'',blocks:[]});
 assert.equal(problems(c).length,2);
 c.projects.at(-1).hidden=true;assert.deepEqual(problems(c),[]);
});

test('pubblica: testi, foto nuova, pagina nuova ed eliminata in un solo salvataggio',async()=>{
 const gh=fakeGitHub(site(original)),hub=open(gh);
 const {content:base}=await hub.load();
 const c=structuredClone(base);
 project(c,'villa').title='Villa nuova';c.projects=c.projects.filter(p=>p.slug!=='lv');
 c.projects.unshift({slug:'luce',title:'Luce',year:'2026',cover:{type:'image',src:'media/luce.webp',w:10,h:10},tags:[],description:'',blocks:[{type:'image',src:'media/luce.webp',w:10,h:10}]});
 const start=gh.head;
 const r=await hub.publish({base,content:c,files:new Map([['media/luce.webp',new Blob([Uint8Array.of(1,2,250)])],['media/mai-usata.webp',new Blob(['x'])]])});
 assert.equal(r.status,'ok');
 assert.deepEqual([...gh.read('media/luce.webp')],[1,2,250]);
 assert.equal(gh.read('media/mai-usata.webp'),undefined);
 assert.equal(gh.read('lv.html'),undefined);
 assert.match(gh.read('luce.html').toString(),/<h1[^>]*>Luce</);
 assert.match(gh.read('villa.html').toString(),/Villa nuova/);
 assert.equal(JSON.parse(gh.read('versione.json')).id,r.version);
 assert.equal(gh.log.filter(l=>l.startsWith('PATCH')).length,1);
 assert.notEqual(gh.head,start);
 for(const [n,h] of renderSite(c))assert.equal(gh.read(n).toString(),h,n);
});
test('pubblica unisce le modifiche arrivate nel frattempo dalla chat',async()=>{
 const gh=fakeGitHub(site(original)),hub=open(gh),{content:base}=await hub.load();
 const chat=fresh();chat.home.description='bio dalla chat';gh.commit(site(chat));
 const mine=structuredClone(base);project(mine,'bmw').year='2025';
 const r=await hub.publish({base,content:mine,files:new Map()});
 assert.equal(r.status,'ok');
 const live=JSON.parse(gh.read('content.json'));
 assert.equal(live.home.description,'bio dalla chat');assert.equal(project(live,'bmw').year,'2025');
 assert.match(gh.read('about.html').toString(),/bio dalla chat/);
});
test('in caso di conflitto non pubblica nulla, e si può forzare la propria versione',async()=>{
 const gh=fakeGitHub(site(original)),hub=open(gh),{content:base}=await hub.load();
 const chat=fresh();chat.home.description='chat';const before=gh.commit(site(chat));
 const mine=structuredClone(base);mine.home.description='mia';
 const r=await hub.publish({base,content:mine,files:new Map()});
 assert.equal(r.status,'conflict');assert.deepEqual(r.conflicts,['Home']);assert.equal(gh.head,before);
 const forced=await hub.publish({base,content:mine,files:new Map(),prefer:'mine'});
 assert.equal(forced.status,'ok');assert.equal(JSON.parse(gh.read('content.json')).home.description,'mia');
});
test('se qualcuno salva durante la pubblicazione, riprova e non perde nulla',async()=>{
 const gh=fakeGitHub(site(original)),hub=open(gh),{content:base}=await hub.load();
 const chat=fresh();chat.contact.description='chat';gh.beforeRefUpdate=()=>gh.commit(site(chat));
 const mine=structuredClone(base);mine.home.description='mia';
 assert.equal((await hub.publish({base,content:mine,files:new Map()})).status,'ok');
 const live=JSON.parse(gh.read('content.json'));
 assert.equal(live.contact.description,'chat');assert.equal(live.home.description,'mia');
});
test('senza differenze non crea una pubblicazione vuota',async()=>{
 const gh=fakeGitHub(site(original)),hub=open(gh),{content:base}=await hub.load(),before=gh.head;
 assert.equal((await hub.publish({base,content:structuredClone(base),files:new Map()})).status,'same');
 assert.equal(gh.head,before);
});
test('una chiave sbagliata dà un errore riconoscibile',async()=>{
 const gh=fakeGitHub(site(original));
 await assert.rejects(open(gh,'no').check(),e=>e.code==='auth');
});
test('la cronologia permette di riaprire una versione precedente',async()=>{
 const gh=fakeGitHub(site(original)),hub=open(gh),{content:base}=await hub.load();
 const c=structuredClone(base);c.home.description='due';await hub.publish({base,content:c,files:new Map()});
 const list=await hub.history();
 assert.equal(list.length,2);
 assert.equal((await hub.load(list[1].sha)).content.home.description,original.home.description);
});

test('con la password accesa ogni pagina si apre chiusa e non finisce sui motori di ricerca',()=>{
 const c=fresh();c.site.gate={salt:'00ff',hash:'ab12'};
 for(const [name,html] of renderSite(c)){
  assert.ok(html.includes('<meta name="robots" content="noindex, nofollow">'),name);
  if(name.endsWith('privacy.html'))continue; // la privacy si legge anche senza password
  assert.ok(/<script data-gate>[^<]*ab12[^<]*<\/script>/.test(html),name);
  assert.ok(html.includes('<form class="gate"')&&html.includes('data-hash="ab12"')&&html.includes('data-salt="00ff"'),name);
 }
 for(const off of [{...c.site.gate,off:true},undefined,{salt:'00ff',hash:'"><script>x'}]){
  c.site.gate=off;
  for(const [name,html] of renderSite(c))assert.ok(!html.includes('class="gate"')&&!html.includes('data-gate')&&!html.includes('noindex'),name);
 }
});
test('la password giusta apre, una diversa no',async()=>{
 const salt='0123456789abcdef0123456789abcdef', right=await hashPassword('ciao mondo',salt);
 assert.match(right,/^[0-9a-f]{64}$/);
 assert.equal(await hashPassword('ciao mondo',salt),right);
 assert.notEqual(await hashPassword('ciao Mondo',salt),right);
 assert.notEqual(await hashPassword('ciao mondo','ff'+salt.slice(2)),right);
});
test('i testi della schermata password si cambiano dal pannello e non iniettano HTML',()=>{
 const c=fresh();c.site.gate={salt:'00',hash:'11',title:'<script>x</script>',note:'Privato',field:'Parola',button:'Apri',error:'Sbagliata'};
 const html=renderPage(c,'home');
 assert.ok(!html.includes('<script>x'));
 for(const t of ['&lt;script&gt;','Privato','placeholder="Parola"','>Apri</button>','data-error="Sbagliata"'])assert.ok(html.includes(t),t);
 c.site.gate={salt:'00',hash:'11'};
 assert.ok(renderPage(c,'home').includes('<h1 class="gate-title">Guglielmo Rocco</h1>'));
});
test('la didascalia può portare a un sito, solo con un link https',()=>{
 const c=fresh();const b=c.about.blocks[0];b.captionLink='https://mashi.at/';
 assert.match(renderPage(c,'about'),/<figcaption class="left"><a href="https:\/\/mashi\.at\/" target="_blank" rel="noopener">ph by Maša Stanić<\/a><\/figcaption>/);
 for(const bad of ['javascript:alert(1)','http://x.it','"><script>x']){b.captionLink=bad;const h=renderPage(c,'about');assert.ok(!h.includes('<script>x'));assert.match(h,/<figcaption class="left">ph by Maša Stanić<\/figcaption>/);}
});
test('la schermata password: nome e scritta in alto, campo gigante, frase e pulsante in basso',()=>{
 const c=fresh();c.site.gate={salt:'00',hash:'11'};
 const html=renderPage(c,'home');
 assert.match(html,/<div class="gate-top"><h1 class="gate-title">Guglielmo Rocco<\/h1><span class="gate-side"><span class="gate-tag">3D artist &amp; motion designer<\/span><span class="lang">[^]*?<\/span><\/span><\/div>/);
 assert.match(html,/<input class="gate-field" type="password" name="password"[^>]*placeholder="Password"/);
 assert.match(html,/<div class="gate-foot"><p class="result" role="alert"><\/p><p class="gate-note">This portfolio is private\. Type the password and press Enter\.<\/p><button type="submit">Enter<\/button><\/div>/);
 c.site.gate={salt:'00',hash:'11',tag:'<b>x',note:''};
 const own=renderPage(c,'home');
 assert.ok(own.includes('<span class="gate-tag">&lt;b&gt;x</span>'));assert.ok(!own.includes('gate-note'));
 c.site.gate.tag='';assert.ok(!renderPage(c,'home').includes('gate-tag'));
});
test('una password personale porta con sé il nome, leggibile solo da chi la conosce',async()=>{
 const salt='0123456789abcdef0123456789abcdef';
 const {hash,key}=await derive('luna-4821',salt);
 assert.equal(hash,await hashPassword('luna-4821',salt));
 const box=await seal('Agenzia X',key);
 assert.match(box,/^[0-9a-f]+$/);assert.ok(!box.includes(Buffer.from('Agenzia').toString('hex')));
 assert.equal(await unseal(box,key),'Agenzia X');
 assert.equal(await unseal(box,(await derive('ciao',salt)).key),'');
});
test('con le password personali il sito accetta tutte le impronte e i nomi restano cifrati',()=>{
 const c=fresh();c.site.gate={salt:'00ff',hash:'aa11',keys:[{hash:'bb22',box:'cc33'},{hash:'dd44',box:'ee55',off:true},{hash:'"x',box:'ff'}]};
 const html=renderPage(c,'home');
 assert.match(html,/<script data-gate>[^<]*\["aa11","bb22"\][^<]*<\/script>/);
 assert.ok(html.includes('data-hash="aa11 bb22"')&&html.includes('data-box="- cc33"'));
 assert.ok(!html.includes('dd44')&&!html.includes('"x'));
});
test('l’avviso email parte solo se acceso e con il codice del modulo contatti',()=>{
 const key='12345678-90ab-4cde-8f01-234567890abc', c=fresh();
 c.contact.form={key};c.site.gate={salt:'00',hash:'11'};
 assert.ok(!renderPage(c,'home').includes('data-notify'));
 c.site.gate.notify=true;assert.ok(renderPage(c,'home').includes(`data-notify="${key}"`));
 c.contact.form={key:'nope'};assert.ok(!renderPage(c,'home').includes('data-notify'));
});
test('il testo dell’avviso dice chi, quando, con cosa e da dove',()=>{
 const info={when:new Date('2026-12-23T14:10:00Z'),page:'/k-2',ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',lang:'it-IT',zone:'Europe/Rome',from:'https://www.linkedin.com/',screen:'390×844'};
 const a=notice('in','Agenzia X',info);
 assert.equal(a.subject,'Agenzia X ha aperto il portfolio');
 assert.equal(a.Chi,'Agenzia X');assert.equal(a.Dispositivo,'iPhone, Safari');assert.equal(a['Arrivato da'],'www.linkedin.com');
 assert.match(a.Quando,/15:10/);assert.equal(a.Pagina,'/k-2');
 assert.equal(notice('in','',info).Chi,'Password generale');
 assert.equal(notice('back','Agenzia X',{...info,from:''}).subject,'Agenzia X ha riaperto il portfolio');
 assert.equal(notice('back','Agenzia X',{...info,from:''})['Arrivato da'],'link diretto o app');
 assert.equal(notice('wrong','',info).subject,'Qualcuno ha provato una password sbagliata');
});
test('la home alterna quattro versioni, ognuna con tutti i lavori; Work è la stessa pagina',()=>{
 const c=fresh(), html=renderPage(c,'home'), list=visible2(c), site=renderSite(c);
 assert.equal(site.get('index.html'),html);assert.equal(site.get('work.html'),html);
 const looks=[...html.matchAll(/<section class="look ([a-z]+)" data-look="\1">/g)].map(m=>m[1]);
 assert.deepEqual(looks,['spot','ring','desk','flow']);
 for(const look of looks){
  const part=html.split(`data-look="${look}">`)[1].split('</section>')[0];
  for(const p of list)assert.ok(part.includes(`href="${p.slug}"`),look+' '+p.slug);
 }
 // Ogni visita sceglie la versione dopo quella dell'ultima volta, prima che la pagina compaia.
 const pick=html.match(/<script>(try\{var L=.*?)<\/script>/)?.[1];assert.ok(pick&&html.indexOf(pick)<html.indexOf('</head>'));
 const run=stored=>{const store=stored===undefined?{}:{look:String(stored)},doc={documentElement:{dataset:{}}};new Function('localStorage','document','Math',pick)(store,doc,{random:()=>0,floor:Math.floor});return [doc.documentElement.dataset.look,store.look];};
 assert.deepEqual(run(),['spot','0']);assert.deepEqual(run(0),['ring','1']);assert.deepEqual(run(3),['spot','0']);assert.deepEqual(run('x'),['spot','0']);
 // Al centro della ruota: quanti lavori e l'invito, che si cambiano dal pannello.
 assert.ok(html.includes(`${list.length} projects`)&&html.includes('Pick a project'));
 c.site.labels={many:'works',pick:'Choose'};const own=renderPage(c,'home');assert.ok(own.includes(`${list.length} works`)&&own.includes('>Choose<'));
 assert.match(html,/<a href="\.\/" aria-current="page">/);
 assert.ok(!html.includes('class="statement"'));
});
test('la v2 resta l’elenco dei titoli a sinistra con i lavori a destra; la v1 la parete',()=>{
 const c=fresh(), html=renderPage(c,'v2'), list=visible2(c), site=renderSite(c);
 assert.equal(site.get('v2.html'),html);
 assert.match(site.get('v1.html'),/<div class="wall">/);
 assert.match(html,/<div class="split">/);
 const titles=[...html.matchAll(/<a href="#w-([^"]+)"[^>]*><span>([^<]*)<\/span>/g)];
 assert.equal(titles.length,list.length);
 for(const p of list){
  assert.ok(html.includes(`<a class="work" id="w-${p.slug}" href="${p.slug}"`),p.slug);
 }
 assert.match(html,/<a href="\.\/" aria-current="page">/);
 assert.ok(!html.includes('class="statement"'));
});
test('la vecchia home resta su /v1, dietro la password come le altre pagine',()=>{
 const c=fresh();c.site.gate={salt:'00ff',hash:'aa11'};
 for(const id of ['home','v1']){const html=renderPage(c,id);assert.ok(html.includes('<script data-gate>')&&html.includes('noindex'),id);}
});
test('chi entra dalla v2 resta nella v2: nome e Work riportano lì',()=>{
 const page=cls=>({classList:{contains:c=>c===cls}});
 const link=()=>({href:'./',setAttribute(k,v){this[k]=v;}});
 const store={};
 keepStart(page('home2'),[],store);assert.equal(store.start,'v2');
 const a=[link(),link()];keepStart(page('project'),a,store);assert.deepEqual(a.map(l=>l.href),['v2','v2']);
 keepStart(page('home'),[],store);assert.equal(store.start,undefined);
 const b=[link()];keepStart(page('about'),b,store);assert.equal(b[0].href,'./');
});
test('in home il tipo di lavoro può avere un nome suo, senza cambiare la frase',()=>{
 const c=fresh(), w=c.home.words.find(w=>w.id==='motion-designer'), p=c.projects.find(p=>p.tags?.includes('motion-designer')&&!p.tags.some(t=>t!=='motion-designer'));
 w.label='Motion Design';
 assert.ok(renderPage(c,'v2').includes(`<a href="#w-${p.slug}"><span>${p.title}</span><span class="kind">Motion Design</span>`));
 const html=renderPage(c,'home');
 assert.ok(html.includes(`<span class="cap"><span>${p.title}</span><span class="kind">Motion Design</span>`));
 assert.ok(html.includes(`data-t="${p.title}" data-k="Motion Design"`));
 assert.ok(renderPage(c,'v1').includes(`>${w.text}</a>`));
});
test('il link personale di Guglielmo riconosce i suoi dispositivi, nei file c’è solo la sua impronta',async()=>{
 const token=newToken();assert.match(token,/^[0-9a-f]{32}$/);assert.notEqual(token,newToken());
 const me=await tokenHash(token);assert.match(me,/^[0-9a-f]{64}$/);
 assert.equal(await isMine('#io='+token,me),true);
 assert.equal(await isMine('#io='+newToken(),me),false);
 assert.equal(await isMine('#io='+token,''),false);
 assert.equal(await isMine('#altro',me),false);
 const c=fresh();c.site.gate={salt:'00',hash:'11',me};
 const html=renderPage(c,'home');
 assert.ok(html.includes(`data-me="${me}"`));assert.ok(!html.includes(token));
 c.site.gate.me='"><script>x';assert.ok(!renderPage(c,'home').includes('data-me'));
});
test('la ruota in home gira sempre, abbastanza veloce da vederla, e si ferma solo sotto il mouse',()=>{
 const css=readFileSync(new URL('../theme/site.css',import.meta.url),'utf8');
 const runs=[...css.matchAll(/\.wheel\{[^}]*animation:wheel ([\d.]+)s linear infinite/g)].map(m=>+m[1]);
 assert.ok(runs.length&&runs.every(s=>s<=45),'giro troppo lento: '+runs);
 // Safari su iPhone può non animare un elemento senza misura: la ruota deve avere larghezza e altezza vere.
 const wheel=css.match(/\.wheel\{([^}]*)\}/)[1];
 assert.ok(!/width:0|height:0/.test(wheel)&&/width:var\(--d\)/.test(wheel)&&/height:var\(--d\)/.test(wheel),'la ruota deve avere una misura vera');
 assert.ok(!/\.wheel\{[^}]*animation:none/.test(css),'la ruota non deve mai restare ferma');
 const pauses=css.match(/[^{}]*\{animation-play-state:paused\}/g)??[];
 assert.equal(pauses.length,1);
 assert.ok(css.includes('@media (hover:hover){'+pauses[0].trim()+'}')&&pauses[0].includes('.look.ring:hover'),'sul telefono il tocco non deve fermarla');
});

test('la ruota si gira col dito: avanti e indietro con un movimento circolare, poi rallenta e riprende piano',()=>{
 // Angolo del dito attorno al centro: a destra 0°, sotto 90°, a sinistra 180°.
 assert.equal(Math.round(angleAt(110,100,100,100)),0);
 assert.equal(Math.round(angleAt(100,110,100,100)),90);
 assert.equal(Math.round(Math.abs(angleAt(90,100,100,100))),180);
 // Il passo più corto tra due angoli, anche attraverso lo zero: avanti è positivo, indietro negativo.
 assert.equal(turnBy(350,10),20);
 assert.equal(turnBy(10,350),-20);
 assert.equal(turnBy(-170,170),-20);
 assert.equal(turnBy(30,30),0);
 // Lasciata andare, la spinta si spegne piano fino alla velocità di crociera.
 assert.equal(coast(300,12,0),300);
 const a=coast(300,12,.2), b=coast(300,12,1), c=coast(300,12,10);
 assert.ok(300>a&&a>b&&b>12&&Math.abs(c-12)<.01);
 assert.ok(Math.abs(coast(-300,-12,10)+12)<.01,'girata indietro, continua indietro');
});
test('in home la ruota ha un quadrante da toccare, che non fa scorrere la pagina, e la copertina toccata si ingrandisce',()=>{
 const html=renderPage(fresh(),'home');
 assert.match(html,/<div class="dial"><div class="wheel">/);
 const css=readFileSync(new URL('../theme/site.css',import.meta.url),'utf8');
 const dial=css.match(/\.dial\{([^}]*)\}/)?.[1]??'';
 assert.ok(/touch-action:none/.test(dial)&&/border-radius:50%/.test(dial),'il dito sulla ruota deve girarla, non scorrere la pagina');
 const big=css.match(/\.wheel a\.big\{([^}]*)\}/)?.[1]??'';
 const k=+(big.match(/scale\(var\(--big,([\d.]+)\)\)/)?.[1]??0);
 assert.ok(k>=1.6,'la copertina sotto il dito deve ingrandirsi bene');
 const js=readFileSync(new URL('../theme/site.js',import.meta.url),'utf8');
 assert.ok(js.includes("import {startWheel} from './wheel.js'")&&/startWheel\(/.test(js));
});

test('home leggera: ruota, regia e titoli usano le copertine piccole, ma solo se sono di quella immagine',async()=>{
 const {variant}=await import('../gestione/render.js');
 assert.equal(variant('t','media/cover-hd-uy.jpg','webp'),'media/t/cover-hd-uy.webp');
 const c=fresh(), vid=c.projects.find(p=>p.cover.type==='video'), pic=c.projects.find(p=>p.cover.type==='image');
 vid.cover.thumb=variant('t',vid.cover.poster,'webp');pic.cover.thumb=variant('t',pic.cover.src,'webp');
 const html=renderPage(c,'home'), ring=html.split('class="wheel"')[1].split('</div>')[0], bank=html.split('class="bank"')[1].split('</div>')[0], line=html.split('class="line"')[1].split('</p>')[0];
 for(const part of [ring,bank,line]){assert.ok(part.includes(vid.cover.thumb)&&part.includes(pic.cover.thumb),'manca la copertina piccola');assert.ok(!part.includes(`src="${vid.cover.poster}"`));}
 // Copertina cambiata dal pannello: la piccola vecchia non vale più, si usa l'originale.
 pic.cover.src='media/nuova.webp';
 const again=renderPage(c,'home');
 assert.ok(!again.includes(pic.cover.thumb)&&again.includes('src="media/nuova.webp"'));
});
test('i video delle copertine hanno la versione da telefono e un\'anteprima leggera; i video dei progetti un fotogramma',async()=>{
 const {variant}=await import('../gestione/render.js');
 const c=fresh(), p=c.projects.find(p=>p.cover.type==='video');
 p.cover.sm=variant('s',p.cover.src,'mp4');p.cover.mid=variant('m',p.cover.poster,'webp');
 let html=renderPage(c,'home');
 assert.ok(html.includes(`data-src="${p.cover.src}" data-sm="${p.cover.sm}"`)||html.includes(`data-sm="${p.cover.sm}"`));
 // L'anteprima arriva solo quando il video sta per vedersi: le versioni nascoste della home non scaricano niente.
 assert.ok(html.includes(`data-poster="${p.cover.mid}"`));
 assert.ok(!/<video[^>]* poster=/.test(html),'anteprima scaricata anche se nascosta');
 const site=readFileSync(new URL('../theme/site.js',import.meta.url),'utf8');
 assert.ok(/v\.poster=v\.dataset\.poster/.test(site));
 p.cover.src='media/altro.mp4';html=renderPage(c,'home');
 assert.ok(!html.includes('data-sm="'+variant('s',p.cover.sm,'mp4')+'"')&&!html.includes(`data-sm="${p.cover.sm}"`),'versione da telefono di un altro video');
 const q=c.projects.find(x=>x.blocks?.some(b=>b.type==='video')), b=q.blocks.find(b=>b.type==='video');
 b.poster=variant('p',b.src,'webp');
 assert.ok(renderPage(c,q.slug).includes(`poster="${b.poster}"`));
 b.poster='media/p/sbagliato.webp';
 assert.ok(!renderPage(c,q.slug).includes('sbagliato'));
 // Il telefono prende la versione piccola, lo schermo grande quella in alta.
 const {pickSrc}=await import('../theme/media.js');
 assert.equal(pickSrc('hd.mp4','sm.mp4',190,3),'sm.mp4');
 assert.equal(pickSrc('hd.mp4','sm.mp4',480,2),'hd.mp4');
 assert.equal(pickSrc('hd.mp4','',190,3),'hd.mp4');
});

test('la privacy si apre senza password e si raggiunge dal piè di pagina e dalla schermata della password',()=>{
 const c=fresh();c.site.gate.notify=true;
 const pages=renderSite(c), privacy=pages.get('privacy.html'), home=pages.get('index.html');
 assert.ok(privacy,'manca privacy.html');
 assert.ok(!privacy.includes('data-gate')&&!privacy.includes('class="gate"'),'la privacy non deve chiedere la password');
 assert.match(privacy,/Web3Forms/);
 for(const [n,h] of pages)assert.match(h.split('<footer>')[1]??'',/href="privacy"/,n);
 assert.match(home,/class="gate-privacy"[^]*href="privacy"/);
 delete c.site.gate.notify;
 assert.ok(!renderPage(c,'home').includes('gate-privacy'),'senza avvisi la frase sugli avvisi non serve');
});
test('la partita IVA compare nel piè di pagina solo se è scritta',()=>{
 const c=fresh();
 assert.ok(!renderPage(c,'home').includes('class="vat"'));
 c.site.vat='P.IVA 01234567890';
 assert.match(renderPage(c,'about').split('<footer>')[1],/P\.IVA 01234567890/);
 c.site.vat='<b>';assert.ok(renderPage(c,'home').includes('&lt;b&gt;'));
});
test('i testi della privacy si cambiano dal pannello',()=>{
 const c=fresh();c.site.privacy='# Who\nMe & you\n\nSecond <i>';
 const h=renderPage(c,'privacy');
 assert.match(h,/<h2>Who<\/h2>/);assert.match(h,/Me &amp; you/);assert.match(h,/Second &lt;i&gt;/);
});

test('ogni pagina esiste anche in italiano, in it/, con il pulsante per cambiare lingua',()=>{
 const pages=renderSite(original);
 for(const [name,html] of pages){
  if(name.startsWith('it/'))continue;
  const it=pages.get('it/'+name);assert.ok(it,'manca it/'+name);
  assert.match(html,/<html lang="en">/);assert.match(it,/<html lang="it">/);
  const stem=name.replace(/\.html$/,'').replace(/^(index|work)$/,'');
  assert.ok(html.includes(`href="it/${stem}" hreflang="it"`),name);
  assert.ok(it.includes(`href="../${stem}" hreflang="en"`),'it/'+name);
  assert.ok(!/(src|href|data-src|data-sm|data-poster|data-v|poster)="(media|theme)\//.test(it),'it/'+name+' deve puntare a ../media e ../theme');
 }
});
test('in italiano i testi tradotti sostituiscono quelli inglesi, gli altri restano in inglese',()=>{
 const c=fresh();
 c.about.blocks[1].it={title:'Esperienza'};c.contact.it={title:'Scrivimi'};
 const about=renderPage(localize(c,'it'),'about');
 assert.match(about,/<h2>Esperienza<\/h2>/);assert.match(about,/<h2>Exhibitions|<h2>Mostre/);
 assert.match(renderPage(localize(c,'it'),'contact'),/Scrivimi/);
 assert.doesNotMatch(renderPage(c,'about'),/Esperienza/);
 assert.doesNotMatch(JSON.stringify(localize(c,'it')),/"it":/);
});
test('in italiano menu, modulo e schermata della password hanno già il loro testo italiano',()=>{
 const c=fresh();c.site.labels={work:'Works'};c.contact.form.submit={text:'Send'};c.site.gate.notify=true;
 const it=localize(c,'it'), home=renderPage(it,'home'), contact=renderPage(it,'contact');
 assert.match(home,/>Lavori<\/a>/);assert.doesNotMatch(home,/>Works</);
 assert.match(contact,/>Invia<\/button>/);assert.match(home,/Il proprietario riceve/);
 assert.match(renderPage(it,'privacy'),/Chi è il titolare/);
});
test('video di YouTube in un progetto: riproduttore senza cookie finché non parte, link di ogni forma',async()=>{
 const {youtubeId}=await import('../gestione/render.js');
 assert.equal(youtubeId('https://www.youtube.com/watch?v=HZZLJCSL4Bw'),'HZZLJCSL4Bw');
 assert.equal(youtubeId('https://youtu.be/t6TJlKHAgwo?si=x'),'t6TJlKHAgwo');
 assert.equal(youtubeId('https://www.youtube.com/watch?list=RD&v=t6TJlKHAgwo&t=3'),'t6TJlKHAgwo');
 assert.equal(youtubeId('https://example.com/watch?v=HZZLJCSL4Bw'),'');
 assert.equal(youtubeId('ciao'),'');
 const c=fresh(), p=project(c,'tnf');
 p.blocks.unshift({type:'youtube',src:'https://www.youtube.com/watch?v=HZZLJCSL4Bw',w:16,h:9,wide:true});
 const html=renderPage(c,'tnf');
 assert.match(html,/<iframe[^>]+src="https:\/\/www\.youtube-nocookie\.com\/embed\/HZZLJCSL4Bw\?[^"]*"[^>]*allowfullscreen/);
 assert.match(html,/class="media yt"/);
 p.blocks[0].src='https://example.com/x';
 assert.ok(!renderPage(c,'tnf').includes('<iframe'),'un link che non è YouTube non diventa un riproduttore');
});
