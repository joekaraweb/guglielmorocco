// Invio del modulo contatti. Vero solo se il servizio conferma che l'email è partita.
export async function send(url,data,fetch=globalThis.fetch){
 try{
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(20000)});
  return r.ok&&(await r.json()).success===true;
 }catch{return false;}
}
export function start(form){
 const result=form.querySelector('.result'), submit=form.querySelector('[type=submit]');
 let busy=false;
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy)return;
  busy=true;result.textContent='';submit.setAttribute('aria-disabled','true');
  const ok=await send(form.action,Object.fromEntries(new FormData(form)));
  if(ok)form.reset();
  result.textContent=ok?result.dataset.sent:result.dataset.error;
  submit.removeAttribute('aria-disabled');busy=false;
 });
}
