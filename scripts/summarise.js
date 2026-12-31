// Sums up test sessions. Usage: npm run feedback  (reads feedback/*.json)
const fs=require('fs'),path=require('path');const dir=process.argv[2]||path.join(__dirname,'../feedback');
const all=[];for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.json'))){try{const j=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));if(j.version!==1||!j.first?.flats?.length)throw Error('not a feedback file');all.push(j)}catch(e){console.log(`Skipped ${f}: ${e.message}`)}}
if(!all.length){console.log('No feedback files in '+dir);process.exit()}
const codes=all.map(x=>x.code),dup=codes.filter((c,i)=>codes.indexOf(c)!==i);if(dup.length)console.log('Same tester code used more than once: '+[...new Set(dup)].join(', '));
const top=x=>x.first.flats[0],match=all.filter(x=>top(x).name===x.gutPick),n=all.length;
console.log(`Sessions: ${n}`);
console.log(`App's top flat matched the tester's own pick: ${match.length} of ${n}`);
console.log(`Said the top result makes sense: ${['Yes','Partly','No'].map(v=>v+' '+all.filter(x=>x.topMakesSense===v).length).join(', ')}`);
console.log(`Changed their pick after seeing results: ${all.filter(x=>x.finalPick!==x.gutPick).length} of ${n}`);
const sp=all.map(x=>x.first.flats.map(f=>f.score)).map(s=>Math.max(...s)-Math.min(...s));console.log(`Gap between best and worst score, average: ${Math.round(sp.reduce((a,b)=>a+b,0)/n)} points`);
const by={};for(const x of all)for(const v of x.verdicts){const f=x.end.flats.find(f=>f.name===v.name);if(v.liveHere&&f)(by[v.liveHere]||=[]).push(f.score)}
for(const v of['Yes','Maybe','No'])if(by[v])console.log(`Average score of flats marked ${v}: ${Math.round(by[v].reduce((a,b)=>a+b,0)/by[v].length)} (${by[v].length})`);
console.log('\nMismatches, where the weights may be wrong:');
for(const x of all.filter(x=>!match.includes(x))){const g=x.first.flats.find(f=>f.name===x.gutPick);console.log(`- ${x.code}: picked ${x.gutPick} (${g?.score}), app said ${top(x).name} (${top(x).score}). Why: ${x.gutWhy||'not given'}`)}
if(match.length===n)console.log('- none');
console.log('\nWhat was missing:');for(const x of all){if(x.missing)console.log(`- ${x.code}: ${x.missing}`);for(const v of x.verdicts)if(v.scoreMissed)console.log(`- ${x.code} on ${v.name}: ${v.scoreMissed}`)}
