const fs = require('fs');
const path = require('path');
let catalog;
const metadata=JSON.parse(fs.readFileSync(path.join(process.cwd(),'media-manifest.json'),'utf8'));
function allowedFiles() {
  if (catalog) return catalog;
  const text = fs.readFileSync(path.join(process.cwd(), 'courses.js'), 'utf8');
  const courses = JSON.parse(text.replace(/^window\.COURSES=/, '').replace(/;\s*$/, ''));
  catalog = new Map();
  for (const course of courses) for (const item of course.items) {
    for (const f of item.videos) catalog.set(f.i, 'videos');
    for (const f of item.pdfs) catalog.set(f.i, 'pdfs');
    for (const f of item.tests) catalog.set(f.i, 'tests');
  }
  return catalog;
}
module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.statusCode = 405; res.end('Method not allowed'); return; }
  const url = new URL(req.url, 'http://localhost');
  const id = url.searchParams.get('id');
  try {
  const dynamic=allowedFiles().has(id)?null:await require(process.cwd()+'/synced-resources').registered(id);
  const kind=allowedFiles().get(id)||dynamic?.kind;
  if (!kind) { res.statusCode = 404; res.end('Resource not in the recovered catalog.'); return; }
    const source = 'https://fs1radiant-hill-75433410-2d8c4561dcdb.herokuapp.com/dl/' + id;
    const mime = metadata[id]?.type || dynamic?.type || (kind==='pdfs'?'application/pdf':kind==='tests'?'text/html; charset=utf-8':id==='6b05a95b794678687ed52f58'?'video/x-matroska':'video/mp4');
    const fetchPart = async (start,end) => {
      let last;
      for(let attempt=0;attempt<2;attempt++){
        try {
          const r=await fetch(source,{headers:{Range:`bytes=${start}-${end}`},signal:AbortSignal.timeout(25000)});
          if(r.status!==206){await r.body?.cancel();throw Error('Original provider rejected byte range');}
          const match=(r.headers.get('content-range')||'').match(/^bytes (\d+)-(\d+)\/(\d+)$/);
          const bytes=Buffer.from(await r.arrayBuffer());
          if(!match||Number(match[1])!==start||bytes.length!==Number(match[2])-start+1||bytes.length>3145728)throw Error('Incomplete media range');
          return {bytes,total:Number(match[3]),start,end:Number(match[2])};
        }catch(e){last=e;if(attempt<1)await new Promise(resolve=>setTimeout(resolve,250*(attempt+1)));}
      }throw last;
    };
    if (url.searchParams.get('mode') === 'meta') {
      res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','public, s-maxage=86400, max-age=3600');const info=metadata[id]||await require(process.cwd()+'/synced-resources').info(id,dynamic);res.end(JSON.stringify(info));return;
    }
    if(url.searchParams.get('mode')==='quiz'){if(kind!=='tests'){res.statusCode=400;res.end('Not a quiz');return}const data=await require(process.cwd()+'/synced-resources').quiz(id,dynamic||metadata[id]);res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','public, s-maxage=86400, max-age=3600');res.end(JSON.stringify(data));return}
    if(url.searchParams.has('start') || url.searchParams.get('play')==='1'){
      const play=url.searchParams.get('play')==='1';
      let start=0,end=3145728;
      if(play){
        if(kind!=='videos'){res.statusCode=400;res.end('Not a video');return;}
        const range=req.headers.range;
        if(range){const match=range.match(/^bytes=(\d+)-(\d*)$/);if(!match){res.statusCode=416;res.end('Unsupported range');return;}start=Number(match[1]);const cap=3145728;end=match[2]?Math.min(Number(match[2])+1,start+cap):start+cap;}
      const length=metadata[id]?.length||dynamic?.length;if(length){if(start>=length){res.statusCode=416;res.setHeader('Content-Range','bytes */'+length);res.end('Range exceeds file');return}end=Math.min(end,length)}
      }else{start=Number(url.searchParams.get('start'));end=Number(url.searchParams.get('end'));}
      if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||end-start>3145728){res.statusCode=400;res.end('Invalid range');return;}
      let part;
      if(play&&end-start>524288){const spans=[];for(let at=start;at<end;at+=524288)spans.push([at,Math.min(at+524288,end)]);const pieces=new Array(spans.length);let next=0;async function worker(){while(next<spans.length){const i=next++,a=spans[i];pieces[i]=await fetchPart(a[0],a[1]-1)}}await Promise.all(Array.from({length:Math.min(3,spans.length)},worker));part={bytes:Buffer.concat(pieces.map(p=>p.bytes)),total:pieces[0].total,start,end:pieces.at(-1).end};}
      else part=await fetchPart(start,end-1);
      res.setHeader('Content-Type',play?mime:'application/octet-stream');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Content-Length',part.bytes.length);
      res.setHeader('Cache-Control',play?'no-store':'public, s-maxage=604800, max-age=86400, stale-while-revalidate=86400');
      if(play){res.statusCode=206;res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Range',`bytes ${part.start}-${part.end}/${part.total}`);}
      res.end(req.method==='HEAD'?undefined:part.bytes);return;
    }
    if(kind==='videos'){res.statusCode=400;res.end('Use the video player or download center.');return;}
    const response = await fetch(source, { signal: AbortSignal.timeout(25000) });
    if (!response.ok) throw new Error('Original resource unavailable');
    // Stay below Vercel's 4.5 MB function response limit. Large PDFs use the original viewer.
    const limit = 4 * 1024 * 1024;
    if (Number(response.headers.get('content-length')) > limit) {
      await response.body.cancel();
      res.statusCode = 413;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end('<!doctype html><meta name="viewport" content="width=device-width"><body style="font:14px/1.8 system-ui;padding:30px;color:#aec2df;text-align:center;background:#0c131e"><h2>This file needs its original viewer.</h2><p>This PDF is larger than the built-in viewer limit.</p><a style="color:#7962cb" target="_blank" rel="noopener noreferrer" href="https://publicbotshub.blogspot.com/p/file-stream-bot.html?watch='+id+'">Open original PDF viewer ↗</a></body>'); return;
    }
    const reader = response.body.getReader(); let length = 0; const chunks = [];
    while (true) { const { done, value } = await reader.read(); if (done) break; length += value.length; if (length > limit) { await reader.cancel(); throw new Error('Resource exceeds viewer limit'); } chunks.push(Buffer.from(value)); }
    let data = Buffer.concat(chunks);
    if (kind === 'tests' && url.searchParams.get('download')!=='1') {
      let html = data.toString('utf8');
      // Some original practice files wrap their full HTML in a base64 iframe.
      // Validate the original checksum, then render that same document directly
      // inside our isolated sandbox. Keep original gates, questions and attribution.
      const payload = html.match(/\bvar\s+_P\s*=\s*["']([A-Za-z0-9+/=]+)["']/);
      if (payload) {
        const inner = Buffer.from(payload[1], 'base64').toString('utf8');
        const checksum = html.match(/\bvar\s+_H\s*=\s*["']([-a-z0-9]+)["']/i);
        let hash = 0; for (let i=0; i<inner.length; i++) hash=((hash<<5)-hash+inner.charCodeAt(i))|0;
        if (!checksum || hash.toString(36)!==checksum[1]) throw new Error('Original practice integrity check failed');
        if (Buffer.byteLength(inner)>4*1024*1024) throw new Error('Practice exceeds viewer limit');
        html = inner;
        const fixImages = `<script>(function(){function repair(){var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),nodes=[],n;while(n=w.nextNode()){if(n.parentNode&&n.parentNode.nodeName!=='SCRIPT'&&n.parentNode.nodeName!=='STYLE'&&/<img\\b[^>]*>/i.test(n.nodeValue))nodes.push(n);}nodes.forEach(function(node){var text=node.nodeValue,re=/<img\\b[^>]*>/gi,m,last=0,frag=document.createDocumentFragment();while(m=re.exec(text)){frag.appendChild(document.createTextNode(text.slice(last,m.index)));var t=document.createElement('template');t.innerHTML=m[0];var img=t.content.querySelector('img');if(img){Array.from(img.attributes).forEach(function(a){if(/^on/i.test(a.name))img.removeAttribute(a.name)});frag.appendChild(img);}last=m.index+m[0].length;}frag.appendChild(document.createTextNode(text.slice(last)));node.replaceWith(frag);});}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',repair);else repair();if(window.MutationObserver){var queued=false;new MutationObserver(function(){if(!queued){queued=true;setTimeout(function(){queued=false;repair()},50)}}).observe(document.body||document.documentElement,{childList:true,subtree:true});}})();<\/script>`;
        html = /<\/body>/i.test(html)?html.replace(/<\/body>/i, fixImages+'</body>'):html+fixImages;
      }
      const theme = `<style id="ascend-night-theme">:root,:root[data-t=light],:root[data-t=dark]{color-scheme:dark;--bg:#0c121c!important;--paper:#0c121c!important;--paper-2:#172334!important;--card:#151e2c!important;--ink:#d8e5f5!important;--ink-2:#a3b4ce!important;--ink-3:#6f86a7!important;--tx:#d8e5f5!important;--mut:#879cba!important;--line:#30435e!important;--line-2:#3c516f!important;--acc:#e7a26e!important;--accent:#e7a26e!important;--accent-2:#c88e63!important;--accent-soft:#423022!important;--pri:#e7a26e!important;--pri2:#423022!important;--ok:#80bf9f!important;--ok-bg:#203c30!important;--okbg:#203c30!important;--green:#80bf9f!important;--green-soft:#203c30!important;--bad:#df9a91!important;--bad-bg:#422c2c!important;--badbg:#422c2c!important;--red:#df9a91!important;--red-soft:#422c2c!important;--yellow-soft:#443822!important;--na:#41536e!important}body{background:var(--bg)!important;color:var(--ink)!important}header,aside,main,.quiz-nav,.quiz-header{background:var(--card)!important;color:var(--ink)!important;border-color:var(--line)!important}.expl{background:#1e2e45!important;color:#b5c9e6!important}.qtext,.otext,.q-text{color:#d8e5f5!important}.qtext p,.qtext span,.otext p,.otext span{color:inherit!important;background-color:transparent!important}.act.primary{color:#241d16!important}.pb{color:#e8f0fb!important}.opt{color:var(--ink)!important}button:focus-visible{outline:2px solid #e7a26e;outline-offset:2px}a{color:#b6ccf1}</style>`;
      data = Buffer.from(/<\/head>/i.test(html)?html.replace(/<\/head>/i, theme+'</head>'):theme+html);
    }
    res.setHeader('Content-Type', kind === 'tests' ? 'text/html; charset=utf-8' : 'application/pdf');
    res.setHeader('Content-Disposition', url.searchParams.get('download')==='1'?`attachment; filename="Ascend-${id}.${kind==='pdfs'?'pdf':'html'}"`:'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, max-age=60');
    if (kind === 'tests') res.setHeader('Content-Security-Policy', "sandbox allow-scripts allow-downloads allow-modals");
    res.statusCode = 200;
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch (error) {
    if(url.searchParams.get('mode')==='quiz'){res.statusCode=502;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify({error:'This new quiz could not be prepared. Retry shortly or open the original quiz file.'}));return}
    res.statusCode = 502;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!doctype html><body style="font:14px/1.8 system-ui;padding:30px;text-align:center;color:#aec2df"><h2>The original provider is unavailable.</h2><p>Please close this viewer and use Open original source, or try again later.</p></body>');
  }
};
