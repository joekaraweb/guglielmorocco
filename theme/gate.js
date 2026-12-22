// Schermata con la password all'apertura del sito.
// La password non è salvata da nessuna parte: nei file c'è solo la sua impronta (PBKDF2), calcolata dal pannello.
// È una protezione semplice: chi la supera resta riconosciuto su quel dispositivo.
const ROUNDS=210000;
const bytes=hex=>new Uint8Array((hex.match(/../g)??[]).map(b=>parseInt(b,16)));
const toHex=buf=>[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');

export async function hashPassword(password,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(String(password).normalize('NFC')),'PBKDF2',false,['deriveBits']);
 return toHex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes(salt),iterations:ROUNDS},key,256));
}
export const newSalt=()=>toHex(crypto.getRandomValues(new Uint8Array(16)));

export function startGate(form){
 const root=document.documentElement, input=form.querySelector('input'), result=form.querySelector('.result'), go=form.querySelector('button');
 if(!root.classList.contains('locked'))return;
 input.focus();
 input.addEventListener('input',()=>{result.textContent='';});
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(!input.value)return input.focus();
  go.setAttribute('aria-busy','true');
  const ok=await hashPassword(input.value,form.dataset.salt)===form.dataset.hash;
  go.removeAttribute('aria-busy');
  if(!ok){result.textContent=form.dataset.error;input.value='';input.focus();return;}
  try{localStorage.gate=form.dataset.hash;}catch{}
  input.value='';
  root.classList.remove('locked');
  document.dispatchEvent(new Event('site:update'));
 });
}
