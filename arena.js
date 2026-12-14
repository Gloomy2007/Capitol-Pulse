const $ = id => document.getElementById(id)
const districts = [
 ['☀','Dawnforge','Copper roofs catch the first sun in this hillside district of metalworkers.','Endurance','Cold','I count my breaths when the ridge gets steep.','#9e4939','#ac6745','#291d20'],
 ['♧','Greenfold','A canopy of cedar shades the nurseries and suspended walkways of Greenfold.','Navigation','Open ground','The oldest trees always point me home.','#325b4d','#ebba8f','#462a22'],
 ['◈','Prism Bay','Glassmakers use the pale sand of the bay to create signal lenses.','Observation','Fatigue','Every little reflection tells a story.','#365779','#855037','#1d1822'],
 ['▲','Highcrest','Quarry crews cut stairs into the high cliffs above a sea of cloud.','Climbing','Haste','I have climbed these cliffs since my first summer.','#73445a','#d68f66','#54291e'],
 ['✧','Starwatch','The northern observatory keeps time for every district in the valley.','Planning','Low stamina','I make three plans before I leave the gate.','#47416a','#efbb87','#241c2a'],
 ['≋','Windward','Sail lofts and tidal mills line the inlet where the western winds meet.','Agility','Heat','I learned to balance on a moving deck.','#23666d','#975132','#241816']
]
const pages = {arena:'Arena',desk:'My tribute',bets:'Bets',play:'Mini game',live:'Live feed',events:'Events',archive:'Winners',profile:'My stats'}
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
 </article><article><small>Mini game</small><h3>Pulse Run</h3><p>Match three waves of signals to earn ${reward()} credits. Free retries and unlimited practice.</p><a class="button" href="#play">Play Pulse Run →</a></article></div>`
}
const markets={win:'Winner',exit:'Exit round',kills:'Total kills'}
const answer=(type,v)=>type==='win'?(v?'Wins':'Doesn’t win'):type==='exit'?(v?'Round '+v:'Survives'):v+' kill'+(v===1?'':'s')
let slip={market:'win'}
function bettingWindow(){
 const early=state.round===6
 const round=early?1:state.round, game=state.game+Number(early)
 const roster=state.roster.filter(t=>early||!t.died)
 const tickets=(state.bets||[]).filter(b=>b.game===game&&b.placed_round===round)
 return {early,round,game,roster,tickets}
}
function bets(){
 const {early,round,game,roster,tickets}=bettingWindow()
 const m=state.me, list=state.bets||[]
 if(slip.tick!==tick()){
  slip={tick:tick(),market:Object.keys(markets).find(k=>!tickets.some(b=>b.market===k))||'win',target:m?.pick}
 }
 const k=slip.market, ticket=tickets.find(b=>b.market===k)
 const t=roster.find(a=>a.id===(ticket?.target||slip.target))||roster[0]
 slip.target=t.id
 const kills=early?0:t.kills
 const choices=k==='win'?[1,0]:k==='exit'?[...Array.from({length:6-round},(_,i)=>round+i),0]:Array.from({length:7-round},(_,i)=>kills+i)
 if(!choices.includes(slip.guess))slip.guess=choices[0]
 const guess=ticket?.guess??slip.guess
 const base=k==='win'&&!guess?12+round-1:k==='kills'&&guess===kills?18:45-7*(round-1)
 const prize=ticket?.prize??Math.max(11,base-Math.min(m?.wins||0,10))
 return `<div class="row"><h2>Prediction desk</h2><strong class="tag">${early?'Early picks':'Bets open'} · Game ${game} / R${round}</strong></div>
 <p>${early?'The ceremony is on. These picks count toward round 1 of the next game.':'Choose an active tribute. You can bet without backing them.'} One bet per category each round.</p>
 <div class="columns wagers">
 <article><div class="markets">${Object.entries(markets).map(([key,title])=>`<button data-op="market" data-key="${key}" aria-pressed="${key===k}">${tickets.some(b=>b.market===key)?'✓ ':''}${title}</button>`).join('')}</div>
 <div class="profile">${portrait(t.id)}<div class="pick-name"><label>Tribute<select id="target" ${ticket?'disabled':''}>${roster.map(a=>`<option value="${a.id}" ${a===t?'selected':''}>${a.name}</option>`).join('')}</select></label>
 <div class="stat">District 0${t.id} · ${kills} kills</div></div></div>
 <h3>${{win:'Will they win?',exit:'When will they exit?',kills:'How many kills by the end?'}[k]}</h3>
 <div class="guesses">${choices.map(v=>`<button data-op="guess" data-v="${v}" aria-pressed="${v===guess}" ${ticket?'disabled':''}>${answer(k,v)}</button>`).join('')}</div>
 <div class="quote"><div>Stake<strong>10</strong></div><div>Return<strong>${prize}</strong></div><div>Net if right<strong>+${prize-10}</strong></div></div>
 ${ticket?`<p class="tag">✓ Bet placed · ${t.name} · ${answer(k,guess)}</p><p>${tickets.length<3?'Choose an unchecked category for another prediction.':(round===5?'All picks are in. Early picks open at the ceremony.':'All three picks are in. New picks open in round '+(round+1)+'.')}</p>`:!m?'<a class="button" href="index.html#bets">Sign in to place bets ↗</a>':state.balance<10?'<p>You need 10 credits. <a href="#play">Play Pulse Run →</a></p>':`<button class="primary stake" data-op="stake">Bet 10 credits on ${t.name}</button>`}
 <p class="stat">Virtual credits only. Picks are final. A miss costs 10 credits. Returns include the stake and are paid at the ceremony.</p>
 </article>
 <article><small>Personal record</small><h3>My tickets</h3>
 ${list.map(b=>`<div class="feed"><small>Game ${b.game} · Round ${b.placed_round} · ${markets[b.market]}</small><p>${who(b.target).name} · ${answer(b.market,b.guess)}</p><strong class="${b.won===false?'out':'tag'}">${b.won===null?'Pending · '+b.prize+' possible':b.won?'Won · +'+(b.prize-10)+' net':'Lost · −10'}</strong></div>`).join('')||'<p>Your predictions will appear here.</p>'}
 </article></div>`
}
function refreshSlip(focus){
 $('view').innerHTML=bets()
 if(focus)$('view').querySelector(focus)?.focus({preventScroll:true})
}
$('view').onchange=e=>{
 if(e.target.id==='target'){
  slip.target=Number(e.target.value)
  slip.guess=undefined
  refreshSlip('#target')
 }
}
const signals=[['☀','Sun'],['▲','Peak'],['◆','Gem'],['≋','Tide']]
let audio,runResult='',combo=0
const reward=()=>Math.max(5,25-2*(state.me?.wins||0))
const paid=()=>state.me?.rewarded===tick()
function arcade(){
 const best=Number(localStorage.pulseBest)||0
 return `<div class="columns arcade"><article class="console">
 <div class="row"><small>Arcade / 01</small><button data-op="sound" id="sound" aria-pressed="${localStorage.sound==='on'}">Sound ${localStorage.sound==='on'?'on':'off'}</button></div>
 <h2>Pulse Run</h2>
 <div id="stages"><i></i><i></i><i></i></div>
 <div class="row"><b id="level">Three waves</b><span id="combo">Best streak · ${best}</span></div>
 <p id="prompt" role="status">${runResult||'Watch the lights, then repeat the pattern.'}</p>
 <div class="pads">${signals.map(([icon,name],i)=>`<button aria-label="${name}, key ${i+1}" data-op="pad" data-id="${i}" id="pad${i}" disabled><span>${icon}</span>${i+1} · ${name}</button>`).join('')}</div>
 <div class="row" id="controls">${state.me&&!paid()?btn('Play for '+reward()+' credits','start',0,0,true):!state.me?'<a class="button" href="index.html#play">Sign in to earn credits ↗</a>':'<strong>✓ Round reward collected</strong>'}
 ${btn('Free practice','practice')}</div></article>
 <article><small>How to play</small><h3>Follow the lights</h3><p>Repeat three signals, then four, then five. Each wave adds a signal and plays a little faster.</p>
 <p>Tap the pads or use keys 1–4. You have as much time as you need between taps until the arena round changes. Easy read slows playback.</p>
 <p>${state.me?'Earn '+reward()+' credits once per round. Retry missed patterns for free.':'Sign in to earn credits.'} Practice is unlimited and never changes your wallet.</p>
 <a href="#bets">Go to prediction desk →</a></article></div>`
}
function soundOn(){
 if(localStorage.sound!=='on'||!window.AudioContext)return
 audio??=new AudioContext()
 if(audio.state==='suspended')audio.resume().catch(()=>{})
}
function light(i,ms=240){
 const el=$('pad'+i)
 if(!el)return
 clearTimeout(el.dim)
 el.classList.add('lit')
 el.dim=setTimeout(()=>el.classList.remove('lit'),ms)
 if(audio&&localStorage.sound==='on'){
  const o=audio.createOscillator(),gain=audio.createGain()
  o.frequency.value=[293.66,369.99,440,587.33][i]
  gain.gain.value=.09
  gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.28)
  o.connect(gain).connect(audio.destination)
  o.start();o.stop(audio.currentTime+.3)
 }
}
function pads(enabled){
 for(let i=0;i<4;i++)$('pad'+i).disabled=!enabled
}
function play(sequence,practice=false){
 memory={sequence,practice,wave:1,ready:false,pos:0}
 runResult=''
 $('controls').innerHTML=btn('End run','quit')
 showWave(memory)
}
function showWave(run){
 if(memory!==run)return
 const pace=(document.documentElement.classList.contains('easy')?1300:800)-80*run.wave
 run.pos=0
 run.ready=false
 pads(false)
 $('level').textContent=(run.practice?'Practice':'Live')+' · Wave '+run.wave+'/3'
 $('combo').textContent='Streak · '+combo
 $('prompt').textContent='Watch the pattern…'
 const bars=$('stages').children
 for(let i=0;i<3;i++)bars[i].className=i<run.wave?'active':''
 let pos=0
 function cue(){
  if(memory!==run)return
  if(pos===run.wave+2){
   $('prompt').textContent='Your turn · 0 / '+pos
   run.ready=true
   pads(true)
   return
  }
  const i=run.sequence[pos++]
  $('prompt').textContent=pos+' · '+signals[i][1]
  light(i,pace*.68)
  setTimeout(cue,pace)
 }
 setTimeout(cue,600)
}
function tap(i){
 const run=memory
 if(!run?.ready)return
 light(i)
 if(run.sequence[run.pos]!==i){
  combo=0
  runResult='Missed! Expected '+signals[run.sequence[run.pos]][1]+'. Try a fresh run.'
  memory=null
  draw()
  return
 }
 run.pos++
 combo++
 localStorage.pulseBest=Math.max(Number(localStorage.pulseBest)||0,combo)
 $('combo').textContent='Streak · '+combo
 $('prompt').textContent='Your turn · '+run.pos+' / '+(run.wave+2)
 if(run.pos<run.wave+2)return
 run.ready=false
 pads(false)
 if(run.wave<3){
  $('prompt').textContent='Wave cleared! One more signal…'
  run.wave++
  setTimeout(()=>showWave(run),850)
 }else{
  memory=null
  runResult='✦ All three waves cleared! '
  if(run.practice){runResult+='Practice complete.';draw()}
  else{
   $('prompt').textContent='Collecting reward…'
   request('solve',0,run.sequence.join(''))
  }
 }
}
document.addEventListener('keydown',e=>{
 if(memory?.ready&&!e.repeat&&/^[1-4]$/.test(e.key)&&!e.altKey&&!e.ctrlKey&&!e.metaKey)tap(Number(e.key)-1)
})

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
 return `<h2>Rank ${m.wins+1} · ${state.balance} credits</h2><p>Each champion win raises your rank by one. Champion rewards fall by 10 credits to a minimum of 20, Pulse Run by 2 to a minimum of 5, and bet returns by 1 for the first 10 ranks, with a floor of 11.</p>
 <div class="grid">${[['Championships',m.wins,'Laurel'],['Correct bets',m.good,'Oracle'],['Missed bets',m.bad,'Underdog']].map(([label,count,badge])=>`<article><small>${label}</small><h3>${count}</h3>${[1,5,10,25].map(n=>`<p class="${count>=n?'tag':'stat'}">${count>=n?'✦ Earned':'◇ Locked'} · ${badge} ${n}</p>`).join('')}</article>`).join('')}</div>`
}
function content(){
 const p=page(),m=state.me
 if(!m&&['desk','profile'].includes(p))return `<h2>${pages[p]}</h2><p>Sign in for your own tribute, credits and stats.</p><br>${guest}`
 if(p==='desk')return desk()
 if(p==='bets')return bets()
 if(p==='play')return arcade()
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
 <p>${!m?'Visitor mode · Sign in to back a tribute.':m.pick?'You back '+who(m.pick).name+'. Visit My tribute for gear and alliances.':state.round===1?'Choose one tribute to back for this game. Your choice is final.':'Backing reopens in round 1. <a href="#bets">Place a bet</a> or <a href="#play">play Pulse Run</a>.'}</p>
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
 if(memory&&!sec){memory=null;combo=0;runResult='Round ended.';pads(false);$('prompt').textContent='Round ended. Refreshing…'}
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
  const changed=state?.me?.rewarded!==data.me?.rewarded||JSON.stringify(state?.bets)!==JSON.stringify(data.bets)||JSON.stringify(state?.roster)!==JSON.stringify(data.roster)||state?.balance!==data.balance
  state=data
  offset=Date.parse(data.server)-Date.now()
  if(op!=="read"&&op!=="start")memory=null
  if(previous&&previous!==tick()){stop();runResult='';combo=0;slip={}}
  if(op==='solve')runResult='✦ All waves cleared! '+data.note
  if(op==='bet')slip.guess=undefined
  if(op!=='read'||previous!==tick()||changed&&!['live','events'].includes(page()))draw()
  else if($('stream'))$('stream').innerHTML=feed()
  if(op==='start'&&page()==='play')play(data.sequence)
  if(data.note)toast(data.note)
  else if(op!=='read'&&op!=='start')toast(({pick:'Tribute backed',bet:'Bet placed',post:'Update posted',gear:'Gear delivered',ally:'Alliance formed',follow:'Following list updated'})[op])
 }catch(e){
  toast(e.code==='23505'?'Already entered this category.':e.message||'Connection lost. Retrying…')
  if(op==='solve'){runResult='Could not confirm your reward. Refresh to check your balance.';draw()}
  if(op==='bet'||op==='start')lastRead=0
  if(!state)$('view').innerHTML=btn('Retry connection','retry')
 }finally{busy=false}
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
 if(memory&&!['pad','quit','sound'].includes(op))return
 switch(op){
 case 'market':
  slip.market=b.dataset.key;slip.guess=undefined
  refreshSlip('[data-key="'+slip.market+'"]');break
 case 'guess':
  slip.guess=Number(v);refreshSlip('.guesses [aria-pressed=true]');break
 case 'stake':
  if(busy)return toast('Refreshing. Please retry in a moment.')
  b.disabled=true
  request('bet',slip.target,slip.market,slip.guess).finally(()=>{b.disabled=false})
  break
 case 'sound':
  localStorage.sound=localStorage.sound==='on'?'off':'on'
  b.textContent='Sound '+localStorage.sound
  b.setAttribute('aria-pressed',String(localStorage.sound==='on'))
  soundOn();break
 case 'practice':
  if(busy)return toast('Please wait for the refresh.')
  soundOn();play(Array.from({length:5},()=>Math.floor(Math.random()*4)),true);break
 case 'start':soundOn();request('start');break
 case 'pad':tap(+id);break
 case 'quit':memory=null;combo=0;runResult='';draw();break
 case 'filter':watching=!watching;draw();break
 case 'remind':
  if(localStorage['event'+id])localStorage.removeItem('event'+id)
  else localStorage['event'+id]='yes'
  draw();break
 case 'speak':speak(+id);break
 case 'stop':stop();break
 case 'retry':location.reload();break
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
window.onhashchange=()=>{if(memory)combo=0;memory=null;stop();draw();$('tabs').scrollIntoView()}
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

