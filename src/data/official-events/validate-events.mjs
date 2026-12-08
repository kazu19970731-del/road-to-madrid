import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const groups = [ ['A','common',[5,4,4,3,3,2,2,2]], ['B','nonMadrid',[5,4,4,3,2,3,2,2]], ['C','madrid',[7,5,4,2,2,2,2,1]] ];
const positions = ['GK','CB','SB','DM','CM','WG','CF'];
const rarities = ['N','R','SR','SSR','UR'];
const guards = new Set(['majorInjury','injured','afterA001','firstInternational','international','newClub','firstDuneSeason','firstMadridSeason','worldPlayerNeverMadrid','underdogLeagueWon','underdogEuropeWon','longClubSpell','globetrotter','europeWon','europeWonGoal','europeWonFourGoals','fromRival','clubTitleWon','threepeat','sixEurope']);
const effects = new Set(['ovr','pot','rep','modifiers','achievements','salaryMultiplier','retire']);
const catalog = read('achievementCatalog.json');
const known = new Set([...catalog.map(a=>a.id),'late-bloom','number-seven']);
assert.equal(known.size,catalog.length+2);
const ids = new Set(), branches = new Set(), used = new Set(), counts = Object.fromEntries(rarities.map(r=>[r,0]));
let guardCount=0, guaranteed=0, retirement=0, outcomeCount=0; const visualIds=new Set();
for(const [prefix,category,classificationCounts] of groups){
 const events = read(`${category}.json`); assert.equal(events.length,25);
 const cl = new Map();
 for(const [i,e] of events.entries()){
  assert.equal(e.id,`${prefix}${String(i+1).padStart(3,'0')}`); assert.equal(e.category,category); assert(!ids.has(e.id)); ids.add(e.id);
  assert(rarities.includes(e.rarity)); counts[e.rarity]++; assert(['article','flash'].includes(e.format));
  assert(e.headline.length>0 && [...e.headline].length<=15,`${e.id} headline`); assert(e.body.length>0 && [...e.body].length<=40,`${e.id} body`); assert(e.detailBody.length>0);
  assert(e.visualId && e.animationId); visualIds.add(e.visualId); assert(e.repeatable===false); assert(['season','retirement'].includes(e.trigger)); retirement+=Number(e.trigger==='retirement');
  assert(typeof e.guaranteed==='boolean' && Number.isInteger(e.priority)); assert(Number.isInteger(e.weight) && (e.guaranteed ? e.weight===0 : e.weight>0)); guaranteed+=Number(e.guaranteed);
  const c=e.conditions; assert(Object.keys(c).every(k=>['minAge','maxAge','minOvr','maxOvr','positions','guard'].includes(k)));
  assert(Number.isInteger(c.minAge)&&Number.isInteger(c.maxAge)&&c.minAge>=15&&c.maxAge<=42&&c.minAge<=c.maxAge);
  assert(Number.isInteger(c.minOvr)&&c.minOvr>=1&&c.minOvr<=(c.maxOvr??99)&&(c.maxOvr??99)<=99);
  if(c.positions)assert(c.positions.length>0&&c.positions.every(p=>positions.includes(p))&&new Set(c.positions).size===c.positions.length);
  if(c.guard){assert(guards.has(c.guard));guardCount++;}
  if(e.positionNotes)assert(Object.keys(e.positionNotes).every(p=>positions.includes(p)));
  assert(e.outcomes.length>0);assert.equal(e.outcomes.reduce((s,o)=>s+o.chance,0),100,`${e.id} chance`);
  for(const o of e.outcomes){outcomeCount++;assert(!branches.has(o.id)&&o.id.startsWith(e.id+'-'));branches.add(o.id);assert(Number.isInteger(o.chance)&&o.chance>0&&o.chance<=100);assert(o.text.length>0&&[...o.text].length<=40,`${e.id} outcome text`);assert(Object.keys(o.effects).every(k=>effects.has(k)));
   for(const k of ['ovr','pot','rep'])if(k in o.effects)assert(Number.isInteger(o.effects[k])&&Math.abs(o.effects[k])<=25);
   for(const a of o.effects.achievements??[]){assert(known.has(a),a);used.add(a);}
   for(const m of o.effects.modifiers??[]){assert(['transfer','injury','event'].includes(m.target)&&Number.isInteger(m.points)&&Math.abs(m.points)<=10&&Number.isInteger(m.seasons)&&m.seasons>=1&&m.seasons<=4);}
   if('salaryMultiplier' in o.effects)assert(o.effects.salaryMultiplier>0&&o.effects.salaryMultiplier<=1.5);
   if('retire' in o.effects)assert(o.effects.retire===true&&c.minAge>=18);
  }
  assert(e.sourceNote.fact && Array.isArray(e.sourceNote.urls)); if(prefix==='C')assert(e.sourceNote.motif&&e.sourceNote.fictionNote&&e.sourceNote.urls.length>0&&e.sourceNote.urls.every(u=>u.startsWith('https://')));
  cl.set(e.classification,(cl.get(e.classification)??0)+1);
 }
 assert.deepEqual([...cl.values()],classificationCounts,`${category} classifications`);
 console.log(`${category}: ${events.length} events, classification counts OK`);
}
assert.equal(ids.size,75); assert.equal(used.size,known.size);
console.log(JSON.stringify({events:ids.size,branches:outcomeCount,rarity:counts,guards:guardCount,guaranteed,retirement,visualIds:visualIds.size,newAchievements:catalog.length,reusedAchievements:2},null,2));
console.log('PASS: JSON, IDs, classification counts, copy lengths, branch sums, effect fields, achievement references, source metadata.');
