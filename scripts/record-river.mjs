import { writeFile } from 'node:fs/promises';
import {openValley,frames} from './browser.mjs';
const {page,browser,errors}=await openValley(1366,768,'medium');
try{
 await page.getByRole('button',{name:'Enter valley',exact:true}).click();
 await page.keyboard.press('h');
 await page.evaluate(()=>window.valleyReview.view(1));await frames(page,24);
 const result=await page.evaluate(async()=>{
  window.valleyReview.freeze(undefined);
  const buffer=[], stream=document.querySelector('canvas').captureStream(30);
  const mimeType='video/webm;codecs=vp9';
  const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:1800000});
  recorder.ondataavailable=e=>{if(e.data.size)buffer.push(e.data)};
  const done=new Promise(resolve=>recorder.onstop=resolve);
  recorder.start();await new Promise(r=>setTimeout(r,6200));recorder.stop();await done;
  for(const track of stream.getTracks())track.stop();
  const blob=new Blob(buffer,{type:'video/webm'});
  const data=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(blob)});
  return {data,size:blob.size};
 });
 if(result.size<15000||errors.length)throw Error('Capture failed '+JSON.stringify(errors));
 await writeFile('evidence/river-motion.webm',Buffer.from(result.data,'base64'));
 const check=await page.evaluate(async data=>{
   const vid=document.createElement('video');vid.muted=true;
   vid.src='data:video/webm;base64,'+data;
   await vid.play();
   const c=document.createElement('canvas');c.width=128;c.height=72;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   const read=()=>{ctx.drawImage(vid,0,0,c.width,c.height);return ctx.getImageData(0,0,c.width,c.height).data};
   await new Promise(r=>setTimeout(r,300));
   const a=read(); await new Promise(r=>setTimeout(r,900)); const b=read();
   let pixels=0;for(let i=0;i<a.length;i+=4) if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>8)pixels++;
   vid.pause();
   return {width:vid.videoWidth,height:vid.videoHeight,changedSamples:pixels};
 },result.data);
 if(check.changedSamples<25)throw Error('Insufficient motion: '+JSON.stringify(check));
 console.log('Recorded',result.size,'bytes',check,errors);
}finally{await browser.close()}

