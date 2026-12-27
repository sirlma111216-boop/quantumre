'use strict'
;(() => {
  const {distribution}=typeof window==='undefined'?require('./q.js'):window.quanta

  // Each row gives band width, outer recommendation (%) and count, then
  // central recommendation (%) and count when a third band is present.
  const courses=[
    [88,16,12], [84,16,17], [80,16,22],
    [76,15.4,24], [72,15,28], [68,14.6,31],
    [66,14.1,33,24,55], [64,13.8,37,23.9,64], [62,13.5,41,23.4,70],
    [60,13.1,45,23.1,79], [58,12.8,49,22.5,86], [56,12.5,54,22,95]
  ]
  const titles=['첫 번째 빛','빛의 이동','좁아진 띠','두 갈래 신호','쌍둥이별','빛의 균형',
    '세 개의 띠','삼중 신호','빛의 합주','은하의 문','별빛 추격','간섭의 달인']
  // Known solutions and approximate offsets of three bright bands in the
  // 800-bin detector. Offsets differ so the two wings are not mirror copies.
  const anchors=[
    [92,106,103,125,0], [96,96,118,146,4], [102,98,129,150,3],
    [110,96,138,165,2], [112,90,151,175,0], [118,88,165,187,1],
    [124,86,179,194,6], [132,86,189,204,4], [132,82,195,214,8], [142,86,202,221,9]
  ]
  // Lazy, bounded cache. No detector distributions are computed at startup.
  const cache=new Map()
  function read(level,wave=level.wave,gap=level.gap){
    const key=wave*256+gap
    if(!cache.has(key)){
      if(cache.size>=128)cache.delete(cache.keys().next().value)
      const {weights}=distribution({gates:3,visibility:1,wave:wave/100,gap:gap/100})
      cache.set(key,weights)
    }
    const weights=cache.get(key)
    return level.targets.map(({lo,hi})=>{
      let sum=0
      for(let i=lo;i<hi;i++)sum+=weights[i]
      return Math.round(sum*1000)/10
    })
  }
  const meets=(level,w,g)=>read(level,w,g).every((p,i)=>p>=level.targets[i].min)

  function round(n,wave=100,gap=100,random=Math.random){
    const index=Math.min(n,courses.length)-1
    const [width,min,need,centerMin,centerNeed]=courses[index]
    const title=titles[index]
    let seed=(Math.floor(random()*4294967295)^Math.imul(n,2654435761))>>>0
    function pick(lo,hi){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      return lo+Math.floor((hi-lo+1)*seed/4294967296)
    }
    function build([w,g,left,right,center],jitter){
      const mirror=pick(0,1)?1:-1
      function band(offset,central=false){
        const lo=400+mirror*(offset+pick(-jitter,jitter))-width/2
        return {lo,hi:lo+width,min:central?centerMin:min,need:central?centerNeed:need}
      }
      const targets=n<4?[band(left>168?right:-left)]:[band(-left),band(right)]
      if(n>=7)targets.push(band(center,true))
      targets.sort((a,b)=>a.lo-b.lo)
      const level={n,title,wave,gap,targets}
      // All recommendations must be satisfied by the very same distribution.
      // They guide aiming; only the game counts actual random detections.
      const values=read(level,w,g)
      for(const [i,t] of targets.entries())t.min=Math.min(t.min,values[i])
      return level
    }
    const first=n>=7?3:0
    for(let i=0;i<10;i++){
      const level=build(anchors[pick(first,anchors.length-1)],4)
      if(!meets(level,wave,gap))return level
    }
    // The two unshifted layouts have disjoint qualifying sets on the legal
    // slider grid. Mirroring leaves band masses invariant.
    for(const anchor of [anchors[first],anchors[anchors.length-1]]){
      const level=build(anchor,0)
      if(!meets(level,wave,gap))return level
    }
    throw new Error('No new detector layout')
  }

  function solve(level,wave=level.wave,gap=level.gap){
    const distance=(w,g)=>(w-wave)**2+(g-gap)**2
    if(meets(level,wave,gap))return {wave,gap}
    let best=null,d=Infinity
    function consider(w,g){
      const next=distance(w,g)
      if(w<60||w>160||g<60||g>160||next>=d||!meets(level,w,g))return
      best={wave:w,gap:g}
      d=next
    }
    // Every generated layout has an anchor solution, even after serialization.
    // Refine locally instead of scanning every slider pair during timed play.
    for(const [w,g] of anchors)consider(w,g)
    // Outer bands may also be reached with a higher-order fringe at short
    // wavelength. Check that second family before descending locally.
    if(level.targets.length<3){
      for(const w of [60,68,76])for(const g of [96,112,128,144,160])consider(w,g)
    }
    for(const dw of [-2,0,2])for(const dg of [-2,0,2])consider(wave+dw,gap+dg)
    if(!best)return null
    for(const step of [16,8,4,2]){
      for(let pass=0;pass<4;pass++){
        const before=best
        for(const dw of [-step,0,step])for(const dg of [-step,0,step]){
          consider(before.wave+dw,before.gap+dg)
        }
        if(best===before)break
      }
    }
    return best
  }

  const pulse={round,read,solve}
  if(typeof window!=='undefined')window.pulse=pulse
  if(typeof module!=='undefined')module.exports=pulse
})()
