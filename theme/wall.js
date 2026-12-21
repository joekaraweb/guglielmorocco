// Compone la parete: righe che riempiono la larghezza, immagini intere, ordine rispettato.
// items: [{ar, big}] in ordine. target: proporzione ideale di una riga. Restituisce la larghezza (%) di ogni elemento.
export function rows(items,target,max=3){
 const best=[{cost:0,from:0}];
 for(let i=1;i<=items.length;i++){
  best[i]={cost:Infinity};
  for(let n=1;n<=Math.min(max,i);n++){
   const row=items.slice(i-n,i), sum=row.reduce((s,x)=>s+x.ar,0);
   if(n>1&&row.some(x=>x.big))continue;
   const cost=best[i-n].cost+(row[0].big?0:Math.log(sum/target)**2);
   if(cost<best[i].cost)best[i]={cost,from:i-n};
  }
 }
 const out=[];
 for(let i=items.length;i>0;i=best[i].from)out.unshift(items.slice(best[i].from,i));
 return out;
}
export function widths(items,target,max){
 return rows(items,target,max).flatMap(row=>{
  const sum=row.reduce((s,x)=>s+x.ar,0);
  // Una foto verticale da sola non deve superare l'altezza dello schermo.
  return row.map(x=>({n:row.length,share:x.ar/sum,solo:row.length===1&&x.ar<1.2}));
 });
}
export const sizes={l:[2.55,3],m:[1.9,3],s:[1.05,2]};
