const {PGlite}=require('@electric-sql/pglite'), fs=require('fs'),db=new PGlite()
const read=p=>fs.readFileSync('supabase/migrations/'+p+'.sql','utf8')
;(async()=>{
await db.exec("create role anon; create role authenticated; create role service_role; create schema auth;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql as $$select '11111111-1111-1111-1111-111111111111'::uuid$$;"+read('20261214132444_simulation_wallets')+read('20261214140048_starting_credits')+read('20261214140631_shared_arena').split('create extension')[0])
await db.exec("insert into auth.users values(auth.uid(),'cp-test@members.capitolpulse.invalid')")
let act=async(op='read',id=1,ch='',v=0)=>(await db.query('select public.arena($1,$2,$3,$4,11) a',[op,id,ch,v])).rows[0].a
for(let op of ['read','follow','pick','gear','ally','post','bet'])await act(op,op==='ally'?2:1,op==='bet'?'win':'hello',1)
try{await act('bet',1,'win',1);throw Error('duplicate')}catch(e){if(e.code!=='23505')throw e}
let seq=(await act('start')).sequence
let a=await act('solve',1,seq.join(''));if(a.balance!==990)throw Error(a.balance)
for(let i=0;i<6;i++){
 await db.exec("update private.pulse_clock set deadline=now();select private.advance_arena();")
 a=await act();console.log(a.game,a.round,a.balance,a.me.good,a.me.bad,a.history?.length)
}
if(a.game!==2||a.me.pick||a.me.good+a.me.bad!==1)throw Error('failed')
await db.close()
})().catch(e=>{console.error(e.message,e.where,e.position);process.exitCode=1})

