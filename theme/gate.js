// Schermata con la password all'apertura del sito.
// La password non è salvata da nessuna parte: nei file c'è solo la sua impronta (PBKDF2), calcolata dal pannello.
// È una protezione semplice: chi la supera resta riconosciuto su quel dispositivo.
// Le password personali portano con sé il nome di chi le ha ricevute, cifrato: lo legge solo chi conosce quella password.
const ROUNDS=210000;
const bytes=hex=>new Uint8Array((hex.match(/../g)??[]).map(b=>parseInt(b,16)));
const toHex=buf=>[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');

// Prima metà: l'impronta pubblica (identica a quella di hashPassword). Seconda metà: la chiave del nome.
export async function derive(password,salt){
 const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(String(password).normalize('NFC')),'PBKDF2',false,['deriveBits']);
 const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes(salt),iterations:ROUNDS},base,512));
 return {hash:toHex(bits.slice(0,32)),key:bits.slice(32)};
}
export async function hashPassword(password,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(String(password).normalize('NFC')),'PBKDF2',false,['deriveBits']);
 return toHex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes(salt),iterations:ROUNDS},key,256));
}
export const newSalt=()=>toHex(crypto.getRandomValues(new Uint8Array(16)));
const aes=(key,use)=>crypto.subtle.importKey('raw',key,'AES-GCM',false,[use]);
export async function seal(text,key){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 return toHex(iv)+toHex(await crypto.subtle.encrypt({name:'AES-GCM',iv},await aes(key,'encrypt'),new TextEncoder().encode(text)));
}
export async function unseal(box,key){
 try{const b=bytes(box);return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},await aes(key,'decrypt'),b.slice(12)));}
 catch{return '';}
}

// Link personale di Guglielmo: aperto una volta su un suo dispositivo, lo fa entrare e spegne gli avvisi lì.
// Nei file c'è solo l'impronta del codice; il codice vive solo nel link.
export const newToken=()=>toHex(crypto.getRandomValues(new Uint8Array(16)));
export const tokenHash=async token=>toHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
export async function isMine(fragment,me){
 const m=/^#io=([0-9a-f]{32})$/.exec(fragment??'');
 return !!(m&&me&&await tokenHash(m[1])===me);
}

// Il testo dell'avviso email che arriva a Guglielmo.
export function notice(kind,who,{when,page,ua,lang,zone,from,screen}){
 const device=/iPhone/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Android/.test(ua)?'Android':/Macintosh|Mac OS X/.test(ua)?'Mac':/Windows/.test(ua)?'Windows':/Linux/.test(ua)?'Linux':'altro';
 const browser=/Edg\//.test(ua)?'Edge':/OPR\//.test(ua)?'Opera':/Firefox\/|FxiOS/.test(ua)?'Firefox':/CriOS|Chrome\//.test(ua)?'Chrome':/Safari\//.test(ua)?'Safari':'altro';
 const app=/Instagram/.test(ua)?' (dentro Instagram)':/LinkedInApp/.test(ua)?' (dentro LinkedIn)':/FBAN|FBAV/.test(ua)?' (dentro Facebook)':'';
 let origin='link diretto o app';try{if(from)origin=new URL(from).host;}catch{}
 const name=who||'Qualcuno';
 return {
  subject:{in:`${name} ha aperto il portfolio`,back:`${name} ha riaperto il portfolio`,wrong:'Qualcuno ha provato una password sbagliata'}[kind],
  from_name:'Portfolio guglielmorocco.com',
  Chi:kind==='wrong'?'Sconosciuto':who||'Password generale',
  Quando:when.toLocaleString('it-IT',{timeZone:'Europe/Rome',dateStyle:'full',timeStyle:'short'}),
  Pagina:page,
  Dispositivo:`${device}, ${browser}${app}`,
  Schermo:screen,
  Lingua:lang,
  'Fuso orario':zone,
  'Arrivato da':origin,
 };
}
function tell(form,kind,who){
 const key=form.dataset.notify;
 if(!key||window.top!==window)return;
 try{if(localStorage.gateMe==='1')return;}catch{}
 const from=document.referrer&&!document.referrer.startsWith(location.origin)?document.referrer:'';
 const body={access_key:key,...notice(kind,who,{when:new Date(),page:location.pathname,ua:navigator.userAgent,lang:navigator.language,zone:Intl.DateTimeFormat().resolvedOptions().timeZone,from,screen:`${screen.width}×${screen.height}`})};
 fetch('https://api.web3forms.com/submit',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(body),keepalive:true}).catch(()=>{});
}
// Un avviso per volta: all'ingresso, al ritorno (una volta per visita) e al primo tentativo sbagliato.
const once=k=>{try{if(sessionStorage[k])return false;sessionStorage[k]='1';}catch{}return true;};
const saved=k=>{try{return localStorage[k]??'';}catch{return '';}};

export function startGate(form){
 if(!form.dataset.me||!location.hash.startsWith('#io='))return run(form);
 isMine(location.hash,form.dataset.me).then(ok=>{
  history.replaceState(null,'',location.pathname+location.search);
  if(ok)try{localStorage.gateMe='1';localStorage.gate=form.dataset.hash.split(' ')[0];localStorage.gateWho='';sessionStorage.gateSeen='1';document.documentElement.classList.remove('locked');}catch{}
 },()=>{}).finally(()=>run(form));
}
function run(form){
 const root=document.documentElement, input=form.querySelector('input'), result=form.querySelector('.result'), go=form.querySelector('button');
 const hashes=form.dataset.hash.split(' '), boxes=(form.dataset.box??'').split(' ');
 if(!root.classList.contains('locked')){if(once('gateSeen'))tell(form,'back',saved('gateWho'));return;}
 input.focus();
 input.addEventListener('input',()=>{result.textContent='';});
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(!input.value)return input.focus();
  go.setAttribute('aria-busy','true');
  const {hash,key}=await derive(input.value,form.dataset.salt), i=hashes.indexOf(hash);
  const who=i>0&&boxes[i]&&boxes[i]!=='-'?await unseal(boxes[i],key):'';
  go.removeAttribute('aria-busy');
  if(i<0){result.textContent=form.dataset.error;input.value='';input.focus();if(once('gateWrong'))tell(form,'wrong','');return;}
  try{localStorage.gate=hash;localStorage.gateWho=who;sessionStorage.gateSeen='1';}catch{}
  tell(form,'in',who);
  input.value='';
  root.classList.remove('locked');
  document.dispatchEvent(new Event('site:update'));
 });
}
