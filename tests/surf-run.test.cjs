const test=require('node:test')
const assert=require('node:assert/strict')
const {create,precise,kind}=require('../public/surf-run.js')

test('first interaction starts a real-time clock and pausing suspends it',()=>{
  const run=create(),s=run.state
  run.sync(20000,true)
  assert.equal(s.remaining,60)
  assert.ok(run.begin(21000))
  run.sync(21250,true)
  run.sync(21240,true)
  run.sync(23000,true)
  assert.equal(s.remaining,58)
  run.sync(23000,false)
  run.sync(170000,true)
  run.sync(171000,true)
  assert.equal(s.remaining,57)
  assert.equal(run.begin(228000),false)
  assert.equal(s.remaining,0)
})

test('count an in-flight checkpoint at zero, without allowing an extra shot at zero',()=>{
  const run=create(),s=run.state
  run.begin(0)
  run.settle(true,1,1,false)
  run.settle(true,1,1,false)
  assert.ok(run.begin(59990))
  run.sync(60700,true)
  assert.equal(run.begin(60700),false)
  for(let n=3;n<=15;n++){
    const result=run.settle(true,0,n<=3?1:n<=6?2:3,false)
    assert.equal(result.seconds,[3,6,9].includes(n)?6:0)
    if(n===3)assert.ok(run.begin(60700))
  }
  assert.equal(s.bonusTime,18)
  assert.equal(s.remaining,18)
  assert.equal(create().state.hits,0)
})

test('combo, precision and assistance use the displayed target values',()=>{
  const run=create(),s=run.state
  const targets=[{min:78,max:100},{min:0,max:22},{min:38,max:62}]
  assert.deepEqual(targets.map(kind),['sun','moon','gem'])
  for(const [i,t] of targets.entries()){
    assert.ok(precise(t,[98,2,52][i]))
    assert.ok(!precise(t,[97,3,47][i]))
  }
  assert.equal(run.settle(false,0,1,false).points,0)
  assert.equal(run.settle(true,1,1,false).points,150)
  assert.equal(run.settle(true,2,3,true).points,210)
  assert.equal(run.settle(false,0,1,false).points,-30)
  assert.equal(s.best,2)
  assert.equal(s.combo,0)
  assert.equal(s.exact,3)
  for(let n=0;n<9;n++)assert.equal(run.settle(true,0,2,false).points,200+20*Math.min(n,5))
})
