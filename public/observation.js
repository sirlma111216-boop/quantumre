'use strict'
;(() => {
  // Each sensor can leave its own orthogonal record. Only the common
  // unmarked components overlap, so each contributes a square-root factor.
  const levels=[
    {linked:true,phaseOn:false,wave:1,gap:1,
      start:{left:100,right:100,phase:0},
      need:60,minLeft:0,minRight:0,target:0,tolerance:0},
    {linked:true,phaseOn:false,wave:1.1,gap:.95,
      start:{left:100,right:100,phase:0},
      need:68,minLeft:18,minRight:18,target:0,tolerance:0},
    {linked:false,phaseOn:false,wave:.96,gap:.96,
      start:{left:0,right:100,phase:0},
      need:62,minLeft:40,minRight:8,target:0,tolerance:0},
    {linked:false,phaseOn:true,wave:1.12,gap:1.02,
      start:{left:100,right:100,phase:-80},
      need:65,minLeft:7,minRight:37,target:45,tolerance:30},
    {linked:false,phaseOn:true,wave:1.18,gap:1,
      start:{left:100,right:0,phase:50},
      need:72,minLeft:30,minRight:16,target:-95,tolerance:15},
    {linked:false,phaseOn:true,wave:1.04,gap:1,
      start:{left:0,right:100,phase:-30},
      need:71,minLeft:14,minRight:39,target:170,tolerance:5}
  ]

  const visibility=(left,right)=>Math.sqrt((1-left/100)*(1-right/100))
  const powerOf=(left,right)=>Math.round(100*visibility(left,right))
  const percent=n=>Number.isInteger(n)&&n>=0&&n<=100
  const angleDistance=(a,b)=>{
    const delta=Math.abs(a-b)%360
    return Math.min(delta,360-delta)
  }
  function config(level,{left,right,phase}){
    return {gates:3,visibility:visibility(left,right),wave:level.wave,gap:level.gap,
      phase:level.phaseOn ? phase*Math.PI/180 : 0}
  }
  function check(level,{left,right,phase}){
    // This is the interference coefficient, not contrast measured from sampled points.
    const power=powerOf(left,right)
    const error=angleDistance(phase,level.target)
    const win=percent(left)&&percent(right)&&(!level.linked||left===right)
      &&left>=level.minLeft&&right>=level.minRight&&power>=level.need
      &&Number.isInteger(phase)&&Math.abs(phase)<=180&&phase%5===0
      &&(level.phaseOn||phase===0)&&error<=level.tolerance
    return {power,error,win}
  }
  function solve(level,state=level.start){
    // Phase and sensor constraints are independent. Minimize their distances
    // separately, preferring smaller slider travel when angles wrap around.
    let phase=0
    if(level.phaseOn){
      let best=Infinity,travel=Infinity
      for(let p=-180;p<=180;p+=5){
        if(angleDistance(p,level.target)>level.tolerance)continue
        const d=angleDistance(p,state.phase),move=Math.abs(p-state.phase)
        if(d<best||(d===best&&move<travel)){
          phase=p
          best=d
          travel=move
        }
      }
      if(best===Infinity)return null
    }
    let result=null,best=Infinity
    for(let left=level.minLeft;left<=100;left++){
      const first=level.linked?left:level.minRight
      const last=level.linked?left:100
      if(first<level.minRight)continue
      for(let right=first;right<=last;right++){
        // Increasing either recording rate can only reduce the overlap.
        if(powerOf(left,right)<level.need)break
        const d=(left-state.left)**2+(right-state.right)**2
        if(d<best){
          result={left,right,phase}
          best=d
        }
      }
    }
    return result
  }

  const observation={levels,config,check,solve}
  if(typeof window!=='undefined')window.observation=observation
  if(typeof module!=='undefined')module.exports=observation
})()
