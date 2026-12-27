'use strict'
;(() => {
  const tides=typeof window==='undefined'?require('./tides.js'):window.tides

  // Each row sets a title, requested strengths, cut-off, allowed number of
  // solutions out of 1,425 settings and a small bank of safe layouts. The
  // layouts in each bank have no common winning setting, so at least one is
  // always playable even when the random source keeps returning one value.
  const stages=[
    ['등대 점화','H',68,470,650,[[18,44],[27,40],[23,44]]],
    ['고요한 바다','L',77,340,465,[[5,45],[22,33],[17,33]]],
    ['황금 구간','M',76,225,330,[[14,41],[31,42]]],
    ['엇갈린 신호','HL',65,176,224,[[-19,37,25,41],[-24,41,19,40]]],
    ['쌍둥이 등대','HH',75,141,175,[[-25,42,29,38],[-14,38,34,36]]],
    ['두 가지 세기','HM',68,111,140,[[-29,36,26,34],[-16,41,23,44]]],
    ['세 개의 부표','HLM',67,78,110,[[-39,37,-10,36,36,39],[-38,38,6,40,33,45]]],
    ['물결 삼중주','MLH',70,55,77,[[-33,43,9,41,36,38],[-38,39,-7,45,35,42]]],
    ['파도 추격','HLM',72,42,54,[[-33,39,-7,37,29,36],[-36,40,-7,42,30,45]]],
    ['해협 돌파','MLH',74,32,41,[[-34,43,-5,36,28,45],[-29,44,6,36,38,44]]],
    ['황금 물결','HLM',76,24,31,[[-28,39,6,39,37,34],[-36,34,-5,44,28,41]]],
    ['파도의 달인','MLH',78,17,23,[[-34,43,5,45,37,41],[-35,35,-5,36,39,44]]]
  ]

  function round(n,wave=20,gap=48,random=Math.random){
    const [title,pattern,cut,minCount,maxCount,bank]=stages[Math.min(stages.length,n)-1]
    // Mix the round number into the supplied seed to vary endless play even
    // with a constant test RNG. There are no unbounded rejection loops.
    let seed=(Math.floor(random()*4294967295)^Math.imul(n,2654435761))>>>0
    function pick(lo,hi){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      return lo+Math.floor(seed/4294967296*(hi-lo+1))
    }
    const mirror=pick(0,1)?1:-1
    function make(coords){
      const targets=Array.from(pattern,(kind,i)=>{
        const x=coords[2*i]*mirror,y=coords[2*i+1]
        if(kind==='H')return {x,y,min:cut,max:100}
        if(kind==='L')return {x,y,min:0,max:100-cut}
        return {x,y,min:cut-40,max:140-cut}
      })
      targets.sort((a,b)=>a.x-b.x)
      return {n,title,wave,gap,lock:'',targets}
    }

    // The course keeps tightening through round 12. Later layouts continue
    // changing but never drop below 17 solutions in this timed mode.
    for(let attempt=0;attempt<16;attempt++){
      const y=()=>pick(34,45)
      const mid=pick(5,10)*(pick(0,1)?1:-1)
      const coords=pattern.length===1 ? [pick(12,33),y()] :
        pattern.length===2 ? [-pick(14,34),y(),pick(14,34),y()] :
        [pick(-39,Math.min(-28,mid-26)),y(),mid,y(),pick(Math.max(28,mid+26),39),y()]
      if(pattern.length>1&&Math.abs(coords[0]+coords.at(-2))<3)continue
      const level=make(coords)
      if(tides.win(level,wave,gap))continue
      let count=0
      scan:for(let w=8;w<=32;w++)for(let g=24;g<=80;g++){
        if(tides.win(level,w,g)&&++count>maxCount)break scan
      }
      if(count>=minCount&&count<=maxCount)return level
    }
    for(const coords of bank){
      const level=make(coords)
      if(!tides.win(level,wave,gap))return level
    }
    throw new Error('No playable buoy layout')
  }

  const surf={round}
  if(typeof window!=='undefined')window.surf=surf
  if(typeof module!=='undefined')module.exports=surf
})()
