'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {distribution,board,setup,emit}=require('../public/q.js')

const trace=(overrides={})=>distribution({...setup(),...overrides}).weights
test('probability mass is nonnegative and normalized for every usable detector setting',()=>{
  for(const gates of [1,2,3])for(const gap of [.6,1,1.6])for(const wave of [.6,1,1.6])for(const visibility of [0,.5,1]){
    const weights=trace({gates,gap,wave,visibility})
    assert.ok(weights.every(p=>p>=0))
    assert.ok(Math.abs(weights.reduce((a,b)=>a+b,0)-1)<1e-12)
  }
})
test('closing both gates prevents detections, recording an unambiguous path has no effect',()=>{
  const closed=board({...setup(),gates:0})
  emit(closed,50)
  assert.equal(closed.points.length,0)
  for(const gates of [1,2])assert.deepEqual(trace({gates}),trace({gates,visibility:0}))
})
test('complete path recording removes the interference term',()=>{
  const a=trace({gates:1}),b=trace({gates:2}),sum=trace({visibility:0}),coherent=trace()
  for(let i=0;i<a.length;i++)assert.ok(Math.abs(sum[i]-(a[i]+b[i])/2)<1e-12)
  assert.ok(coherent[400]>sum[400]*1.9)
  assert.ok(coherent[468]<sum[468]*.1)
})
test('recorded positions conserve counts and follow the predicted histogram',()=>{
  let seed=44
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const b=board(setup())
  for(const n of [1,50,500,2000,10000]){
    emit(b,n-b.points.length,random)
    assert.equal(b.points.length,n)
  }
  for(let i=0;i<10;i++){
    const expected=b.model.weights.slice(i*80,(i+1)*80).reduce((a,b)=>a+b,0)
    const observed=b.points.filter(([x])=>Math.floor(x*10)===i).length/b.points.length
    assert.ok(Math.abs(expected-observed)<.012)
  }
})
