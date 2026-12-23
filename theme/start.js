// Due home da confrontare: chi entra dalla v2 ci resta finché non apre la home principale.
// Il nome in alto e Work riportano alla home da cui si è partiti, per tutta la visita.
export function keepStart(body,links,store){
 try{
  if(body.classList.contains('home2'))store.start='v2';
  else if(body.classList.contains('home'))delete store.start;
  else if(store.start==='v2')links.forEach(a=>a.setAttribute('href','v2'));
 }catch{}
}
