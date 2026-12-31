// Zero-dependency local server: static files plus small cached proxies for geocoding and routing.
const http=require('http'),fs=require('fs'),path=require('path');
const PORT=process.env.PORT||5178,PUB=path.join(__dirname,'public'),UA='flat-scout-prototype/0.1';
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.css':'text/css'};
const cache=new Map();let last=0;
async function get(url){if(cache.has(url))return cache.get(url);
 const slot=Math.max(Date.now(),last+1100);last=slot;await new Promise(r=>setTimeout(r,slot-Date.now())); // public servers ask for at most 1 request a second
 const r=await fetch(url,{headers:{'User-Agent':UA},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('upstream '+r.status);
 const j=await r.json();if(cache.size>500)cache.clear();cache.set(url,j);return j}
// Ola Maps is optional. The key stays on this server: it is read from .env, never sent to the page or logged.
// Ola results are not cached or saved, because its terms do not say that is allowed.
const OLA=process.env.OLA_BASE||'https://api.olamaps.io';
const olaKey=()=>{if(process.env.OLA_MAPS_API_KEY!==undefined)return process.env.OLA_MAPS_API_KEY.trim();try{return(fs.readFileSync(path.join(__dirname,'.env'),'utf8').match(/^\s*OLA_MAPS_API_KEY\s*=\s*["']?([^"'\s#]*)/m)||[])[1]||''}catch{return''}};
async function ola(p,q){const r=await fetch(OLA+p+'?'+new URLSearchParams({...q,api_key:olaKey()}),{headers:{'X-Request-Id':require('crypto').randomUUID()},signal:AbortSignal.timeout(12000)});
 if(!r.ok){const e=Error('ola');e.ola=r.status===401||r.status===403?'Ola rejected the API key.':r.status===429?'The Ola usage limit was reached.':'Ola Maps returned an error ('+r.status+').';throw e}return r.json()}
// No metro here: Ola lists stations that are not open yet, such as HSR Layout on the Blue Line.
const OLA_TYPES={bus:'bus_station',food:'restaurant',cafe:'cafe',grocery:'supermarket',shopping:'shopping_mall',nightlife:'bar',gym:'gym',park:'park',health:'hospital',school:'school'};
const OLA_POPULAR=['food','cafe','nightlife','shopping','gym','health','school']; // nearest-first is full of mislabelled entries for these
const num=v=>{const n=typeof v==='object'&&v?v.value:v;return n==null||n===''||!Number.isFinite(+n)?null:+n};
const inBlr=(a,b)=>a>12.7&&a<13.3&&b>77.3&&b<77.95;
http.createServer(async(q,s)=>{const u=new URL(q.url,'http://x');const send=(c,o)=>{s.writeHead(c,{'Content-Type':'application/json'});s.end(JSON.stringify(o))};
 try{
  if(u.pathname==='/api/geocode'){const t=(u.searchParams.get('q')||'').trim().slice(0,150);if(t.length<3)return send(400,{error:'Type at least 3 characters'});
   const j=await get('https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=in&bounded=1&viewbox=77.40,13.20,77.85,12.78&q='+encodeURIComponent(t));
   return send(200,j.map(x=>({lat:+x.lat,lon:+x.lon,name:x.name||x.display_name.split(',')[0],detail:x.display_name.split(',').slice(1,4).join(',').trim()})))}
  if(u.pathname==='/api/roads'){const pts=(u.searchParams.get('pts')||'').split(';').map(p=>p.split(',').map(Number)),n=+u.searchParams.get('from');
   if(pts.length<2||pts.length>12||!(n>0&&n<pts.length)||!pts.every(p=>p.length===2&&inBlr(p[0],p[1])))return send(400,{error:'Bad points'});
   const ix=[...pts.keys()];const j=await get(`https://router.project-osrm.org/table/v1/driving/${pts.map(p=>p[1]+','+p[0]).join(';')}?sources=${ix.slice(0,n).join(';')}&destinations=${ix.slice(n).join(';')}&annotations=distance`);
   return send(200,j.distances.map(r=>r.map(d=>d==null?null:d/1000)))}
  if(u.pathname==='/api/ola/status')return send(200,{on:!!olaKey()});
  if(u.pathname.startsWith('/api/ola/')&&!olaKey())return send(404,{error:'No Ola key is set.'});
  if(u.pathname==='/api/ola/trips'){const pts=(u.searchParams.get('pts')||'').split(';').map(p=>p.split(',').map(Number)),n=+u.searchParams.get('from');
   if(pts.length<2||pts.length>12||!(n>0&&n<pts.length)||!pts.every(p=>p.length===2&&inBlr(p[0],p[1])))return send(400,{error:'Bad points'});
   const s=l=>l.map(p=>p.join(',')).join('|'),j=await ola('/routing/v1/distanceMatrix',{origins:s(pts.slice(0,n)),destinations:s(pts.slice(n))});
   if(!Array.isArray(j.rows)||j.rows.length!==n)return send(502,{error:'Ola Maps sent an answer this app does not recognise.'});
   return send(200,j.rows.map(r=>pts.slice(n).map((_,i)=>{const e=r.elements?.[i],d=num(e?.duration);return d>0&&(!e.status||/^ok$/i.test(e.status))?Math.round(d/60):null})))}
  if(u.pathname==='/api/ola/nearby'){const a=+u.searchParams.get('lat'),b=+u.searchParams.get('lon'),c=u.searchParams.get('cat'),t=Object.hasOwn(OLA_TYPES,c||'')&&OLA_TYPES[c];
   if(!t||!inBlr(a,b))return send(400,{error:'Bad request'});
   const j=await ola('/places/v1/nearbysearch',{layers:'venue',types:t,location:a+','+b,radius:1500,limit:12,rankBy:OLA_POPULAR.includes(c)?'popular':'distance'}),l=j.predictions||j.results;
   if(!Array.isArray(l))return send(502,{error:'Ola Maps sent an answer this app does not recognise.'});
   return send(200,l.map(x=>({name:x.structured_formatting?.main_text||x.name||x.description||'',m:num(x.distance_meters)})).filter((x,i,a)=>x.name&&a.findIndex(y=>y.name.toLowerCase()===x.name.toLowerCase())===i).slice(0,5))}
  const f=path.join(PUB,u.pathname==='/'?'index.html':path.normalize(decodeURIComponent(u.pathname)));
  if(!f.startsWith(PUB+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return send(404,{error:'Not found'});
  s.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s)
 }catch(e){send(502,{error:e.ola||'The map service did not answer. Try again in a moment.'})}
}).listen(PORT,'127.0.0.1',()=>console.log('Flat scout on http://localhost:'+PORT));
