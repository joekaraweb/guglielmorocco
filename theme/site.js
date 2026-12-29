import {widths,sizes} from './wall.js';
import {start} from './contact.js';
import {startGate} from './gate.js';
import {startWheel} from './wheel.js';
import {pickSrc} from './media.js';
const $=(s,e=document)=>e.querySelector(s), $$=(s,e=document)=>[...e.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
// Il vecchio indirizzo dell'editor porta al pannello.
if(new URLSearchParams(location.search).get('edit')==='1')location.replace('gestione/');

// I filmati della parete partono solo quando si vedono.
const seen=new IntersectionObserver(list=>{for(const {target:v,isIntersecting} of list){
 if(isIntersecting){if(!v.src)v.src=pickSrc(v.dataset.src,v.dataset.sm,v.getBoundingClientRect().width,devicePixelRatio);v.play().catch(()=>{});}else if(v.src)v.pause();
}},{rootMargin:'15% 0px'});
// Anche le anteprime dei filmati arrivano solo quando stanno per vedersi (le versioni nascoste della home non scaricano niente).
const near=new IntersectionObserver(list=>{for(const {target:v,isIntersecting} of list)if(isIntersecting){if(!v.poster)v.poster=v.dataset.poster;near.unobserve(v);}},{rootMargin:'100% 0px'});
const watch=()=>{near.disconnect();$$('video[data-poster]').forEach(v=>near.observe(v));if(calm)return;seen.disconnect();$$('video[data-src]').forEach(v=>seen.observe(v));};
watch();
// Il pannello avvisa quando cambia l'anteprima: i filmati nuovi vanno seguiti anche loro.
document.addEventListener('site:update',watch);
if(calm)$$('video[autoplay]').forEach(v=>{v.autoplay=false;v.pause();});

// La barra si nasconde scendendo e torna risalendo.
let last=0;const top=$('.top');
addEventListener('scroll',()=>{const y=scrollY;if(Math.abs(y-last)<8)return;top.classList.toggle('away',y>last&&y>120);last=y;},{passive:true});

// La lingua scelta resta per le visite dopo (lo script in testa a ogni pagina la riapre).
document.addEventListener('click',e=>{const l=e.target.closest('a[data-lang]');if(l)try{localStorage.lang=l.dataset.lang;}catch{}},true);
const gateForm=$('form.gate');if(gateForm)startGate(gateForm);
const contactForm=$('form[action]');if(contactForm)start(contactForm);

// Home: si accende il titolo del lavoro che si sta guardando.
const titles=$$('.titles a');
if(titles.length){
 const mark=id=>titles.forEach(a=>a.classList.toggle('now',a.hash==='#'+id));
 const look=new IntersectionObserver(list=>{for(const e of list)if(e.isIntersecting)mark(e.target.id);},{rootMargin:'-45% 0px -50% 0px'});
 $$('.works>.work').forEach(w=>look.observe(w));
 mark($('.works>.work')?.id);
}

// Home a rotazione: la ruota mostra il titolo, lo schermo grande e i titoli in riga fanno partire il filmato sotto il mouse.
const mix=$('.mix');
if(mix){
 const film=(src,poster)=>{const v=document.createElement('video');Object.assign(v,{className:'media',muted:true,loop:true,playsInline:true,poster,src});if(!calm)v.play().catch(()=>{});return v;};
 // La ruota parte solo se è la versione mostrata in questa visita.
 const ring=$('.look.ring',mix);
 if(ring&&getComputedStyle(ring).display!=='none')startWheel(ring,{calm});
 const screen=$('.screen',mix), bank=$$('.bank a',mix);
 bank.forEach(a=>a.addEventListener('pointerenter',e=>{
  if(e.pointerType!=='mouse'||a.classList.contains('on'))return;
  const img=$('img',a);screen.href=a.getAttribute('href');
  screen.replaceChildren(a.dataset.v?film(a.dataset.v,img?.src??''):img?img.cloneNode():document.createElement('span'));
  $('.monitor .t',mix).textContent=a.dataset.t;$('.monitor .kind',mix).textContent=a.dataset.k;
  bank.forEach(b=>b.classList.toggle('on',b===a));
 }));
 $$('.line a[data-v]',mix).forEach(a=>{
  const pill=$('.pill',a), img=$('img',pill);
  a.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&img)pill.replaceChildren(film(a.dataset.v,img.src));});
  a.addEventListener('pointerleave',()=>{if(img)pill.replaceChildren(img);});
 });
}

