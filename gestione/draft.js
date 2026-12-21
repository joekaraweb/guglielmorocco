// La bozza vive in questo browser (IndexedDB): testi in una voce, foto e video in voci separate.
const open=()=>new Promise((ok,no)=>{
 const r=indexedDB.open('gr-gestione',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('bozza');
 r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);
});
let db;
async function run(mode,work){
 db??=await open();
 return new Promise((ok,no)=>{
  const t=db.transaction('bozza',mode), r=work(t.objectStore('bozza'));
  t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error);
 });
}
export const saveState=state=>run('readwrite',s=>s.put(state,'stato'));
export const saveFile=(path,blob)=>run('readwrite',s=>s.put(blob,'file:'+path));
export async function read(){
 const [state,keys]=[await run('readonly',s=>s.get('stato')),await run('readonly',s=>s.getAllKeys())], files=new Map();
 for(const k of keys)if(k.startsWith('file:'))files.set(k.slice(5),await run('readonly',s=>s.get(k)));
 return {state,files};
}
export const dropFiles=paths=>run('readwrite',s=>{for(const p of paths)s.delete('file:'+p);});
