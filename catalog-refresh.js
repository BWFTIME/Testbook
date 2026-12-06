// Public catalog freshness only. No owner credentials, no full-page reload, no media interruption.
export function watchCatalog({fetchCatalog,canApply,apply,env=window,doc=document,storage=localStorage,request=fetch,now=Date.now}){
 let busy=false,pending=null,lastCheck=0,stopped=false;
 function flush(){if(!stopped&&pending&&canApply()){const value=pending;pending=null;apply(value)}}
 async function refresh(){if(stopped||busy||doc.hidden)return;busy=true;lastCheck=now();try{const value=await fetchCatalog();if(!stopped){pending=value;flush()}}catch{/* Keep the current library. A later focus/tick retries. */}finally{busy=false}}
 async function tick(){if(stopped||doc.hidden)return;try{let due=true;try{const previous=Number(storage.getItem('onyx_source_tick')||0);due=now()-previous>=300000;if(due)storage.setItem('onyx_source_tick',String(now()))}catch{/* Storage denied must not disable server-throttled checks. */}if(due)await request('/api/sync',{cache:'no-store',keepalive:true,signal:AbortSignal.timeout(45000)})}catch{/* Source outage must not hide the existing library. */}await refresh()}
 function resume(){flush();if(!doc.hidden&&now()-lastCheck>30000)void tick()}
 const first=env.setTimeout(()=>void refresh(),500),source=env.setTimeout(()=>void tick(),3500),timer=env.setInterval(()=>void tick(),300000);
 env.addEventListener('focus',resume);doc.addEventListener('visibilitychange',resume);doc.addEventListener('focusout',flushLater);function flushLater(){env.setTimeout(flush,0)}
 return{refresh,tick,flush,stop(){stopped=true;env.clearTimeout(first);env.clearTimeout(source);env.clearInterval(timer);env.removeEventListener('focus',resume);doc.removeEventListener('visibilitychange',resume);doc.removeEventListener('focusout',flushLater)}};
}
