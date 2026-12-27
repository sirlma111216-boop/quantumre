'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {initial,wave,resolve,award}=require('../public/arcade.js')
const {target,trajectory,result}=require('../public/ballistics.js')

function seeded(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
}

test('the first two waves teach the pickups and every later wave has the requested inventory',()=>{
  const first=wave(1)
  assert.deepEqual(first.targets.map(t=>t.kind),['normal','clock','star'])
  assert.equal(first.range,16)
  assert.deepEqual(first.targets.map(t=>t.center),[-4,0,4])
  assert.deepEqual(first.targets.map(t=>t.height),[1.8,2.8,3.6])
  assert.deepEqual(first.targets.map(t=>t.radius),[1.52,1.34,1.24])
  assert.deepEqual(wave(2).targets.map(t=>t.kind),['double','clock','star'])
  assert.deepEqual(wave(14,seeded(11)),wave(14,seeded(11)))
  const random=seeded(104),orders=new Set(),later=new Set()
  for(let n=1;n<=250;n++){
    const level=wave(n,random)
    const {targets,range,wall,wind}=level
    assert.equal(level.n,n)
    assert.equal(level.preview,1)
    assert.equal(targets.length,3)
    assert.ok(range>=16&&range<=32)
    assert.equal(wind===0,n<3)
    assert.ok(Math.abs(wind)<=2.5)
    assert.ok(wall>=0&&wall<=range*.2)
    assert.equal(wall>0,n>=4&&n%2===0)
    const kinds=targets.map(t=>t.kind)
    assert.equal(new Set(kinds).size,3)
    assert.ok(kinds.includes('star'))
    assert.equal(kinds.includes('clock'),n<=6)
    if(n>=7){
      assert.ok(kinds.includes('normal')&&kinds.includes('double'))
      orders.add(kinds.join())
      later.add([range,wall,wind,targets[0].amplitude].join())
    }
    for(const [id,t] of targets.entries()){
      assert.equal(t.id,id)
      assert.ok(t.height>=1.6&&t.height<=3.8)
      assert.ok(t.radius>=.88&&t.radius<=1.52)
      assert.ok(Math.abs(t.center)+Math.abs(t.amplitude)<=5.9)
      assert.ok(Math.abs(t.amplitude*t.frequency)<=1.9)
      assert.equal(t.amplitude===0,n===1)
      if(id===0)continue
      const prev=targets[id-1]
      // Shared phase and frequency give an exact bound for every instant.
      assert.equal(prev.frequency,t.frequency)
      assert.ok(t.center-prev.center-Math.abs(t.amplitude-prev.amplitude)>t.radius+prev.radius)
    }
  }
  assert.equal(orders.size,6)
  assert.ok(later.size>100)
})

test('landing chooses the actual live target at impact, ignoring cleared targets',()=>{
  const l=wave(8,seeded(26)),start=2.8,selected=l.targets[2]
  const duration=.85,x=target(selected,start+duration)
  const shot={impact:{x,y:selected.height},end:1,duration}
  const answer=resolve(l,new Set(),shot,start)
  assert.equal(answer.target,selected)
  assert.equal(answer.hit,true)
  assert.equal(answer.bull,true)
  assert.equal(answer.error,0)
  assert.notEqual(target(selected,start),x)
  const removed=new Set([2])
  const miss=resolve(l,removed,shot,start)
  assert.equal(miss.hit,false)
  assert.equal(miss.target.id,1)
  assert.deepEqual(miss,{target:l.targets[1],...result({...l,...l.targets[1]},shot,start)})
  assert.equal(resolve(l,new Set(),{...shot,end:.5},start).hit,false)
  assert.equal(resolve(l,new Set([0,1,2]),shot,start).target,null)
  assert.equal(resolve(l,new Set(),trajectory(l,{angle:10,power:25,yaw:12}),start).hit,false)
})

test('misses respect the score floor and keep an unused double; hits, clears and combos are counted once',()=>{
  const empty=Object.freeze(initial())
  const zero=award(empty,null,false,false)
  assert.equal(zero.points,0)
  assert.equal(zero.state.misses,1)
  assert.equal(award({...empty,score:20},null,false,false).points,-20)
  assert.equal(award(empty,'normal',true,false).points,150)
  const first=award(empty,'double',false,false)
  assert.equal(first.points,100)
  assert.equal(first.multiplier,1)
  const again=award(first.state,'double',true,false)
  assert.equal(again.points,320)
  assert.equal(again.multiplier,2)
  assert.equal(again.state.double,true)
  const miss=award(again.state,null,false,false)
  assert.equal(miss.points,-50)
  assert.equal(miss.multiplier,1)
  assert.equal(miss.state.double,true)
  assert.equal(miss.state.combo,0)
  const jackpot=award(miss.state,'star',true,true)
  assert.equal(jackpot.points,800)
  assert.equal(jackpot.multiplier,2)
  assert.deepEqual(jackpot.state,{
    score:1170,hits:3,bulls:2,combo:1,record:2,bonusTime:0,double:false,
    misses:1,stars:1,clocks:0,doubles:2,clears:1
  })
  const next=award(jackpot.state,'normal',false,false)
  assert.equal(next.multiplier,1)
  assert.equal(next.points,110)
  assert.deepEqual(initial(),empty)
})

test('bonus time stops at 30 seconds, combo bonus at 100 points, wave bonus is never doubled',()=>{
  let state=initial()
  for(let i=0;i<12;i++){
    const gain=award(state,'clock',false,false)
    assert.equal(gain.points,100+Math.min(100,i*10))
    assert.equal(gain.seconds,i<6?5:0)
    state=gain.state
  }
  assert.equal(state.bonusTime,30)
  assert.equal(state.clocks,12)
  assert.equal(state.record,12)
  const max=award({...state,double:true},'star',true,true)
  assert.equal(max.points,1000)
  assert.equal(max.state.clears,1)
})

// Estimate a launch with the actual 1-degree, 1% and quarter-degree controls.
// For fixed elevation, solve height and wind drift together, leading the moving
// target by the displayed flight duration. Only real trajectories are scored.
function tryShot(level,t,start){
  const rad=Math.PI/180
  // A flatter shot limits drift when no shield has to be cleared.
  for(let angle=level.wall?35:24;angle<=48;angle++){
    let time=2,yaw=0
    for(let i=0;i<6;i++){
      const x=target(t,start+.32*time)-.5*level.wind*time*time
      yaw=Math.round(4*Math.atan2(x,level.range)/rad)/4
      const rise=level.range*Math.tan(angle*rad)/Math.cos(yaw*rad)
      time=Math.sqrt((rise-t.height)/4.905)
    }
    const power=Math.round(level.range/(.32*time*Math.cos(angle*rad)*Math.cos(yaw*rad)))
    if(Math.abs(yaw)>20||power<25||power>100)continue
    const shot=trajectory(level,{angle,power,yaw})
    const res=resolve(level,new Set(),shot,start)
    if(res.hit&&res.target.id===t.id)return true
  }
  return false
}

test('all three lanes stay hittable with discrete controls despite wind, movement and shields',()=>{
  for(const random of [()=>0,()=>.999999,seeded(9124)]){
    for(let n=1;n<=48;n++){
      const l=wave(n,random)
      for(const t of l.targets)for(const start of [0,.75,2.1,3.9,8.2]){
        assert.ok(tryShot(l,t,start),'Unreachable target '+JSON.stringify({n,t,start,l}))
      }
    }
  }
})
