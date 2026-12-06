'use strict';
const crypto=require('crypto');
const PREFIX='ascend:friend:v1:';
function key(){const k=Buffer.from(process.env.ONYX_ENCRYPTION_KEY||'','base64');if(k.length!==32)throw Error('Secure storage is not configured');return k}
function ready(){return !!((process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL)&&(process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN)&&process.env.ONYX_ENCRYPTION_KEY&&process.env.ONYX_SETUP_HASH)}
async function redis(...cmd){const url=process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL,token=process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN;if(!url||!token)throw Error('Connect the private Redis database in Vercel to activate the admin panel.');const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(cmd),signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error('Secure storage is temporarily unavailable');const d=await r.json();if(d.error)throw Error('Secure storage request failed');return d.result}
function seal(data){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(),iv),b=Buffer.concat([c.update(JSON.stringify(data),'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),b]).toString('base64')}
function unseal(raw){if(!raw)return null;const b=Buffer.from(raw,'base64');const c=crypto.createDecipheriv('aes-256-gcm',key(),b.subarray(0,12));c.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([c.update(b.subarray(28)),c.final()]).toString('utf8'))}
const hash=s=>crypto.createHash('sha256').update(String(s)).digest('hex');
const equal=(a,b)=>{a=Buffer.from(String(a));b=Buffer.from(String(b));return a.length===b.length&&crypto.timingSafeEqual(a,b)};
const random=()=>crypto.randomBytes(32).toString('base64url');
async function get(k){return unseal(await redis('GET',PREFIX+k))}
async function put(k,data,ttl){return redis('SET',PREFIX+k,seal(data),...(ttl?['EX',ttl]:[]))}
async function take(k){return unseal(await redis('GETDEL',PREFIX+k))}
async function cas(k,old,data){return Number(await redis('EVAL',"if redis.call('GET',KEYS[1]) == ARGV[1] then redis.call('SET',KEYS[1],ARGV[2]); return 1 else return 0 end",1,PREFIX+k,old,seal(data)))===1}
async function rate(ip,scope,max=12){const n=await redis('EVAL',"local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],900) end; return n",1,PREFIX+'limit:'+scope+':'+hash(ip));return Number(n)<=max}
async function audit(event){try{await redis('LPUSH',PREFIX+'audit',seal({event,time:new Date().toISOString()}));await redis('LTRIM',PREFIX+'audit',0,99)}catch{}}
async function history(){return(await redis('LRANGE',PREFIX+'history',0,4)||[]).map(unseal)}
async function publish(data,revision){const old=await redis('GET',PREFIX+'site');const previous=unseal(old);if((previous?.revision||0)!==revision)return false;data.revision=revision+1;data.updatedAt=new Date().toISOString();return Number(await redis('EVAL',"local old=redis.call('GET',KEYS[1]); if (old or '')~=ARGV[1] then return 0 end; if old then redis.call('LPUSH',KEYS[2],old); redis.call('LTRIM',KEYS[2],0,4) end; redis.call('SET',KEYS[1],ARGV[2]); return 1",2,PREFIX+'site',PREFIX+'history',old||'',seal(data)))===1}
module.exports={PREFIX,ready,redis,seal,unseal,hash,equal,random,get,put,take,cas,rate,audit,history,publish};
