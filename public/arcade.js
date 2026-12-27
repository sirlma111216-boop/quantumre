'use strict'
;(() => {
  const ballistics=typeof window==='undefined'?require('./ballistics.js'):window.ballistics

  function initial(){
    return {score:0,hits:0,bulls:0,combo:0,record:0,bonusTime:0,double:false,
      misses:0,stars:0,clocks:0,doubles:0,clears:0}
  }

  // Range, base radius, horizontal swing and angular frequency. All three
  // lanes share one frequency so their spacing is safe at any elapsed time.
  const courses=[
    [16,1.52,0,0],
    [19,1.31,.32,.82],
    [21,1.26,.55,.96],
    [24,1.23,.76,1.08],
    [26,1.16,.94,1.14],
    [28,1.10,1.14,1.2],
    [30,1.04,1.32,1.24],
    [32,1.00,1.45,1.26]
  ]
  const titles=['세 개의 과녁','두 배의 기회','바람을 읽어라','방패 너머',
    '흔들리는 과녁','마지막 시계','별빛 추격','성벽 돌파']

  function wave(n,random=Math.random){
    const integer=(lo,hi)=>lo+Math.min(hi-lo,Math.floor((hi-lo+1)*random()))
    const shuffle=items=>{
      for(let i=items.length-1;i>0;i--){
        const j=integer(0,i)
        ;[items[i],items[j]]=[items[j],items[i]]
      }
      return items
    }
    const round=x=>Math.round(x*100)/100
    const [range,radius,swing,frequency]=n<=8?courses[n-1]:[
      28+(n+integer(0,4))%5,integer(96,100)/100,integer(122,149)/100,integer(109,127)/100
    ]
    // Keep a reachable trajectory for the far upwind target above the shield.
    const wall=n>=4&&n%2===0?round(range*(n===4 ? .135 : n===6 ? .15 : integer(14,17)/100)):0
    const gust=Math.min(18,7+(n-3)*3)
    const wind=n<3?0:(random()<.5?-1:1)*integer(gust,Math.min(wall?20:25,gust+(n<8?3:7)))/10
    const kinds=n===1?['normal','clock','star']:
      n===2?['double','clock','star']:
      n<=6?shuffle(['clock','star',n%2?'normal':'double']):shuffle(['normal','star','double'])
    const heights=n===1?[1.8,2.8,3.6]:n===2?[2.7,3.6,1.8]:
      shuffle([integer(16,20)/10,integer(24,28)/10,integer(32,38)/10])
    const spacing=n<=3?4:integer(40,43)/10
    const targets=kinds.map((kind,id)=>({
      id,kind,center:(id-1)*spacing,height:heights[id],
      radius:n===1?[1.52,1.34,1.24][id]:round(radius-[0,.04,.08][id]),
      amplitude:round(swing*(n<=2?1:integer(76,100)/100)),frequency
    }))
    const title=titles[n-1]||(wall?'회오리 성벽':'별빛 질주')
    return {n,title,range,wind,wall,preview:1,targets}
  }

  function resolve(level,removedIds,shot,start){
    let nearest={target:null,hit:false,bull:false,dx:0,dy:0,error:Infinity}
    let distance=Infinity
    for(const target of level.targets){
      if(removedIds.has(target.id))continue
      // result uses start + shot.duration, including ground and wall stops.
      const result=ballistics.result({...level,...target},shot,start)
      if(result.hit)return {target,...result}
      // Compare offsets in metres. result.error is relative to each radius.
      const d=result.dx**2+result.dy**2
      if(d<distance){
        distance=d
        nearest={target,...result}
      }
    }
    return nearest
  }

  function award(state,kind,bull,cleared){
    const next={...state}
    if(kind===null){
      next.misses++
      next.combo=0
      next.score=Math.max(0,state.score-50)
      return {state:next,points:next.score-state.score,seconds:0,multiplier:1}
    }
    const multiplier=state.double?2:1
    const hit=100+Math.min(100,state.combo*10)+(bull?50:0)+(kind==='star'?200:0)
    const points=hit*multiplier+(cleared?100:0)
    const seconds=kind==='clock'?Math.min(5,Math.max(0,30-state.bonusTime)):0
    next.score+=points
    next.hits++
    next.combo++
    next.record=Math.max(state.record,next.combo)
    next.bonusTime+=seconds
    next.double=kind==='double'
    if(bull)next.bulls++
    if(cleared)next.clears++
    if(kind==='star')next.stars++
    if(kind==='clock')next.clocks++
    if(kind==='double')next.doubles++
    return {state:next,points,seconds,multiplier}
  }

  const arcade={initial,wave,resolve,award}
  if(typeof window!=='undefined')window.arcade=arcade
  if(typeof module!=='undefined')module.exports=arcade
})()