// Filtri: le parole della frase in home.
const wall=$('.home .wall');
if(wall){
 if(!sessionStorage.lights&&!location.hash)document.body.classList.add('lights');
 sessionStorage.lights=1;
 const tiles=$$('.tile',wall), words=$$('[data-filter]'), count=$('.count');
 function lay(key){
  const shown=tiles.filter(t=>{const on=!key||t.dataset.tags.split(' ').includes(key);t.hidden=!on;return on;});
  for(const [k,[target,max]] of Object.entries(sizes))widths(shown.map(t=>({ar:+t.dataset.ar,big:'big' in t.dataset})),target,max).forEach((w,i)=>{shown[i].style.setProperty('--'+k,w.share.toFixed(5));shown[i].style.setProperty('--'+k+'n',w.n);});
  words.forEach(b=>b.dataset.filter===key?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current'));
  document.body.classList.toggle('filtered',!!key);
  count.hidden=!key;$('span',count).textContent=`${shown.length} ${shown.length===1?count.dataset.one:count.dataset.many}`;
 }
 const current=()=>words.find(b=>'#'+b.dataset.filter===location.hash)?.dataset.filter??null;
 let now=null;
 function show(key,animate=true){
  if(key===now)return;now=key;
  if(!animate||calm||!document.startViewTransition)return lay(key);
  // Si spostano solo le immagini vicine allo schermo.
  const near=()=>tiles.filter(t=>{const r=t.getBoundingClientRect();return !t.hidden&&r.bottom>-200&&r.top<innerHeight+200;});
  const name=list=>list.forEach(t=>t.style.viewTransitionName='t-'+t.id);
  const clear=()=>tiles.forEach(t=>t.style.viewTransitionName='');
  name(near());
  const vt=document.startViewTransition(()=>{clear();lay(key);name(near());});
  vt.finished.finally(clear);
 }
 const go=key=>{history.pushState(null,'',key?'#'+key:location.pathname);show(key);};
 words.forEach(b=>b.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();go(b.dataset.filter===now?null:b.dataset.filter);}));
 $('[data-all]').addEventListener('click',()=>{go(null);words[0]?.focus({preventScroll:true});});
 addEventListener('popstate',()=>show(current()));
 show(current(),false);
}

// La foto su cui si clicca si trasforma nella prima foto del progetto, e viceversa tornando indietro.
document.addEventListener('click',e=>{
 const a=e.target.closest('.home .tile,.next');if(!a||e.ctrlKey||e.metaKey||e.shiftKey)return;
 $$('.media').forEach(m=>m.style.viewTransitionName='');
 $('.media',a).style.viewTransitionName='lead';
});
const project=document.body.classList.contains('project');
addEventListener('pagereveal',e=>{
 if(!e.viewTransition)return;
 const from=globalThis.navigation?.activation?.from?.url, slug=from&&decodeURIComponent(new URL(from).pathname.split('/').pop().replace(/\.html$/,''));
 const m=project?$('.wall .media'):slug&&document.getElementById('p-'+slug)?.querySelector('.media');
 if(!m)return;m.style.viewTransitionName='lead';e.viewTransition.finished.finally(()=>m.style.viewTransitionName='');
});
addEventListener('pageswap',e=>{
 if(!e.viewTransition||!project||$$('.media').some(m=>m.style.viewTransitionName))return;
 const m=$('.wall .media');if(m&&m.getBoundingClientRect().bottom>0)m.style.viewTransitionName='lead';
});
