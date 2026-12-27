'use strict'
;(() => {
  const create=typeof window==='undefined'?require('./challenge-run.js'):window.createChallengeRun
  function ideal(t){
    return t.max===100?100:t.min===0?0:(t.min+t.max)/2
  }
  const precise=(t,value)=>Math.abs(value-ideal(t))<=2
  const kind=t=>t.max===100?'sun':t.min===0?'moon':'gem'
  const surfRun={create,precise,kind}
  if(typeof window!=='undefined')window.surfRun=surfRun
  if(typeof module!=='undefined')module.exports=surfRun
})()
