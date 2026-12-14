const $ = id => document.getElementById(id)
const districts = [
 ['☀','Dawnforge','Copper roofs catch the first sun in this hillside district of metalworkers.','Endurance','Cold','I count my breaths when the ridge gets steep.','#9e4939','#ac6745','#291d20'],
 ['♧','Greenfold','A canopy of cedar shades the nurseries and suspended walkways of Greenfold.','Navigation','Open ground','The oldest trees always point me home.','#325b4d','#ebba8f','#462a22'],
 ['◈','Prism Bay','Glassmakers use the pale sand of the bay to create signal lenses.','Observation','Fatigue','Every little reflection tells a story.','#365779','#855037','#1d1822'],
 ['▲','Highcrest','Quarry crews cut stairs into the high cliffs above a sea of cloud.','Climbing','Haste','I have climbed these cliffs since my first summer.','#73445a','#d68f66','#54291e'],
 ['✧','Starwatch','The northern observatory keeps time for every district in the valley.','Planning','Low stamina','I make three plans before I leave the gate.','#47416a','#efbb87','#241c2a'],
 ['≋','Windward','Sail lofts and tidal mills line the inlet where the western winds meet.','Agility','Heat','I learned to balance on a moving deck.','#23666d','#975132','#241816']
]
const pages = {arena:'Arena',desk:'My tribute',bets:'Bets',live:'Live feed',events:'Events',archive:'Winners',profile:'My stats'}
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn = (label,op,id=0,v=0,primary=false) => `<button type="button" class="${primary?'primary':''}" data-op="${op}" data-id="${id}" data-v="${v}">${label}</button>`
const guest = '<a class="button" href="index.html">Sign in to play ↗</a>'
let state, db, busy=false, offset=0, toastTimer, watching=false, memory=null, spoken, lastRead=0
let page=()=>location.hash.slice(1)||'arena'
const who=id=>state.roster[id-1]
const tick=()=>state.game*10+state.round
const time=ts=>new Date(ts).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
const end=()=>Date.parse(state.deadline)
const current=()=>Date.now()+offset
function toast(s){
 $('toast').textContent=s
 clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>$('toast').textContent='',4700)
}
function portrait(id){
 const [,,,,,,bg,skin,hair]=districts[id-1]
 const styles=['M23 51Q9 3 49 10Q91 0 78 71L67 41 46 27 25 61Z','M21 45L17 19 36 21 41 7 62 14 82 10 76 41 50 30Z','M18 53Q3 35 19 27Q17 5 41 10Q55 -2 69 12Q96 17 81 49L59 29 24 47Z','M23 42Q22 8 51 9Q80 11 77 40L63 27 31 29Z','M18 66L17 31Q25 1 57 9Q87 12 82 66L72 40 56 24 36 45 26 40Z','M20 46Q8 10 44 14L67 3 84 20 73 42 61 29 34 38Z']
 return `<svg class="portrait" viewBox="0 0 100 122" role="img" aria-label="Illustration of ${who(id).name}"><rect width="100" height="122" fill="${bg}"/><circle cx="50" cy="50" r="44" stroke="#f6ce8e" fill="none"/><path fill="${skin}" d="M37 68V88L13 98V122H88V98L63 87V68Z"/><path fill="${skin}" d="M23 42Q23 15 50 15T77 42L73 65Q52 99 28 66Z"/><path fill="#552525" opacity=".24" d="M50 18V51L44 61 51 62V82Q74 73 77 42Z"/><path fill="${hair}" d="${styles[id-1]}"/><path stroke="#301e1f" stroke-width="3" d="M30 48L42 50M58 50L70 48M44 69H56"/><path fill="#261e27" d="M0 122V101L31 84 50 104 69 84 100 101V122Z"/><path fill="none" stroke="#efc981" stroke-width="3" d="M24 89L50 115 76 89"/></svg>`
}
function profile(t){
 const d=districts[t.id-1]
 return `<div class="profile">${portrait(t.id)}<div><a href="#district-${t.id}">${d[0]} District 0${t.id} · ${d[1]}</a><h3>${t.name}</h3><span class="${t.died?'out':'tag'}">${t.died?'Out · R'+t.died:state.round===6?'Champion':'Active'}</span> · ${t.kills} kills</div></div>`
}
function card(t){
 const d=districts[t.id-1],m=state.me
 const power=t.strength+t.intelligence+t.skill-t.weakness+t.gear+(t.ally?3:0)
 const estimate=Math.min(6-state.round,Math.max(1,Math.round((power-9)/2)))
 return `<article>${profile(t)}
 <div class="stat">Strength ${t.strength} · Intelligence ${t.intelligence}<br>${d[3]} +${t.skill} · ${d[4]} −${t.weakness}<br>Gear +${t.gear} · ${t.ally?'Allied with '+who(t.ally).name:'Solo'}</div>
 ${!t.died&&state.round<6?`<div class="track"><i style="width:${100*estimate/(6-state.round)}%"></i></div><p>Estimate · ${estimate} of ${6-state.round} rounds left</p>`:''}
 <div class="row">${m?btn(m.follows.includes(t.id)?'✓ Following':'Follow','follow',t.id):guest}
 ${m?.pick===t.id?'<a href="#desk">My tribute →</a>':m&&!m.pick&&state.round===1?btn('Back tribute','pick',t.id,0,true):''}</div></article>`
}
function feed(id){
 const rows=(state.feed||[]).filter(x=>id?[x.target,x.other].includes(id):!watching||state.me.follows.some(i=>[x.target,x.other].includes(i)))
 return rows.map(x=>`<div class="feed"><small>${time(x.posted)} · G${x.game} / R${x.round} · ${x.author?'@'+esc(x.author)+' on '+who(x.target).name:'Arena report'}</small><p>${esc(x.body)}</p></div>`).join('')||'<p>No matching dispatches yet.</p>'
}
function options(list){return list.map(t=>`<option value="${t.id}">${t.name}</option>`).join('')}
function desk(){
 const m=state.me,t=who(m.pick)
 let active=t&&!t.died&&state.round<6
 return `<div class="columns"><article><small>Game ${state.game} · Shared roster</small>
 ${t?profile(t):'<h3>No tribute selected</h3><p>Back one tribute during round 1. Your choice stays with you until the next game.</p><a href="#arena">View tributes →</a>'}
 <p>Champion reward · ${Math.max(20,100-10*m.wins)} credits. Everyone backing the winner earns their own reward.</p>
 ${active?`<h3>Supply shop · ${t.gear}/4</h3><p>Gear boosts survival for everyone backing ${t.name} until the game ends.</p>
 ${t.gear<4?btn('Trail boots +1 · 25 credits','gear',t.id,1):'Fully equipped'}
 ${t.gear<=2?btn('Field kit +2 · 50 credits','gear',t.id,2):''}
 <h3>Alliance</h3><p>Both gain +3 survival. Each round carries a 25% chance of betrayal. All alliances break before the final duel.</p>
 ${t.ally?'Allied with '+who(t.ally).name:state.round===5?'Final duel · solo only':state.roster.filter(x=>!x.died&&!x.ally&&x.id!==t.id).map(x=>btn('Team with '+x.name,'ally',x.id)).join(' ')||'No free allies.'}`:''}
 </article><article><small>Mini game · Once per round</small><h3>Signal recall</h3><p>Remember five district symbols. Repeat them in order to earn ${Math.max(5,25-2*m.wins)} credits.</p>
 <div id="play">${m.played===tick()?'Next attempt at the round change.':btn('Reveal sequence','start',0,0,true)}</div></article></div>`
}
const markets={win:'Will they win?',exit:'Round of death',kills:'Total kills'}
const answer=(type,v)=>type==='win'?(v?'Yes':'No'):type==='exit'&&!v?'Survives':v
function bets(){
 const m=state.me,list=state.bets||[]
 return `<h2>Prediction desk</h2><p>One 10-credit stake per category in round 1. Returns include the stake. Results settle at the ceremony. An elimination counts as one kill.</p>
 <div class="grid">${Object.entries(markets).map(([k,label])=>{
 let ticket=list.find(x=>x.game===state.game&&x.market===k)
 return `<article><h3>${label}</h3>${ticket?'Bet placed on '+who(ticket.target).name:state.round!==1?'Opens next game':`<form data-action="bet" data-market="${k}"><label>Tribute<select name="target">${options(state.roster)}</select></label><label>Prediction · total return<select name="guess">${Array.from({length:k==='win'?2:6},(_,i)=>`<option value="${i}">${answer(k,i)} · ${Math.max(11,(!i&&k==='win'?12:!i&&k==='kills'?18:45)-Math.min(m.wins,10))} credits</option>`).join('')}</select></label><button class="primary">Bet 10 credits</button></form>`}</article>`
 }).join('')}</div><h2>Recent bets</h2>${list.map(b=>`<div class="feed">Game ${b.game} · ${who(b.target).name} · ${markets[b.market]} · ${answer(b.market,b.guess)} <strong>${b.won===null?'Pending':b.won?'Won · +'+b.prize:'Lost · −10'}</strong></div>`).join('')||'No bets yet.'}`
}
function schedule(){
 const start=end()-state.round*600000
 return [0,3600000].flatMap(delta=>[
  {title:'Tribute interviews',at:start+delta+600000,game:state.game+delta/3600000},
  {title:'Winner ceremony',at:start+delta+3000000,game:state.game+delta/3600000}
 ])
}
function events(){
 const interview=state.roster.map(t=>t.name+' — “'+districts[t.id-1][5]+'”')
 const ceremony=(state.history||[])[0]?.story||'The first winner will be announced after round 5.'
 return `<h2>Broadcast schedule</h2><p>Local time · Reminders appear one minute before each event while the arena is open.</p>
 <div class="grid">${schedule().filter(e=>e.at+600000>current()).slice(0,2).map(e=>`<article><small>Game ${e.game} · ${time(e.at)}</small><h3>${e.title}</h3>${current()>=e.at?'On air':btn(localStorage['event'+e.at]?'✓ Reminder set':'Remind me','remind',e.at)}</article>`).join('')}</div>
 <article><small>Captioned radio · ${state.round===2?'Interviews live':state.round===6?'Ceremony live':'Replay studio'}</small><h3>Voices of the arena</h3>
 ${btn('Play interviews','speak',1)} ${btn('Latest ceremony','speak',2)} ${btn('Stop','stop')}
 <p id="caption" aria-live="polite">Captions appear here during playback.</p>
 <details ${document.documentElement.classList.contains('easy')?'open':''}><summary>Full transcript</summary><div id="interview">${interview.map(s=>`<p>${s}</p>`).join('')}</div><p id="ceremony">${ceremony}</p></details></article>`
}
function stats(){
 const m=state.me
 return `<h2>Rank ${m.wins+1} · ${state.balance} credits</h2><p>Each champion win raises your rank by one. Champion rewards fall by 10 credits to a minimum of 20, recall by 2 to a minimum of 5, and bet returns by 1 for the first 10 ranks, with a floor of 11.</p>
 <div class="grid">${[['Championships',m.wins,'Laurel'],['Correct bets',m.good,'Oracle'],['Missed bets',m.bad,'Underdog']].map(([label,count,badge])=>`<article><small>${label}</small><h3>${count}</h3>${[1,5,10,25].map(n=>`<p class="${count>=n?'tag':'stat'}">${count>=n?'✦ Earned':'◇ Locked'} · ${badge} ${n}</p>`).join('')}</article>`).join('')}</div>`
}
function content(){
 const p=page(),m=state.me
 if(!m&&['desk','bets','profile'].includes(p))return `<h2>${pages[p]}</h2><p>Sign in for your own tribute, credits and stats.</p><br>${guest}`
 if(p==='desk')return desk()
 if(p==='bets')return bets()
 if(p==='profile')return stats()
 if(p==='events')return events()
 if(p==='live')return `<div class="columns"><section><div class="row"><h2>Dispatches</h2>${m?btn(watching?'Show all':'Following only','filter'):''}</div><div id="stream">${feed()}</div></section><section><article><h3>Post an update</h3>${m?`<form data-action="post"><label>Tribute<select name="target">${options(state.roster)}</select></label><label>Public message<input name="message" maxlength="160" required placeholder="160 characters max"></label><p class="stat">Your username appears publicly. Keep personal details private.</p><button class="primary">Post update</button></form>`:guest}</article></section></div>`
 if(p==='archive')return `<h2>Hall of winners</h2><div class="grid">${[...(state.history||[]),{game:'Founders’ exhibition',target:2,story:'Ren traced the river by moonlight and arrived at the summit before dawn. The cedar sprig on the district flag marks that first victory.'},{game:'Winter exhibition',target:5,story:'Noa charted a route across the salt flats by starlight. Three nights later the observatory lit its lanterns to welcome a champion home.'}].map(h=>`<article><small>${typeof h.game==='number'?'Game '+h.game:h.game}</small><div class="profile">${portrait(h.target)}<h3>${who(h.target).name}</h3></div><p>${h.story}</p></article>`).join('')}</div>`
 const id=Number(p.match(/^district-([1-6])$/)?.[1])
 if(id){
  const d=districts[id-1]
  return `<a href="#arena">← All districts</a><h2>${d[0]} District 0${id} · ${d[1]}</h2><p>${d[2]}</p><div class="columns">${card(who(id))}<section><h3>District dispatches</h3>${feed(id)}</section></div>`
 }
 return `<div class="row"><h2>District tributes</h2><a href="#live">Live dispatches →</a></div>
 <p>${!m?'Visitor mode · Sign in to back a tribute.':m.pick?'You back '+who(m.pick).name+'. Visit My tribute for gear and alliances.':state.round===1?'Choose one tribute to back for this game. Your choice is final.':'Backing and bets reopen in round 1. Try Signal recall under My tribute.'}</p>
 <details><summary>How the Games work</summary>Five rounds, one elimination every ten minutes, then a ten-minute ceremony. Survival uses strength + intelligence + skill − weakness + gear + alliance, plus a random roll each round. The lowest score exits. Estimates use the fixed score and are approximate. All viewers share the same six tributes.</details>
 <div class="grid">${state.roster.map(card).join('')}</div>`
}
function clock(){
 if(!state)return
 const sec=Math.max(0,Math.ceil((end()-current())/1000))
 $('timer').textContent=(state.round===6?'Next game':'Round ends')+' in '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
 const e=schedule().find(x=>localStorage['event'+x.at]&&x.at-current()<=60000&&x.at-current()>-600000)
 const msg=e?e.title+(e.at>current()?' starts at '+time(e.at):' is live')+' · Open Events':''
 if($('reminder').textContent!==msg)$('reminder').textContent=msg
 if(memory&&!sec){memory=null;toast("Round ended. Try a new sequence.")}
 if(!busy&&!memory&&(Date.now()-lastRead>15000||(!sec&&Date.now()-lastRead>3000)))request()
}
function draw(){
 if(!state)return
 $('live').textContent='● Live   /   Game '+state.game+'   /   '+state.roster.filter(t=>!t.died).length+' remaining'
 $('phase').textContent=state.round===6?'Ceremony · '+state.roster.find(t=>!t.died).name+' wins':'Round '+state.round+' of 5'+(state.round===2?' · Interviews live':'')
 $('balance').textContent=state.me?state.balance.toLocaleString()+' credits':'Visitor'
 $('tabs').innerHTML=Object.entries(pages).map(([k,v])=>`<a href="#${k}" ${page()===k?'aria-current="page"':''}>${v}</a>`).join('')
 $('view').innerHTML=content()
 clock()
}
async function request(op='read',target_id=0,choice='',val=0){
 if(busy)return toast("Refreshing. Please retry in a moment.")
 busy=true
 lastRead=Date.now()
 const previous=state&&tick()
 try{
  const {data,error}=await db.rpc('arena',{op,target_id,choice,val,tick:previous||0})
  if(error)throw error
  const changed=JSON.stringify(state?.roster)!==JSON.stringify(data.roster)||state?.balance!==data.balance
  state=data
  offset=Date.parse(data.server)-Date.now()
  if(op!=="read"&&op!=="start")memory=null
  if(previous&&previous!==tick())stop()
  if(op!=='read'||previous!==tick()||changed&&!['live','events','bets'].includes(page()))draw()
  else if($('stream'))$('stream').innerHTML=feed()
  if(op==='start'&&page()==='desk')play(data.sequence)
  if(data.note)toast(data.note)
  else if(op!=='read'&&op!=='start')toast(({pick:'Tribute backed',bet:'Bet placed',post:'Update posted',gear:'Gear delivered',ally:'Alliance formed',follow:'Following list updated'})[op])
 }catch(e){
  toast(e.code==='23505'?'Already entered this category.':e.message||'Connection lost. Retrying…')
  if(!state)$('view').innerHTML=btn('Retry connection','retry')
 }finally{busy=false}
}
function play(seq){
 const symbols=['☀ Sun','▲ Peak','◆ Gem','≋ Tide']
 memory={tick:tick(),answer:'',ready:false}
 const active=memory
 $('play').innerHTML='<p class="number">'+seq.map(i=>symbols[i]).join(' · ')+'</p>'
 setTimeout(()=>{
  if(memory!==active||!$('play'))return
  memory.ready=true
  $('play').innerHTML='<p id="progress">Repeat the sequence</p>'+symbols.map((x,i)=>btn(x,'tap',i)).join(' ')
 },document.documentElement.classList.contains('easy')?8500:5000)
}
function stop(){
 spoken=null
 window.speechSynthesis?.cancel()
}
function speak(id){
 stop()
 const lines=id===1?[...$('interview').children].map(el=>el.textContent):[$('ceremony').textContent]
 const token=spoken={}
 function next(){
  if(token!==spoken||!lines.length||!$('caption'))return
  const line=lines.shift()
  $('caption').textContent=line
  if(!window.speechSynthesis)return setTimeout(next,5000)
  const speech=new SpeechSynthesisUtterance(line)
  speech.lang='en-US'
  speech.onend=next
  speech.onerror=()=>setTimeout(next,4500)
  speechSynthesis.speak(speech)
 }
 next()
}
$('view').onclick=e=>{
 const b=e.target.closest('[data-op]')
 if(!b)return
 const {op,id,v}=b.dataset
 if(memory&&op!=="tap")return toast("Finish the sequence first.")
 switch(op){
 case 'filter':watching=!watching;draw();break
 case 'remind':
  if(localStorage['event'+id])localStorage.removeItem('event'+id)
  else localStorage['event'+id]='yes'
  draw();break
 case 'speak':speak(+id);break
 case 'stop':stop();break
 case 'retry':location.reload();break
 case 'tap':
  if(!memory?.ready)return
  memory.answer+=id
  $('progress').textContent=memory.answer.length+' / 5'
  if(memory.answer.length===5){
   const answer=memory.answer
   memory=null
   request('solve',0,answer)
  }
  break
 default:request(op,+id,'',+v)
 }
}
$('view').onsubmit=e=>{
 e.preventDefault()
 const form=e.target,data=new FormData(form)
 request(form.dataset.action,+data.get('target'),form.dataset.market||data.get('message'),Number(data.get('guess')))
}
function mode(){
 const on=localStorage.easy==='yes'
 document.documentElement.classList.toggle('easy',on)
 $('easy').setAttribute('aria-pressed',String(on))
 if($('interview'))$('interview').parentNode.open=on
}
mode()
$('easy').onclick=()=>{localStorage.easy=localStorage.easy==='yes'?'no':'yes';mode()}
window.onhashchange=()=>{memory=null;stop();draw();$('tabs').scrollIntoView()}
window.onpageshow=e=>{if(e.persisted)location.reload()}
$('session').onclick=()=>location.assign('index.html')
async function init(){
 const guestMode=new URLSearchParams(location.search).get('preview')==='1'
 const config=window.CAPITOL_PULSE_SUPABASE
 const sdk=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm')
 db=sdk.createClient(config.url,config.publishableKey,{auth:{persistSession:!guestMode,autoRefreshToken:!guestMode,detectSessionInUrl:false}})
 if(guestMode){
  $('registry').href=$('city').href='capitol.html?preview=1'
 }else{
  const {data}=await db.auth.getUser()
  if(!data.user)return location.replace('index.html')
  db.auth.onAuthStateChange((event,session)=>{
   if(event==='SIGNED_OUT'||session&&session.user.id!==data.user.id)location.replace('index.html')
  })
  $('session').textContent='Sign out'
  $('session').onclick=async()=>{
   const {error}=await db.auth.signOut({scope:'local'})
   if(error)toast('Sign out failed. Please retry.')
   else location.replace('index.html')
  }
 }
 await request()
 setInterval(clock,1000)
}
init().catch(()=>{$('view').innerHTML='Connection failed. '+btn('Retry connection','retry')})

