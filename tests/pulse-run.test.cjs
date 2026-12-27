'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {create}=require('../public/pulse-run.js')
const {solve}=require('../public/pulse.js')

function aim(run){
  const {level,wave,gap}=run.state
  const answer=solve(level,wave,gap)
  run.tune(answer.wave,answer.gap)
  assert.equal(run.state.focused,true)
}

// Choose a draw within an actual bin's CDF interval, without replacing the
// board, detection model or counter logic.
function controlled(){
  let draw=0
  const run=create(()=>draw),s=run.state
  const hit=i=>{
    const t=s.level.targets[i],cdf=s.active.model.cdf
    draw=(cdf[t.lo-1]+cdf[t.hi-1])/2
  }
  return {run,s,hit}
}

test('single, fixed and continuous fire use separate controls and only count real hits',()=>{
  const run=create(()=>0),s=run.state
  run.elapse(3000)
  assert.equal(s.remaining,60000)
  run.fire(1);run.elapse(490)
  assert.equal(s.total,1)
  run.fire(50);run.tune(102,104);run.elapse(1800)
  assert.equal(s.wave,100)
  assert.equal(s.total,51)
  assert.equal(s.score,0)
  assert.deepEqual(s.hits,[0])
  assert.ok(!s.focused)
  run.fire(Infinity);run.elapse(1255)
  assert.equal(s.total-51,45)
  run.fire(Infinity);run.elapse(200)
  assert.equal(s.total,96)
  aim(run)
  run.fire(Infinity);run.elapse(1255)
  assert.equal(s.total-96,90)
  assert.equal(s.active.points.length,90)
  assert.equal(s.collected,0)
  assert.equal(s.clears,0)
})

test('retuning during a burst starts a clean pattern but preserves collection and score',()=>{
  const {run,s,hit}=controlled()
  hit(0)
  run.fire(Infinity);run.elapse(350)
  assert.ok(s.hits[0]>0&&s.hits[0]<s.level.targets[0].need)
  const before=s.hits[0]
  run.tune(104,100)
  assert.equal(s.active.points.length,0)
  assert.equal(s.hits[0],before)
  assert.equal(s.score,5*before)
  assert.ok(s.burst.rapid)
  hit(0)
  run.elapse(53)
  assert.ok(s.hits[0]>before)
  assert.equal(s.active.points.length,s.hits[0]-before)
  run.fire(Infinity)
  const total=s.total
  run.elapse(2000)
  assert.equal(s.total,total)
})

test('checkpoints are awarded only once, full zones cannot be farmed, a hint halves only the stage reward',()=>{
  const {run,s,hit}=controlled()
  let collected=0
  for(let n=1;n<=12;n++){
    assert.equal(s.level.n,n)
    assert.ok(!s.focused)
    if(n===1)run.guide()
    aim(run)
    run.fire(Infinity)
    for(const [i,t] of s.level.targets.entries()){
      hit(i)
      run.elapse(1200)
      collected+=t.need
      assert.equal(s.hits[i],t.need)
      assert.equal(s.collected,collected)
      assert.equal(s.clear,i===s.hits.length-1)
    }
    assert.equal(s.score,5*collected+n*100-50)
    assert.equal(s.clears,n)
    assert.equal(s.bonusTime,6*Math.min(3,Math.floor(n/3)))
    assert.equal(s.burst,null)
    run.fire(1)
    assert.equal(s.burst,null)
    run.elapse(800)
  }
})

test('a slow frame stops the stream at the deadline and does not grant late hits',()=>{
  const {run,s,hit}=controlled()
  run.tune(102,100)
  run.elapse(59700)
  hit(0)
  run.fire(Infinity);run.elapse(20000)
  const final=s.total
  assert.ok(final>=2&&final<=4)
  assert.equal(s.remaining,0)
  assert.equal(s.burst,null)
  run.fire(50);run.elapse(5000)
  assert.equal(s.total,final)
  assert.equal(s.score,final*5)
})
