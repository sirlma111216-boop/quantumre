'use strict'
;(() => {
  // Positions and lengths are in metres. The openings share one phase and
  // have equal amplitude, with spreading and reflections omitted.
  const levels = [
    {wave:24, gap:45, lock:'gap', targets:[
      {x:16, y:39, min:85, max:100}
    ]},
    {wave:19, gap:39, lock:'wave', targets:[
      {x:23, y:38, min:0, max:5}
    ]},
    {wave:17, gap:54, lock:'', targets:[
      {x:-8, y:38, min:43, max:54}
    ]},
    {wave:25, gap:41, lock:'', targets:[
      {x:-17, y:39, min:80, max:100},
      {x:25, y:45, min:0, max:20}
    ]},
    {wave:10, gap:37, lock:'', targets:[
      {x:-18, y:39, min:94, max:100},
      {x:39, y:39, min:94, max:100}
    ]},
    {wave:26, gap:54, lock:'', targets:[
      {x:-40, y:42, min:90, max:100},
      {x:7, y:37, min:0, max:10},
      {x:38, y:34, min:40, max:60}
    ]}
  ]

  function strength(x,y,wave,gap) {
    const difference = Math.hypot(x+gap/2,y) - Math.hypot(x-gap/2,y)
    // Squared amplitude of the sum, normalized to the two-source peak.
    return 100 * Math.cos(Math.PI*difference/wave)**2
  }

  function win(level,wave,gap) {
    if (!Number.isInteger(wave) || wave<8 || wave>32 ||
        !Number.isInteger(gap) || gap<24 || gap>80) return false
    if (level.lock==='wave' && wave!==level.wave) return false
    if (level.lock==='gap' && gap!==level.gap) return false
    return level.targets.every(({x,y,min,max}) => {
      const value = Math.round(strength(x,y,wave,gap))
      return value>=min && value<=max
    })
  }

  // Nearest reachable settings in metres. Deterministic ties favour smaller
  // wavelengths, then narrower openings. Never mutate the current level.
  function solve(level,wave=level.wave,gap=level.gap) {
    let best=null, distance=Infinity
    for (let w=8;w<=32;w++) {
      if (level.lock==='wave' && w!==level.wave) continue
      for (let g=24;g<=80;g++) {
        const d=(wave-w)**2+(gap-g)**2
        if (d<distance && win(level,w,g)) {
          best={wave:w,gap:g}
          distance=d
        }
      }
    }
    return best
  }

  const tides={levels,strength,solve,win}
  if (typeof window!=='undefined') window.tides=tides
  if (typeof module!=='undefined') module.exports=tides
})()
