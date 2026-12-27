'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {distribution}=require('../public/q.js')
const {levels,read,win,solve}=require('../public/fringes.js')

test('detector bands are legible and each stage starts outside every goal',()=>{
  assert.deepEqual(levels.map(l=>l.lock),['gap','wave','','','',''])
  assert.deepEqual(levels.map(l=>l.targets.map(t=>t.min?'↑':'↓').join('')),
    ['↑','↑','↑','↑↓','↑↑','↑↑↓'])
  for(const l of levels){
    const initial=read(l,l.wave,l.gap)
    assert.equal(win(l,l.wave,l.gap),false)
    for(const [i,t] of l.targets.entries()){
      assert.ok(Number.isInteger(t.lo)&&Number.isInteger(t.hi))
      assert.ok(t.lo>=0&&t.hi<=800&&t.hi-t.lo===64)
      if(i>0)assert.ok(t.lo-l.targets[i-1].hi>=80)
      assert.ok(t.min>=0&&t.max<=100&&t.min<t.max)
      assert.ok(Number.isInteger(t.min*10)&&Number.isInteger(t.max*10))
      if(t.min)assert.ok(initial[i]<t.min)
      else assert.ok(initial[i]>t.max)
    }
  }
})

test('every legal slider pair uses normalized bin masses and simultaneous rounded goals',()=>{
  const pairs=levels.map(()=>[])
  for(let wave=60;wave<=160;wave+=2)for(let gap=60;gap<=160;gap+=2){
    const {weights}=distribution({gates:3,visibility:1,gap:gap/100,wave:wave/100})
    assert.equal(weights.length,800)
    assert.ok(Math.abs(weights.reduce((s,p)=>s+p,0)-1)<1e-10)
    for(const [i,l] of levels.entries()){
      const percent=l.targets.map(({lo,hi})=>
        Math.round(weights.subarray(lo,hi).reduce((s,p)=>s+p,0)*1000)/10)
      assert.deepEqual(read(l,wave,gap),percent)
      const legal=(l.lock!=='wave'||l.wave===wave)&&(l.lock!=='gap'||l.gap===gap)
      const good=legal&&l.targets.every(({min,max},i)=>min<=percent[i]&&percent[i]<=max)
      assert.equal(win(l,wave,gap),good)
      if(!good)continue
      if(i>=2){
        assert.notEqual(wave,l.wave)
        assert.notEqual(gap,l.gap)
      }
      pairs[i].push({wave,gap})
    }
  }
  let previous=1
  for(const [i,l] of levels.entries()){
    const options=pairs[i]
    assert.ok(options.length>=6)
    const coverage=options.length/(l.lock?51:2601)
    assert.ok(coverage<previous)
    previous=coverage
    assert.deepEqual(solve(l),solve(l,l.wave,l.gap))
    for(const from of [l,{wave:60,gap:160},{wave:160,gap:60},{wave:110,gap:110},options[0]]){
      const distance=({wave,gap})=>(wave-from.wave)**2+(gap-from.gap)**2
      const hint=solve(l,from.wave,from.gap)
      assert.ok(win(l,hint.wave,hint.gap))
      assert.equal(distance(hint),Math.min(...options.map(distance)))
    }
  }
})

test('invalid settings cannot win and independent detector partitions sum to 100%',()=>{
  const half={lo:0,hi:400,min:0,max:100}
  const l={lock:'',targets:[half,{...half,lo:400,hi:800}]}
  assert.deepEqual(read(l,90,128),[50,50])
  assert.ok(win(l,90,128))
  for(const [w,g] of [[58,80],[100,162],[81,80],[120,61],[60.1,120],[NaN,100]]){
    assert.equal(win(l,w,g),false)
  }
  assert.equal(solve({...l,targets:[{...half,min:99}]},110,120),null)
})
