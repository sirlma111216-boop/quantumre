'use strict'
;(() => {
  const {distribution}=typeof window==='undefined' ? require('./q.js') : window.quanta

  // All windows have equal width (8% of the detector). Bounds use the same
  // half-open bin convention as sample() in q.js. Goals are percentages.
  const levels=[
    {wave:140,gap:100,lock:'gap',targets:[
      {lo:258,hi:322,min:12,max:100}
    ]},
    {wave:100,gap:64,lock:'wave',targets:[
      {lo:488,hi:552,min:15,max:100}
    ]},
    {wave:132,gap:62,lock:'',targets:[
      {lo:248,hi:312,min:16.5,max:100}
    ]},
    {wave:110,gap:70,lock:'',targets:[
      {lo:228,hi:292,min:15,max:100},
      {lo:440,hi:504,min:0,max:4.2}
    ]},
    {wave:140,gap:140,lock:'',targets:[
      {lo:268,hi:332,min:17,max:100},
      {lo:568,hi:632,min:9,max:100}
    ]},
    {wave:160,gap:70,lock:'',targets:[
      {lo:158,hi:222,min:12,max:100},
      {lo:528,hi:592,min:13,max:100},
      {lo:673,hi:737,min:0,max:2.5}
    ]}
  ]

  const legal=n=>Number.isInteger(n)&&n>=60&&n<=160&&n%2===0
  const windows=levels.flatMap(level=>level.targets)
  const index=new Map(windows.map((target,i)=>[target,i]))
  const cache=new Map()
  function masses(weights,targets) {
    return targets.map(({lo,hi})=>{
      let sum=0
      for(let i=lo;i<hi;i++)sum+=weights[i]
      return Math.round(sum*1000)/10
    })
  }
  function read(level,wave,gap) {
    const config={gates:3,visibility:1,gap:gap/100,wave:wave/100}
    const {targets}=level
    if(!legal(wave)||!legal(gap)||!targets.every(t=>index.has(t))){
      return masses(distribution(config).weights,targets)
    }
    // Reuse each distribution across all levels and hints. Retain only the
    // ten percentages, never the full weights or a random sample of points.
    const key=wave*256+gap
    if(!cache.has(key))cache.set(key,masses(distribution(config).weights,windows))
    const row=cache.get(key)
    return targets.map(t=>row[index.get(t)])
  }
  function win(level,wave,gap) {
    if(!legal(wave)||!legal(gap))return false
    if(level.lock==='wave'&&wave!==level.wave)return false
    if(level.lock==='gap'&&gap!==level.gap)return false
    const values=read(level,wave,gap)
    return level.targets.every(({min,max},i)=>values[i]>=min&&values[i]<=max)
  }
  function solve(level,wave=level.wave,gap=level.gap) {
    // Visit nearby slider pairs first to avoid computing all 2,601 patterns
    // on the first hint. Equal distances prefer lower wave, then lower gap.
    const candidates=[]
    for(let w=60;w<=160;w+=2){
      if(level.lock==='wave'&&w!==level.wave)continue
      for(let g=60;g<=160;g+=2){
        if(level.lock==='gap'&&g!==level.gap)continue
        candidates.push({w,g,d:(w-wave)**2+(g-gap)**2})
      }
    }
    candidates.sort((a,b)=>a.d-b.d)
    for(const {w,g} of candidates)if(win(level,w,g))return {wave:w,gap:g}
    return null
  }
  const fringes={levels,read,win,solve}
  if(typeof window!=='undefined')window.fringes=fringes
  if(typeof module!=='undefined')module.exports=fringes
})()
