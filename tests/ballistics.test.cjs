const test=require('node:test')
const assert=require('node:assert/strict')
const {course,result,trajectory,target}=require('../public/ballistics.js')
test('Elevation, speed and yaw independently change the impact',()=>{
  const level=course(1)
  const fire=(angle,power,yaw=-10.5)=>trajectory(level,{angle,power,yaw})
  assert.ok(!result(level,fire(16,53),0).hit)
  assert.ok(result(level,fire(22,53),0).hit)
  assert.ok(!result(level,fire(22,25),0).hit)
  assert.ok(!result(level,fire(22,53,0),0).hit)
  assert.ok(Math.abs(fire(22,25).impact.y+1.6)<1e-8)
})
test('A valid low shot is intercepted by the barrier, while a high arc clears it',()=>{
  const l=course(3)
  const low={angle:20,power:65,yaw:-7.75}
  const high={angle:49,power:47,yaw:-7.75}
  const s=trajectory(l,low)
  assert.ok(s.blocked)
  assert.equal(s.end,.5)
  assert.ok(result(l,trajectory({...l,wall:0},low),0).hit)
  assert.ok(result(l,trajectory(l,high),0).hit)
})
test('Wind acts over the full time of flight; the target moves until impact',()=>{
  const l=course(6),params={angle:48,power:58,yaw:-4.5}
  const shot=trajectory(l,params)
  const still=trajectory({...l,wind:0},params)
  assert.ok(Math.abs(shot.impact.x-still.impact.x-.5*l.wind*shot.time**2)<1e-8)
  assert.equal(result(l,shot,1).dx,shot.impact.x-target(l,1+shot.duration))
  assert.notEqual(result(l,shot,1).dx,result(l,shot,2).dx)
})
test('All six rounds can be solved with discrete controls, and target size decreases',()=>{
  let prev=Infinity
  for(let n=1;n<=6;n++){
    const l=course(n)
    assert.ok(l.radius<prev);prev=l.radius
    let solved=false
    for(let power=40;power<=70&&!solved;power++){
      for(let yaw=-20;yaw<=20;yaw+=.25){
        if(result(l,trajectory(l,{angle:n===4?22:46,power,yaw}),.25).hit){solved=true;break}
      }
    }
    assert.ok(solved,'Round '+n)
  }
})
