const {PGlite}=require('@electric-sql/pglite'), fs=require('fs'),db=new PGlite()
const read=p=>fs.readFileSync('supabase/migrations/'+p+'.sql','utf8')
;(async()=>{
await db.exec("create role anon; create role authenticated; create role service_role; create schema auth;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql as $$select '11111111-1111-1111-1111-111111111111'::uuid$$;"+read('20261214132444_simulation_wallets')+read('20261214140048_starting_credits')+read('20261214140631_shared_arena').split('create extension')[0])
await db.exec("insert into auth.users values(auth.uid(),'cp-test@members.capitolpulse.invalid')")
const assert=require('node:assert/strict')
await db.exec(fs.readFileSync('supabase/migrations/20261214142207_round_tickets_and_pulse_run.sql','utf8'))
await db.exec(fs.readFileSync('supabase/migrations/20261214143804_capitol_sprint.sql','utf8'))
let tick=11
async function act(op='read',id=1,ch='',v=0){
 return (await db.query('select public.arena($1,$2,$3,$4,$5) a',[op,id,ch,v,tick])).rows[0].a
}
const advance=async()=>{
 await db.exec("update private.pulse_clock set deadline=now();select private.advance_arena();")
 const s=await act()
 tick=s.game*10+s.round
 return s
}
for(const op of ['read','follow','pick','gear','ally','post'])await act(op,op==='ally'?2:1,'hello',1)
const run=await act('run')
assert.equal(run.course.length,96)
const moves=run.course.slice(0,10).map(code=>Math.floor(code/10)+(code%10<4?0:code%10<7?3:6)).join('')
const proof=run.run_id+':'+moves
await assert.rejects(act('finish',1,proof),/too early/)
await db.exec("update private.fans set run_started=now()-interval '30 seconds'")
await assert.rejects(act('finish',1,run.run_id+':0000000000'))
let s=await act('finish',1,proof)
assert.equal(s.balance,1000)
await assert.rejects(act('run'),/Already rewarded/)
await assert.rejects(act('finish',1,proof))
for(let round=1;round<=5;round++){
 const alive=s.roster.find(t=>!t.died)
 if(round>1){
  await assert.rejects(act('bet',s.roster.find(t=>t.died).id,'win',1),/active tribute/)
  await assert.rejects(act('bet',alive.id,'exit',round-1),/possible result/)
 }
 await assert.rejects(act('bet',alive.id,'kills',alive.kills+7-round),/possible result/)
 await act('bet',alive.id,'win',1)
 await assert.rejects(act('bet',alive.id,'win',0),{code:'23505'})
 await act('bet',alive.id,'exit',round)
 s=await act('bet',alive.id,'kills',alive.kills)
 assert.equal(s.balance,1000-round*30)
 s=await advance()
}
assert.equal(s.me.good+s.me.bad,15)
assert.ok(s.bets.every(t=>t.won!==null))
assert.equal(s.balance,850+100*s.me.wins+s.bets.reduce((n,t)=>n+(t.won?t.prize:0),0))
s=await act('bet',s.roster.find(t=>t.died).id,'kills',0)
assert.equal(s.bets[0].game,2)
assert.equal(s.bets[0].placed_round,1)
s=await advance()
assert.equal(s.game,2)
assert.equal(s.me.pick,null)
await assert.rejects(act('bet',1,'kills',1),{code:'23505'})
await db.exec("update public.wallets set balance=9 where user_id=auth.uid()")
await assert.rejects(act('bet',1,'exit',2),/10 credits/)
console.log('Passed: rounds 1–5, prize settlement, duplicate bets, ceremony, funds, retries and reward limits')
await db.close()
})().catch(e=>{console.error(e.message,e.where,e.position);process.exitCode=1})

