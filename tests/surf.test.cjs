'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {performance}=require('node:perf_hooks')
const {round}=require('../public/surf.js')
const {strength,win,solve}=require('../public/tides.js')

const settings=[]
for(let w=8;w<=32;w++)for(let g=24;g<=80;g++)settings.push([w,g])
const ranges=[[470,650],[340,465],[225,330],[176,224],[141,175],[111,140],
  [78,110],[55,77],[42,54],[32,41],[24,31],[17,23]]
function seeded(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
}
function verify(level,n,wave,gap){
  assert.equal(level.n,n)
  assert.ok(level.title.length>0)
  assert.equal(level.lock,'')
  assert.equal(level.wave,wave)
  assert.equal(level.gap,gap)
  assert.ok(!win(level,wave,gap),'Previous shot already solves this layout')
  assert.equal(level.targets.length,n<=3?1:n<=6?2:3)
  const kinds=[]
  for(const [i,t] of level.targets.entries()){
    assert.ok(t.x!==0&&Math.abs(t.x)<=40&&t.y>=33&&t.y<=46)
    if(i)assert.ok(t.x-level.targets[i-1].x>=24)
    assert.ok(t.min>=0&&t.max<=100&&t.max>t.min)
    assert.ok(Number.isInteger(t.min)&&Number.isInteger(t.max))
    kinds.push(t.min===0?'L':t.max===100?'H':'M')
  }
  const expected=['H','L','M','HL','HH','HM']
  assert.equal(kinds.sort().join(''),expected[n-1]||'HLM')
  const solutions=settings.filter(([w,g])=>win(level,w,g))
  const [lo,hi]=ranges[Math.min(n,12)-1]
  assert.ok(solutions.length>=lo&&solutions.length<=hi,
    'Unexpected solution count '+solutions.length+' on round '+n)
  const answer=solve(level)
  for(const t of level.targets){
    const displayed=Math.round(strength(t.x,t.y,answer.wave,answer.gap))
    assert.ok(displayed>=t.min&&displayed<=t.max)
  }
  return solutions.length
}

test('successive rounds preserve slider positions, with gradually fewer simultaneous solutions',()=>{
  const random=seeded(172)
  for(let run=0;run<6;run++){
    let wave=20,gap=48,last=Infinity
    for(let n=1;n<=18;n++){
      const l=round(n,wave,gap,random)
      const count=verify(l,n,wave,gap)
      if(n<=12)assert.ok(count<last)
      last=count
      const answer=solve(l)
      wave=answer.wave
      gap=answer.gap
    }
  }
})

test('constant and endpoint RNGs leave no starting setting without a playable round',()=>{
  for(const random of [()=>0,()=>.5,()=>1-Number.EPSILON,()=>1]){
    for(const n of [1,2,3,4,5,6,7,8,9,10,11,12,13,100,10000]){
      // With a fixed seed, a layout skips all and only starting settings
      // already inside its winning set. Follow that remainder to exhaustion.
      let remaining=settings
      while(remaining.length){
        const [w,g]=remaining[0]
        const l=round(n,w,g,random)
        verify(l,n,w,g)
        const next=remaining.filter(([a,b])=>win(l,a,b))
        assert.ok(next.length<remaining.length)
        remaining=next
      }
    }
  }
})

test('late stages remain varied and generation is bounded for a timed game',()=>{
  const layouts=new Set()
  let calls=0
  const start=performance.now()
  for(let n=12;n<212;n++){
    const l=round(n,20,48,()=>{calls++;return 0})
    layouts.add(JSON.stringify(l.targets))
  }
  const elapsed=performance.now()-start
  assert.equal(calls,200)
  assert.ok(layouts.size>100)
  // Generous regression limit for slower CI hosts, including Node startup costs.
  assert.ok(elapsed<5000,'200 rounds took '+elapsed+' ms')
  assert.deepEqual(round(13,24,65,seeded(91)),round(13,24,65,seeded(91)))
})
