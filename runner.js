// Capitol Sprint. Each course entry describes a single cross-section of the causeway.
function sprintGate(code, index, lane) {
  const sun = Math.floor(code / 10)
  if (lane === sun) return code % 10 < 4 ? 'sun' : code % 10 < 7 ? 'jump' : 'slide'
  return index > 2 && lane === (sun + 1) % 3 ? 'wall' : 'open'
}

function sprintModel(course) {
  let distance = 0, index = 0, coins = 0, x = 1, lane = 1
  let jump = 0, slide = 0, crash = '', trace = ''
  return {
    move(key) {
      if (key === 'left') lane = Math.max(0, lane - 1)
      if (key === 'right') lane = Math.min(2, lane + 1)
      if (key === 'up' && !jump) { jump = 1.08; slide = 0 }
      if (key === 'down') { jump = 0; slide = .98 }
    },
    step(dt) {
      if (crash) return
      const speed = Math.min(10, 7 + distance / 200)
      distance += speed * dt
      x += Math.sign(lane-x) * Math.min(Math.abs(lane-x),dt*6.6)
      jump = Math.max(0,jump-dt)
      slide = Math.max(0,slide-dt)
      if (distance < 26 + index*17) return
      const here = Math.round(x)
      const gate = sprintGate(course[index%course.length], index, here)
      const pose = jump > .075 && jump < 1.03 ? 1 : slide > 0 ? 2 : 0
      if (gate === 'wall' || gate === 'jump' && pose !== 1 || gate === 'slide' && pose !== 2) {
        crash = gate
        return 'crash'
      }
      if (trace.length < 2048) trace += String(here + 3*pose)
      index++
      if (gate !== 'open') { coins++; return 'coin' }
    },
    snapshot() {
      return {distance,index,coins,x,slide,crash,trace,course,multiplier:distance>=230?3:distance>=110?2:1,height:Math.max(0,4*jump*(1.08-jump)/(1.08*1.08))}
    }
  }
}

