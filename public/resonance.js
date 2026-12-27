'use strict'
;(() => {
  const {distribution}=typeof window==='undefined'?require('./q.js'):window.quanta
  const state=(wave,gap,mark=0,phase=0)=>({wave,gap,mark,phase})
  const puzzle=(active,need,start,target)=>({active:[...active],need,start,target})
  const both=['wave','gap']
  const sensors=[...both,'mark']
  const all=[...sensors,'phase']
  const levels=[
    [
      puzzle(['wave'],94,state(64,100),state(108,100)),
      puzzle(['wave'],94,state(152,90),state(84,90)),
      puzzle(['wave'],94,state(78,126),state(136,126))
    ],[
      puzzle(['gap'],96,state(100,64),state(100,116)),
      puzzle(['gap'],96,state(116,158),state(116,94)),
      puzzle(['gap'],96,state(90,148),state(90,82))
    ],[
      puzzle(both,97,state(150,68),state(86,94)),
      puzzle(both,97,state(68,150),state(132,110)),
      puzzle(both,97,state(142,152),state(98,84))
    ],[
      puzzle(sensors,98,state(144,74,78),state(94,106,24)),
      puzzle(sensors,98,state(72,146,6),state(126,98,40)),
      puzzle(sensors,98,state(152,124,80),state(86,90,12))
    ],[
      puzzle(all,99,state(70,148,80,95),state(120,98,16,-60)),
      puzzle(all,99,state(158,68,84,-115),state(96,112,22,80)),
      puzzle(all,99,state(144,154,0,-85),state(102,92,32,115))
    ],[
      puzzle(all,100,state(146,132,82,-85),state(94,100,14,155)),
      puzzle(all,100,state(72,154,62,55),state(118,106,26,-120)),
      puzzle(all,100,state(154,62,70,130),state(110,114,18,-35))
    ]
  ]

  function config({wave,gap,mark,phase}){
    return {gates:3,wave:wave/100,gap:gap/100,visibility:1-mark/100,phase:phase*Math.PI/180}
  }

  // For normalized histograms, their common area equals one minus the
  // total variation distance. Reserve 100 for numerical equality only.
  function score(a,b){
    if(!a.length||a.length!==b.length)return 0
    let overlap=0,difference=0
    for(let i=0;i<a.length;i++){
      overlap+=Math.min(a[i],b[i])
      difference+=Math.abs(a[i]-b[i])
    }
    if(difference<=1e-12)return 100
    return Math.max(0,Math.min(99.9,Math.round(overlap*1000)/10))
  }

  const references=new WeakMap()
  const even=(n,min,max)=>Number.isInteger(n)&&n%2===0&&n>=min&&n<=max
  function match(level,current){
    const {wave,gap,mark,phase}=current
    if(!even(wave,60,160)||!even(gap,60,160)||!even(mark,0,100)||
       !Number.isInteger(phase)||phase%5!==0||Math.abs(phase)>180){
      return {percent:0,win:false}
    }
    const allowed=all.every(key=>level.active.includes(key)||current[key]===level.start[key])
    const {target}=level
    if(!references.has(target))references.set(target,distribution(config(target)).weights)
    const percent=score(references.get(target),distribution(config(current)).weights)
    return {percent,win:allowed&&percent>=level.need}
  }
  const resonance={levels,config,match,score}
  if(typeof window!=='undefined')window.resonance=resonance
  if(typeof module!=='undefined')module.exports=resonance
})()
