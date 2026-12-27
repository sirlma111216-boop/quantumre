'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {levels,config,check,solve}=require('../public/observation.js')
const {distribution}=require('../public/q.js')

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' vs '+b)
const trace=(l,s)=>distribution(config(l,s)).weights
const distance=(a,b)=>Math.abs((a-b+540)%360-180)

test('orthogonal marks reduce amplitude overlap without closing either path',()=>{
  const level=levels[3]
  const state={left:36,right:19,phase:90}
  const c=config(level,state)
  assert.equal(c.gates,3)
  close(c.visibility,.8*.9)
  close(c.phase,Math.PI/2)
  assert.equal(check(level,state).power,72)
  for(let p=0;p<=100;p++){
    close(config(level,{left:p,right:p,phase:0}).visibility,1-p/100)
  }
  const a=trace(level,state)
  const b=trace(level,{...state,phase:-90})
  // Opposite phases mirror the pattern but do not change the overlap.
  assert.ok(Math.abs(a[350]-b[350])>.001)
  for(let i=0;i<a.length;i++)close(a[i],b[a.length-1-i])
  close(a.reduce((x,y)=>x+y,0),1)
})

test('full marking by either sensor removes phase dependence and all interference',()=>{
  for(const l of levels){
    const cfg=config(l,l.start)
    assert.equal(cfg.visibility,0)
    const left=distribution({...cfg,gates:1}).weights
    const right=distribution({...cfg,gates:2}).weights
    for(const [a,b] of [[100,0],[0,100],[100,100]]){
      for(const phase of [-145,0,110]){
        const p=trace(l,{left:a,right:b,phase})
        for(let i=0;i<p.length;i++)close(p[i],(left[i]+right[i])/2)
      }
    }
    const restored=trace(l,solve(l))
    const variation=restored.reduce((sum,p,i)=>sum+Math.abs(p-(left[i]+right[i])/2),0)/2
    assert.ok(variation>.1,'Solved pattern should visibly differ from fully marked pattern')
  }
})

test('locking, integer rounding, phase wrapping, and control limits are enforced',()=>{
  const last=levels[5]
  const state={left:14,right:42,phase:175}
  assert.ok(100*config(last,state).visibility<71)
  assert.deepEqual(check(last,state),{power:71,error:5,win:true})
  assert.equal(check(last,{...state,phase:-175}).error,15)
  assert.equal(solve(last,{...state,phase:-180}).phase,175)
  for(const patch of [{phase:176},{phase:-190},{phase:165.5},{left:14.1},{left:101},{right:-1}]){
    assert.equal(check(last,{...state,...patch}).win,false)
  }
  assert.equal(check(levels[0],{left:0,right:1,phase:0}).win,false)
  assert.equal(check(levels[0],{left:0,right:0,phase:5}).win,false)
  assert.equal(solve({...last,need:100}),null)
})

test('every legal setting has the intended outcome and hints are nearest simultaneous solutions',()=>{
  assert.equal(levels.length,6)
  let ratio=1
  for(const [i,l] of levels.entries()){
    assert.equal(l.linked,i<2)
    assert.equal(l.phaseOn,i>=3)
    assert.ok(l.wave>=l.gap&&l.gap>=.84&&l.wave<=1.25)
    assert.equal(check(l,l.start).win,false)
    assert.equal(check(l,{left:0,right:0,phase:l.target}).win,i===0)
    const winners=[]
    let total=0
    const limit=l.phaseOn?180:0
    for(let left=0;left<=100;left++)for(let right=0;right<=100;right++){
      if(l.linked&&left!==right)continue
      const strength=Math.round(Math.sqrt((100-left)*(100-right)))
      for(let phase=-limit;phase<=limit;phase+=5){
        total++
        const state={left,right,phase}
        const expected=left>=l.minLeft&&right>=l.minRight&&strength>=l.need&&
          distance(phase,l.target)<=l.tolerance
        assert.equal(check(l,state).win,expected)
        if(!expected)continue
        assert.notEqual(left,l.start.left)
        assert.notEqual(right,l.start.right)
        if(!l.linked)assert.notEqual(left,right)
        if(l.phaseOn)assert.notEqual(phase,l.start.phase)
        winners.push(state)
      }
    }
    assert.ok(winners.length>=10)
    assert.ok(winners.length/total<ratio)
    ratio=winners.length/total
    assert.deepEqual(solve(l),solve(l,l.start))
    for(const s of [l.start,winners[0],{left:60,right:21,phase:-175},{left:0,right:0,phase:0}]){
      const metric=x=>(s.left-x.left)**2+(s.right-x.right)**2+distance(s.phase,x.phase)**2
      const hint=solve(l,s)
      assert.equal(check(l,hint).win,true)
      assert.equal(metric(hint),Math.min(...winners.map(metric)))
    }
  }
})