function sprintRenderer(canvas) {
  const c = canvas.getContext('2d')
  const tau = 2*Math.PI
  const ink='#241c3d', gold='#ffce68'
  function rect(x,y,w,h,color) { c.fillStyle=color;c.fillRect(x,y,w,h) }
  function poly(color,...p) {
    c.fillStyle=color;c.beginPath();c.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
    c.closePath();c.fill()
  }
  function oval(x,y,w,h,color) {
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill()
  }
  function stroke(col,w,...p) {
    c.beginPath();c.moveTo(p[0],p[1]);c.lineWidth=w;c.lineCap='round';c.lineJoin='round'
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
    c.strokeStyle=col;c.stroke()
  }
  function gradient(y,end,...cols){
    const g=c.createLinearGradient(0,y,0,end)
    cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v))
    return g
  }
  function star(x,y,r,col){
    poly(col,x,y-r,x+r*.23,y-r*.25,x+r,y,x+r*.23,y+r*.25,x,y+r,x-r*.23,y+r*.25,x-r,y,x-r*.23,y-r*.25)
  }
  function skyline(){
    rect(0,0,480,214,gradient(0,215,'#463579','#bd6386','#ffab76','#fff4ba'))
    for(let i=0;i<32;i++)star(i*113%480,i*61%123,1+i%3,'#fffadaad')
    oval(240,155,90,90,'#fff0c52b')
    oval(240,155,69,69,'#ffe9a8')
    for(let i=0;i<9;i++){
      const x=(i*173)%480,y=92+(i*47)%74
      oval(x,y,30,1.5,'#fff1c683');oval(x+11,y-3,13,2.2,'#fff1c677')
    }
    for(let j=0;j<2;j++){
      for(let i=0;i<32;i++){
        const x=i*16-4, y=130+j*31+(i*31%53)
        const col=j?'#60436d':'#ac5e75'
        rect(x,y,15,222-y,col);poly(col,x,y,x+8,y-18,x+15,y)
        for(let k=0;k<4;k++)rect(x+4,y+6+k*9,3,5,'#ffc77d')
      }
    }
    for(const dir of [-1,1]){
      c.save();c.translate(240,206);c.scale(dir,1)
      for(let i=0;i<3;i++){
        const x=34+i*29,h=63+i*13
        rect(x,-h,19,h,'#603961');rect(x+2,-h,4,h,'#ef9968')
        poly('#633c67',x-3,-h,x+9,-h-40,x+22,-h)
        rect(x+8,-h-40,2,33,gold);star(x+9,-h-41,4,'#fff2ad')
        for(let k=0;k<3;k++)rect(x+9,8-h+k*13,5,8,gold)
      }
      c.restore()
    }
    rect(238,91,4,50,ink);star(240,91,7,'#fff7c0')
    oval(240,165,40,44,'#523259');oval(240,159,35,34,'#bd685f')
    for(let i=-2;i<3;i++)stroke(gold,2,240+i*3,124,240+i*13,148,240+i*15,161)
    rect(193,160,94,47,'#462950');rect(191,160,98,5,gold)
    for(let i=0;i<8;i++)rect(198+11*i,168,4,35,'#eb9265')
    oval(240,180,17,17,gold);oval(240,180,14,14,ink);star(240,180,11,gold)
    rect(0,204,480,516,gradient(204,720,'#7c6081','#38314e','#211d39'))
  }
  function project(z){ return 10/(10+z) }
  function strip(a,b,col) {
    poly(col,240+a*.05,223,240+b*.05,223,240+b*1.35,725,240+a*1.35,725)
  }
  function road(d){
    strip(-214,214,gradient(220,720,'#c9908f','#887691','#564f72'))
    for(const x of [-203,-66,66,203]){
      strip(x-4,x+4,'#3a3155');strip(x-1,x+1,'#ffcb83')
    }
    for(let i=24;i>=0;i--){
      const z=4*i-d%4
      if(z < -2.6)continue
      const s=project(z),y=204+386*s
      rect(240-201*s,y,402*s,1.8*s,'#48335688')
      for(let lane=-1;lane<=1;lane++){
        const x=240+lane*132*s
        rect(x-48*s,y,96*s,1.1*s,'#edd0ab70')
        rect(x-42*s,y+4*s,3*s,5*s,'#3e2e4b85')
        rect(x+39*s,y+4*s,3*s,5*s,'#3e2e4b85')
      }
    }
    for(const side of [-1,1]){
      c.save();c.translate(240,204);c.scale(side,1)
      poly('#312744',9,14,240,278,240,475,9,20)
      poly('#ffb06a',9,13,240,262,240,282,9,15)
      for(let i=15;i>=0;i--){
        const z=8*i-d%8
        if(z< -2)continue
        const s=project(z)
        c.save();c.translate(217*s,386*s);c.scale(s,s)
        rect(48,-615,133,630,'#453058')
        rect(54,-615,12,630,'#996082')
        rect(74,-505,31,479,'#261e43')
        for(let k=0;k<7;k++)rect(80,-490+k*60,19,35,k%2?'#f59262':'#ffd682')
        rect(-3,-111,23,111,ink);rect(2,-100,4,88,gold)
        poly('#241936',-13,-127,31,-127,23,-104,-5,-104)
        oval(9,-140,33,40,'#ffb43230');oval(9,-140,15,19,'#ffcc6b');oval(9,-145,8,13,'#fffbd9')
        poly(ink,-10,-155,9,-174,28,-155)
        if((i+Math.floor(d/8))%2===0){
          rect(33,-445,6,412,ink)
          rect(-28,-410,69,6,gold)
          poly('#ae284b',-22,-404,30,-404,30,-240,4,-262,-22,-240)
          star(4,-332,22,gold)
          rect(-18,-395,2,124,gold);rect(24,-395,2,124,gold)
        }
        c.restore()
      }
      c.restore()
    }
  }
  function coin(x,y,a) {
    c.save();c.translate(x,y)
    oval(0,0,31,31,'#ffda583c')
    c.scale(.62+.38*Math.abs(Math.cos(a)),1)
    oval(0,2,21,22,'#974827');oval(0,0,21,21,'#fff5b4')
    oval(0,0,18,18,'#ffb51f');oval(0,0,14,14,'#ed8729')
    star(0,0,14,'#fffcae');c.restore()
  }
  function obstacle(kind,a) {
    if(kind==='open')return
    oval(0,1,55,10,'#25193566')
    if(kind==='wall'){
      rect(-55,-147,110,147,'#221b40');rect(-49,-138,98,130,'#774665')
      rect(-43,-130,86,111,'#4e2f57')
      poly('#ad6b77',-56,-146,-41,-158,41,-158,56,-146)
      for(const x of [-48,43])rect(x,-139,5,129,'#efa468')
      for(let j=0;j<3;j++)rect(-46,-129+j*51,92,5,'#b67069')
      stroke('#ff7d69',10,-23,-102,23,-55);stroke('#ff7d69',10,-23,-55,23,-102)
      return
    }
    if(kind==='jump'||kind==='slide'){
      const low=kind==='jump',y=low?-57:-146
      for(const x of [-54,44]){rect(x,y,10,-y,ink);rect(x+3,y,4,-y,gold)}
      rect(-59,y,118,49,ink);rect(-55,y+4,110,41,low?'#da4531':'#116577')
      for(const x of [-32,0,32])stroke('#fff3bc',7,x-10,y+(low?31:17),x,y+(low?17:31),x+10,y+(low?31:17))
    }
    coin(0,(kind==='jump'?-119:kind==='slide'?-38:-62)+Math.sin(a*2)*4,a)
  }
  function courier(state){
    const {distance:d,x,slide,height}=state
    const a=d*1.28,bob=Math.abs(Math.sin(a))*4
    c.save();c.translate(240+(x-1)*132,590)
    oval(0,0,42-height*14,10,'#251d4288')
    c.translate(0,-height*110-bob)
    if(slide){c.scale(1.13,.53);c.translate(-8,0);c.rotate(.17)}
    function limb(w,col,...p){stroke(ink,w+5,...p);stroke(col,w,...p)}
    for(const side of [-1,1]){
      const phase=Math.sin(a)*side
      const knee=side*(11+height*10), foot=side*(13+height*12)
      const y=-9-19*Math.max(0,phase)-height*(side===1?27:4)
      limb(13,'#424074',side*8,-52,knee,-29-7*phase,foot,y)
      limb(10,'#e46f40',foot-4,y,foot+5,y)
      stroke('#ffdec0',4,foot-6,y+4,foot+6,y+4)
      limb(12,'#218999',side*17,-85,side*(30+height*10),-64+phase*10,side*(29+height*16),-57+phase*17-height*22)
      oval(side*(29+height*16),-57+phase*17-height*22,6,7,'#f3a277')
    }
    poly(ink,-25,-91,0,-103,25,-91,20,-45,-20,-45)
    poly('#31acb5',-21,-89,0,-98,21,-89,16,-51,-16,-51)
    rect(-18,-56,36,6,gold)
    poly('#ad2843',-21,-91,19,-91,9,-75,-12,-75)
    poly('#ff5843',-13,-92,8,-86,-26,-68,-37+Math.cos(a)*7,-43,-46,-55,-57,-54,-35,-82)
    rect(-10,-78,25,24,ink);rect(-7,-75,19,18,'#c66d3a');star(3,-66,8,gold)
    oval(0,-113,25,24,ink);oval(0,-118,23,20,'#503052')
    oval(0,-137,14,13,ink);oval(-4,-140,7,5,'#814566')
    rect(-12,-130,24,4,gold)
    for(const side of [-1,1]){oval(side*22,-109,6,10,ink);oval(side*22,-109,4,7,gold)}
    stroke('#ff7f47',6,-20,-96,0,-90,20,-96)
    c.restore()
  }
  // Cache the still skyline. Only the road and foreground need to move.
  let backdrop
  if (typeof document !== 'undefined') {
    c.setTransform(canvas.width/480,0,0,canvas.height/720,0,0)
    skyline()
    backdrop=document.createElement('canvas')
    backdrop.width=canvas.width;backdrop.height=canvas.height
    const bg=backdrop.getContext('2d')
    bg.drawImage(canvas,0,0)
  }
  return function paint(state,fx){
    const {distance,index,course}=state
    c.setTransform(canvas.width/480,0,0,canvas.height/720,0,0)
    if(backdrop)c.drawImage(backdrop,0,0,480,720)
    else skyline()
    road(distance)
    for(let i=index+6;i>=index;i--){
      const z=26+i*17-distance,s=project(z)
      if(z>110)continue
      c.save();c.translate(240,204+386*s);c.scale(s,s)
      c.globalAlpha=Math.min(1,(110-z)/30)
      for(let lane=0;lane<3;lane++){
        c.save();c.translate((lane-1)*132,0)
        obstacle(sprintGate(course[i%course.length],i,lane),distance*.22+i)
        c.restore()
      }
      c.restore()
    }
    courier(state)
    if(fx>0){
      const r=28+(1-fx)*66
      for(let i=0;i<10;i++)star(240+(state.x-1)*132+Math.cos(i*tau/10)*r,510+Math.sin(i*tau/10)*r,10*fx,gold)
    }
  }
}

