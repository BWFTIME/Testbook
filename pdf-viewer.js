import {fileInfo,readRange} from './media-client.js?v=8';
const $=id=>document.getElementById(id),id=new URLSearchParams(location.search).get('id');
let pdf,task,pageNumber=1,scale=null,rendering=false,wanted=false,failed=false,bytesLoaded=0,firstPageReady=false,stopPrefetch=()=>{};
const download='/download.html?id='+encodeURIComponent(id||'')+'&name='+encodeURIComponent('Ascend PDF notes');$('download').href=download;$('downloadError').href=download;
$('retry').onclick=$('retryError').onclick=()=>location.reload();
function errors(e){if(failed)return;failed=true;console.warn('PDF reader:',e);$('status').hidden=true;$('error').hidden=false;$('errorText').textContent='The network or PDF renderer did not finish loading. Tap Retry, or Download PDF to open the original file in your phone’s PDF app. '+(e?.message||'');window.parent.postMessage({type:'ascend-pdf-error',id},location.origin);}
const abort=new AbortController();window.addEventListener('pagehide',()=>abort.abort());
async function rangeBytes(begin,end){return readRange(id,begin,end,abort.signal,n=>{bytesLoaded+=n;$('loadingText').textContent='Opening PDF… '+(bytesLoaded/1048576).toFixed(1)+' MB received'});}
async function render(){if(!pdf)return;wanted=true;if(rendering)return;rendering=true;while(wanted&&!failed){wanted=false;const number=pageNumber;try{const p=await pdf.getPage(number);const original=p.getViewport({scale:1}),width=Math.max(200,document.documentElement.clientWidth-24),effective=scale||Math.min(width/original.width,2),viewport=p.getViewport({scale:effective});const ratio=Math.min(devicePixelRatio||1,1.5),canvas=$('pageCanvas');canvas.hidden=false;canvas.width=Math.floor(viewport.width*ratio);canvas.height=Math.floor(viewport.height*ratio);canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';task=p.render({canvasContext:canvas.getContext('2d'),viewport,transform:ratio===1?null:[ratio,0,0,ratio,0,0]});await task.promise;if(!firstPageReady){firstPageReady=true;stopPrefetch()}$('status').hidden=true;$('total').textContent=pdf.numPages;$('pageNumber').value=number;$('pageNumber').max=pdf.numPages;$('prev').disabled=number<=1;$('next').disabled=number>=pdf.numPages;$('zoomLevel').textContent=Math.round(effective*100)+'%';window.parent.postMessage({type:'ascend-pdf-ready',id,pages:pdf.numPages},location.origin);}catch(e){if(e.name!=='RenderingCancelledException')errors(e);}}rendering=false;}
try{
 if(!/^[a-f0-9]{24}$/.test(id||''))throw Error('Invalid PDF link');
 const [pdfjs,{length}]=await Promise.all([import('./vendor/pdf.mjs'),fileInfo(id)]);pdfjs.GlobalWorkerOptions.workerSrc='./vendor/pdf.worker.mjs';
 $('loadingText').textContent='Loading notes ('+(length/1048576).toFixed(1)+' MB)…';
 const common={cMapUrl:'./vendor/cmaps/',cMapPacked:true,standardFontDataUrl:'./vendor/standard_fonts/',isEvalSupported:false,maxImageSize:16777216};
 // Render the first page from bounded ranges instead of downloading every PDF up to 24 MB.
 const BLOCK=512*1024,cache=new Map();
 function part(begin,end,needed=true){const key=begin+':'+end;let entry=cache.get(key);if(entry?.controller.signal.aborted){cache.delete(key);entry=null}if(entry){if(needed)entry.needed=true;return entry.job}const controller=new AbortController(),cancel=()=>controller.abort();abort.signal.addEventListener('abort',cancel,{once:true});if(abort.signal.aborted)cancel();entry={controller,needed};entry.job=readRange(id,begin,end,controller.signal,n=>{bytesLoaded+=n;$('loadingText').textContent='Opening PDF… '+(bytesLoaded/1048576).toFixed(1)+' MB received'}).catch(e=>{if(cache.get(key)===entry)cache.delete(key);throw e}).finally(()=>abort.signal.removeEventListener('abort',cancel));cache.set(key,entry);if(cache.size>64)cache.delete(cache.keys().next().value);return entry.job}
 async function block(begin,end){const spans=[];for(let at=begin;at<end;){const base=Math.floor(at/BLOCK)*BLOCK,finish=Math.min(base+BLOCK,length);spans.push({base,from:at-base,to:Math.min(end,finish)-base,job:part(base,finish)});at=Math.min(end,finish)}const data=new Uint8Array(end-begin);let offset=0;for(const q of spans){const b=(await q.job).subarray(q.from,q.to);data.set(b,offset);offset+=b.length}return data}
 const head=length<=2*1048576?rangeBytes(0,length):block(0,Math.min(BLOCK,length));
 const tailStart=Math.floor((length-1)/BLOCK)*BLOCK;
 if(length>2*1048576&&tailStart>0)part(tailStart,length,false).catch(()=>{});
 const initial=await head;
 let load;
 if(length<=2*1048576)load=pdfjs.getDocument({...common,data:initial});
 else{class CourseRange extends pdfjs.PDFDataRangeTransport{constructor(){super(length,initial);this.transportReady();}requestDataRange(begin,end){block(begin,end).then(b=>{if(!abort.signal.aborted)this.onDataRange(begin,b)}).catch(e=>{if(!abort.signal.aborted)errors(e)});}abort(){abort.abort();}}load=pdfjs.getDocument({...common,range:new CourseRange(),length,disableAutoFetch:true,disableStream:true,rangeChunkSize:BLOCK});
 // Incrementally saved PDFs may have chained cross-reference tables scattered through the file.
 // Bounded look-ahead avoids serial round-trips; stop unneeded work as soon as page one is painted.
 if(length<=24*1048576){stopPrefetch=()=>{for(const e of cache.values())if(!e.needed)e.controller.abort()};let next=BLOCK;async function ahead(){while(!firstPageReady&&!abort.signal.aborted&&next<length){const start=next;next+=BLOCK;try{await part(start,Math.min(start+BLOCK,length),false)}catch{} }}for(let i=0;i<3;i++)ahead().catch(()=>{})}}

 pdf=await load.promise;await render();
}catch(e){errors(e);}
$('prev').onclick=()=>{if(pdf&&pageNumber>1){pageNumber--;render();}};$('next').onclick=()=>{if(pdf&&pageNumber<pdf.numPages){pageNumber++;render();}};
$('pageNumber').onchange=e=>{if(pdf){pageNumber=Math.min(pdf.numPages,Math.max(1,Number(e.target.value)||1));render();}};
$('zoomIn').onclick=()=>{scale=Math.min(3,(scale||parseInt($('zoomLevel').textContent)/100||1)*1.2);render();};$('zoomOut').onclick=()=>{scale=Math.max(.25,(scale||parseInt($('zoomLevel').textContent)/100||1)/1.2);render();};$('fit').onclick=()=>{scale=null;render();};
let resize;window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(()=>{if(scale===null)render();},220);});
document.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(e.key==='ArrowRight')$('next').click();if(e.key==='ArrowLeft')$('prev').click();});
