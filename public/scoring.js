// Pure scoring logic, shared by the page and the tests.
(function(root){
const CATS={ // target = how many within walking range counts as "plenty"; 0 = only the nearest one matters
 metro:{label:'Metro',from:['metro'],target:0,stretch:2},
 bus:{label:'Bus stops',from:['bus'],target:3},
 food:{label:'Eating out',from:['food'],target:25},
 cafe:{label:'Cafes',from:['cafe'],target:8},
 grocery:{label:'Groceries',from:['grocery'],target:6},
 shopping:{label:'Shopping',from:['mall','clothes'],target:10,stretch:2},
 nightlife:{label:'Bars and pubs',from:['nightlife'],target:6,stretch:2},
 gym:{label:'Gyms and sport',from:['gym'],target:4},
 park:{label:'Parks',from:['park'],target:3},
 health:{label:'Hospitals and pharmacies',from:['hospital','clinic','pharmacy'],target:8},
 school:{label:'Schools',from:['school'],target:6}};
// Assumptions, not measurements. Peak minutes per road km, plus fixed minutes to park or get a ride.
const MODES={car:{label:'Car or cab',perKm:3.4,fixed:5},bike:{label:'Two-wheeler',perKm:2.6,fixed:3},metro:{label:'Metro first',perKm:3.4,fixed:5}};
const WALK_KMH=4.8,DETOUR=1.3;
const km=(a,b,c,d)=>Math.hypot((c-a)*111.2,(d-b)*111.2*Math.cos(a*Math.PI/180));
const walkMin=k=>k*DETOUR/WALK_KMH*60;
const clamp=x=>Math.max(0,Math.min(1,x));
function near(data,from,p,vegOnly){const out=[];for(const c of from)for(const q of data.cats[c]||[]){if(vegOnly&&!q[4])continue;const d=km(p.lat,p.lon,q[0],q[1]);if(d<12)out.push({lat:q[0],lon:q[1],name:q[2],note:q[3],cat:c,km:d,min:walkMin(d)})}return out.sort((a,b)=>a.km-b.km)}
const named=list=>list.filter(x=>x.name).slice(0,3);
// The nearest named places for one need. Used to fill the list once names have loaded.
const topPlaces=(data,key,flat)=>named(near(data,CATS[key].from,flat));
function scoreCat(key,list,walk){const c=CATS[key],lim=walk*(c.stretch||1),within=list.filter(x=>x.min<=lim).length,n=list[0];
 const prox=n?clamp(1-(n.min-5)/(lim*1.5-5)):0;
 const score=c.target?0.5*prox+0.5*clamp(within/c.target):prox;
 return{score:Math.round(score*100),within,limit:lim,nearest:n||null,top:named(list)}}
const tripMin=(roadKm,mode)=>Math.round(roadKm*MODES[mode].perKm+MODES[mode].fixed);
const tripScore=(min,max)=>Math.round(clamp(1-(min-max*.7)/(max*.9))*100);
function metroLink(data,a,b){const s=near(data,['metro'],a)[0],e=near(data,['metro'],b)[0];if(!s||!e||s.name===e.name)return null;return s.km<=2&&e.km<=2?{board:s,alight:e}:null}
// Below THIN mapped places within 1 km, these categories use Ola's list instead when it is available.
// Metro, shopping, gyms and parks always stay on OpenStreetMap: Ola's lists for them include unopened stations and mislabelled entries.
const THIN=150,OLA_CATS=['bus','food','cafe','grocery','nightlife','health','school'];
function mapped(data,p){let n=0;for(const l of Object.values(data.cats))for(const q of l)if(km(p.lat,p.lon,q[0],q[1])<1)n++;return n}
/* extra: {cat:[{name,m}]} from Ola, used only where the area is thinly mapped. */
/* prefs: {walk, weights:{cat:0..3}, places:[{label,lat,lon,max,kind,weight}], mode}. roads: km per place, same order. */
function scoreFlat(data,flat,prefs,roads,extra){
 const parts=[],fails=[],count=mapped(data,flat),thin=count<THIN;
 for(const[k,w]of Object.entries(prefs.weights)){if(!w)continue;const ola=thin&&OLA_CATS.includes(k)&&extra?.[k]?.length?extra[k].filter(x=>x.m!=null).map(x=>({name:x.name,km:x.m/1000,min:walkMin(x.m/1000)})).sort((a,b)=>a.km-b.km):null;
  const r=scoreCat(k,ola?.length?ola:near(data,CATS[k].from,flat),prefs.walk);
  parts.push({key:k,label:CATS[k].label,weight:w===3?4:w,must:w===3,ola:!!ola?.length,...r});
  if(w===3&&!r.within)fails.push(`No ${CATS[k].label.toLowerCase()} mapped within a ${Math.round(r.limit)} min walk`)}
 const trips=prefs.places.map((p,i)=>{const straight=km(flat.lat,flat.lon,p.lat,p.lon),est=roads?.[i]==null,road=est?straight*1.45:roads[i];
  const min=tripMin(road,prefs.mode),t={...p,i,road,min,estimated:est,score:tripScore(min,p.max),metro:metroLink(data,flat,p)};
  t.border=p.kind==='work'&&min>p.max&&min<=p.max*1.15; // the estimate is too rough to reject a flat over a few minutes
  if(p.kind==='work'&&min>p.max*1.15)fails.push(`${p.label}: about ${min} min at peak, over your ${p.max} min limit`);return t});
 let sum=0,tot=0;for(const p of parts){sum+=p.score*p.weight;tot+=p.weight}
 for(const t of trips){const w=t.kind==='work'?5:2;sum+=t.score*w;tot+=w}
 return{score:tot?Math.round(sum/tot):null,parts,trips,fails,mapped:count,thin,ola:parts.some(p=>p.ola)}}
// Which flats and places still need a travel time. have(flat,place) says whether a recent answer is already held.
function missing(flats,places,have){const f=flats.filter(a=>places.some(p=>!have(a,p)));return{flats:f,places:places.filter(p=>f.some(a=>!have(a,p)))}}
root.Scoring={topPlaces,missing,mapped,THIN,OLA_CATS,CATS,MODES,km,walkMin,near,scoreCat,tripMin,tripScore,scoreFlat};
if(typeof module!=='undefined')module.exports=root.Scoring;
})(typeof window!=='undefined'?window:globalThis);
