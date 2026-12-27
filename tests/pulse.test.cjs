'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {performance}=require('node:perf_hooks')
const {distribution,sample}=require('../public/q.js')
const {round,read,solve}=require('../public/pulse.js')

function seeded(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
}
const model=({wave,gap})=>distribution({wave:wave/100,gap:gap/100,gates:3,visibility:1})
const qualifies=(l,v)=>v.every((p,i)=>p>=l.targets[i].min)
function checkLevel(l){
  assert.ok(l.title)
  assert.equal(l.targets.length,l.n<=3?1:l.n<=6?2:3)
  assert.ok(!qualifies(l,read(l)))
  for(const [i,t] of l.targets.entries()){
    assert.ok(Number.isInteger(t.lo)&&Number.isInteger(t.hi))
    assert.ok(t.lo>=120&&t.hi<=680&&t.lo<t.hi)
    if(i)assert.ok(t.lo-l.targets[i-1].hi>=64)
    assert.ok(Number.isInteger(t.min*10)&&t.min>=10&&t.min<=30)
    assert.ok(Number.isInteger(t.need)&&t.need>0)
  }
  const answer=solve(l)
  for(const n of [answer.wave,answer.gap])assert.ok(n>=60&&n<=160&&n%2===0)
  const values=read(l,answer.wave,answer.gap)
  assert.ok(qualifies(l,values))
  const {weights}=model(answer)
  for(const [i,t] of l.targets.entries()){
    const sum=weights.subarray(t.lo,t.hi).reduce((s,v)=>s+v,0)
    assert.equal(values[i],Math.round(sum*1000)/10)
  }
  assert.deepEqual(solve(l,answer.wave,answer.gap),answer)
  assert.deepEqual(solve(JSON.parse(JSON.stringify(l))),answer)
  return answer
}

test('progressive rounds preserve controls, shrink bands and increase the number of detections required',()=>{
  const random=seeded(8462)
  for(let run=0;run<10;run++){
    let wave=100,gap=100,width=800,total=0
    for(let n=1;n<=18;n++){
      const l=round(n,wave,gap,random)
      assert.equal(l.n,n)
      assert.equal(l.wave,wave)
      assert.equal(l.gap,gap)
      const size=l.targets[0].hi-l.targets[0].lo
      const needed=l.targets.reduce((sum,t)=>sum+t.need,0)
      assert.ok(n<=12?size<width&&needed>total:size===width&&needed===total)
      width=size
      total=needed
      const answer=checkLevel(l)
      wave=answer.wave
      gap=answer.gap
    }
  }
})

test('even fixed RNGs give an unsolved layout from every legal starting pair',()=>{
  // Exhaustive computation is only used in this offline test. The game
  // evaluates a small set of anchors and never creates the entire grid.
  const grid=[]
  for(let wave=60;wave<=160;wave+=2)for(let gap=60;gap<=160;gap+=2){
    grid.push({wave,gap,cdf:model({wave,gap}).cdf})
  }
  for(const seed of [0,.5,1])for(const n of [1,2,3,4,5,6,7,8,9,10,11,12,1000]){
    let remaining=grid
    while(remaining.length){
      const {wave,gap}=remaining[0]
      const l=round(n,wave,gap,()=>seed)
      checkLevel(l)
      // With identical random proposals only these starts skip this layout.
      const next=remaining.filter(({cdf})=>l.targets.every(t=>
        Math.round((cdf[t.hi-1]-cdf[t.lo-1])*1000)/10>=t.min))
      assert.ok(next.length<remaining.length)
      remaining=next
    }
  }
})

test('detected-point counts are balanced for a 60 second game, including the three-band finale',()=>{
  const random=seeded(177)
  for(const [n,lo,hi] of [[1,65,87],[4,150,190],[7,230,280],[12,400,500]]){
    let sum=0
    for(let trial=0;trial<100;trial++){
      const l=round(n,100,100,random)
      const {cdf}=model(solve(l))
      const left=l.targets.map(t=>t.need)
      let shots=0
      while(left.some(num=>num>0)&&shots<2000){
        const x=sample(cdf,random)*800
        for(const [i,t] of l.targets.entries())if(x>=t.lo&&x<t.hi)left[i]--
        shots++
      }
      assert.ok(shots<2000)
      sum+=shots
    }
    assert.ok(sum/100>=lo&&sum/100<=hi,'Round '+n+' mean shots '+sum/100)
  }
})

test('late play remains varied and repeated hints use a bounded local search',()=>{
  const start=performance.now()
  const seen=new Set()
  for(let n=12;n<112;n++){
    const l=round(n,88,156,()=>0)
    seen.add(JSON.stringify(l.targets))
    for(const [wave,gap] of [[60,160],[160,60],[104,126]]){
      const hint=solve(l,wave,gap)
      assert.ok(qualifies(l,read(l,hint.wave,hint.gap)))
    }
  }
  assert.ok(seen.size>75)
  assert.ok(performance.now()-start<5000)
})
