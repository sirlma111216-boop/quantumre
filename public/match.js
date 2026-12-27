// Mission 5. The two detectors always use the same scale, even in overlay mode.
;(() => {
'use strict'
const previous=[]
const knobs={
  wave:{label:'파장',keys:['ArrowLeft','ArrowRight'],shortcut:'← →',min:60,max:160,step:2},
  gap:{label:'문 간격',keys:['KeyA','KeyD'],shortcut:'A D',min:60,max:160,step:2},
  mark:{label:'관측 강도',keys:['KeyQ','KeyE'],shortcut:'Q E',min:0,max:100,step:2},
  phase:{label:'상대 위상',keys:['KeyZ','KeyX'],shortcut:'Z X',min:-180,max:180,step:5}
}
const chapters=[
  ['첫 번째 빛','파장이 길어지면 밝은 띠 사이가 넓어져. 하늘색 봉우리를 황금색 봉우리에 맞춰 봐.'],
  ['두 문의 거리','이번에는 파장이 고정됐어. 두 문을 더 벌리면 밝은 띠가 촘촘해져.'],
  ['쌍둥이 무늬','띠 간격이 같아도 양옆의 높이가 다를 수 있어. 파장과 문 간격을 함께 바꿔 봐.'],
  ['빛과 그림자','관측이 강할수록 두 경로가 잘 구별돼. 밝은 띠와 어두운 띠의 차이는 줄어들어.'],
  ['엇갈린 별빛','상대 위상을 높이면 밝은 띠가 왼쪽으로 움직여. 겹쳐 보기로 위치를 맞춰 봐.'],
  ['마지막 차원문','네 가지 조건으로 무늬를 완전히 겹쳐 봐. 마지막 한 칸은 −와 ＋로 맞출 수 있어.']
]
const format=(key,value)=>key==='mark'?value+'%':key==='phase'?value+'°':(value/100).toFixed(2)+'배'
const digits=n=>n.toLocaleString('ko-KR')
const dial=([name,d])=>'<div class="qm-dial"><div>'+d.label+'<kbd>'+d.shortcut+'</kbd><output></output></div>'+
  '<button aria-label="'+d.label+' 줄이기" data-step="-1">−</button>'+
  '<input type="range" aria-label="'+d.label+'" name="'+name+'" min="'+d.min+'" max="'+d.max+'" step="'+d.step+'">'+
  '<button aria-label="'+d.label+' 늘리기" data-step="1">+</button></div>'

window.startMatch=function(root,stage,api){
  const {levels,config,match}=window.resonance
  const {board,emit,quantumBrush}=window.quanta
  root.innerHTML='<div class="qm"><div class="qm-scene">'+
    '<div class="qm-tools"><span><i></i>목표 무늬</span><span><i></i>내 무늬</span>'+
    '<button class="qm-merge" aria-pressed="false">겹쳐 보기</button><button class="qm-curve" aria-pressed="true">이론선</button></div>'+
    '<div class="qm-plots"><canvas role="img"></canvas></div>'+
    '<div class="qm-sky" aria-hidden="true"><div class="qm-gate"><i></i></div></div></div>'+
    '<section class="qm-panel" aria-label="무늬 복원 장치">'+
    '<header><div><small></small><strong></strong></div><button class="qm-hint">힌트</button></header>'+
    '<div class="qm-seals" aria-hidden="true">'+chapters.map(()=>'<i></i>').join('')+'</div>'+
    '<p class="qm-info" role="status"></p>'+
    '<div class="qm-meter"><div>일치도<span></span><strong></strong></div><div class="qm-track"><i></i><b></b></div></div>'+
    '<div class="qm-inputs">'+Object.entries(knobs).map(dial).join('')+'</div>'+
    '<div class="qm-memory"><span></span><button class="qm-best">최고 설정 불러오기</button></div>'+
    '<div class="qm-actions"><button class="qm-test">시험 발사<small>500개</small></button>'+
    '<button class="qm-submit">복원 발사<small>2,000개</small></button><button class="qm-next" hidden></button></div>'+
    '</section></div>'
  const game=root.querySelector('.qm'),get=s=>game.querySelector(s)
  const canvas=get('canvas'),c=canvas.getContext('2d'),{aqua,gold,box,line,text,grad}=quantumBrush(c)
  const panel=get('.qm-panel'),info=get('.qm-info'),hint=get('.qm-hint'),test=get('.qm-test')
  const submit=get('.qm-submit'),next=get('.qm-next'),recall=get('.qm-best')
  const dials=Array.from(game.querySelectorAll('input'))
  const abort=new AbortController(),options={signal:abort.signal}
  const run=stage===11?window.createChallengeRun(api.relay):null
  let hinted=false,delay=0,timerId,stamp
  if(run){
    game.classList.add('prism-run')
    get('.qm-seals').remove()
    get('.qm-merge').setAttribute('aria-pressed','true')
    document.addEventListener('visibilitychange',()=>{if(document.hidden)run.sync(performance.now(),false)},options)
  }
  function tick(t){
    if(closed)return
    const active=!api.paused()
    run.sync(t,active)
    if(active){
      const s=run.state
      const label=(Math.ceil(s.remaining*10)/10)+'초'
      if(get('header strong').textContent!==label)get('header strong').textContent=label
      game.classList.toggle('urgent',s.remaining<=10)
      game.dataset.remaining=s.remaining.toFixed(2)
      if(cleared)delay-=Math.max(0,Math.min(100,t-stamp))
      if(!burst&&delay<=0){
        if(!s.remaining){
          closed=true
          api.done(s.score,s.hits+'단계 복원 · 완전 일치 '+s.exact+'회\n최고 '+s.best+'콤보 · 실패 '+s.misses+'회 · 추가 시간 +'+s.bonusTime+'초')
          return
        }
        if(cleared)start(round+1)
      }
    }
    stamp=t
    timerId=requestAnimationFrame(tick)
  }
  let round,level,target,live,state,result,burst,best,cleared,tip,guide
  let perfect=0,reveals=0,misses=0,merged=!!run,theory=true,closed=false
  let w,h,frameId,last=performance.now()
  const idle=()=>!closed&&!api.paused()&&!burst&&!cleared

  function start(n){
    round=n
    let id
    if(run){
      level=window.prism.round(n+1)
      hinted=false
      id=n
      game.dataset.target=JSON.stringify(level.target)
    }else{
      const pool=levels[n]
      const choices=pool.map((v,i)=>i).filter(i=>i!==previous[n])
      id=choices[Math.floor(Math.random()*choices.length)]
      previous[n]=id
      level=pool[id]
    }
    state={...level.start}
    target=board(config(level.target))
    emit(target,2000)
    cleared=false;burst=best=tip=guide=null
    game.dataset.round=n+1
    game.dataset.variant=id
    if(run&&!run.state.started)get('header strong').textContent='60초'
    if(!run)get('header strong').textContent=chapters[n][0]
    get('.qm-meter span').textContent='목표 '+level.need+'%'
    get('.qm-track b').style.left=level.need+'%'
    next.textContent=n===levels.length-1?'차원문 열기  ✦':'다음 무늬  →'
    panel.scrollTop=0
    preview()
  }

  function preview(){
    live=board(config(state))
    result=match(level,state)
    if(tip&&state[tip]===level.target[tip])tip=guide=null
    update(result.win?(result.percent===100?'완벽하게 겹쳤어!':'목표에 도달했어!')+' 복원 발사로 무늬를 새겨 봐.':
      tip?tipText():chapters[Math.min(round,5)][1])
  }
  function adjust(name,value){
    if(!idle()||!level.active.includes(name))return
    const {min,max}=knobs[name]
    const n=Math.min(max,Math.max(min,value))
    if(state[name]===n||run&&!run.begin(performance.now()))return
    state[name]=n
    preview()
  }
  function step(name,sign){
    adjust(name,state[name]+sign*knobs[name].step)
  }
  function update(message){
    const busy=!!burst,locked=busy||cleared
    game.dataset.busy=busy
    game.dataset.cleared=cleared
    game.dataset.percent=result.percent
    game.classList.toggle('qm-ready',result.win)
    game.style.setProperty('--light',cleared?1:result.win ? .78 : Math.pow(result.percent/100,5)*.6)
    if(run){
      const {score,combo,hits,bonusTime}=run.state
      Object.assign(game.dataset,{score,combo,hits,bonusTime})
      get('header small').textContent=(round+1)+'단계 · '+digits(score)+'점'
    }else get('header small').textContent=(cleared?'복원 성공':'무늬 복원')+'  '+(round+1)+' / '+levels.length
    game.querySelectorAll('.qm-seals i').forEach((s,i)=>{
      s.className=i<round||cleared&&i===round?'lit':i===round?'current':''
    })
    info.textContent=run&&!run.state.started?'첫 조작부터 60초! 파장을 바꿔 두 곡선을 겹치고 복원 발사를 누르세요.':message
    get('.qm-meter strong').textContent=result.percent+'%'
    get('.qm-track i').style.width=result.percent+'%'
    for(const input of dials){
      const key=input.name,d=knobs[key],value=state[key],row=input.parentElement
      row.hidden=!level.active.includes(key)
      input.disabled=row.hidden||locked
      input.value=value
      input.style.setProperty('--fill',100*(value-d.min)/(d.max-d.min)+'%')
      input.setAttribute('aria-valuetext',format(key,value))
      row.querySelector('output').textContent=format(key,value)
      row.firstElementChild.classList.toggle('qm-focus',tip===key&&!result.win&&!locked)
      row.querySelector('[data-step="-1"]').disabled=input.disabled||value===d.min
      row.querySelector('[data-step="1"]').disabled=input.disabled||value===d.max
    }
    get('.qm-memory span').textContent=best?'최고 기록  '+best.percent+'%':'시험 발사는 무제한'
    recall.disabled=locked||!best||level.active.every(k=>state[k]===best.state[k])
    hint.disabled=locked||result.win
    hint.textContent=tip&&!guide&&!result.win?'값 보기':guide&&!result.win?'힌트 닫기':'힌트'
    if(run){
      get('.qm-memory span').textContent=run.state.combo+' 콤보'+(best?' · 최고 '+best.percent+'%':!api.relay&&round<9?' · '+(Math.ceil((round+1)/3)*3)+'단계 +6초':'')
      if(!tip&&!hinted)hint.textContent='힌트 ×½'
    }
    test.hidden=submit.hidden=cleared&&!run
    test.disabled=submit.disabled=locked
    next.hidden=!!run||!cleared
    count()
    paint()
  }

  function count(){
    const n=live.points.length
    game.dataset.count=n
    canvas.setAttribute('aria-label','목표 무늬 2,000개, 내 무늬 '+digits(n)+'개 검출. 일치도 '+result.percent+'%')
    test.lastElementChild.textContent=burst?.n===500?digits(n)+' / 500':'500개'
    submit.lastElementChild.textContent=burst?.n===2000?digits(n)+' / 2,000':'2,000개'
  }
  function tipText(){
    if(guide)return knobs[tip].label+(tip==='mark'?'를 ':'을 ')+format(tip,level.target[tip])+'에 맞춰 봐. 나머지 조건은 그대로 두고 변화를 살펴봐.'
    const high=state[tip]>level.target[tip]
    return {
      wave:high?'파장을 줄여서 바깥쪽으로 퍼진 무늬를 좁혀 봐.':'파장을 늘려서 무늬를 더 넓게 펼쳐 봐.',
      gap:high?'두 문을 가깝게 해서 띠 사이를 넓혀 봐.':'문 간격을 늘려 밝은 띠를 더 촘촘하게 만들어 봐.',
      mark:high?'경로 관측을 약하게 해서 띠를 더 선명하게 만들어 봐.':'관측 강도를 높여 어두운 곳도 조금 밝게 만들어 봐.',
      phase:high?'상대 위상을 줄여서 밝은 띠를 오른쪽으로 옮겨 봐.':'상대 위상을 높여서 밝은 띠를 왼쪽으로 옮겨 봐.'
    }[tip]
  }
  function clue(){
    if(run){
      if(!run.begin(performance.now()))return
      hinted=true
    }
    // First help the player choose a control. Only a second request shows its value.
    if(guide){tip=guide=null;update(chapters[Math.min(round,5)][1]);return}
    if(tip){guide=true;reveals++}
    else tip=level.active.find(k=>state[k]!==level.target[k])
    update(tipText())
  }
  function fire(n){
    if(!idle()||run&&!run.begin(performance.now()))return
    live=board(config(state))
    burst={age:0,n,duration:run?(n===500?480:900):(n===500?950:2050)}
    last=performance.now()
    frameId=requestAnimationFrame(animate)
    api.sound('shot')
    update(n===500?'양자 500개로 시험 중이야. 어느 쪽 띠를 손봐야 할지 살펴봐.':'양자를 하나씩 모으고 있어. 두 판의 밝은 띠가 같은 곳에 나타날까?')
  }
  function finish(){
    const trial=burst.n===500
    burst=null
    if(!best||best.percent<result.percent)best={state:{...state},percent:result.percent}
    cleared=!trial&&result.win
    if(run&&!trial){
      const exact=result.percent===100
      const {points,seconds}=run.settle(cleared,Number(exact),1,hinted)
      api.sound(cleared?'hit':'miss')
      if(cleared)delay=740
      update(cleared?(exact?'완전 일치! ':'복원 성공! ')+'+'+points+'점'+(seconds?' · +6초':''):(points?'−30점 · ':'')+diagnosis())
      return
    }
    if(cleared){
      if(result.percent===100)perfect++
      api.sound('hit')
      update((result.percent===100?'완벽한 복원! ':'복원 성공! ')+(round===5?'여섯 무늬가 모두 돌아왔어. 이제 차원문을 열어 줘.':'점의 위치는 달라도 전체 무늬는 닮았어.'))
    }else if(result.win){
      api.sound('hit')
      update('시험 성공! 이 설정으로 2,000개를 복원 발사해 봐.')
    }else{
      if(!trial)misses++
      api.sound(trial?'click':'miss')
      update((trial?'시험 결과 · ':'다시 도전! ')+diagnosis())
    }
  }
  function diagnosis(){
    const goal=level.target
    const spacing=state.wave/state.gap/(goal.wave/goal.gap)
    if(Math.abs(spacing-1)>.035)return '내 띠 간격이 '+(spacing>1?'더 넓어. 좁혀 봐.':'더 좁아. 넓혀 봐.')
    if(Math.abs(state.mark-goal.mark)>6)return '내 무늬가 '+(state.mark>goal.mark?'더 흐려. 관측을 약하게 해 봐.':'더 선명해. 관측을 강하게 해 봐.')
    if(Math.abs(state.phase-goal.phase)>5)return '띠의 중심이 어긋났어. 상대 위상을 바꿔 봐.'
    return '조금만 더! 겹쳐 보기로 봉우리의 높이와 위치를 비교해 봐.'
  }
  function advance(){
    if(run||!cleared||api.paused()||closed)return
    if(round<levels.length-1){api.sound('click');start(round+1);return}
    const stars=reveals===0&&misses<=2&&perfect>=3?3:reveals<=2&&misses<=5?2:1
    api.done(stars,'무늬 6개 복원 · 완전 일치 '+perfect+'개 · 복원 실패 '+misses+'회 · 값 보기 '+reveals+'회')
  }
  game.addEventListener('input',e=>{
    if(e.target.type==='range')adjust(e.target.name,Number(e.target.value))
  },options)
  game.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(!b||b.disabled||closed||api.paused())return
    if(b===next)return advance()
    if(b===test||b===submit)return fire(b===test?500:2000)
    if(b.dataset.step)return step(b.parentElement.querySelector('input').name,Number(b.dataset.step))
    api.sound('click')
    if(b===hint)return clue()
    if(b===recall){
      state={...best.state};tip=guide=null
      preview()
      return
    }
    if(b===get('.qm-merge'))b.setAttribute('aria-pressed',merged=!merged)
    if(b===get('.qm-curve'))b.setAttribute('aria-pressed',theory=!theory)
    paint()
  },options)
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||api.paused()||e.ctrlKey||e.metaKey||e.altKey||closed)return
    if(e.code==='KeyF'){
      e.preventDefault()
      if(!e.repeat)fire(500)
      return
    }
    if(e.code==='Space'){
      e.preventDefault()
      if(!e.repeat)cleared?advance():fire(2000)
      return
    }
    for(const [key,d] of Object.entries(knobs)){
      const i=d.keys.indexOf(e.code)
      if(i!==-1){e.preventDefault();step(key,(i===0?-1:1)*(run&&e.shiftKey?5:1));return}
    }
  },options)

  function paint(){
    if(!w||!h||w<60||h<70)return
    c.clearRect(0,0,w,h)
    const pad=Math.min(14,Math.max(4,h*.032)),header=Math.min(31,Math.max(18,h*.083))
    const fs=Math.max(10,Math.min(16,header*.51,w*.037))
    const difference=merged&&theory&&h>=140?Math.min(82,h*.24):0
    const height=merged?h-pad*1.5-difference:(h-pad*2.5)/2
    const peak=Math.max(...target.model.weights,...live.model.weights)
    const x=6,pw=w-x*2
    function plot(top,ref){
      const y=top+header,ph=height-header-5
      const color=merged?'#d7ccff':ref?gold:aqua
      const title=merged?'두 무늬 비교':ref?'목표 검출판':'내 검출판'
      const status=ref?'2,000개':!live.points.length?(theory?'예상 무늬':'발사 대기'):digits(live.points.length)+'개'
      box(1,top,w-2,height,11,grad(top,height,ref?'#473254':merged?'#35366a':'#123f65','#090e30'),color+'a0')
      text(title,12,top+header*.5,fs,color,'left')
      text((merged?'목표 2,000개   /   내 무늬 ':'')+status,w-12,top+header*.5,fs,color,'right')
      box(x,y,pw,ph,5,'#050b24','#7688bc60')
      c.save()
      c.beginPath();c.rect(x,y,pw,ph);c.clip()
      for(let i=1;i<20;i++)line(x+pw*i/20,y,x+pw*i/20,y+ph,i===10?'#b4e2ff63':'#b4e2ff14')
      for(let i=1;i<4;i++)line(x,y+ph*i/4,w-x,y+ph*i/4,'#b4e2ff16')
      function trace(b,col,dash){
        const data=b.model.weights
        if(theory){
          // Density bands preview the locations of future detections.
          c.fillStyle=col
          const bins=Math.min(data.length,Math.ceil(pw/2))
          for(let i=0;i<bins;i++){
            c.globalAlpha=data[Math.floor(i*data.length/bins)]/peak*(b.points.length ? .13 : .34)
            c.fillRect(x+Math.round(i*pw/bins),y,Math.round((i+1)*pw/bins)-Math.round(i*pw/bins),ph)
          }
          c.globalAlpha=1
        }
        const size=Math.max(1.1,Math.min(2.6,pw/390,ph/39))
        c.fillStyle=col+(!theory?'e6':merged?'83':'b8')
        for(const [u,v] of b.points)c.fillRect(x+pw*u-size/2,y+ph*v-size/2,size,size)
        if(!theory)return
        c.beginPath()
        for(let i=0;i<data.length;i++){
          const sx=x+pw*(i+.5)/data.length,sy=y+ph*(.94-.86*data[i]/peak)
          if(i)c.lineTo(sx,sy)
          else c.moveTo(sx,sy)
        }
        if(dash)c.setLineDash([6,5])
        c.lineWidth=pw<500?4:5
        c.strokeStyle='#03091fca';c.stroke()
        c.lineWidth=pw<500?1.9:2.5
        c.strokeStyle=col;c.stroke()
        c.setLineDash([]);c.lineWidth=1
      }
      if(!ref)trace(live,aqua,false)
      if(ref||merged)trace(target,gold,true)
      if(!theory&&!live.points.length&&!ref&&!merged)text('시험 발사로 점을 모아 봐',w/2,y+ph/2,fs,aqua)
      c.restore()
    }
    if(!merged)plot(pad,true)
    plot(merged?pad:pad*2+height,false)
    if(difference){
      // Magnify small residuals to show where the cyan curve still misses the target.
      const top=pad+height,half=(difference-header)/2,mid=top+header+half
      const mine=live.model.weights,goal=target.model.weights
      box(1,top+3,w-2,difference-3,7,'#080d2df2','#707cab')
      text('↓ 내 확률이 낮음',12,top+header*.6,fs,gold,'left')
      text(result.percent===100?'완전 일치':'차이 ×5',w/2,top+header*.6,fs,result.percent===100?'#77ffcd':'#f3f7ff')
      text('↑ 내 확률이 높음',w-12,top+header*.6,fs,aqua,'right')
      line(x,mid,w-x,mid,result.percent===100?'#77ffcd':'#8ba2d0')
      for(let i=0;i<pw;i++){
        const j=Math.floor(i*mine.length/pw),diff=(mine[j]-goal[j])/peak
        c.fillStyle=diff<0?gold:aqua
        c.fillRect(x+i,mid,1,-Math.max(-1,Math.min(1,diff*5))*(half-2))
      }
    }
  }
  function resize(){
    const scale=Math.min(2,window.devicePixelRatio||1)
    w=canvas.clientWidth;h=canvas.clientHeight
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
    c.setTransform(scale,0,0,scale,0,0)
    paint()
  }
  function animate(t){
    if(closed||!burst)return
    const dt=Math.max(0,Math.min(90,t-last));last=t
    if(!api.paused()){
      burst.age+=dt
      const n=Math.floor(burst.n*Math.min(1,burst.age/burst.duration))
      emit(live,n-live.points.length)
      if(n===burst.n){finish();return}
      count()
      paint()
    }
    frameId=requestAnimationFrame(animate)
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  if(run){
    api.help('첫 조절·발사·힌트부터 60초예요. 황금색 목표와 하늘색 내 확률분포가 겹치는 면적이 일치도예요. 점은 매번 다르게 찍혀도 확률분포가 같으면 100%예요.\n\n파장 ← → · 문 간격 A D · 관측 강도 Q E · 위상 Z X. Shift와 함께 누르면 다섯 칸씩 움직여요. F로 시험하고 Space로 복원하세요. 시험 중에도 시간은 흘러요.\n\n복원 100점, 완전 일치 +50점, 연속 성공 시 20점씩 최대 100점 추가. 힌트를 쓰면 이번 단계 점수가 절반이 돼요. 실패하면 최대 30점을 잃고 콤보가 끊겨요. 3·6·9단계 통과 시 각각 6초를 받아요.')
    timerId=requestAnimationFrame(tick)
  }else api.help('황금색 목표 무늬와 하늘색 내 무늬를 겹쳐 보세요. 이론선은 같은 눈금으로 그린 검출 확률이에요. 일치도는 두 확률분포가 겹치는 면적이에요. 점은 무작위로 찍혀도 같은 설정의 점수는 같아요.\n\n파장 ← → · 문 간격 A D · 관측 강도 Q E · 상대 위상 Z X. 관측 강도는 두 문에 똑같이 적용해요. 설정을 바꾸면 새 판에서 시작해요.\n\n시험 발사(F)로 500개를 모아 단서를 얻고 가장 잘 맞은 설정을 불러올 수 있어요. 목표 이상에서 복원 발사(스페이스바)로 2,000개를 모으세요. 마지막은 정확히 100%여야 해요.\n\n별 3개에 도전하려면 3개 이상을 완전히 맞추고 복원 실패를 2회 이내로 줄이세요. 힌트는 자유롭게 써도 돼요. 값을 직접 보면 최대 별 2개예요.')
  start((api.relay?.difficulty||1)-1)
  resize()
  return ()=>{closed=true;cancelAnimationFrame(timerId);cancelAnimationFrame(frameId);observer.disconnect();abort.abort()}
}
})()
