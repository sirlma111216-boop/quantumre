// Open lab. One live plate, three independent records and optional paired examples.
;(() => {
'use strict'
const names={quantum:'양자',water:'물결',ball:'공'}
const instruments={ball:'gun-brass',water:'water-cannon',quantum:'quantum-emitter'}
const dials={
  wave:['파장',60,160,'← →','ArrowLeft','ArrowRight'],
  gap:['문 간격',60,160,'A D','KeyA','KeyD'],
  left:['관측 강도',0,100,'Q E','KeyQ','KeyE'],
  right:['오른쪽 관측',0,100,'S W','KeyS','KeyW'],
  phase:['상대 위상',-180,180,'Z X','KeyZ','KeyX']
}
const examples=[
  ['한 점에서 무늬로',{},1,{},2000,'같은 조건에서 한 점과 2,000점을 비교해 봐. 더 쏘면 띠가 선명해져.'],
  ['공과 물결',{mode:'ball'},2000,{mode:'water'},0,'공은 두 분포가 더해져. 물결은 두 경로가 서로 약해지는 곳도 있어.'],
  ['물결과 양자',{mode:'water'},0,{},500,'물결의 세기와 양자의 확률이 같은 모양이야. 양자는 한 점씩 도착해.'],
  ['한 문과 두 문',{gates:1},2000,{},2000,'오른쪽 문을 열면 새로 어두워지는 곳을 찾아 봐.'],
  ['파장과 문 간격',{},2000,{wave:140,gap:140},2000,'두 값을 같은 비율로 늘리면 띠 간격은 유지돼. 양옆 높이도 비교해 봐.'],
  ['경로를 관측하면',{},2000,{left:100,right:100},2000,'두 문 중 어느 문을 지났는지 기록하면 간섭이 사라져. 관측을 줄여 봐.'],
  ['밝은 띠 뒤집기',{},2000,{phase:180},2000,'위상이 180° 달라지면 가운데 밝은 띠가 어두워져. 초록 구역을 살펴봐.']
]
const num=n=>n.toLocaleString('ko-KR')
const mult=n=>(n/100).toFixed(2)+'배'
const fmt=(key,v)=>key==='wave'||key==='gap'?mult(v):key==='phase'?v+'°':v+'%'
const letter=i=>'ABC'[i]
const btn=(id,label,title='')=>'<button type="button" data-qa="'+id+'"'+(title?' title="'+title+'" aria-label="'+title+'"':'')+'>'+label+'</button>'
function dial([key,[label,min,max,shortcut]]){
  return '<div class="ql-dial ql-'+key+'"><div><span>'+label+'</span><kbd>'+shortcut+'</kbd>'+
    (key==='left'?btn('link','연동','두 문 관측 강도 연동'):'')+'<output></output></div>'+
    btn(key+'Dec','−',label+' 줄이기')+
    '<input type="range" name="'+key+'" aria-label="'+label+'" min="'+min+'" max="'+max+'" step="1">'+
    btn(key+'Inc','+',label+' 늘리기')+'</div>'
}
function layout(){
  return '<div class="ql"><section class="ql-scene" aria-label="실험 결과 비교">'+
    '<div class="ql-book"><strong>실험 기록</strong>'+
    [1,2,3].map(n=>btn('slot'+n,'<b>'+letter(n-1)+'</b><span></span>')).join('')+
    btn('restore','불러오기')+btn('remove','삭제','선택한 기록 삭제')+btn('csv','CSV ↓','실험 데이터를 CSV 파일로 저장')+'</div>'+
    '<div class="ql-view"><div class="ql-tools"><select aria-label="추천 비교 실험"><option value="">추천 실험</option>'+
    examples.map(([label],i)=>'<option value="'+i+'">'+label+'</option>').join('')+'</select>'+
    '<span class="ql-title"></span>'+btn('curve','이론선')+btn('merge','겹쳐 보기')+'</div>'+
    '<div class="ql-plate"><canvas class="ql-detector" role="slider" tabindex="0" aria-label="검출판 측정 구역" aria-valuemin="0" aria-valuemax="736"></canvas></div>'+
    '<div class="ql-readout"><span class="ql-window"></span><div><span class="ql-saved"></span><span class="ql-current"></span></div></div></div>'+
    '<div class="ql-stage"><canvas class="ql-rig" aria-hidden="true"></canvas></div></section>'+
    '<section class="ql-panel" aria-label="실험 장치">'+
    '<div class="ql-modes">'+['ball','water','quantum'].map(m=>btn(m,'<img src="art/'+instruments[m]+'.webp" alt="">'+names[m])).join('')+'</div>'+
    '<div class="ql-gates">'+btn('gate0','왼쪽 문')+btn('gate1','오른쪽 문')+'</div>'+
    '<div class="ql-inputs">'+Object.entries(dials).map(dial).join('')+'</div>'+
    '<p role="status" class="ql-info"></p>'+
    '<div class="ql-run"><div><strong></strong><span></span></div>'+
    '<div class="ql-shots">'+[1,50,500,2000].map(n=>btn('add'+n,'+'+num(n))).join('')+'</div>'+
    '<div class="ql-water">'+btn('freeze','물결 정지')+btn('slow','느리게')+'</div>'+
    '<div class="ql-progress"><div><i></i></div>'+btn('stop','발사 중지')+'</div></div>'+
    '<div class="ql-actions">'+btn('pin','기록 저장')+btn('clear','점 지우기')+btn('reset','초기화','현재 실험 초기화')+'</div>'+
    '</section></div>'
}

window.startLab=function(root,stage,api){
  const lab=window.laboratory,{emit,quantumBrush}=window.quanta
  root.innerHTML=layout()
  const game=root.firstElementChild,get=s=>game.querySelector(s),button=id=>get('[data-qa="'+id+'"]')
  const detector=get('.ql-detector'),rig=get('.ql-rig'),select=get('select'),notice=get('.ql-info')
  const ctx=detector.getContext('2d'),c=rig.getContext('2d')
  const pen=quantumBrush(ctx),parts=quantumBrush(c)
  const inputs=Array.from(game.querySelectorAll('input'))
  const events=new AbortController(),on=(el,event,handler)=>el.addEventListener(event,handler,{signal:events.signal})
  const shots=get('.ql-shots'),water=get('.ql-water'),progress=get('.ql-progress')
  const memory=[null,null,null]
  let live=lab.create(),slot=-1,temporary=null,tempName='예시',linked=true,merged=false,theory=true
  let zone=368,burst=null,elapsed=0,frozen=false,slow=false,time=0,frameId,closed=false
  let w,h,rw,rh,prev=performance.now(),lastFrame=0,lastCount=0
  const reference=()=>slot===-1?temporary:memory[slot]
  const tag=()=>slot===-1?tempName:letter(slot)
  const busy=()=>closed||api.paused()||!!burst
  function visible(key){
    const m=live.state.mode
    if(key==='left'||key==='right')return m==='quantum'&&(key==='left'||!linked)
    return key==='gap'||m!=='ball'
  }
  function pressed(id,yes){
    button(id).setAttribute('aria-pressed',yes)
  }
  function instruction(){
    const s=live.state
    if(!s.gates)return '두 문이 닫혔어. 문을 하나 이상 열면 실험할 수 있어.'
    if(s.mode==='ball')return '공은 한 번에 한 문만 통과해. 문을 하나씩 열고 각 분포가 어떻게 더해지는지 살펴봐.'
    if(s.gates!==3)return '한 문만 열려 있어. 두 경로가 없으니 상대 위상을 바꿔도 간섭이 생기지 않아.'
    if(s.mode==='water')return '물결은 연속적인 무늬야. 전체 세기를 100%로 맞췄어. 위상을 바꿔 밝은 곳을 찾아봐.'
    if(s.left===100||s.right===100)return '한쪽 경로만 완전히 기록해도 두 경로를 구별할 수 있어. 위상을 바꿔도 띠가 움직이지 않아.'
    if(s.left||s.right)return linked?'경로 관측이 강할수록 간섭이 약해져. 연동을 풀고 한쪽만 관측해 봐.':'두 문의 관측 강도를 맞바꿔 봐. 간섭이 얼마나 달라질까?'
    if(reference())return '초록 구역을 옮겨 같은 위치의 값을 비교해 봐. 일치도는 두 이론 분포가 겹치는 비율이야.'
    return '양자를 쏘고 기록을 저장해 봐. 조건을 바꾸면 새 판이 열려. 추천 실험도 골라 볼 수 있어.'
  }
  function refresh(message){
    const {mode,gates}=live.state,ref=reference(),locked=!!burst
    const similarity=lab.overlap(live,ref),free=memory.indexOf(null)
    Object.assign(game.dataset,{mode,gates,saved:memory.filter(Boolean).length,ref:slot+1,overlap:similarity??'',busy:locked})
    for(const m of Object.keys(names))pressed(m,m===mode)
    for(let i=0;i<2;i++){
      const open=!!(gates&(1<<i))
      pressed('gate'+i,open)
      button('gate'+i).textContent=(i?'오른쪽':'왼쪽')+' 문 '+(open?'열림':'닫힘')
    }
    for(let i=0;i<memory.length;i++){
      const b=memory[i],el=button('slot'+(i+1))
      el.querySelector('span').textContent=b?names[b.state.mode]:'빈 칸'
      el.title=b?letter(i)+' · '+summary(b)+' · '+countLabel(b):'저장할 수 있는 빈 칸'
      pressed('slot'+(i+1),i===slot)
    }
    if(!ref)merged=false
    pressed('merge',merged);pressed('curve',theory);pressed('link',linked)
    button('link').textContent=linked?'연동 중':'따로'
    pressed('slow',slow);pressed('freeze',frozen)
    button('freeze').textContent=frozen?'물결 재생':'물결 정지'
    for(const input of inputs){
      const key=input.name,d=dials[key],row=input.parentElement,v=live.state[key]
      const label=key==='left'&&!linked?'왼쪽 관측':d[0]
      row.hidden=!visible(key)
      input.disabled=row.hidden||locked
      input.value=v
      input.setAttribute('aria-label',label)
      input.setAttribute('aria-valuetext',fmt(key,v))
      input.style.setProperty('--fill',100*(v-d[1])/(d[2]-d[1])+'%')
      row.querySelector('span').textContent=label
      row.querySelector('output').textContent=fmt(key,v)
    }
    select.disabled=locked
    const disabled={
      restore:!ref,remove:!ref,merge:!ref,pin:free===-1||!gates,clear:!live.points.length,
      slot1:!memory[0],slot2:!memory[1],slot3:!memory[2],
      stop:!locked,curve:false
    }
    for(const [key,[,min,max]] of Object.entries(dials)){
      disabled[key+'Dec']=!visible(key)||live.state[key]===min
      disabled[key+'Inc']=!visible(key)||live.state[key]===max
    }
    for(const el of game.querySelectorAll('button')){
      const id=el.dataset.qa
      if(id.startsWith('add'))el.disabled=locked||!gates||mode==='water'||live.points.length>=10000
      else el.disabled=(locked&&!['stop','curve','merge'].includes(id))||!!disabled[id]
    }
    button('pin').textContent=free===-1?'기록 가득 참':letter(free)+'에 저장'
    button('remove').textContent=temporary?'닫기':'삭제'
    button('remove').title=temporary?'임시 비교판 닫기':'선택한 기록 삭제'
    button('remove').setAttribute('aria-label',button('remove').title)
    const title=get('.ql-title')
    title.textContent=ref?(similarity===null?'비교 대기':'일치도 '+similarity+'%'):
      mode==='quantum'&&gates===3?'간섭 계수 '+Math.round(100*live.config.visibility)+'%':mode==='water'?'상대 세기':'검출 분포'
    title.classList.toggle('ql-gold',!!ref)
    progress.hidden=!locked
    shots.hidden=locked||mode==='water'
    water.hidden=mode!=='water'
    notice.textContent=message||instruction()
    counts()
    draw()
  }

  function countLabel(b){
    return b.state.mode==='water'?'상대 세기':num(b.points.length)+'개'
  }
  function counts(){
    game.dataset.count=live.points.length
    get('.ql-run strong').textContent=burst?'검출 중':live.state.mode==='water'?'물결 재생 속도':live.state.mode==='ball'?'공 발사':'양자 발사'
    get('.ql-run span').textContent=live.state.mode==='water'?(frozen?'정지':slow?'0.25배':'1배'):
      num(live.points.length)+' / '+num(burst?burst.end:10000)+'개'
    if(burst)get('.ql-progress i').style.width=(live.points.length-burst.start)/(burst.end-burst.start)*100+'%'
  }
  function switchPlate(changes,message){
    // Preserve the last measured plate during a slider drag. Explicit records
    // take priority, and the temporary plate never occupies a saved slot.
    if(!reference()&&Object.keys(changes).length&&
      (live.points.length||live.state.mode==='water'&&changes.mode&&live.model)){
      temporary=live
      tempName='직전'
      if(!message)message='직전 판은 금색으로 남겼어. 불러오기로 되돌리거나 닫기로 비교를 끝내 봐.'
    }
    live=lab.create({...live.state,...changes})
    refresh(message)
  }
  function setDial(key,value){
    if(busy()||!visible(key))return
    const [,min,max]=dials[key]
    const n=Math.max(min,Math.min(max,value))
    if(live.state[key]!==n)switchPlate(key==='left'&&linked?{left:n,right:n}:{[key]:n})
  }
  function fire(n){
    if(busy()||!live.model||live.state.mode==='water')return
    const start=live.points.length,end=Math.min(10000,start+n)
    if(start>=end)return
    const first=end-start===1
    burst={start,end,n:end,age:0,first,duration:first?790:Math.min(2300,920+(end-start)*.7)}
    if(live.state.mode==='ball')burst.balls=lab.launchBalls(live,end-start)
    api.sound('shot')
    refresh(first?'한 번 발사하면 한 점이 찍혀.':'점이 쌓이는 중이야. 발사 중지를 눌러 지금까지 모은 점만 남길 수 있어.')
  }
  function finish(stopped){
    burst=null
    if(!stopped)api.sound('hit')
    const n=live.points.length
    refresh(stopped?'발사를 멈췄어. 지금까지 찍힌 점은 그대로 남아.':n===10000?'한 판에 10,000개를 모았어. 저장한 뒤 점을 지우고 다시 실험해 봐.':
      n===1?'딱 한 점이야. 더 쏘면 어디에 가장 많이 모일까?':'초록 구역을 드래그해 보거나 지금 결과를 저장하고 조건 하나만 바꿔 봐.')
  }
  function saveCsv(){
    const boards=memory.filter(Boolean)
    if(temporary)boards.push(temporary)
    const data=lab.csv([...boards,live])
    const url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}))
    const a=document.createElement('a')
    a.href=url;a.download='quantum-lab.csv';a.click()
    setTimeout(()=>URL.revokeObjectURL(url),15000)
    notice.textContent='저장한 기록 순서대로 내보냈어. 임시 비교판이 있으면 그다음, 현재 실험은 마지막 판이야.'
  }
  function choose(id){
    if(closed||api.paused()||button(id).disabled)return
    if(id.startsWith('add'))return fire(Number(id.slice(3)))
    if(id==='stop')return finish(true)
    api.sound('click')
    if(id==='csv')return saveCsv()
    if(id==='curve')theory=!theory
    if(id==='merge')merged=!merged
    if(id==='slow')slow=!slow
    if(id==='freeze')frozen=!frozen
    if(id==='clear')return switchPlate({},'현재 판의 점만 지웠어. 같은 조건으로 다시 발사할 수 있어.')
    if(id==='reset'){
      temporary=null;slot=-1
      live=lab.create()
      linked=theory=true;merged=slow=frozen=false
      zone=368
      return refresh('현재 실험만 초기화했어. 저장한 기록은 그대로야.')
    }
    if(id in names){
      if(id===live.state.mode)return
      frozen=slow=false
      return switchPlate({mode:id})
    }
    if(id==='gate0'||id==='gate1')return switchPlate({gates:live.state.gates^(id==='gate0'?1:2)})
    if(id==='link'){
      linked=!linked
      if(linked&&live.state.right!==live.state.left)return switchPlate({right:live.state.left},'왼쪽 관측 강도에 맞춰 두 문을 연동했어.')
    }
    if(id==='pin'){
      slot=memory.indexOf(null);temporary=null
      memory[slot]=lab.clone(live)
      return refresh(letter(slot)+'에 저장했어. 비교할 조건을 바꿔 봐. 실험실을 나가기 전에 CSV로 받아 둘 수 있어.')
    }
    if(id.startsWith('slot')){
      const i=Number(id.slice(-1))-1
      temporary=null
      slot=slot===i?-1:i
    }
    if(id==='restore'){
      live=lab.clone(reference())
      linked=live.state.left===live.state.right
      return refresh(tag()+'의 조건과 검출점을 불러왔어. 새로 발사해도 원본은 그대로야.')
    }
    if(id==='remove'){
      if(slot!==-1)memory[slot]=null
      temporary=null;slot=-1
    }
    if(/(Inc|Dec)$/.test(id)){
      const key=id.slice(0,-3)
      return setDial(key,live.state[key]+(id.endsWith('Inc')?1:-1))
    }
    refresh()
  }
  on(game,'click',e=>{
    const b=e.target.closest('[data-qa]')
    if(b)choose(b.dataset.qa)
  })
  on(game,'input',e=>{
    if(e.target.type==='range')setDial(e.target.name,Number(e.target.value))
  })
  on(select,'change',()=>{
    if(busy()||select.value==='')return
    const [,a,an,b,bn,tip]=examples[+select.value]
    select.value=''
    select.blur()
    slot=-1;tempName='예시';temporary=lab.create(a);live=lab.create(b)
    if(an)emit(temporary,an)
    if(bn)emit(live,bn)
    linked=theory=true;merged=slow=frozen=false;zone=368
    api.sound('click')
    refresh(tip)
  })

  function setZone(lo){
    zone=Math.min(736,Math.max(0,Math.round(lo)))
    draw()
  }
  function probe(e){
    if(api.paused())return
    const r=detector.getBoundingClientRect()
    setZone((e.clientX-r.left-6)/(r.width-12)*800-32)
  }
  on(detector,'pointerdown',e=>{detector.setPointerCapture(e.pointerId);probe(e)})
  on(detector,'pointermove',e=>{if(detector.hasPointerCapture(e.pointerId))probe(e)})
  on(window,'keydown',e=>{
    if(closed||api.paused()||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.target===select)return
    const delta=e.shiftKey?5:1
    if(e.target===detector&&['ArrowLeft','ArrowRight','Home','End'].includes(e.code)){
      e.preventDefault()
      return setZone({ArrowLeft:zone-delta,ArrowRight:zone+delta,Home:0,End:736}[e.code])
    }
    if(e.code==='Space'||e.code==='KeyF'){
      e.preventDefault()
      if(!e.repeat)fire(e.code==='Space'?1:500)
      return
    }
    for(const [key,[,,,,minus,plus]] of Object.entries(dials)){
      if(e.code===minus||e.code===plus){
        e.preventDefault()
        setDial(key,live.state[key]+(e.code===minus?-delta:delta))
        break
      }
    }
  })

  function summary(b,short=false){
    const {mode,gates,wave,gap,left,right,phase}=b.state
    const gate=['닫힘','왼문','오른문','두 문'][gates]
    const item=(label,n)=>short?label.slice(0,1)+n:label+' '+n
    const values=[gate]
    if(mode!=='ball')values.push(item('파장',(wave/100).toFixed(2)))
    values.push(item('간격',(gap/100).toFixed(2)))
    if(mode==='quantum')values.push(item('관측',(left===right?left:left+'/'+right)+'%'))
    if(mode!=='ball')values.push(phase+'°')
    return values.join(short?' · ':'   ')
  }
  function reading(b){
    const {expected,observed,hits}=lab.region(b,zone)
    if(expected===null)return '두 문 닫힘'
    if(b.state.mode==='water')return '상대 세기 '+expected+'%'
    return '이론 '+expected+'%   실제 '+(observed===null?'—':observed+'% ('+num(hits)+'개)')
  }
  function measure(ref){
    game.dataset.zone=zone
    const from=Number((zone/8).toFixed(1)),to=Number(((zone+64)/8).toFixed(1))
    get('.ql-window').textContent='구역 '+from+'~'+to+'%'
    get('.ql-current').textContent='현재  '+reading(live)
    get('.ql-saved').textContent=ref?tag()+'  '+reading(ref):''
    detector.setAttribute('aria-valuenow',zone)
    detector.setAttribute('aria-valuetext',get('.ql-window').textContent+' '+get('.ql-saved').textContent+' '+get('.ql-current').textContent)
  }
  function draw(){
    const ref=reference()
    measure(ref)
    if(!w||!h||h<28)return
    const {box,grad,line,text,gold,aqua}=pen
    const short=w<595,pad=short?4:7,x=6,width=w-12
    const pair=!!ref&&!merged,ph=pair?(h-pad)/2:h
    const head=Math.min(30,Math.max(12,Math.min(ph*.4,Math.max(16,ph*.22))))
    const fs=Math.max(10,Math.min(15,head*.52,w*.033))
    const peak=Math.max(...(live.model?.weights||[0]),...(ref?.model?.weights||[0]))||1
    ctx.clearRect(0,0,w,h)
    function plate(top,b,saved){
      const both=merged&&ref,col=saved?gold:aqua
      const y=top+head,height=Math.max(1,ph-head-(both?head:0)-5)
      box(1,top+1,w-2,ph-2,11,grad(top,ph,saved?'#493852':'#103e56','#070f2cee'),col+'b0')
      function caption(entry,record,cy){
        const color=record?gold:aqua
        const label=(record?tag():'현재')+' · '+names[entry.state.mode]
        const count=countLabel(entry)
        text(label,10,cy,fs,color,'left')
        text(count,w-10,cy,fs,color,'right')
        ctx.font='600 '+Math.max(10,fs-1)+'px system-ui, sans-serif'
        ctx.fillStyle='#e2f1ff';ctx.textAlign='center'
        ctx.fillText(summary(entry,short),w*.51,cy,Math.max(25,w-fs*12))
      }
      caption(b,saved,top+head*.54)
      if(both)caption(ref,true,top+ph-head*.5)
      box(x,y,width,height,4,'#050d26','#889bb84f')
      ctx.save()
      ctx.beginPath();ctx.rect(x,y,width,height);ctx.clip()
      for(let i=1;i<20;i++)line(x+width*i/20,y,x+width*i/20,y+height,i===10?'#b4e2ff67':'#b4e2ff19')
      for(let i=1;i<5;i++)line(x,y+height*i/5,x+width,y+height*i/5,'#b4e2ff18')
      const left=x+width*zone/800,right=left+width*.08
      ctx.fillStyle='#50ffb222';ctx.fillRect(left,y,right-left,height)
      const series=both?[[live,aqua,false],[ref,gold,true]]:[[b,col,saved]]
      for(const [entry,color] of series){
        if(!entry.model)continue
        const water=entry.state.mode==='water'
        if(water||theory){
          const k=water ? .85 : entry.points.length ? .1 : .32
          ctx.fillStyle=color
          for(let i=0;i<width;i++){
            ctx.globalAlpha=k*entry.model.weights[Math.floor(i*800/width)]/peak
            ctx.fillRect(x+i,y,1,height)
          }
          ctx.globalAlpha=1
        }
        const size=entry.points.length<55?4:Math.max(1.1,Math.min(2.6,width/340,height/38))
        ctx.fillStyle=color+(entry.points.length>4000?'81':both?'b7':'e5')
        for(const [u,v] of entry.points)ctx.fillRect(x+width*u-size/2,y+height*v-size/2,size,size)
        if(entry.points.length===1){
          const [u,v]=entry.points[0]
          pen.ellipse(x+width*u,y+height*v,7,7,null,color)
        }
      }
      if(theory)for(const [entry,color,dashed] of series){
        if(!entry.model)continue
        ctx.beginPath()
        const data=entry.model.weights
        for(let i=0;i<data.length;i++){
          const a=x+(i+.5)*width/800,b=y+height*(.94-.86*data[i]/peak)
          if(i)ctx.lineTo(a,b)
          else ctx.moveTo(a,b)
        }
        if(dashed)ctx.setLineDash([6,5])
        ctx.lineWidth=short?3.8:5;ctx.strokeStyle='#040825ce';ctx.stroke()
        ctx.lineWidth=short?1.8:2.5;ctx.strokeStyle=color;ctx.stroke()
        ctx.setLineDash([]);ctx.lineWidth=1
      }
      for(const a of [left,right])line(a,y,a,y+height,'#73ffc4dc',1.5)
      box(left,y,right-left,3,1,'#afffe1')
      if(!b.model||!theory&&!b.points.length&&b.state.mode!=='water'&&!both){
        const msg=b.model?'발사하면 점이 쌓여요':'두 문 닫힘'
        box(w/2-6*fs,y+height/2-fs,12*fs,fs*2,6,'#051231e8')
        text(msg,w/2,y+height/2,fs,'#ebf7ff')
      }
      ctx.restore()
    }
    if(pair)plate(0,ref,true)
    plate(pair?ph+pad:0,live,false)
  }

  // Moving wave fronts illustrate phase, not the trajectories of individual quanta.
  function motion(){
    if(!rw||!rh)return
    c.clearRect(0,0,rw,rh)
    const {mode,gates,wave,gap,phase}=live.state
    const source=mode==='quantum'?null:button(mode).querySelector('img')
    const cx=rw*.5,dx=rw*.119*gap/100,gy=rh*.23
    const scale=Math.min(rw/565,rh/245,1.95)
    const muzzle=rh*.75-55*scale
    if(mode==='water'){
      const d=Math.max(5,25*scale*wave/100)
      const front=elapsed*.049*scale
      c.save()
      c.beginPath();c.rect(rw*.05,0,rw*.9,rh);c.clip()
      c.strokeStyle='#b3fffdde';c.lineWidth=Math.max(1,1.8*scale)
      if(muzzle>gy)for(let r=front%d;r<muzzle-gy;r+=d){
        const v=r/(muzzle-gy),y=muzzle-r
        c.beginPath()
        c.moveTo(cx-(dx+rw*.04)*v,y)
        c.quadraticCurveTo(cx,y-10*scale*v,cx+(dx+rw*.04)*v,y)
        c.stroke()
      }
      c.beginPath();c.rect(0,0,rw,gy);c.clip()
      for(const side of [-1,1]){
        if(!(gates&(side<0?1:2)))continue
        const offset=side<0?phase/360:0
        for(let r=(front+d*(1-offset))%d;r<gy*2.7;r+=d){
          c.globalAlpha=1-r/(gy*2.7)
          c.beginPath();c.ellipse(cx+side*dx,gy,r*1.85,r,0,Math.PI,2*Math.PI);c.stroke()
        }
      }
      c.restore()
    }
    if(burst?.balls){
      const {balls,duration,age}=burst
      // Show a representative subset in large bursts. Each arrival is already
      // sampled from the corresponding open door's distribution.
      const flight=burst.first?duration:300
      const step=Math.max(1,Math.ceil(40*balls.length/(duration-300)))
      for(let i=balls.length-1;i>=0;i-=step){
        const arrival=300+(duration-300)*(i+1)/balls.length
        const t=1-(arrival-age)/flight
        if(t<0)continue
        if(t>1)break
        const {side,point}=balls[i],crossing=cx+side*dx
        const y=muzzle*(1-t)
        const x=y>gy?cx+side*dx*(muzzle-y)/(muzzle-gy):
          crossing+(point[0]*rw-crossing)*(1-y/gy)
        const r=scale*5
        parts.ellipse(x,y,r,r,parts.grad(y-r,r*2,'#fffad4','#ee8c29','#983e0c'),'#ffc982')
      }
    }
    const sensors=source?{left:0,right:0}:live.state
    parts.rig(rw,0,rh,live.config,source?null:burst,time,sensors,true,source)
  }
  function resize(){
    const scale=Math.min(2,window.devicePixelRatio||1)
    for(const el of [detector,rig]){
      el.width=Math.round(el.clientWidth*scale)
      el.height=Math.round(el.clientHeight*scale)
      el.getContext('2d').setTransform(scale,0,0,scale,0,0)
    }
    w=detector.clientWidth;h=detector.clientHeight;rw=rig.clientWidth;rh=rig.clientHeight
    draw();motion()
  }
  function loop(t){
    if(closed)return
    const dt=Math.min(85,Math.max(0,t-prev))
    prev=t
    if(!api.paused()){
      time+=dt
      if(!frozen)elapsed+=dt*(slow ? .25 : 1)
      if(burst){
        burst.age+=dt
        const {start,end,age,duration}=burst
        const wanted=start+Math.floor((end-start)*Math.max(0,Math.min(1,(age-300)/(duration-300))))
        if(burst.balls){
          for(let i=live.points.length;i<wanted;i++)live.points.push(burst.balls[i-start].point)
        }else emit(live,wanted-live.points.length)
        if(age>=duration)finish(false)
        else if(t-lastCount>=42){lastCount=t;counts();draw()}
      }
      if(t-lastFrame>=30){motion();lastFrame=t}
    }
    frameId=requestAnimationFrame(loop)
  }
  const observer=new ResizeObserver(resize)
  observer.observe(rig);observer.observe(detector)
  api.help('추천 실험에서 예시 한 쌍을 고르거나 직접 조건을 바꿔 보세요. 조건을 바꾸면 새 판이 열려요. A·B·C에 저장한 기록은 실험실을 나갈 때까지 남아요. CSV로 결과를 보관할 수 있어요.\n\n공은 두 분포의 합, 물결은 전체가 100%인 상대 세기, 양자는 한 점씩 쌓이는 검출 확률로 비교해요. 양자의 경로 관측은 연동을 풀어 좌우를 따로 조절할 수 있어요.\n\n검출판의 초록 구역(폭 8%)을 드래그해 보세요. 선택한 기록과 현재 판을 같은 눈금으로 비교해요. 일치도는 두 이론 분포가 겹치는 면적이에요.\n\n파장 ← → · 문 간격 A D · 관측 Q E (따로 조절할 때 오른쪽 S W) · 위상 Z X. Shift를 누르면 5칸씩 움직여요. 스페이스바로 한 발, F로 500발을 쏘세요.')
  refresh()
  resize()
  frameId=requestAnimationFrame(loop)
  return ()=>{closed=true;cancelAnimationFrame(frameId);observer.disconnect();events.abort()}
}
})()
