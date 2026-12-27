'use strict'
;(() => {
  const observation=typeof window==='undefined'?require('./observation.js'):window.observation
  const titles=['간섭 복구','간섭 범위 맞추기','두 갈래 추적','흔적 포착','잠복 신호','추격 시작',
    '엇갈린 기록','이중 감시','은신처 탐색','정밀 추적','탈출로 봉쇄','무한 추격']

  // Rounds 3–11: [central coefficient, larger tracking minimum, smaller
  // tracking minimum]. Every variant admits even an unrounded central solution.
  const variants=[
    [[74,13,4],[72,17,4],[70,17,8],[68,17,9]],
    [[72,20,4],[70,23,5],[68,23,9],[66,23,10]],
    [[70,27,4],[68,29,6],[66,30,9],[64,30,10]],
    [[68,32,7],[66,34,9],[64,36,10],[60,36,11]],
    [[60,47,10],[63,45,6]],
    [[60,47,10],[63,47,6],[72,34,4]],
    [[56,50,15],[60,48,10],[63,46,10]],
    [[56,49,19],[60,49,10],[63,49,7]],
    [[54,57,10],[56,50,17],[60,50,10],[63,49,7]]
  ]

  function round(n,random=Math.random){
    let seed=(Math.floor(random()*4294967295)^Math.imul(n,2654435761))>>>0
    function pick(lo,hi){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      return lo+Math.floor((hi-lo+1)*seed/4294967296)
    }
    const linked=n<=2
    let goal=100,minLeft=0,minRight=0
    if(n===2)goal=pick(70,79)
    if(n>=3&&n<=11){
      const pool=variants[n-3]
      ;[goal,minLeft,minRight]=pool[pick(0,pool.length-1)]
    }
    if(n>=12){
      // Alternate achievable bands, sensor minima and their orientation,
      // keeping the final tolerance playable in a timed challenge.
      const late=[
        [54,pick(55,57),pick(10,16)],
        [56,pick(48,51),pick(16,20)],
        [60,pick(48,51),pick(7,11)],
        [63,pick(48,49),pick(4,6)]
      ]
      ;[goal,minLeft,minRight]=late[pick(0,late.length-1)]
    }
    if(!linked&&pick(0,1))[minLeft,minRight]=[minRight,minLeft]
    const start={left:100,right:100,phase:0}
    if(!linked&&n%2===1)start[pick(0,1)?'left':'right']=0
    const halfWidth=Math.max(1,13-n)
    const wave=pick(98,120)/100,gap=pick(88,Math.round(wave*100))/100
    return {
      n,title:titles[Math.min(n,titles.length)-1],linked,phaseOn:false,
      target:0,tolerance:0,wave,gap,start,minLeft,minRight,goal,
      need:n===1?60:goal-halfWidth,max:n===1?100:goal+halfWidth
    }
  }

  function check(level,state){
    // Reuse the campaign's overlap, rounding, linked and legal-control checks.
    const {power,win}=observation.check(level,state)
    return {
      power,win:win&&power<=level.max,
      leftOK:state.left>=level.minLeft,rightOK:state.right>=level.minRight,
      bandOK:power>=level.need&&power<=level.max,exact:power===level.goal
    }
  }

  function solve(level,state=level.start){
    // Prefer the displayed center of the band, then minimize slider travel.
    let best=null,closest=Infinity,travel=Infinity
    for(let left=level.minLeft;left<=100;left++){
      const first=level.linked?left:level.minRight
      const last=level.linked?left:100
      for(let right=first;right<=last;right++){
        const candidate={left,right,phase:0}
        const {power,win}=check(level,candidate)
        if(power<level.need)break
        if(!win)continue
        const error=Math.abs(power-level.goal)
        const d=(left-state.left)**2+(right-state.right)**2
        if(error<closest||(error===closest&&d<travel)){
          best=candidate
          closest=error
          travel=d
        }
      }
    }
    return best
  }

  const raid={round,check,solve}
  if(typeof window!=='undefined')window.raid=raid
  if(typeof module!=='undefined')module.exports=raid
})()
