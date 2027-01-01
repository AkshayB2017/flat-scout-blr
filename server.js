// Zero-dependency server: static files plus small cached proxies for geocoding and routing.
// Runs on this computer only, unless HOST is set (hosting sets it to 0.0.0.0).
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib');
const PORT=process.env.PORT||5178,HOST=process.env.HOST||'127.0.0.1',PUB=path.join(__dirname,'public'),UA='flat-scout-prototype/0.1';
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.css':'text/css'};
const HEAD={'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'DENY',
 'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com; style-src 'self' 'unsafe-inline' https://unpkg.com https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https://unpkg.com https://tile.openstreetmap.org; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
// Limits. Per visitor: API calls a minute. Per day, everyone together: Ola travel-time pairs and place searches,
// set so a full month stays under Ola's 100,000 free calls for each. Counters restart when the server restarts.
const PER_MIN=+process.env.RATE_PER_MIN||60,OLA_DAY=+process.env.OLA_PER_DAY||3000;
const fail=(code,msg)=>Object.assign(Error(msg),{code,shown:msg});
let hits=new Map(),minute=0,day='',used={};
function visitor(q){const m=Math.floor(Date.now()/60000);if(m!==minute){minute=m;hits=new Map()}
 const ip=(process.env.TRUST_PROXY&&String(q.headers['x-forwarded-for']||'').split(',')[0].trim())||q.socket.remoteAddress,n=(hits.get(ip)||0)+1;hits.set(ip,n);
 if(n>PER_MIN)throw fail(429,'Too many requests. Wait a minute and try again.')}
function spend(kind,n){const d=new Date().toISOString().slice(0,10);if(d!==day){day=d;used={}}
 if((used[kind]||0)+n>OLA_DAY)throw fail(429,"Today's Ola Maps limit is used up. The app's own estimates still work.");used[kind]=(used[kind]||0)+n}
const files=new Map(); // static files, compressed once
function file(f){const t=fs.statSync(f).mtimeMs,c=files.get(f);if(c&&c.t===t)return c;const raw=fs.readFileSync(f),x={t,raw,gz:zlib.gzipSync(raw)};files.set(f,x);return x}
const cache=new Map();let last=0;
async function get(url){if(cache.has(url))return cache.get(url);
 const slot=Math.max(Date.now(),last+1100);if(slot-Date.now()>8000)throw fail(503,'The map service is busy. Try again in a moment.');last=slot;await new Promise(r=>setTimeout(r,slot-Date.now())); // public servers ask for at most 1 request a second
 const r=await fetch(url,{headers:{'User-Agent':UA},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('upstream '+r.status);
 const j=await r.json();if(cache.size>500)cache.clear();cache.set(url,j);return j}
// Ola Maps is optional. The key stays on this server: it is read from .env, never sent to the page or logged.
// Ola results are not cached or saved, because its terms do not say that is allowed.
const NOMINATIM=process.env.NOMINATIM_BASE||'https://nominatim.openstreetmap.org';
const OLA=process.env.OLA_BASE||'https://api.olamaps.io';
const olaKey=()=>{if(process.env.OLA_MAPS_API_KEY!==undefined)return process.env.OLA_MAPS_API_KEY.trim();try{return(fs.readFileSync(path.join(__dirname,'.env'),'utf8').match(/^\s*OLA_MAPS_API_KEY\s*=\s*["']?([^"'\s#]*)/m)||[])[1]||''}catch{return''}};
async function ola(p,q){const r=await fetch(OLA+p+'?'+new URLSearchParams({...q,api_key:olaKey()}),{headers:{'X-Request-Id':require('crypto').randomUUID()},signal:AbortSignal.timeout(12000)});
 if(!r.ok){const e=Error('ola');e.ola=r.status===401||r.status===403?'Ola rejected the API key.':r.status===429?'The Ola usage limit was reached.':'Ola Maps returned an error ('+r.status+').';throw e}return r.json()}
// No metro here: Ola lists stations that are not open yet, such as HSR Layout on the Blue Line.
const OLA_TYPES={bus:'bus_station',food:'restaurant',cafe:'cafe',grocery:'supermarket',shopping:'shopping_mall',nightlife:'bar',gym:'gym',park:'park',health:'hospital',school:'school'};
const AREA=['bus','food','cafe','grocery','nightlife','health','school']; // used to fill in thinly mapped areas; same list as public/scoring.js
const OLA_POPULAR=['food','cafe','nightlife','shopping','gym','health','school']; // nearest-first is full of mislabelled entries for these
const num=v=>{const n=typeof v==='object'&&v?v.value:v;return n==null||n===''||!Number.isFinite(+n)?null:+n};
const inBlr=(a,b)=>a>12.7&&a<13.3&&b>77.3&&b<77.95;
http.createServer(async(q,s)=>{const send=(c,o)=>{s.writeHead(c,{...HEAD,'Content-Type':'application/json','Cache-Control':'no-store'});s.end(JSON.stringify(o))};
 try{
  let u,p;try{u=new URL('http://x'+q.url);p=decodeURIComponent(u.pathname)}catch{return send(400,{error:'Bad address'})}
  if(q.method!=='GET'&&q.method!=='HEAD')return send(405,{error:'Not allowed'});
  if(p==='/healthz')return send(200,{ok:true});
  if(p.startsWith('/api/'))visitor(q);
  if(u.pathname==='/api/geocode'){const t=(u.searchParams.get('q')||'').trim().slice(0,150);if(t.length<3)return send(400,{error:'Type at least 3 characters'});
   let r=[],err;
   try{const j=await get(NOMINATIM+'/search?format=json&limit=5&countrycodes=in&bounded=1&viewbox=77.40,13.20,77.85,12.78&q='+encodeURIComponent(t));
    r=j.map(x=>({lat:+x.lat,lon:+x.lon,name:x.name||x.display_name.split(',')[0],detail:x.display_name.split(',').slice(1,4).join(',').trim(),from:'OpenStreetMap'}))}catch(e){err=e}
   // Ola is the backup, for when the free OpenStreetMap search fails or finds nothing.
   if(!r.length&&olaKey())try{spend('search',1);const l=(await ola('/places/v1/autocomplete',{input:t,location:'12.9716,77.5946',radius:30000,strictbounds:true})).predictions;
    if(Array.isArray(l)){err=null;r=l.map(x=>({lat:num(x.geometry?.location?.lat),lon:num(x.geometry?.location?.lng),name:x.structured_formatting?.main_text||x.description||'',detail:String(x.structured_formatting?.secondary_text||'').split(',').slice(0,3).join(',').trim(),from:'Ola Maps'})).filter(x=>x.name&&x.lat!==null&&x.lon!==null&&inBlr(x.lat,x.lon)).slice(0,5)}}catch(e){err=err||e}
   if(err)throw err;return send(200,r)}
  if(u.pathname==='/api/roads'){const pts=(u.searchParams.get('pts')||'').split(';').map(p=>p.split(',').map(Number)),n=+u.searchParams.get('from');
   if(pts.length<2||pts.length>12||!(n>0&&n<pts.length)||!pts.every(p=>p.length===2&&inBlr(p[0],p[1])))return send(400,{error:'Bad points'});
   const ix=[...pts.keys()];const j=await get(`https://router.project-osrm.org/table/v1/driving/${pts.map(p=>p[1]+','+p[0]).join(';')}?sources=${ix.slice(0,n).join(';')}&destinations=${ix.slice(n).join(';')}&annotations=distance`);
   return send(200,j.distances.map(r=>r.map(d=>d==null?null:d/1000)))}
  if(u.pathname==='/api/ola/status')return send(200,{on:!!olaKey()});
  if(u.pathname.startsWith('/api/ola/')&&!olaKey())return send(404,{error:'No Ola key is set.'});
  if(u.pathname==='/api/ola/trips'){const pts=(u.searchParams.get('pts')||'').split(';').map(p=>p.split(',').map(Number)),n=+u.searchParams.get('from');
   if(pts.length<2||pts.length>12||!(n>0&&n<pts.length)||!pts.every(p=>p.length===2&&inBlr(p[0],p[1])))return send(400,{error:'Bad points'});
   spend('trips',n*(pts.length-n));const s=l=>l.map(p=>p.join(',')).join('|'),j=await ola('/routing/v1/distanceMatrix',{origins:s(pts.slice(0,n)),destinations:s(pts.slice(n))});
   if(!Array.isArray(j.rows)||j.rows.length!==n)return send(502,{error:'Ola Maps sent an answer this app does not recognise.'});
   return send(200,j.rows.map(r=>pts.slice(n).map((_,i)=>{const e=r.elements?.[i],d=num(e?.duration);return d>0&&(!e.status||/^ok$/i.test(e.status))?Math.round(d/60):null})))}
  if(u.pathname==='/api/ola/area'){const a=+u.searchParams.get('lat'),b=+u.searchParams.get('lon'),cs=[...new Set((u.searchParams.get('cats')||'').split(','))];
   if(!inBlr(a,b)||cs.length>7||!cs.every(c=>AREA.includes(c)))return send(400,{error:'Bad request'});
   spend('places',cs.length);const out={};let err;
   await Promise.all(cs.map(async c=>{try{const l=(await ola('/places/v1/nearbysearch',{layers:'venue',types:OLA_TYPES[c],location:a+','+b,radius:c==='nightlife'?2500:1500,limit:50,rankBy:'distance'})).predictions;
    if(!Array.isArray(l))throw Error('odd');const seen=new Set();
    out[c]=l.map(x=>({name:x.structured_formatting?.main_text||x.description||'',m:num(x.distance_meters)})).filter(x=>{const k=x.name.toLowerCase();return x.name&&x.m!==null&&!seen.has(k)&&seen.add(k)})}catch(e){err=e}}));
   if(err&&!Object.keys(out).length)throw err;return send(200,out)}
  if(u.pathname==='/api/ola/nearby'){const a=+u.searchParams.get('lat'),b=+u.searchParams.get('lon'),c=u.searchParams.get('cat'),t=Object.hasOwn(OLA_TYPES,c||'')&&OLA_TYPES[c];
   if(!t||!inBlr(a,b))return send(400,{error:'Bad request'});
   spend('places',1);const j=await ola('/places/v1/nearbysearch',{layers:'venue',types:t,location:a+','+b,radius:1500,limit:12,rankBy:OLA_POPULAR.includes(c)?'popular':'distance'}),l=j.predictions||j.results;
   if(!Array.isArray(l))return send(502,{error:'Ola Maps sent an answer this app does not recognise.'});
   return send(200,l.map(x=>({name:x.structured_formatting?.main_text||x.name||x.description||'',m:num(x.distance_meters)})).filter((x,i,a)=>x.name&&a.findIndex(y=>y.name.toLowerCase()===x.name.toLowerCase())===i).slice(0,5))}
  const f=path.join(PUB,p==='/'?'index.html':path.normalize(p));
  if(p.includes('\0')||!f.startsWith(PUB+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return send(404,{error:'Not found'});
  const x=file(f),gz=/\bgzip\b/.test(q.headers['accept-encoding']||'');s.writeHead(200,{...HEAD,'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache',Vary:'Accept-Encoding',...(gz?{'Content-Encoding':'gzip'}:{})});s.end(q.method==='HEAD'?undefined:gz?x.gz:x.raw)
 }catch(e){if(s.headersSent)return s.destroy();send(e.code>=400?e.code:502,{error:e.shown||e.ola||'The map service did not answer. Try again in a moment.'})}
}).listen(PORT,HOST,()=>console.log('Flat scout on http://localhost:'+PORT));
