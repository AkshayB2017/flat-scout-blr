// Runs the real server against a stand-in for Ola. This checks our handling, not Ola's live answers.
const test=require('node:test'),assert=require('node:assert'),http=require('http'),{spawn}=require('child_process'),path=require('path');
const KEY='test-key-123';let mode='ok',seen=[],fake,kids=[];
const start=(port,env)=>new Promise((ok,no)=>{const k=spawn(process.execPath,[path.join(__dirname,'../server.js')],{env:{...process.env,PORT:port,...env}});kids.push(k);k.stdout.once('data',ok);k.once('exit',no)});
const get=async(port,p)=>{const r=await fetch('http://127.0.0.1:'+port+p),t=await r.text();return{s:r.status,t,j:JSON.parse(t)}};
const T='/api/ola/trips?from=2&pts=12.91,77.63;12.97,77.64;12.93,77.67;12.92,77.58';
test.before(async()=>{fake=http.createServer((q,s)=>{const u=new URL(q.url,'http://x');seen.push(u);
  if(mode==='401'){s.writeHead(401);return s.end('{}')}if(mode==='429'){s.writeHead(429);return s.end('{}')}if(mode==='odd')return s.end('{"hello":1}');
  if(u.pathname==='/routing/v1/distanceMatrix')return s.end(JSON.stringify({status:'SUCCESS',rows:[{elements:[{status:'OK',duration:1500,distance:6000},{status:'NOT_FOUND',duration:0}]},{elements:[{status:'OK',duration:{value:2760}},{status:'OK',duration:600}]}]}));
  s.end(JSON.stringify({predictions:[{structured_formatting:{main_text:'Cafe A'},distance_meters:240},{structured_formatting:{main_text:'cafe a'},distance_meters:250},{description:'Cafe B'}]}))}).listen(0,'127.0.0.1');
 await new Promise(r=>fake.once('listening',r));const base='http://127.0.0.1:'+fake.address().port;
 await Promise.all([start(5191,{OLA_BASE:base,OLA_MAPS_API_KEY:KEY}),start(5192,{OLA_BASE:base,OLA_MAPS_API_KEY:''})])});
test.after(()=>{kids.forEach(k=>k.kill());fake.close()});
test('travel times become minutes, and a missing route is blank',async()=>{mode='ok';const r=await get(5191,T);assert.deepEqual(r.j,[[25,null],[46,10]]);const u=seen.at(-1);assert.equal(u.searchParams.get('origins'),'12.91,77.63|12.97,77.64');assert.equal(u.searchParams.get('api_key'),KEY)});
test('nearby places keep name and distance',async()=>{mode='ok';const r=await get(5191,'/api/ola/nearby?cat=cafe&lat=12.93&lon=77.62');assert.deepEqual(r.j,[{name:'Cafe A',m:240},{name:'Cafe B',m:null}]);assert.equal(seen.at(-1).searchParams.get('rankBy'),'popular');await get(5191,'/api/ola/nearby?cat=bus&lat=12.93&lon=77.62');const u=seen.at(-1).searchParams;assert.equal(u.get('types'),'bus_station');assert.equal(u.get('rankBy'),'distance');assert.equal((await get(5191,'/api/ola/nearby?cat=metro&lat=12.93&lon=77.62')).s,400)});
test('results are fetched fresh, not cached',async()=>{mode='ok';const n=seen.length;await get(5191,T);await get(5191,T);assert.equal(seen.length,n+2)});
test('bad key, limit and odd answers give clear errors without leaking the key',async()=>{for(const[m,re]of[['401',/rejected/],['429',/limit/],['odd',/recognise/]]){mode=m;const r=await get(5191,T);assert.equal(r.s,502);assert.match(r.j.error,re);assert.ok(!r.t.includes(KEY))}});
test('unknown categories and points outside Bengaluru never reach Ola',async()=>{const n=seen.length;assert.equal((await get(5191,'/api/ola/nearby?cat=constructor&lat=12.93&lon=77.62')).s,400);assert.equal((await get(5191,'/api/ola/nearby?cat=cafe&lat=28.6&lon=77.2')).s,400);assert.equal(seen.length,n)});
test('without a key Ola is off and never called',async()=>{const n=seen.length;assert.equal((await get(5192,'/api/ola/status')).j.on,false);assert.equal((await get(5192,T)).s,404);assert.equal(seen.length,n)});
