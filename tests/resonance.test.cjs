'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {distribution}=require('../public/q.js')
const {levels,config,match,score}=require('../public/resonance.js')

const controls={wave:[60,160,2],gap:[60,160,2],mark:[0,100,2],phase:[-180,180,5]}
const profile=s=>distribution(config(s)).weights

test('common area is symmetric and distinguishes near matches from exact recovery',()=>{
  const twoBins=p=>{
    const a=new Float64Array(800)
    a[0]=p
    a[799]=1-p
    return a
  }
  for(const [p,expected] of [[0,0],[.3547,35.5],[.99999,99.9],[1-1e-14,100],[1,100]]){
    assert.equal(score(twoBins(p),twoBins(1)),expected)
    assert.equal(score(twoBins(1),twoBins(p)),expected)
  }
  const target={wave:110,gap:92,mark:24,phase:-180}
  assert.deepEqual(config(target),{gates:3,wave:1.1,gap:.92,visibility:.76,phase:-Math.PI})
  // The same phase wraps at the slider endpoints. Match distributions, not state keys.
  const l={start:target,target,active:['phase'],need:100}
  assert.deepEqual(match(l,{...target,phase:180}),{percent:100,win:true})
})

test('inactive controls cannot bypass the puzzle and malformed slider values cannot win',()=>{
  const l=levels[0][0]
  const shifted=match(l,{...l.target,gap:l.target.gap+2})
  assert.ok(shifted.percent>=l.need)
  assert.equal(shifted.win,false)
  const open={...levels[5][0],need:0}
  for(const [key,[lo,hi,step]] of Object.entries(controls)){
    for(const value of [lo-step,hi+step,lo+1,lo+.5,NaN,undefined]){
      assert.equal(match(open,{...open.target,[key]:value}).win,false)
    }
  }
})

test('all 18 puzzles start apart, have multiple bright fringes and can reach 100%',()=>{
  const expected=[['wave'],['gap'],['wave','gap'],['wave','gap','mark'],Object.keys(controls),Object.keys(controls)]
  assert.equal(levels.length,6)
  const seen=new Set()
  for(const [round,variants] of levels.entries()){
    assert.equal(variants.length,3)
    for(const l of variants){
      assert.deepEqual(l.active,expected[round])
      assert.equal(l.need,[94,96,97,98,99,100][round])
      const initial=match(l,l.start)
      assert.ok(initial.percent>0&&initial.percent<80)
      assert.equal(initial.win,false)
      assert.deepEqual(match(l,l.target),{percent:100,win:true})
      seen.add(JSON.stringify(l.target))
      const weights=profile(l.target),peak=Math.max(...weights)
      const strong=weights.filter((v,i)=>v>=.15*peak&&v>=weights[i-1]&&v>weights[i+1])
      assert.ok(strong.length>=3)
      for(const key of Object.keys(controls)){
        if(!l.active.includes(key)){
          assert.equal(l.start[key],l.target[key])
          continue
        }
        const change=Math.abs(l.start[key]-l.target[key])
        assert.ok(key==='phase'?Math.min(change,360-change)>=90:change>=24)
        const pinned={...l.target,[key]:l.start[key]}
        assert.equal(match(l,pinned).win,false)
        // Sweep each other slider while this one stays at its starting position.
        for(const other of l.active){
          if(other===key)continue
          const [lo,hi,step]=controls[other]
          for(let value=lo;value<=hi;value+=step){
            assert.equal(match(l,{...pinned,[other]:value}).win,false)
          }
        }
      }
    }
  }
  assert.equal(seen.size,18)
})

test('introductory levels tolerate nearby settings, the finale requires an exact pattern',()=>{
  for(const round of [0,1])for(const l of levels[round]){
    let count=0
    for(let v=60;v<=160;v+=2)if(match(l,{...l.start,[l.active[0]]:v}).win)count++
    assert.equal(count,round===0?5:3)
  }
  for(const l of levels[5])for(const [key,[,,step]] of Object.entries(controls)){
    for(const d of [-step,step]){
      const result=match(l,{...l.target,[key]:l.target[key]+d})
      assert.ok(result.percent>95&&result.percent<100)
      assert.equal(result.win,false)
    }
  }
})
