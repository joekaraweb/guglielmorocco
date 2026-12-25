// node scripts/leggere.mjs — crea le versioni leggere di copertine e video (serve ffmpeg) e le segna in content.json.
// Rilancialo dopo aver cambiato copertine o video dal pannello: rifà solo quelle che mancano.
//   media/t  copertina piccola (320 px) per ruota, regia e titoli in riga
//   media/m  copertina media (720 px): anteprima dei video e foto della home sul telefono
//   media/s  video della copertina per il telefono (640 px)
//   media/p  primo fotogramma dei video dei progetti, visibile prima che il video arrivi
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {variant} from '../gestione/render.js';

const root=new URL('../',import.meta.url), at=p=>new URL(p,root);
const content=JSON.parse(readFileSync(at('content.json'),'utf8'));
const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-y',...args],{stdio:['ignore','ignore','inherit']});
const width=src=>+execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width','-of','csv=p=0',path(src)]).toString().trim().split(/\s/)[0];
const path=p=>fileURLToPath(at(p));
let made=0, marked=0;

function make(dir,src,ext,build){
 if(!src||!existsSync(path(src)))return '';
 const out=variant(dir,src,ext);
 if(!existsSync(path(out))){mkdirSync(path(`media/${dir}/`),{recursive:true});build(path(src),path(out));made++;console.log('fatto',out);}
 return out;
}
const scaled=(w,q)=>(i,o)=>ff('-i',i,'-vf',`scale='min(${w},iw)':-2:flags=lanczos`,'-frames:v','1','-c:v','libwebp','-quality',String(q),o);
const set=(obj,key,val)=>{if(val&&obj[key]!==val){obj[key]=val;marked++;}};

for(const p of content.projects){
 const c=p.cover;
 if(c){
  const still=c.type==='video'?c.poster:c.src;
  set(c,'thumb',make('t',still,'webp',scaled(320,72)));
  if(width(still)>720)set(c,'mid',make('m',still,'webp',scaled(720,78)));
  if(c.type==='video'&&width(c.src)>700)set(c,'sm',make('s',c.src,'mp4',(i,o)=>ff('-i',i,'-an','-vf',"scale=640:-2:flags=lanczos",'-c:v','libx264','-preset','slow','-crf','26','-profile:v','high','-pix_fmt','yuv420p','-movflags','+faststart',o)));
 }
 for(const b of p.blocks??[])if(b.type==='video')set(b,'poster',make('p',b.src,'webp',(i,o)=>ff('-i',i,'-frames:v','1','-c:v','libwebp','-quality','80',o)));
}
// Stesso formato con cui salva il pannello.
writeFileSync(at('content.json'),JSON.stringify(content,null,1)+'\n');
console.log(`${made} file nuovi, ${marked} campi aggiornati in content.json`);
