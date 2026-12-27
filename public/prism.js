'use strict'
;(()=>{
  const {match}=typeof window==='undefined'?require('./resonance.js'):window.resonance
  const keys=['wave','gap','mark','phase']
  function round(n,random=Math.random){
    const pick=(a,b)=>a+Math.floor(random()*(b-a+1))
    const active=n===2?['gap']:keys.slice(0,n===1?1:n<=3?2:n===4?3:4)
    const need=[92,93,94,95,96,97,98,99,99.5][n-1]??100
    const target={wave:2*pick(39,68),gap:2*pick(38,65),mark:n>=4?2*pick(4,26):0,phase:n>=5?5*pick(-30,30):0}
    const start={...target}
    const level={active,start,target,need}
    // Vary more controls as each instrument is introduced. Keep the first
    // reading well outside the winning band, even if two changes cancel.
    for(let i=0;i<12;i++){
      const shift=(key,mid,d)=>target[key]+(target[key]>mid?-d:d)
      start.wave=shift('wave',110,2*pick(11,22))
      if(n>=3)start.gap=shift('gap',110,2*pick(9,20))
      if(n===2){start.wave=target.wave;start.gap=shift('gap',110,36)}
      if(n>=4)start.mark=shift('mark',50,2*pick(13,23))
      if(n>=5)start.phase=shift('phase',0,5*pick(10,30))
      if(match(level,start).percent<need-9)return level
    }
    const k=active[0]
    Object.assign(start,target,{[k]:target[k]>110?60:160})
    return level
  }
  if(typeof window!=='undefined')window.prism={round}
  if(typeof module!=='undefined')module.exports={round}
})()
