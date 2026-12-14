const vm=require('node:vm'),fs=require('fs'),assert=require('node:assert/strict')
const els={},timers=[]
function get(id){return els[id]??={parentNode:{},children:[{},{},{}],classList:{add(){},remove(){},contains(){return false},toggle(){}},setAttribute(){},querySelector(){}}}
const ctx=vm.createContext({window:{},location:{hash:'#bets'},document:{addEventListener(){},getElementById:get,documentElement:get('html')},localStorage:{},setTimeout:f=>timers.push(f),clearTimeout(){},console,assert})
vm.runInContext(fs.readFileSync('arena.js','utf8').split('async function init()')[0],ctx)
function run(s){return vm.runInContext(s,ctx)}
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
 for(let i=0;i<1800;i++){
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
assert.equal(clean.trace,'1114831831')
assert.ok(clean.distance>300)
`)
console.log("Passed: betting slip, ceremony, visitor prompt, lanes, walls, jump, slide, token collection and continuous play")
