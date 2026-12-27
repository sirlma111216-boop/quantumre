'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const q=require('../public/q.js')
const observation=require('../public/observation.js')
const resonance=require('../public/resonance.js')
const {initial,create,clone,launchBalls,region,overlap,csv}=require('../public/laboratory.js')

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' vs '+b)
const settings={wave:117,gap:93,left:35,right:59,phase:-107}

test('only balls take a definite open path and each path samples its own screen',()=>{
  for(const mode of ['quantum','water','ball']){
    for(const gates of [0,1,2,3]){
      const b=create({mode,gates})
      const random=()=>.5
      const shots=launchBalls(b,1,random)
      if(mode!=='ball'||!gates){assert.deepEqual(shots,[]);continue}
      const side=gates===1?-1:1
      assert.equal(shots[0].side,side)
      assert.ok((shots[0].point[0]-.5)*side>0)
      assert.deepEqual(b.points,[])
    }
  }
  assert.equal(launchBalls(create({mode:'ball'}),1,()=>.3)[0].side,-1)
})

test('initial state, one-unit controls and independent copies',()=>{
  const defaults=initial()
  assert.deepEqual(defaults,{mode:'quantum',gates:3,wave:100,gap:100,left:0,right:0,phase:0})
  const state={...defaults,...settings}
  const current=create(state)
  assert.deepEqual(current.state,state)
  assert.deepEqual(current.config,observation.config({wave:1.17,gap:.93,phaseOn:true},state))
  state.left=100
  defaults.wave=61
  assert.equal(current.state.left,35)
  assert.equal(initial().wave,100)
  q.emit(current,7,()=>.4)
  const saved=clone(current)
  assert.deepEqual(saved,current)
  current.state.mode='water'
  current.config.visibility=0
  current.model.weights[5]=1
  current.model.cdf[5]=1
  current.points[0][0]=.999
  current.points.pop()
  assert.equal(saved.state.mode,'quantum')
  assert.notEqual(saved.config.visibility,0)
  assert.notEqual(saved.model.weights[5],1)
  assert.notEqual(saved.model.cdf[5],1)
  assert.notEqual(saved.points[0][0],.999)
  assert.equal(saved.points.length,7)
})

test('all three modes handle every gate setting and conserve normalized mass',()=>{
  for(const mode of ['quantum','water','ball'])for(let gates=0;gates<=3;gates++){
    const b=create({mode,gates,...settings})
    assert.equal(b.config.gates,gates)
    assert.equal(b.points.length,0)
    if(!gates){
      assert.equal(b.model,null)
      assert.equal(clone(b).model,null)
      assert.equal(overlap(b,b),null)
      assert.deepEqual(region(b,0),{expected:null,observed:null,hits:0})
      continue
    }
    assert.equal(b.model.weights.length,800)
    assert.ok(b.model.weights.every(x=>x>=0))
    close(b.model.weights.reduce((a,x)=>a+x,0),1)
    assert.equal(overlap(b,clone(b)),100)
    if(gates!==3){
      const changed=create({...b.state,left:100,right:100,phase:177})
      assert.equal(overlap(b,changed),100)
    }
  }
})

test('water is a coherent continuous profile and ball paths add without interference',()=>{
  const plain=create({...settings,left:0,right:0})
  const water=create({...settings,mode:'water'})
  assert.equal(overlap(plain,water),100)
  assert.equal(water.config.visibility,1)
  assert.equal(region(water,368).observed,null)
  assert.equal(region(water,368).hits,0)
  const marked=create(settings)
  assert.ok(overlap(water,marked)<100)
  assert.equal(overlap(water,marked),resonance.score(water.model.weights,marked.model.weights))
  const balls=create({...settings,mode:'ball'})
  assert.deepEqual(balls.config,{gates:3,wave:1,gap:.93,phase:0,visibility:0})
  assert.equal(overlap(balls,create({mode:'ball',gap:93,wave:60,phase:180})),100)
  assert.ok(overlap(balls,create({mode:'ball',gap:160}))<100)
  const a=create({...balls.state,gates:1}),b=create({...balls.state,gates:2})
  for(let i=0;i<800;i++)close(balls.model.weights[i],(a.model.weights[i]+b.model.weights[i])/2)
  q.emit(balls,10,()=>.3)
  assert.equal(balls.points.length,10)
  assert.equal(overlap(balls,create(balls.state)),100)
})

test('regions count exact half-open boundaries and distinguish no trials from no hits',()=>{
  const board=create()
  const expected=Math.round(board.model.weights.slice(29,93).reduce((s,v)=>s+v,0)*1000)/10
  assert.deepEqual(region(board,29),{expected,observed:null,hits:0})
  board.points=[[29/800,.2],[92.99/800,.4],[93/800,.6]]
  assert.deepEqual(region(board,29),{expected,observed:66.7,hits:2})
  assert.equal(region(board,93).observed,33.3)
  assert.equal(region(board,736).observed,0)
  board.points=[[0,.5],[799.999/800,.5]]
  assert.equal(region(board,0).hits,1)
  assert.equal(region(board,736).hits,1)
})

test('CSV has one BOM, one row per bin per board, explicit units and blank unavailable data',()=>{
  const quantum=create(settings)
  quantum.points=Array.from({length:800},(_,i)=>[i/800,.5])
  quantum.points.push([29/800,.5])
  const water=create({...settings,mode:'water'})
  const balls=create({...settings,mode:'ball'})
  const closed=create({gates:0})
  const body=csv([quantum,water,balls,closed])
  assert.equal(body.charCodeAt(0),0xfeff)
  assert.doesNotMatch(body.slice(1),/NaN|undefined|null|Infinity|\uFEFF/)
  const [header,...rows]=body.slice(1).trimEnd().split('\r\n')
  assert.equal(csv([]),'\uFEFF'+header+'\r\n')
  assert.match(header,/상대 위상\(도\)/)
  assert.equal(rows.length,3200)
  const masses=[0,0,0]
  for(const [i,row] of rows.entries()){
    const cells=row.split(','),n=Math.floor(i/800),bin=i%800
    assert.equal(cells.length,header.split(',').length)
    assert.equal(Number(cells[0]),n+1)
    assert.equal(Number(cells[10]),bin)
    if(n===0){
      assert.equal(cells[1],'quantum')
      assert.equal(Number(cells[11]),quantum.model.weights[bin])
      assert.equal(cells[12],'')
      assert.equal(Number(cells[13]),bin===29?2:1)
      assert.equal(cells[14],'801')
    }else if(n===1){
      assert.equal(cells[1],'water')
      assert.equal(cells[11],'')
      assert.equal(Number(cells[12]),water.model.weights[bin])
      assert.deepEqual(cells.slice(13),['',''])
    }else if(n===2){
      assert.equal(cells[1],'ball')
      assert.equal(cells[4],'')
      assert.equal(cells[8],'')
      assert.deepEqual(cells.slice(13),['0','0'])
    }else{
      assert.deepEqual(cells.slice(11),['','','0','0'])
    }
    if(n<3)masses[n]+=Number(cells[n===1?12:11])
  }
  for(const mass of masses)close(mass,1)
})
