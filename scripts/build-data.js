// Turns raw OpenStreetMap extracts into one compact file: data/blr.json
const fs=require('fs'),path=require('path');const R=path.join(__dirname,'../data/raw/');
const load=g=>JSON.parse(fs.readFileSync(R+g+'.json')).elements;
const pos=e=>[+(e.lat??e.center?.lat)?.toFixed(5),+(e.lon??e.center?.lon)?.toFixed(5)];
function cat(t){
  if(t.railway==='station')return t.station==='subway'||/metro/i.test((t.network||'')+(t.operator||''))||t.subway==='yes'?'metro':'rail';
  if(t.amenity==='bus_station'||t.highway==='bus_stop'||t.public_transport==='station')return'bus';
  if(['restaurant','fast_food','food_court'].includes(t.amenity))return'food';
  if(t.amenity==='cafe')return'cafe'; if(['bar','pub'].includes(t.amenity))return'nightlife';
  if(['supermarket','convenience','greengrocer','general','bakery'].includes(t.shop)||t.amenity==='marketplace')return'grocery';
  if(['mall','department_store','clothes'].includes(t.shop))return t.shop==='clothes'?'clothes':'mall';
  if(['hospital','clinic'].includes(t.amenity))return t.amenity; if(t.amenity==='pharmacy')return'pharmacy';
  if(['school','kindergarten'].includes(t.amenity))return'school';
  if(['park','garden','playground'].includes(t.leisure))return'park';
  if(['fitness_centre','sports_centre'].includes(t.leisure))return'gym';
  if(['bank','atm'].includes(t.amenity))return'bank'; return null}
const cats={},seen={};
for(const g of['transit','food','shops','services'])for(const e of load(g)){
  const t=e.tags||{},c=cat(t);if(!c)continue;const[a,b]=pos(e);if(!a||!b)continue;
  const n=t['name:en']||t.name||'';if(c==='park'&&!n)continue; // unnamed parks are mostly private or traffic islands
  if((c==='metro'||c==='rail')&&!n)continue;
  const near=(c==='metro'||c==='rail'||c==='mall'||c==='hospital')?0.004:c==='bus'?0.0009:0.0003;
  const k=c+'|'+n.toLowerCase();const dup=n&&(seen[k]||=[]).some(p=>Math.abs(p[0]-a)<near&&Math.abs(p[1]-b)<near);if(dup)continue;if(n)seen[k].push([a,b]);
  (cats[c]||=[]).push([a,b,n,c==='food'||c==='cafe'?(t.cuisine||'').split(';').slice(0,2).join(', ').replace(/_/g,' '):'',(c==='food'&&['only','yes'].includes(t['diet:vegetarian']))?1:0]);
}
const areas=load('areas').map(e=>[...pos(e),e.tags['name:en']||e.tags.name,e.tags.place]).filter((x,i,a)=>a.findIndex(y=>y[2]===x[2])===i);
// Work sites to suggest in the search boxes. Apartments and hotels often share a developer's name, so keep only commercial land and office buildings.
const WORK=['commercial','industrial','office'],BRAND_ONLY=/^(prestige|bagmane|brigade|embassy|divyasree|infosys|wipro|rmz)$/i;
const offices=load('offices').filter(e=>{const t=e.tags,n=t['name:en']||t.name;
  return t.place?n==='Electronic City':e.type!=='node'&&!/u\/c|depot|substation|holiday inn/i.test(n)&&!BRAND_ONLY.test(n)&&(t.landuse?WORK.includes(t.landuse):WORK.includes(t.building))})
 .sort((a,b)=>!!b.tags.landuse-!!a.tags.landuse) // a whole campus before one building in it
 .map(e=>[...pos(e),e.tags['name:en']||e.tags.name,e.tags.place?'area':'office']).filter((x,i,a)=>a.findIndex(y=>y[2].toLowerCase()===x[2].toLowerCase())===i);
const asOf=JSON.parse(fs.readFileSync(R+'food.json')).osm3s.timestamp_osm_base.slice(0,10);
fs.writeFileSync(path.join(__dirname,'../data/blr.json'),JSON.stringify({asOf,cats,areas,offices}));
require('child_process').execFileSync(process.execPath,[path.join(__dirname,'build-page-data.js')],{stdio:'inherit'}); // then run build-roads.js
const km=(a,b,c,d)=>Math.hypot((c-a)*111.2,(d-b)*111.2*Math.cos(a*Math.PI/180));
console.log(Object.fromEntries(Object.entries(cats).map(([k,v])=>[k,v.length])),'areas',areas.length,'offices',offices.length);
for(const[n,a,b]of[['HSR',12.9116,77.6389],['Indiranagar',12.9784,77.6408],['Koramangala',12.9352,77.6245],['Whitefield',12.9698,77.75],['Electronic City',12.8452,77.6602],['Yelahanka',13.1007,77.5963],['Hebbal',13.0358,77.597],['Jayanagar',12.9299,77.5826]]){
 console.log(n,Object.entries(cats).map(([k,v])=>{const d=v.map(p=>km(a,b,p[0],p[1]));return k+':'+d.filter(x=>x<1).length+'/'+Math.min(...d).toFixed(1)}).join(' '))}
console.log(cats.metro.map(m=>m[2]).sort().join(', '));
