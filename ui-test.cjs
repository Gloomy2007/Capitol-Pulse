const vm=require('node:vm'),fs=require('fs'),assert=require('node:assert/strict')
const els={},timers=[]
function get(id){return els[id]??={parentNode:{},children:[{},{},{}],classList:{add(){},remove(){},contains(){return false},toggle(){}},setAttribute(){},querySelector(){}}}
const classes=new Set()
get('html').classList={contains:name=>classes.has(name),toggle:(name,on)=>on?classes.add(name):classes.delete(name)}
get('easy').setAttribute=(key,value)=>{get('easy')[key]=value}
const ctx=vm.createContext({window:{},location:{hash:'#bets'},document:{addEventListener(){},getElementById:get,documentElement:get('html')},localStorage:{},setTimeout:f=>timers.push(f),clearTimeout(){},console,assert})
vm.runInContext(fs.readFileSync('arena.js','utf8').split('async function init()')[0],ctx)
function run(s){return vm.runInContext(s,ctx)}
for(const on of [false,true,false,true,false]){
 if(on!==classes.has('easy'))get('easy').onclick()
 assert.equal(classes.has('easy'),on)
 assert.equal(get('easy')['aria-pressed'],String(on))
 assert.equal(get('easy-state').textContent,on?'On':'Off')
 assert.equal(get('interview').parentNode.open,on)
}
assert.equal(ctx.localStorage.easy,'no')
ctx.localStorage={get easy(){throw Error('Storage disabled')},set easy(value){throw Error('Storage disabled')}}
get('easy').onclick()
assert.ok(classes.has('easy'))
get('easy').onclick()
assert.ok(!classes.has('easy'))
ctx.localStorage={}
console.log('Passed: Easy read on/off, label, transcript, saved preference and disabled storage')
run(`state={balance:1000,game:4,round:3,me:{wins:0},server:new Date(),deadline:new Date(Date.now()+320000),roster:[1,2,3,4,5,6].map(id=>({id,name:'Player'+id,died:id<3?id:null,kills:0}))}
lastRead=Date.now()
draw()
assert.equal(slip.target,3)
assert.equal(slip.guess,1)
assert.ok($('view').innerHTML.includes('Bet 10 credits on Player3'))
slip.market='exit';slip.guess=undefined;draw()
assert.equal(slip.guess,3)
state.round=6;draw();assert.equal(slip.target,1)
assert.ok($('view').innerHTML.includes('Early picks'))
state.me=null;draw();assert.ok($('view').innerHTML.includes('Sign in to place bets'))
location.hash='#play'
assert.match(content(),/Capitol Sprint/)
assert.match(content(),/Sign in to earn credits/)`)
vm.runInContext(fs.readFileSync('runner.js','utf8'),ctx)
run(`
function trial(course,controls){
 const runner=sprintModel(course)
 const events=[]
 for(let i=0;i<2400;i++){
  const s=runner.snapshot()
  if(controls)controls(runner,s)
  const event=runner.step(1/60)
  if(event)events.push(event)
  if(event==='crash')break
 }
 return {...runner.snapshot(),events}
}
assert.equal(trial([10,11,12,0]).crash,'wall')
assert.equal(trial([10,11,12,14]).crash,'jump')
assert.equal(trial([10,11,12,18]).crash,'slide')
const clean=trial([10,11,12,14,28,5,11,28,4,10],(r,s)=>{
 const code=s.course[s.index%s.course.length]
 const offset=Math.floor(code/10)-s.x
 if(Math.abs(offset)>.55)r.move(offset>0?'right':'left')
 const remaining=26+17*s.index-s.distance
 if(remaining<4&&code%10>=4&&!s.slide&&!s.height)r.move(code%10<7?'up':'down')
})
assert.equal(clean.crash,'')
assert.ok(clean.coins>10)
assert.equal(clean.trace.slice(0,10),'1114831831')
assert.equal(clean.multiplier,3)
assert.ok(clean.distance>300&&clean.distance<400)
const pace=sprintModel([10])
let seconds=0
for(const [metres,tier] of [[0,1],[110,2],[230,3],[700,3]]){
 while(pace.snapshot().distance<metres){
  const before=pace.snapshot().distance
  pace.step(1/60)
  assert.ok(pace.snapshot().distance-before<=10/60+1e-8)
  seconds+=1/60
 }
 assert.equal(pace.snapshot().multiplier,tier)
}
assert.ok(seconds>70)
`)
console.log("Passed: betting slip, ceremony, visitor prompt, lanes, walls, jump, slide, token collection and continuous play")
