'use strict'
;(() => {
  // The countdown uses wall time during play. Only animation uses capped frame
  // deltas, so a slow frame rate cannot prolong a run.
  function create(){
    const state={score:0,combo:0,best:0,hits:0,misses:0,exact:0,bonusTime:0,remaining:60,started:false}
    let stamp=null
    function sync(now,active){
      if(!state.started)return
      if(active&&stamp!==null)state.remaining=Math.max(0,state.remaining-Math.max(0,now-stamp)/1000)
      stamp=active?Math.max(stamp??0,now):null
    }
    function begin(now){
      state.started=true
      sync(now,true)
      return state.remaining>0
    }
    function projected(count,exact,hinted){
      return (count*100+50*exact+Math.min(state.combo,5)*20)/(hinted?2:1)
    }
    // The caller checks all targets with tides.win before awarding anything.
    function settle(success,exact,count,hinted){
      const before=state.score
      if(!success){
        state.misses++
        state.combo=0
        state.score=Math.max(0,before-30)
        return {points:state.score-before,seconds:0}
      }
      state.hits++
      const seconds=state.hits<=9&&state.hits%3===0?6:0
      const points=projected(count,exact,hinted)
      state.score+=points
      state.combo++
      state.best=Math.max(state.best,state.combo)
      state.exact+=exact
      state.bonusTime+=seconds
      state.remaining+=seconds
      return {points,seconds}
    }
    return {state,sync,begin,projected,settle}
  }
  function ideal(t){
    return t.max===100?100:t.min===0?0:(t.min+t.max)/2
  }
  const precise=(t,value)=>Math.abs(value-ideal(t))<=2
  const kind=t=>t.max===100?'sun':t.min===0?'moon':'gem'
  const surfRun={create,precise,kind}
  if(typeof window!=='undefined')window.surfRun=surfRun
  if(typeof module!=='undefined')module.exports=surfRun
})()
