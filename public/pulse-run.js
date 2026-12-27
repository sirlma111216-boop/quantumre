'use strict'
;(() => {
  const quanta=typeof window==='undefined'?require('./q.js'):window.quanta
  const pulse=typeof window==='undefined'?require('./pulse.js'):window.pulse
  const colors=['#ffda70','#be9cff','#ff93af']
  const legal=v=>Number.isInteger(v)&&v%2===0&&v>=60&&v<=160

  function create(random=Math.random,relay){
    const s={wave:100,gap:100,total:0,collected:0,score:0,clears:0,bonusTime:0,
      remaining:60000,started:false,clock:0,flash:-1000,burst:null,clear:false,hint:null}
    if(relay)Object.assign(s,{remaining:relay.time*1000,started:true,score:relay.score})
    function filled(i){return s.hits[i]>=s.level.targets[i].need}
    function aligned(i){return s.probs[i]>=s.level.targets[i].min}
    function focus(){
      s.focused=s.level.targets.every((_,i)=>filled(i)||aligned(i))
    }
    function newBoard(){
      // Only samples with identical settings belong to a given pattern.
      s.active=quanta.board({...quanta.setup(),wave:s.wave/100,gap:s.gap/100})
      s.probs=pulse.read(s.level,s.wave,s.gap)
      s.flash=-1000
      focus()
    }
    function next(){
      s.level=pulse.round(relay?.difficulty||s.clears+1,s.wave,s.gap,random)
      s.hits=s.level.targets.map(()=>0)
      s.clear=false
      s.hint=null
      newBoard()
    }
    function available(){return s.remaining>0&&!s.clear}
    function tune(wave,gap){
      if(!available()||!legal(wave)||!legal(gap)||(s.burst&&!s.burst.rapid))return
      if(s.wave===wave&&s.gap===gap)return
      s.started=true
      s.wave=wave;s.gap=gap
      newBoard()
    }
    function guide(){
      if(!available()||s.focused||s.hint)return
      s.started=true
      s.hint=pulse.solve(s.level,s.wave,s.gap)
    }
    function fire(amount){
      if(!available()||![1,50,Infinity].includes(amount))return
      if(s.burst){
        if(amount===Infinity&&s.burst.rapid)s.burst=null
        return
      }
      s.started=true
      s.burst={first:amount===1,rapid:amount===Infinity,left:amount,age:0,
        wait:amount===1?490:260}
    }
    function complete(){
      s.clear=true
      s.clears++
      s.burst=null
      s.advanceAt=s.clock+760
      s.reward=s.hint?50:100
      s.score+=s.reward
      s.seconds=!relay&&[3,6,9].includes(s.clears)?6:0
      s.bonusTime+=s.seconds
      s.remaining+=s.seconds*1000
      relay?.pass(s.score,s.remaining/1000)
    }
    function detect(){
      quanta.emit(s.active,1,random)
      s.total++
      s.flash=s.clock
      const dot=s.active.points.at(-1)
      const bin=Math.floor(dot[0]*s.active.model.weights.length)
      const i=s.level.targets.findIndex(t=>bin>=t.lo&&bin<t.hi)
      if(i<0)return
      dot[2]=colors[i]
      if(filled(i))return
      s.hits[i]++
      s.collected++
      s.score+=5
      if(filled(i)){
        if(s.level.targets.every((_,j)=>filled(j)))complete()
        else focus()
      }
    }
    // Step through detection events so that skipping a frame never invents
    // shots, misses a final hit, or changes which hit activates the boost.
    function elapse(ms){
      if(!s.started||!s.remaining||ms<=0)return
      const dt=Math.min(ms,s.remaining)
      s.clock+=dt
      s.remaining-=dt
      const burst=s.burst
      if(burst){
        burst.age+=dt
        burst.wait-=dt
        while(s.burst&&burst.wait<=0){
          detect()
          if(--burst.left===0)s.burst=null
          burst.wait+=1000/(s.focused?90:45)
        }
      }
      if(!s.remaining)s.burst=null
      else if(s.clear&&s.clock>=s.advanceAt)next()
    }
    next()
    return {state:s,tune,guide,fire,elapse,filled,aligned}
  }
  const pulseRun={create,colors}
  if(typeof window!=='undefined')window.pulseRun=pulseRun
  if(typeof module!=='undefined')module.exports=pulseRun
})()
