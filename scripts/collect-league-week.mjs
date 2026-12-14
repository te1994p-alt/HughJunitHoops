import fs from 'node:fs/promises';
const path='data/league-archive.json',base=[[[1,255.5,8,248.5],[3,323.5,10,247.5],[4,277.5,9,315],[6,306,7,247],[2,296,5,234.5]],[[5,319,10,306],[1,292,9,221],[2,304.5,7,252.5],[3,263.5,8,257],[4,256,6,295]],[[5,232.5,8,270],[1,281.5,3,254],[2,328.5,4,252.5],[6,293.5,9,264],[7,265.5,10,320.5]],[[5,295.5,1,278],[2,287,6,315],[3,266,9,248],[4,315.5,10,325],[7,271.5,8,287]],[[5,275.5,3,316],[1,264,7,284],[2,292,9,276],[4,257.5,8,261.5],[6,338.5,10,349.5]],[[5,285.5,9,308],[1,218.5,4,249],[2,274,10,299.5],[3,294.5,7,207.5],[6,329.5,8,276]],[[5,314,7,240.5],[1,252.5,6,321],[2,308.5,8,257],[3,235.5,4,277.5],[9,261.5,10,284]]],url='https://api.sleeper.app/v1/league/1414451647660257280';
const get=async p=>{const r=await fetch(url+p,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
let archive=base;try{archive=JSON.parse(await fs.readFile(path,'utf8')).weeks}catch(e){if(e.code!=='ENOENT')throw e}
const league=await get(''),week=Number(league.settings.last_scored_leg);
if(week<=archive.length){console.log('Already current');process.exit(0)}
if(week!==archive.length+1)throw Error('Cannot isolate multiple missing weeks');
const rosters=await get('/rosters'),matches=await get('/matchups/'+week),again=await get('');
if(Number(again.settings.last_scored_leg)!==week)throw Error('Scoring changed during read');
const totals=new Map(),wins=new Map(),losses=new Map();for(const w of archive)for(const [a,x,b,y] of w){for(const [id,v,o] of [[a,x,y],[b,y,x]]){totals.set(id,(totals.get(id)||0)+v);wins.set(id,(wins.get(id)||0)+(v>o?1:0));losses.set(id,(losses.get(id)||0)+(v<o?1:0))}}
if(rosters.length!==10||matches.length!==10)throw Error('Incomplete league');
const scores=new Map(),groups=new Map(),seen=new Set();
for(const r of rosters){const id=r.roster_id,t=r.settings;if(!totals.has(id)||!Number.isFinite(t.fpts)||!Number.isFinite(t.fpts_decimal??0))throw Error('Missing totals');const v=t.fpts+(t.fpts_decimal??0)/100-totals.get(id);if(v<0||v>700||Math.abs(v*2-Math.round(v*2))>1e-6)throw Error('Invalid score delta');scores.set(id,{v,w:t.wins-wins.get(id),l:t.losses-losses.get(id)})}
for(const m of matches){if(!scores.has(m.roster_id)||seen.has(m.roster_id)||m.matchup_id==null)throw Error('Invalid pairing');seen.add(m.roster_id);if(!groups.has(m.matchup_id))groups.set(m.matchup_id,[]);groups.get(m.matchup_id).push(m.roster_id)}
if(groups.size!==5)throw Error('Invalid matchup count');const next=[];for(const pair of groups.values()){if(pair.length!==2)throw Error('Invalid matchup');const [a,b]=pair,x=scores.get(a),y=scores.get(b);if(x.v===y.v||x.w!==Number(x.v>y.v)||x.l!==Number(x.v<y.v)||y.w!==Number(y.v>x.v)||y.l!==Number(y.v<x.v))throw Error('Results do not reconcile with standings');next.push([a,x.v,b,y.v])}
archive.push(next);await fs.mkdir('data',{recursive:true});await fs.writeFile(path,JSON.stringify({weeks:archive,updated:new Date().toISOString()},null,2)+'\n');console.log('Verified week '+week,next);
