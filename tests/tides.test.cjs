'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {levels,strength,solve,win}=require('../public/tides.js')

const close=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-9, value+' vs '+expected)

test('equal paths reinforce, half a wavelength cancels and a full phase cycle conserves mean intensity',()=>{
  const wave=16, gap=40
  close(strength(0,42,wave,gap),100)
  // Between the sources at y=0 the path difference is 2x.
  close(strength(wave/4,0,wave,gap),0)
  close(strength(wave/8,0,wave,gap),50)
  close(strength(wave/2,0,wave,gap),100)
  let sum=0
  for(let i=0;i<128;i++)sum+=strength(i*wave/256,0,wave,gap)
  close(sum/128,50) // two single-source intensities of 25% each
})

test('analytic intensity matches the time-averaged squared sum of coherent waves',()=>{
  for(const {targets} of levels)for(const {x,y} of targets){
    for(const wave of [8,17,32])for(const gap of [24,47,80]){
      const k=2*Math.PI/wave
      const a=k*Math.hypot(x+gap/2,y), b=k*Math.hypot(x-gap/2,y)
      let square=0
      for(let i=0;i<64;i++){
        const phase=i*2*Math.PI/64
        square+=(Math.sin(a-phase)+Math.sin(b-phase))**2
      }
      const value=strength(x,y,wave,gap)
      assert.ok(value>=0&&value<=100)
      close(value,100*square/(64*2))
      close(value,strength(-x,y,wave,gap))
    }
  }
})

test('six playable puzzles have separated, asymmetric buoys and simultaneous solutions',()=>{
  assert.deepEqual(levels.map(l=>l.targets.length),[1,1,1,2,2,3])
  assert.deepEqual(levels.map(l=>l.lock),['gap','wave','','','',''])
  let previousFraction=1
  for(const [i,l] of levels.entries()){
    assert.equal(win(l,l.wave,l.gap),false)
    for(const [index,t] of l.targets.entries()){
      assert.ok(t.x!==0 && Math.abs(t.x)<=43 && t.y>=33 && t.y<=47)
      assert.ok(Number.isInteger(t.min)&&Number.isInteger(t.max)&&0<=t.min&&t.min<=t.max&&t.max<=100)
      for(const other of l.targets.slice(index+1)){
        assert.ok(Math.abs(t.x-other.x)>=29)
        assert.notEqual(t.x,-other.x)
      }
    }
    const valid=[]
    let possible=0
    for(let w=8;w<=32;w++)for(let g=24;g<=80;g++){
      const reachable=(l.lock!=='wave'||w===l.wave)&&(l.lock!=='gap'||g===l.gap)
      if(reachable)possible++
      const meets=l.targets.every(({x,y,min,max})=>{
        const shown=Math.round(strength(x,y,w,g))
        return shown>=min&&shown<=max
      })
      assert.equal(win(l,w,g),reachable&&meets)
      if(!reachable||!meets)continue
      valid.push([w,g])
      if(i>=2){
        assert.notEqual(w,l.wave)
        assert.notEqual(g,l.gap)
      }
    }
    assert.ok(valid.length>=3,'Too few solutions for level '+(i+1))
    assert.ok(valid.length/possible < previousFraction,'Difficulty should rise at level '+(i+1))
    previousFraction=valid.length/possible
    for(const [w,g] of [[l.wave,l.gap],[8,80],[32,24],[20,52],valid[0]]){
      const solution=solve(l,w,g)
      assert.ok(win(l,solution.wave,solution.gap))
      const best=Math.min(...valid.map(([x,y])=>Math.hypot(x-w,y-g)))
      close(Math.hypot(solution.wave-w,solution.gap-g),best)
    }
  }
})

test('a goal follows the displayed integer and rejects out-of-range settings',()=>{
  const goal={wave:10,gap:37,lock:'',targets:[{x:-18,y:39,min:94,max:100}]}
  const value=strength(-18,39,16,46)
  assert.ok(value>93.5&&value<94)
  assert.ok(win(goal,16,46))
  for(const [w,g] of [[7,40],[33,40],[22,23],[22,81],[20.5,45],[19,49.5]]){
    assert.equal(win({...goal,targets:[{x:0,y:40,min:100,max:100}]},w,g),false)
  }
})
