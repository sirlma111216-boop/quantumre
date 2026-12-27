'use strict'
;(() => {
  const browser=typeof window!=='undefined'
  const quanta=browser?window.quanta:require('./q.js')
  const observation=browser?window.observation:require('./observation.js')
  const resonance=browser?window.resonance:require('./resonance.js')
  const bins=800, width=64

  function initial(){
    return {mode:'quantum',gates:3,wave:100,gap:100,left:0,right:0,phase:0}
  }

  function create(input={}){
    const state=initial()
    if(['ball','water','quantum'].includes(input.mode))state.mode=input.mode
    // Keep every slider value on the board, even when that control is inactive.
    function set(key,min,max){
      if(Number.isFinite(input[key]))state[key]=Math.max(min,Math.min(max,Math.round(input[key])))
    }
    set('gates',0,3)
    set('wave',60,160)
    set('gap',60,160)
    set('left',0,100)
    set('right',0,100)
    set('phase',-180,180)
    const {mode,gates}=state
    const wave=state.wave/100,gap=state.gap/100
    let config
    if(mode==='quantum'){
      config={...observation.config({wave,gap,phaseOn:true},state),gates}
    }else if(mode==='water'){
      // The normalized time-averaged intensity has the coherent two-path
      // shape. This mode displays a continuous profile with no detections.
      config={gates,wave,gap,visibility:1,phase:state.phase*Math.PI/180}
    }else{
      // Classical balls have a fixed spread and add without a cross term.
      config={gates,wave:1,gap,visibility:0,phase:0}
    }
    return {...quanta.board(config),state}
  }

  function clone(board){
    const {model}=board
    return {
      ...board,state:{...board.state},config:{...board.config},
      model:model?{weights:model.weights.slice(),cdf:model.cdf.slice()}:null,
      points:board.points.map(point=>point.slice())
    }
  }

  // Only classical balls are assigned a path. With two identical symmetric
  // openings, each single-door distribution contributes half the mass.
  function launchBalls(board,n,random=Math.random){
    if(board.state.mode!=='ball'||!board.model)return []
    const {gates}=board.config
    const paths=[1,2].map(gate=>quanta.distribution({...board.config,gates:gate}).cdf)
    return Array.from({length:n},()=>{
      const door=gates===3?(random()<.5?0:1):gates-1
      return {side:door===0?-1:1,point:[quanta.sample(paths[door],random),.04+.92*random()]}
    })
  }

  const percent=fraction=>Math.round(fraction*1000)/10
  function region(board,lo){
    if(!board?.model)return {expected:null,observed:null,hits:0}
    const first=Number.isFinite(lo)?Math.trunc(lo):0
    const start=Math.max(0,first),end=Math.min(first+width,bins)
    let mass=0,hits=0
    for(let i=start;i<end;i++)mass+=board.model.weights[i]
    const points=board.state.mode==='water'?[]:board.points
    // Compare normalized coordinates directly so exact boundary points are
    // included on the left and excluded on the right.
    const left=start/bins,right=end/bins
    for(const [x] of points)if(x>=left&&x<right)hits++
    return {expected:percent(mass),observed:points.length?percent(hits/points.length):null,hits}
  }

  function overlap(a,b){
    if(!a?.model||!b?.model)return null
    return resonance.score(a.model.weights,b.model.weights)
  }

  function histogram(points){
    const counts=new Uint32Array(bins)
    for(const [x] of points){
      if(!(x>=0&&x<1))continue
      // Multiplying a boundary such as 29/800 by 800 can round down.
      let i=Math.floor(x*bins)
      if(x>=(i+1)/bins)i++
      else if(x<i/bins)i--
      counts[i]++
    }
    return counts
  }

  function csv(boards=[]){
    const rows=[
      '판 번호,mode,왼쪽 문 열림(1=열림),오른쪽 문 열림(1=열림),파장(배),문 간격(배),왼쪽 경로 기록(%),오른쪽 경로 기록(%),상대 위상(도),간섭 계수(0~1),칸 번호(0~799),칸 이론 확률(0~1),칸 상대 세기(0~1),칸 검출 수(개),전체 검출 수(개)'
    ]
    boards.forEach((board,index)=>{
      if(!board?.state||!board.config)return
      const {state,config,model,points}=board
      const water=state.mode==='water',quantum=state.mode==='quantum',ball=state.mode==='ball'
      const conditions=[
        index+1,state.mode,config.gates&1,(config.gates>>1)&1,
        ball?'':config.wave,config.gap,quantum?state.left:'',quantum?state.right:'',
        ball?'':state.phase,config.visibility
      ].join(',')
      const counts=water?null:histogram(points)
      for(let i=0;i<bins;i++){
        const mass=model?model.weights[i]:''
        rows.push([conditions,i,water?'':mass,water?mass:'',water?'':counts[i],water?'':points.length].join(','))
      }
    })
    // A single UTF-8 BOM lets Korean column names open correctly in Excel.
    return '\uFEFF'+rows.join('\r\n')+'\r\n'
  }

  const laboratory={initial,create,clone,launchBalls,region,overlap,csv}
  if(browser)window.laboratory=laboratory
  if(typeof module!=='undefined')module.exports=laboratory
})()
