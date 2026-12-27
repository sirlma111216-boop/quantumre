'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {round,check,solve}=require('../public/raid.js')
const observation=require('../public/observation.js')
const {distribution}=require('../public/q.js')

function seeded(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
}
const state=(left,right)=>({left,right,phase:0})

test('the hunter removes all interference, while every reference is visibly coherent',()=>{
  for(const rng of [()=>0,()=>1,seeded(18)])for(let n=1;n<=36;n++){
    const l=round(n,rng)
    assert.equal(l.n,n)
    assert.equal(l.linked,n<=2)
    assert.equal(l.phaseOn,false)
    assert.equal(l.start.phase,0)
    assert.equal(l.target,0)
    assert.equal(l.tolerance,0)
    assert.ok(l.wave>=l.gap&&l.wave<=1.2&&l.gap>=.88)
    assert.equal(Math.max(l.start.left,l.start.right),100)
    assert.equal(check(l,l.start).win,false)
    const start=observation.config(l,l.start)
    assert.equal(start.visibility,0)
    const hint=solve(l),restored=observation.config(l,hint)
    assert.equal(restored.gates,3)
    assert.equal(restored.phase,0)
    assert.equal(Math.round(restored.visibility*100),l.goal)
    assert.ok(check(l,hint).win)
    const a=distribution(start).weights,b=distribution(restored).weights
    assert.ok(a.reduce((s,p,i)=>s+Math.abs(p-b[i]),0)>.15)
  }
})

test('the linked controls enforce synchrony; integer limits and both edges of the band are inclusive',()=>{
  const first=round(1)
  assert.equal(first.need,60)
  assert.equal(first.max,100)
  assert.equal(first.goal,100)
  assert.equal(check(first,state(40,40)).win,true)
  assert.equal(check(first,state(40,39)).win,false)
  assert.equal(check(first,state(41,41)).win,false)
  const second=round(2)
  for(const n of [second.need,second.max]){
    assert.equal(check(second,state(100-n,100-n)).win,true)
  }
  for(const n of [second.need-1,second.max+1]){
    assert.equal(check(second,state(100-n,100-n)).win,false)
  }
  for(const s of [state(-1,-1),state(101,101),state(27.5,27.5),{...state(20,20),phase:5}]){
    assert.equal(check(first,s).win,false)
  }
})

test('all variants have a true center solution and shrinking, nontrivial windows of valid settings',()=>{
  const rng=seeded(932)
  const limits=[[41,41],[23,23],[1300,1600],[1070,1290],[860,1060],[640,850],
    [450,630],[330,445],[240,321],[170,226],[120,165],[75,114]]
  let previous=1
  for(let n=1;n<=12;n++){
    const seen=new Set()
    let widest=0,narrowest=1
    for(let k=0;k<1024;k++){
      const l=round(n,rng)
      const key=[Math.max(l.minLeft,l.minRight),Math.min(l.minLeft,l.minRight),l.goal].join()
      if(seen.has(key))continue
      seen.add(key)
      if(n>1){
        assert.equal(l.max-l.goal,l.goal-l.need)
        assert.equal(l.max-l.need,2*(13-n))
        assert.ok(check(l,state(l.minLeft,l.minRight)).power>l.max)
        assert.equal(check(l,state(l.minLeft,l.minRight)).win,false)
      }
      if(n>=3){
        assert.notEqual(l.minLeft,l.minRight)
        assert.ok(Math.min(l.minLeft,l.minRight)>0)
      }
      let winners=0,exact=false
      const central=[]
      for(let left=0;left<=100;left++)for(let right=0;right<=100;right++){
        const s=state(left,right),r=check(l,s)
        const power=Math.round(Math.sqrt((100-left)*(100-right)))
        const allowed=(!l.linked||left===right)&&left>=l.minLeft&&right>=l.minRight
        assert.equal(r.power,power)
        assert.equal(r.win,allowed&&power>=l.need&&power<=l.max)
        if(!r.win)continue
        winners++
        assert.notEqual(left,l.start.left)
        assert.notEqual(right,l.start.right)
        if(n>=7)assert.notEqual(left,right)
        if(power===l.goal)central.push(s)
        if((100-left)*(100-right)===l.goal*l.goal)exact=true
      }
      assert.ok(exact)
      const [min,max]=limits[n-1]
      assert.ok(winners>=min&&winners<=max)
      const fraction=winners/(l.linked?101:10201)
      widest=Math.max(widest,fraction)
      narrowest=Math.min(narrowest,fraction)
      for(const from of [l.start,state(18,47),state(100,0),state(0,0)]){
        const distance=s=>(s.left-from.left)**2+(s.right-from.right)**2
        const hint=solve(l,from)
        const r=check(l,hint)
        assert.ok(r.win&&r.exact&&r.leftOK&&r.rightOK&&r.bandOK)
        assert.equal(distance(hint),Math.min(...central.map(distance)))
      }
    }
    if(n===12)assert.equal(seen.size,67)
    assert.ok(widest<previous)
    previous=narrowest
  }
})

test('endless rounds keep varying the tracked arm, reversal and shape at the final difficulty',()=>{
  const variants=new Set(),starts=new Set()
  for(let n=12;n<212;n++){
    const l=round(n,()=>0)
    assert.equal(l.max-l.need,2)
    assert.equal(l.goal,l.need+1)
    variants.add([l.minLeft,l.minRight,l.wave,l.gap].join())
    starts.add([l.start.left,l.start.right].join())
  }
  assert.ok(variants.size>150)
  assert.deepEqual([...starts].sort(),['0,100','100,0','100,100'])
  assert.deepEqual(round(15,seeded(15)),round(15,seeded(15)))
})
