// Ruota della home: gira piano da sola, e col dito (o col mouse tenuto premuto) la si gira avanti o indietro
// con un movimento circolare. La copertina sotto il dito si ingrandisce e al centro compare il suo titolo.
// Lasciata andare, continua con la spinta data e rallenta fino al giro lento, nella stessa direzione.

// Angolo del punto attorno al centro, in gradi (a destra 0°, sotto 90°).
export const angleAt=(x,y,cx,cy)=>Math.atan2(y-cy,x-cx)*180/Math.PI;
// Il passo più corto da un angolo all'altro: positivo in avanti, negativo all'indietro.
export const turnBy=(from,to)=>{let d=(to-from)%360;if(d>180)d-=360;if(d<=-180)d+=360;return d;};
// La velocità si avvicina piano a quella di crociera.
export const coast=(v,base,dt,tau=.7)=>base+(v-base)*Math.exp(-dt/tau);

export function startWheel(ring,{calm=false}={}){
 const wheel=ring.querySelector('.wheel'), dial=ring.querySelector('.dial'), hub=ring.querySelector('.hub');
 if(!wheel||!dial)return;
 const t=hub?.querySelector('.t'), k=hub?.querySelector('.kind'), rest=[t?.textContent??'',k?.textContent??''];
 const cruise=360/(calm?45:30), most=900;
 let angle=0, v=cruise, dir=1, held=null, big=null, hover=false, skip=0, drop=0, prev=performance.now();
 wheel.style.animation='none';

 const show=a=>{
  if(a===big)return;
  big?.classList.remove('big');big=a;
  if(a){a.classList.add('big');if(t)t.textContent=a.dataset.t??'';if(k)k.textContent=a.dataset.k??'';}
  else{if(t)t.textContent=rest[0];if(k)k.textContent=rest[1];}
 };
 const under=(x,y)=>document.elementFromPoint(x,y)?.closest?.('.wheel a')??null;

 const frame=now=>{
  const dt=Math.min(.05,(now-prev)/1000);prev=now;
  if(!held){v=coast(v,hover?0:cruise*dir,dt);angle=(angle+v*dt)%360;}
  wheel.style.transform=`rotate(${angle.toFixed(3)}deg)`;
  requestAnimationFrame(frame);
 };
 requestAnimationFrame(frame);

 dial.addEventListener('pointerdown',e=>{
  if(e.button>0||held)return;
  const r=dial.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2;
  held={id:e.pointerId,cx,cy,x:e.clientX,y:e.clientY,a:angleAt(e.clientX,e.clientY,cx,cy),time:e.timeStamp,drag:false};
  v=0;clearTimeout(drop);
  show(under(e.clientX,e.clientY));
 });
 dial.addEventListener('pointermove',e=>{
  if(!held){if(e.pointerType==='mouse'){show(under(e.clientX,e.clientY));hover=!!big;}return;}
  if(e.pointerId!==held.id)return;
  if(!held.drag&&Math.hypot(e.clientX-held.x,e.clientY-held.y)>6){held.drag=true;try{dial.setPointerCapture(e.pointerId);}catch{}}
  show(under(e.clientX,e.clientY));
  if(!held.drag)return;
  // Vicino al centro l'angolo salta: lì il dito non gira la ruota.
  if(Math.hypot(e.clientX-held.cx,e.clientY-held.cy)<24)return;
  const a=angleAt(e.clientX,e.clientY,held.cx,held.cy), d=turnBy(held.a,a), dt=Math.max(.008,(e.timeStamp-held.time)/1000);
  angle+=d;
  v=Math.max(-most,Math.min(most,v*.5+(d/dt)*.5));
  held.a=a;held.time=e.timeStamp;
  wheel.style.transform=`rotate(${angle.toFixed(3)}deg)`;
 });
 const end=e=>{
  if(!held||e.pointerId!==held.id)return;
  if(held.drag){skip=performance.now()+500;if(Math.abs(v)>2)dir=v<0?-1:1;}
  // Fermo da più di un attimo: riparte piano, senza scatto.
  if(e.timeStamp-held.time>120)v=held.drag?0:v;
  held=null;
  if(e.pointerType==='mouse'){show(under(e.clientX,e.clientY));hover=!!big;}
  else drop=setTimeout(()=>show(null),700);
 };
 dial.addEventListener('pointerup',end);
 dial.addEventListener('pointercancel',end);
 dial.addEventListener('pointerleave',e=>{if(!held&&e.pointerType==='mouse'){show(null);hover=false;}});
 // Dopo una girata il dito si alza su una copertina: non deve aprire il progetto.
 dial.addEventListener('click',e=>{if(performance.now()<skip){e.preventDefault();e.stopPropagation();}},true);
 dial.addEventListener('dragstart',e=>e.preventDefault());
}
