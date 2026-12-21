// Prepara foto e video caricati: peso ridotto, niente dati nascosti dello scatto, nome univoco.
const MAX_SIDE=2560, MAX_BYTES=40*1024*1024;
const fail=m=>{throw new Error(m);};
const extensions={'image/webp':'webp','image/jpeg':'jpg','image/gif':'gif','video/mp4':'mp4','video/webm':'webm'};

async function store(blob,slug){
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()));
 const id=[...hash.slice(0,6)].map(b=>b.toString(16).padStart(2,'0')).join('');
 return {path:`media/${slug}-${id}.${extensions[blob.type]}`,blob};
}
async function decode(blob,name='questa foto'){
 try{return await createImageBitmap(blob);}
 catch{fail(`Non riesco ad aprire ${name}. Usa un file JPG, PNG o WebP.`);}
}
async function encode(canvas){
 const as=type=>new Promise(r=>canvas.toBlob(r,type,.9));
 let blob=await as('image/webp');
 if(blob?.type!=='image/webp')blob=await as('image/jpeg');
 return blob??fail('La foto è troppo grande per questo browser.');
}
function draw(bitmap,sx,sy,sw,sh,w,h){
 const canvas=Object.assign(document.createElement('canvas'),{width:w,height:h}),ctx=canvas.getContext('2d');
 ctx.imageSmoothingQuality='high';
 ctx.drawImage(bitmap,sx,sy,sw,sh,0,0,w,h);
 return canvas;
}
async function image(file,slug){
 const bitmap=await decode(file,file.name), {width,height}=bitmap;
 if(file.type==='image/gif'){
  if(file.size>MAX_BYTES)fail(`${file.name} supera i 40 MB.`);
  return {...await store(file,slug),w:width,h:height,type:'image'};
 }
 const k=Math.min(1,MAX_SIDE/Math.max(width,height)), w=Math.round(width*k), h=Math.round(height*k);
 return {...await store(await encode(draw(bitmap,0,0,width,height,w,h)),slug),w,h,type:'image'};
}
async function video(file,slug){
 if(!extensions[file.type])fail(`${file.name}: usa un video MP4 o WebM.`);
 if(file.size>MAX_BYTES)fail(`${file.name} pesa ${Math.round(file.size/1048576)} MB. Il massimo è 40 MB: esportalo più leggero.`);
 const url=URL.createObjectURL(file), v=document.createElement('video');
 try{
  await new Promise((ok,no)=>{v.onloadedmetadata=ok;v.onerror=no;v.preload='metadata';v.muted=true;v.src=url;});
  if(!v.videoWidth)throw 0;
  return {...await store(file,slug),w:v.videoWidth,h:v.videoHeight,type:'video'};
 }catch{fail(`Non riesco ad aprire ${file.name}. Esportalo come MP4 (H.264).`);}
 finally{v.removeAttribute('src');URL.revokeObjectURL(url);}
}
export const prepare=(file,slug)=>file.type.startsWith('video/')?video(file,slug):image(file,slug);
// Un filmato in home gira da solo per tutti i visitatori: deve essere leggero, e serve un fermo immagine da mostrare subito.
const HOME_BYTES=12*1024*1024;
export async function still(blob,slug){
 if(blob.size>HOME_BYTES)fail(`Questo filmato pesa ${Math.round(blob.size/1048576)} MB. Per la home usane uno sotto i 12 MB, altrimenti il sito si apre piano.`);
 const url=URL.createObjectURL(blob), v=document.createElement('video');
 try{
  await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=no;v.preload='auto';v.muted=true;v.src=url;});
  const k=Math.min(1,1280/v.videoWidth), w=Math.round(v.videoWidth*k), h=Math.round(v.videoHeight*k);
  return await store(await encode(draw(v,0,0,v.videoWidth,v.videoHeight,w,h)),slug+'-fermo');
 }catch{fail('Non riesco a leggere questo filmato. Esportalo come MP4 (H.264).');}
 finally{v.removeAttribute('src');URL.revokeObjectURL(url);}
}
