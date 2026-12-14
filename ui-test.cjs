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
location.hash='#play';draw();play([1,0,3,2,2],true)`)
for(let round=1;round<=3;round++){
 while(timers.length)timers.shift()()
 run("assert.equal(memory.ready,true);memory.sequence.slice(0,memory.wave+2).forEach(tap)")
}
run("assert.equal(memory,null);assert.equal(combo,12);assert.ok(runResult.includes('Practice complete'));assert.equal(state.balance,1000)")
console.log("Passed: betting slip, ceremony, visitor prompt and all three waves of practice")
