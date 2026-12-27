'use strict'
window.startPulse=function(root,stage,api){
  const {create,colors}=window.pulseRun
  const run=create(Math.random,api.relay),s=run.state
  const slider=window.bandScene.slider
  const fmt=n=>n.toLocaleString('ko-KR')
  const factor=n=>(n/100).toFixed(2)+'배'
  const letters='ABC'
  root.innerHTML='<section class="qb pulse-game">'+
    '<div class="qb-scene">'+
      '<div class="qb-tools"><div class="pl-time"><small>첫 조작부터</small><strong>60초</strong></div>'+
      '<div class="pl-score"></div><div class="pl-collected"></div>'+
      '<button class="qb-curve" aria-pressed="true">확률 곡선</button></div>'+
      '<div class="qb-track"><i></i></div>'+
      '<div class="qb-view"><canvas role="img" aria-label="두 문을 지난 양자가 만드는 간섭무늬"></canvas>'+
        '<button class="qb-source" aria-label="양자원에서 1개 발사"></button>'+
        '<div class="pl-speed"></div><div class="pl-count"></div><div class="pl-win" hidden></div>'+
      '</div>'+
    '</div>'+
    '<section class="qb-panel" aria-label="양자 수집">'+
      '<header><img alt="" src="art/pulse-core.webp"><div><small></small><strong></strong></div><button class="qb-hint">힌트</button></header>'+
      '<p class="qb-text" role="status"></p>'+
      '<div class="qb-data"><div class="qb-columns"><span>구역</span><span>도착 확률</span><span>추천</span><span>수집 / 목표</span></div><div class="qb-list"></div></div>'+
      '<div class="qb-dials">'+slider('wave','파장','← →')+slider('gap','두 문 간격','A D')+'</div>'+
      '<div class="qb-actions"><button class="qb-single">1개 발사 <kbd>Space</kbd></button><button class="qb-fifty">50개 발사 <kbd>F</kbd></button>'+
        '<button class="qb-burst"></button></div>'+
    '</section></section>'
  const $=sel=>root.querySelector(sel),game=$('.pulse-game'),canvas=$('canvas')
  const wave=$('[name=wave]'),gap=$('[name=gap]'),hint=$('.qb-hint'),curve=$('.qb-curve')
  const single=$('.qb-single'),fifty=$('.qb-fifty'),rapid=$('.qb-burst'),source=$('.qb-source')
  const info=$('.qb-text'),time=$('.pl-time strong'),bar=$('.qb-track i')
  const view=window.bandScene(canvas,source,colors)
  const control=new AbortController(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const on=(node,type,fn)=>node.addEventListener(type,fn,{signal:control.signal})
  let raf,last=null,drawAt=0,closed=false,theory=true,dirty=true,peak=60000
  let level,active,rows,prevTotal=-1,prevBurst,prevClear=false,prevFocus=false,prevHint
  const paused=()=>closed||api.paused()||!view.visible()
  const progress=i=>s.hits[i]+'/'+s.level.targets[i].need
  const write=(el,value)=>{if(el.textContent!==value)el.textContent=value}

  function load(){
    level=s.level
    game.dataset.round=level.n
    game.dataset.targets=JSON.stringify(level.targets)
    const checkpoint=Math.ceil(level.n/3)*3
    $('header small').textContent=level.n+'단계 · '+(api.relay?'종합 챌린지':level.n>9?'무한 도전':(checkpoint===level.n?'통과 시':checkpoint+'단계에서')+' +6초')
    $('header strong').textContent=level.title
    $('.qb-list').innerHTML=level.targets.map((t,i)=>
      '<div class="qb-target" style="--color:'+colors[i]+'"><b>'+letters[i]+'</b><strong></strong>'+
      '<span>'+t.min.toFixed(1)+'%</span><em></em><div class="pl-track"><i></i></div></div>').join('')
    rows=Array.from($('.qb-list').children)
  }
  function timer(){
    const left=s.remaining/1000
    peak=Math.max(peak,s.remaining)
    write(time,(left>10?Math.ceil(left):Math.ceil(left*10)/10)+'초')
    game.dataset.remaining=left.toFixed(3)
    bar.style.transform='scaleX('+s.remaining/peak+')'
    game.classList.toggle('pl-low',left<=10)
  }
  function controls(){
    game.dataset.busy=!!s.burst
    game.dataset.cleared=s.clear
    game.dataset.focused=s.focused
    game.classList.toggle('qb-aligned',s.focused)
    game.classList.toggle('qb-shooting',!!s.burst)
    for(const el of [wave,gap]){
      el.value=s[el.name]
      el.disabled=s.clear||!!(s.burst&&!s.burst.rapid)
      el.previousElementSibling.disabled=el.disabled||el.value===el.min
      el.nextElementSibling.disabled=el.disabled||el.value===el.max
      el.parentElement.querySelector('output').textContent=factor(+el.value)
      el.style.setProperty('--pct',(el.value-60)+'%')
    }
    source.disabled=single.disabled=fifty.disabled=!!s.burst||s.clear
    rapid.disabled=s.clear||!!(s.burst&&!s.burst.rapid)
    const label=s.clear?'수집 완료!':s.burst?(s.burst.rapid?'연사 중지':'발사 중…'):s.focused?'두 배 연사':'연속 발사'
    rapid.innerHTML=label+(rapid.disabled?'':' <kbd>R</kbd>')
    hint.disabled=s.clear||s.focused||!!s.hint||!!(s.burst&&!s.burst.rapid)
    hint.textContent=s.hint?'힌트 적용':'힌트 −50'
    hint.title='추천 설정 보기 · 단계 보너스 100점 → 50점'
    write($('.pl-speed'),s.clear?'완료':s.focused?'연사 ×2 · 초당 90개':'초당 45개')
    $('.pl-win').hidden=!s.clear
    if(s.clear){
      $('.pl-win').textContent=level.n+'단계 완료  +'+s.reward+'점'+(s.seconds?'  +6초':'')
      if(!prevClear)api.sound('hit')
    }
    let message
    if(s.clear)message='모든 수집기를 채웠어요!'
    else if(s.focused)message=s.burst?'추천 확률 달성! 연사 속도 두 배!':'추천 확률 달성! 두 배 연사로 채워 보세요.'
    else if(s.hint)message='파장 '+factor(s.hint.wave)+' · 간격 '+factor(s.hint.gap)+'를 맞춰 보세요.'
    else if(!s.started)message=theory?'분홍색 봉우리를 A에 맞추고 양자를 발사하세요.':'A의 도착 확률을 높이고 양자를 발사하세요.'
    else{
      const low=level.targets.map((_,i)=>run.filled(i)||run.aligned(i)?'':letters[i]).filter(Boolean)
      message=low.join('·')+' 확률을 높이면 연사 속도가 두 배가 돼요.'
    }
    write(info,message)
    write($('.pl-time small'),s.started?'남은 시간':'첫 조작부터')
  }
  function counts(){
    const count=s.active.points.length
    Object.assign(game.dataset,{count,total:s.total,score:s.score,bonusTime:s.bonusTime,hits:JSON.stringify(s.hits)})
    write($('.pl-score'),fmt(s.score)+'점')
    write($('.pl-collected'),'수집 '+fmt(s.collected)+'개')
    write($('.pl-count'),'현재 판 '+fmt(count)+'개')
    rows.forEach((row,i)=>{
      const t=level.targets[i],full=run.filled(i)
      row.classList.toggle('qb-met',run.aligned(i))
      row.classList.toggle('pl-full',full)
      row.dataset.prob=s.probs[i]
      row.dataset.hits=s.hits[i]
      write(row.querySelector('strong'),s.probs[i].toFixed(1)+'%')
      write(row.querySelector('em'),progress(i))
      row.querySelector('i').style.transform='scaleX('+(s.hits[i]/t.need)+')'
    })
    canvas.setAttribute('aria-label','현재 검출판 '+count+'개 검출. '+s.hits.map((v,i)=>letters[i]+' 구역 '+progress(i)+'개 수집').join(', '))
  }
  function refresh(force=false){
    if(level!==s.level){load();force=true}
    const changed=force||active!==s.active||prevTotal!==s.total
    if(changed){dirty=true;counts()}
    if(force||active!==s.active||prevBurst!==s.burst||prevClear!==s.clear||prevFocus!==s.focused||prevHint!==s.hint)controls()
    active=s.active;prevTotal=s.total;prevBurst=s.burst;prevClear=s.clear;prevFocus=s.focused;prevHint=s.hint
    timer()
    if(!s.remaining){
      closed=true
      api.done(s.score,s.clears+'단계 통과 · '+fmt(s.total)+'개 검출\n목표 구역에 '+fmt(s.collected)+'개 수집\n추가 시간 +'+s.bonusTime+'초')
    }
  }
  // Account for shots at the old settings up to the exact input timestamp.
  function sync(now){
    if(paused()){last=null;return false}
    if(last!==null)run.elapse(now-last)
    last=Math.max(last??0,now)
    return true
  }
  function act(fn){
    if(!sync(performance.now()))return
    if(s.remaining)fn()
    refresh(true)
  }
  function tune(el,delta=0){
    const value=Math.max(60,Math.min(160,+el.value+delta))
    act(()=>run.tune(el===wave?value:s.wave,el===gap?value:s.gap))
  }
  function fire(amount){
    act(()=>{
      const before=s.burst
      run.fire(amount)
      if(!before&&s.burst)api.sound('shot')
    })
  }
  for(const el of [wave,gap]){
    on(el,'input',()=>tune(el))
    on(el.previousElementSibling,'click',()=>tune(el,-2))
    on(el.nextElementSibling,'click',()=>tune(el,2))
  }
  on(hint,'click',()=>act(()=>{run.guide();api.sound('click')}))
  on(curve,'click',()=>{
    if(paused())return
    theory=!theory;curve.setAttribute('aria-pressed',String(theory));controls();dirty=true
  })
  on(single,'click',()=>fire(1));on(source,'click',()=>fire(1))
  on(fifty,'click',()=>fire(50));on(rapid,'click',()=>fire(Infinity))
  on(window,'keydown',e=>{
    if(paused()||e.altKey||e.metaKey||e.ctrlKey)return
    const shot={Space:1,KeyF:50,KeyR:Infinity}[e.code]
    if(shot){
      e.preventDefault()
      if(!e.repeat)fire(shot)
      return
    }
    const delta={ArrowLeft:[wave,-1],ArrowRight:[wave,1],KeyA:[gap,-1],KeyD:[gap,1]}[e.code]
    if(!delta)return
    e.preventDefault()
    if(!delta[0].disabled)tune(delta[0],delta[1]*(e.shiftKey?10:2))
  })
  on(document,'visibilitychange',()=>{last=null})
  function frame(t){
    if(closed)return
    raf=requestAnimationFrame(frame)
    if(paused()){last=null;return}
    if(t-drawAt<30)return
    drawAt=t
    sync(t)
    refresh()
    view.draw({active,level,theory,passed:run.aligned,clock:s.clock,flash:s.flash,burst:s.burst,hits:s.hits},dirty||s.clock-s.flash<500,reduced)
    dirty=s.clock-s.flash<500
  }
  api.help('파장(← →)과 두 문 간격(A D)을 바꿔 분홍색 확률 곡선의 봉우리를 색칠된 구역에 맞춰요. Shift를 함께 누르면 다섯 칸씩 바뀌어요.\n\n양자원이나 Space로 1개, F로 50개, R로 연속 발사하거나 중지하세요. 연사 중에도 조절할 수 있어요. 설정을 바꾸면 새 검출판이 열리고 수집한 양자는 남아요.\n\n도착 확률은 해당 구역에서 검출될 이론 확률이에요. 실제로 도착한 양자만 1개당 5점씩 목표 개수까지 모아요. 아직 덜 찬 구역이 모두 추천 확률 이상이면 초당 45개에서 90개로 빨라져요.\n\n첫 조절·힌트·발사부터 60초 동안 검출된 점을 셉니다. 단계를 통과하면 100점, 힌트를 쓴 단계는 50점을 더 받아요. 3·6·9단계마다 6초가 늘어나요.')
  refresh(true)
  raf=requestAnimationFrame(frame)
  return ()=>{closed=true;cancelAnimationFrame(raf);control.abort();view.dispose()}
}