function mountSprint(root, api) {
  const byId=id=>root.querySelector('#'+id)
  const canvas=byId('sprint')
  if(window.devicePixelRatio<=1){canvas.width=480;canvas.height=720}
  const paint=sprintRenderer(canvas)
  const listeners=new AbortController()
  const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:listeners.signal})
  let model,phase='ready',frame,last,swipe,audio,fx=0,pending=false,paidMessage='',key
  let best=Number(localStorage.sprintBest)||0
  let sound=localStorage.sound==='on'
  function randomTrack(){
    return [10,11,12,...Array.from({length:93},()=>Math.floor(Math.random()*30))]
  }
  function activate(){
    if(!sound||!window.AudioContext)return
    audio??=new AudioContext()
    audio.resume().catch(()=>{})
  }
  function tone(hz,secs=.13){
    if(!sound||!audio)return
    const osc=audio.createOscillator(),gain=audio.createGain()
    osc.frequency.value=hz
    gain.gain.value=.075
    gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+secs)
    osc.connect(gain).connect(audio.destination)
    osc.start();osc.stop(audio.currentTime+secs)
  }
  let lastMode,lastPending,lastMessage
  function status(){
    const snap=model.snapshot()
    const metres=Math.floor(snap.distance)
    const put=(id,value)=>{const el=byId(id);if(el.textContent!==value)el.textContent=value}
    put('metres',metres+' m')
    put('suns','☀ '+snap.coins)
    put('boost',snap.multiplier+'×')
    put('nextBoost',metres<110?'2× in '+(110-metres)+' m':metres<230?'3× in '+(230-metres)+' m':'Max boost')
    put('runWallet',api.wallet())
    put('record','Best '+Math.max(best,metres)+' m')
    if(phase==='running'&&lastMode===phase&&lastPending===pending&&lastMessage===paidMessage)return
    lastMode=phase;lastMessage=paidMessage;lastPending=pending
    byId('pauseRun').disabled=!['running','paused'].includes(phase)
    put('pauseRun',phase==='paused'?'▶':'Ⅱ')
    byId('pauseRun').setAttribute('aria-label',phase==='paused'?'Resume':'Pause')
    put('rewardLine',paidMessage||api.info())
    byId('startRun').disabled=(pending&&phase!=='paused')||phase==='loading'
    if(phase==='over')put('startRun',pending?'Saving…':queued?'Retry saving':'Run again')
  }
  function panel(mode,title,body,button){
    phase=mode
    byId('cover').hidden=false
    byId('sprintTitle').textContent=title
    byId('runTip').textContent=body
    byId('startRun').textContent=button
    status()
  }
  function pause(){
    if(phase!=='running')return
    cancelAnimationFrame(frame)
    panel('paused','Paused','Take a breath. Your run is saved here.','Resume')
  }
  function resume(){
    phase='running'
    byId('cover').hidden=true
    last=performance.now()
    frame=requestAnimationFrame(loop)
    status()
  }
  async function begin(){
    if(phase==='loading'||phase==='running')return
    if(phase==='paused'){activate();resume();return}
    if(pending)return
    if(queued){await saveCoins();return}
    activate()
    root.scrollIntoView({block:'center'})

    paidMessage=''
    panel('loading','Capitol Sprint','Preparing the route…','Loading…')
    try{
      const data=await api.begin()
      if(listeners.signal.aborted)return
      key=data?.run_id
      model=sprintModel(data?.course||randomTrack())
      fx=0
      resume()
      if(document.hidden)pause()
    }catch(error){
      if(!listeners.signal.aborted)panel('ready','Capitol Sprint',error.message||'Connection lost.','Retry')
    }
  }
  // Checkpoints include the whole route. If a request is slow, the newest
  // checkpoint covers all intervening suns. Replaying a checkpoint is safe.
  let queued=null
  async function saveCoins(){
    if(pending||!queued)return
    pending=true
    paidMessage='Saving to wallet…'
    status()
    try{
      while(queued){
        const proof=queued
        let result
        try{
          result=await api.claim(proof)
        }catch(error){
          if(error.code)throw error
          await new Promise(resolve=>setTimeout(resolve,650))
          result=await api.claim(proof)
        }
        if(queued===proof)queued=null
        paidMessage=result.note
        if(result.me.rewarded===result.game*10+result.round){
          key=null
          queued=null
          paidMessage+=' · Round limit reached'
        }
      }
    }catch(error){
      if(error.code==='P0001'){
        key=null
        queued=null
      }
      paidMessage=error.message||'Could not reach wallet. Retry saving.'
    }finally{
      pending=false
      if(!listeners.signal.aborted)status()
    }
  }
  function loop(now){
    if(phase!=='running')return
    let dt=Math.min(.09,Math.max(0,(now-last)/1000))
    last=now
    fx=Math.max(0,fx-dt*2.7)
    while(dt>0){
      const step=Math.min(1/90,dt)
      const event=model.step(step)
      dt-=step
      if(event==='crash')break
      if(event==='coin'){
        const snap=model.snapshot()
        tone(550+snap.coins%5*60)
        fx=1
        if(key){
          queued=key+':'+snap.trace
          saveCoins()
        }
      }
    }
    const snap=model.snapshot()
    paint(snap,fx)
    if(snap.crash){
      best=Math.max(best,Math.floor(snap.distance))
      localStorage.sprintBest=best
      tone(110,.32)
      const hint={jump:'Jump over the red hurdle.',slide:'Slide under the blue gate.',wall:'Switch lanes to dodge the X.'}
      panel('over',Math.floor(snap.distance)+' m · '+snap.coins+' suns',hint[snap.crash],'Run again')
      return
    }
    status()
    frame=requestAnimationFrame(loop)
  }
  function move(dir){
    if(phase!=='running')return
    model.move(dir)
    if(dir==='up'||dir==='down')tone(dir==='up'?430:240)
  }
  function updateSound(){
    byId('soundRun').textContent=sound?'Sound on':'Sound off'
    byId('soundRun').setAttribute('aria-pressed',String(sound))
  }
  listen(byId('startRun'),'click',begin)
  listen(byId('pauseRun'),'click',()=>phase==='running'?pause():begin())
  listen(byId('soundRun'),'click',()=>{
    sound=!sound
    localStorage.sound=sound?'on':'off'
    updateSound();activate();tone(520)
  })
  for(const button of root.querySelectorAll('[data-move]')){
    listen(button,'click',()=>move(button.dataset.move))
  }
  listen(canvas,'pointerdown',e=>{
    if(!e.isPrimary||phase!=='running')return
    canvas.setPointerCapture(e.pointerId)
    swipe={x:e.clientX,y:e.clientY}
  })
  function gesture(e){
    if(!swipe||!e.isPrimary)return
    const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y
    if(Math.max(Math.abs(dx),Math.abs(dy))<18)return
    move(Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down'))
    swipe=null
  }
  listen(canvas,'pointermove',gesture)
  listen(canvas,'pointerup',e=>{gesture(e);swipe=null})
  listen(canvas,'pointercancel',()=>{swipe=null})
  listen(document,'keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
    if(e.key==='Escape'||e.key.toLowerCase()==='p'){
      if(phase==='paused')begin()
      else pause()
      return
    }
    const dir={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',' ':'up',a:'left',s:'down',d:'right',w:'up'}[e.key]
    if(dir&&phase==='running'){
      e.preventDefault()
      move(dir)
    }
  })
  listen(document,'visibilitychange',()=>{if(document.hidden)pause()})
  listen(window,'blur',pause)
  model=sprintModel([10,11,12,4,27,15,12])
  paint(model.snapshot(),0)
  updateSound()
  panel('ready','Capitol Sprint','Swipe to steer, jump or slide. Dodge the X.','Start run')
  return {
    active:()=>phase==='loading'||phase==='running'||phase==='paused'||pending,
    refresh:()=>{if(!pending&&phase!=='running'&&phase!=='paused'){if(!queued)paidMessage='';status()}},
    destroy:()=>{
      listeners.abort()
      cancelAnimationFrame(frame)
      audio?.close()
    }
  }
}

