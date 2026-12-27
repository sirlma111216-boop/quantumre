'use strict'
// Both the lesson and the challenge show samples from the same two-slit model.
window.bandScene=function(canvas,source,colors){
  const c=canvas.getContext('2d')
  const {box,line,ellipse,shine,text,grad,rig}=window.quanta.quantumBrush(c)
  const letters='ABC'
  let w,h,deck,left,width,top,height,dirty=true
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight
    const d=Math.min(devicePixelRatio||1,2)
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
    c.setTransform(d,0,0,d,0,0)
    deck=h*.54
    left=Math.max(17,w*.053);width=w-2*left
    top=Math.min(18,deck*.07);height=deck-top-Math.min(27,deck*.15)
    const size=Math.min(w/565,(h-deck)/245,1.95)
    source.style.width=(196*size)+'px'
    source.style.height=(116*size)+'px'
    source.style.top=deck+(h-deck)*.75-63*size+'px'
    dirty=true
  }
  function detector({active,level,theory,passed,clock,flash,hits}){
    const count=()=>active.points.length
    if(width<=0||height<=0)return
    c.save()
    c.beginPath();c.rect(0,0,w,deck);c.clip()
    c.clearRect(0,0,w,deck)
    const edge=top+height,weights=active.model.weights
    const m=Math.min(8,top*.6)
    box(left-m,top-m,width+2*m,height+2*m,12,grad(top,height,'#275486','#111e46','#274672'),'#dcb677')
    box(left,top,width,height,7,grad(top,height,'#050b24','#101d40','#050c25'),'#83b5ff80')
    for(let j=1;j<24;j++){
      const x=left+width*j/24
      line(x,top,x,edge,j===12?'#a1c6ff54':'#94bfff1b')
    }
    for(let j=1;j<5;j++)line(left,top+j*height/5,left+width,top+j*height/5,'#9dbfff16')
    level.targets.forEach(({lo,hi},i)=>{
      const x=left+lo/weights.length*width,span=(hi-lo)/weights.length*width,col=colors[i]
      const cx=x+span/2,r=Math.min(w<480?10:13,deck*.075)
      const mark=passed(i),full=hits&&hits[i]>=level.targets[i].need
      box(x,top,span,height,2,col+(mark?'33':'17'))
      line(x,top,x,edge,col+'be');line(x+span,top,x+span,edge,col+'be')
      for(const y of [top,edge])line(x,y,x+span,y,col,mark?3:1.5)
      if(hits){
        const fraction=hits[i]/level.targets[i].need
        box(x,edge-height*fraction,span,height*fraction,1,col+'32')
        if(fraction>0)line(x,edge-height*fraction,x+span,edge-height*fraction,full?'#85ffdb':col,2)
      }
      ellipse(cx,edge+5,r+2,r+2,'#031533')
      ellipse(cx,edge+5,r,r,mark?'#87ffe3':col)
      text(full?'✓':letters[i],cx,edge+5,r*1.2,'#091b39')
    })
    if(theory){
      // The overlay indicates relative density, whereas each displayed
      // percentage integrates the finite target region over the full screen.
      const max=Math.max(...weights)
      c.beginPath()
      for(let i=0;i<weights.length;i++){
        c.lineTo(left+width*(i+.5)/weights.length,edge-height*(.045+.87*weights[i]/max))
      }
      c.strokeStyle=count()?'#efb9ffb0':'#efb9ff';c.lineWidth=1.8
      c.shadowColor='#d468ff';c.shadowBlur=7;c.stroke()
      c.shadowBlur=0;c.lineWidth=1
      c.lineTo(left+width,edge);c.lineTo(left,edge);c.closePath()
      c.fillStyle=grad(top,height,'#d893ff45','#c280ff0a');c.fill()
    }
    const size=Math.min(3.2,Math.max(1.45,Math.sqrt(width*height)*.006))
    c.globalCompositeOperation='lighter'
    for(const [x,z,color] of active.points){
      const px=left+x*width,py=top+z*height
      c.fillStyle='#14ecff21';c.fillRect(px-size*1.2,py-size*1.2,size*2.4,size*2.4)
      c.fillStyle=color||'#78f7fffa';c.fillRect(px-size*.5,py-size*.5,size,size)
    }
    if(count()&&(count()===1||clock-flash<450)){
      const [x,z]=active.points.at(-1),px=left+x*width,py=top+z*height
      const radius=count()===1?11:6
      shine(px,py,radius*2,'#45eaffc4');ellipse(px,py,2.8,2.8,'white')
      if(count()===1)ellipse(px,py,radius,radius,null,'#99ffff')
    }
    c.restore()
  }
  function draw(state,redraw,reduced){
    if(dirty||redraw)detector(state)
    dirty=false
    c.clearRect(0,deck,w,h-deck)
    rig(w,deck,h-deck,state.active.config,reduced?null:state.burst,reduced?0:state.clock,false,true)
  }
  resize()
  const watcher=new ResizeObserver(resize)
  watcher.observe(canvas)
  return {draw,visible:()=>w>=40&&h>=40,dispose:()=>watcher.disconnect()}
}
window.bandScene.slider=(key,label,keys)=>'<div class="qb-dial"><span>'+label+' <kbd>'+keys+'</kbd><output></output></span>'+
    '<button class="qb-minus" aria-label="'+label+' 한 칸 줄이기">−</button>'+
    '<input aria-label="'+label+'" name="'+key+'" type="range" min="60" max="160" step="2">'+
    '<button class="qb-plus" aria-label="'+label+' 한 칸 늘리기">+</button></div>'

window.startBands=function(root,stage,api){
  const {board,setup,emit}=window.quanta
  const {levels,read,win,solve}=window.fringes
  const colors=['#ffda70','#be9cff','#ff93af']
  const names=['빛나는 첫 띠','움직이는 틈','좁은 봉우리','빛과 그림자','쌍둥이 신호','어둠의 띠']
  const goals=[
    '파장을 바꿔 A의 확률을 높이고 1,000개를 쏘세요.',
    '두 문 간격을 바꿔 밝은 띠를 A로 옮기세요.',
    '파장과 간격을 함께 바꿔 A에 더 많이 모으세요.',
    'A는 밝게, B는 어둡게 만드세요.',
    'A와 B에 밝은 띠를 동시에 맞추세요.',
    'A와 B는 밝히고 C는 어둡게 유지하세요.'
  ]
  const lessons=[
    '한 번에 한 점씩 쌓인 결과가 밝고 어두운 띠를 만들었어요.',
    '문을 더 벌리면 밝은 띠 사이의 간격이 좁아져요.',
    '같은 문 간격에서 파장이 길수록 띠가 더 벌어져요.',
    '두 경로의 진폭이 서로 상쇄되는 곳에 어두운 띠가 생겨요.',
    '확률이 높아도 한 번의 검출 위치는 미리 알 수 없어요.',
    '양자를 한 개씩 보내도 두 경로의 간섭이 드러나요.'
  ]
  const goal=1000,limit=5000,letters='ABC'
  const fmt=n=>n.toLocaleString('ko-KR')
  const factor=n=>(n/100).toFixed(2)+'배'
  const slider=window.bandScene.slider
  root.innerHTML='<section class="qb">'+
    '<div class="qb-scene">'+
      '<div class="qb-tools"><strong>검출판</strong><span><b>0</b> / 1,000개</span>'+
      '<button class="qb-back" disabled>이전 판</button><button class="qb-curve" aria-pressed="true">확률 곡선</button></div>'+
      '<div class="qb-track"><i></i></div>'+
      '<div class="qb-view"><canvas role="img" aria-label="두 문을 통과한 양자의 간섭무늬"></canvas><button class="qb-source" aria-label="양자원에서 1개 발사"></button></div>'+
    '</div>'+
    '<section class="qb-panel" aria-label="양자 발사 조절">'+
      '<header><img alt="" src="art/hero-orbit.webp"><div><small></small><strong></strong></div><button class="qb-hint">힌트</button></header>'+
      '<p class="qb-text" role="status"></p>'+
      '<div class="qb-data"><div class="qb-columns"><span>목표 구역</span><span>이론 확률</span><span>검출 비율</span></div><div class="qb-list"></div></div>'+
      '<div class="qb-dials">'+slider('wave','파장','← →')+slider('gap','두 문 간격','A D')+'</div>'+
      '<div class="qb-actions"><button class="qb-single">1개 발사 <kbd>Space</kbd></button><button class="qb-fifty">50개 발사</button>'+
      '<button class="qb-burst"></button><button class="qb-next" hidden></button></div>'+
    '</section></section>'
  const $=s=>root.querySelector(s),game=$('.qb'),canvas=$('canvas')
  const wave=$('[name=wave]'),gap=$('[name=gap]'),curve=$('.qb-curve'),source=$('.qb-source')
  const single=$('.qb-single'),fifty=$('.qb-fifty'),rapid=$('.qb-burst'),next=$('.qb-next'),back=$('.qb-back'),hint=$('.qb-hint')
  const info=$('.qb-text'),counter=$('.qb-tools span'),bar=$('.qb-track i')
  const controller=new AbortController()
  const on=(node,event,fn)=>node.addEventListener(event,fn,{signal:controller.signal})
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let round=0,level,active,previous,targets,probs,matched,hints,clear
  let total=0,misses=0,usedHint=false,theory=true,closed=false,burst=null
  const view=window.bandScene(canvas,source,colors)
  let stepTime=0,clock=0,raf,dirty=true,flash=-1e3
  const paused=()=>closed||api.paused()
  const count=()=>active.points.length
  const passed=i=>probs[i]>=level.targets[i].min&&probs[i]<=level.targets[i].max
  function start(){
    level=levels[round];hints=0;clear=false;previous=null
    game.dataset.round=round+1
    $('header strong').textContent=names[round]
    $('.qb-list').innerHTML=level.targets.map(({min,max},i)=>
      '<div class="qb-target" style="--color:'+colors[i]+'"><span><b>'+letters[i]+'</b>'+
      (min?min+'% 이상':max+'% 이하')+'</span><strong></strong><span><em></em><small></small></span></div>'
    ).join('')
    targets=Array.from($('.qb-list').children)
    wave.value=level.wave;gap.value=level.gap
    fresh()
  }
  function fresh(){
    active=board({...setup(),wave:+wave.value/100,gap:+gap.value/100})
    active.hits=level.targets.map(()=>0)
    refresh()
  }
  function refresh(){
    flash=-1e3;dirty=true
    probs=read(level,+wave.value,+gap.value)
    matched=win(level,+wave.value,+gap.value)
    game.classList.toggle('qb-aligned',matched)
    targets.forEach((row,i)=>{
      row.dataset.prob=probs[i]
      row.classList.toggle('qb-met',passed(i))
      row.querySelector('strong').textContent=probs[i].toFixed(1)+'%'
    })
    updateCounts();controls();message()
  }
  function updateCounts(){
    const n=count()
    game.dataset.count=n
    counter.innerHTML='<b>'+fmt(n)+'</b>'+(n<=goal?' / 1,000개':'개 검출')
    bar.style.width=Math.min(100,n/goal*100)+'%'
    targets.forEach((row,i)=>{
      const hits=active.hits[i]
      row.dataset.hits=hits
      row.querySelector('em').textContent=n?(100*hits/n).toFixed(1)+'%':'—'
      row.querySelector('small').textContent=n?' '+fmt(hits)+'개':''
    })
  }
  function controls(){
    game.dataset.busy=String(!!burst)
    game.dataset.cleared=String(clear)
    $('header small').textContent=(round+1)+' / '+levels.length+(clear?'　성공!':'')
    const full=count()>=limit
    for(const el of [wave,gap]){
      const lock=level.lock===el.name
      el.disabled=!!burst||clear||lock
      el.previousElementSibling.disabled=el.disabled||el.value===el.min
      el.nextElementSibling.disabled=el.disabled||el.value===el.max
      el.parentNode.classList.toggle('qb-locked',lock)
      el.parentNode.querySelector('kbd').textContent=lock?'고정':el===wave?'← →':'A D'
      el.parentNode.querySelector('output').textContent=factor(+el.value)
      el.style.setProperty('--pct',100*(el.value-el.min)/(el.max-el.min)+'%')
    }
    hint.disabled=!!burst||clear||matched||hints===2
    hint.textContent=hints===0?'힌트':hints===1?'추가 힌트':'힌트 켬'
    single.disabled=fifty.disabled=source.disabled=!!burst||full
    back.disabled=!previous||!!burst||clear
    next.hidden=!clear;next.disabled=!!burst
    next.textContent=round===levels.length-1?'미션 완료':'다음 단계 →'
    rapid.disabled=burst?!burst.rapid:full
    rapid.textContent=burst?(burst.rapid?'연사 중지':'검출 중'):full?'검출판 가득 참':count()>=goal?'1,000개 더 쏘기':'1,000개까지 연사'
    game.classList.toggle('qb-shooting',!!burst)
    canvas.setAttribute('aria-label','검출판에 '+fmt(count())+'개 검출. '+active.hits.map((n,i)=>letters[i]+' 구역 '+n+'개').join(', '))
  }
  function message(){
    let msg=goals[round]
    if(clear){
      const differs=level.targets.some(({min,max},i)=>{
        const actual=Math.round(1000*active.hits[i]/count())/10
        return actual<min||actual>max
      })
      msg=differs?'이론 확률이 목표에 맞았어요. 실제 검출 비율은 매번 달라져요.':lessons[round]
    }
    else if(matched)msg='목표 확률 달성! '+fmt(goal-count())+'개를 더 쏴서 무늬를 완성하세요.'
    else if(hints){
      const near=solve(level,+wave.value,+gap.value),parts=[]
      for(const [el,label] of [[wave,'파장'],[gap,'간격']]){
        const v=near[el.name]
        if(v!==+el.value)parts.push(label+' '+(hints===2?factor(v):v>+el.value?'늘리기':'줄이기'))
      }
      msg='힌트　'+parts.join(' · ')
    }else if(count()>=goal){
      msg=level.targets.map((t,i)=>passed(i)?'':letters[i]+' 확률 '+(probs[i]<t.min?'높이기':'낮추기')).filter(Boolean).join(' · ')+'　설정을 바꿔 다시 쏘세요.'
    }else if(count()===1)msg='한 발에 점 하나! 50개를 더 쏴서 어디에 모이는지 살펴보세요.'
    else if(count()>1)msg='이론 확률을 목표에 맞춰 보세요. 값을 바꾸면 새 검출판이 열려요.'
    info.textContent=msg
  }
  function tune(){
    if(paused()||burst||clear)return
    if(active.config.wave===+wave.value/100&&active.config.gap===+gap.value/100)return
    if(count())previous=active
    fresh()
  }
  function adjust(el,step){
    if(paused()||el.disabled)return
    el.value=+el.value+step
    tune()
  }
  for(const el of [wave,gap]){
    on(el,'input',tune)
    on(el.previousElementSibling,'click',()=>adjust(el,-2))
    on(el.nextElementSibling,'click',()=>adjust(el,2))
  }
  on(back,'click',()=>{
    if(paused()||back.disabled)return
    ;[active,previous]=[previous,active]
    wave.value=Math.round(active.config.wave*100);gap.value=Math.round(active.config.gap*100)
    refresh();api.sound('click')
  })
  on(hint,'click',()=>{
    if(paused()||hint.disabled)return
    hints++;usedHint=true;controls();message();api.sound('click')
  })
  on(curve,'click',()=>{
    if(paused())return
    theory=!theory;dirty=true;curve.setAttribute('aria-pressed',String(theory))
  })
  function fire(amount){
    if(paused()||count()>=limit)return
    if(burst){
      if(amount===goal&&burst.rapid)stop()
      return
    }
    const n=Math.min(limit,amount===goal&&count()<goal?goal:count()+amount)
    burst={start:count(),n,age:0,rapid:amount===goal,first:n-count()===1,
      duration:650+Math.sqrt(n-count()-1)*82}
    info.textContent=n-count()===1?'양자 하나가 어디에 도착할까요?':'점이 쌓이는 곳과 빈 곳을 비교하세요.'
    controls();api.sound('shot')
  }
  function stop(){
    burst=null
    if(count()>=goal&&!clear){
      if(matched){
        clear=true;api.sound('hit')
      }else if(!active.missed){
        active.missed=true;misses++;api.sound('miss')
      }
    }
    controls();message();dirty=true
  }
  function detect(dt){
    burst.age+=dt
    const {age,duration,n,start}=burst
    // The first dots emerge slowly. A longer train accelerates so the
    // individual detections and the resulting bands are both visible.
    const progress=Math.min(1,Math.max(0,(age-610)/(duration-610)))
    const add=start+Math.floor((n-start)*progress**1.65)-count()
    if(add>0){
      const old=count()
      emit(active,add);total+=add
      for(let j=old;j<count();j++){
        const bin=Math.floor(active.points[j][0]*active.model.weights.length)
        level.targets.forEach(({lo,hi},i)=>{if(bin>=lo&&bin<hi)active.hits[i]++})
      }
      updateCounts();flash=clock;dirty=true
    }
    if(age>=duration)stop()
  }
  function advance(){
    if(paused()||burst||!clear)return
    if(round+1<levels.length){
      round++;start();api.sound('click')
    }else{
      closed=true
      api.done(1+Number(!usedHint)+Number(misses<=2),'6단계 성공 · 총 '+fmt(total)+'개 검출 · 목표 미달 '+misses+'회')
    }
  }
  on(single,'click',()=>fire(1));on(source,'click',()=>fire(1))
  on(fifty,'click',()=>fire(50));on(rapid,'click',()=>fire(goal))
  on(next,'click',advance)
  on(window,'keydown',e=>{
    if(paused()||e.altKey||e.metaKey||e.ctrlKey)return
    const shot={Space:1,KeyF:50,KeyR:goal}[e.code]
    if(shot){
      e.preventDefault();if(!e.repeat)fire(shot)
      return
    }
    const delta={ArrowLeft:[wave,-1],ArrowRight:[wave,1],KeyA:[gap,-1],KeyD:[gap,1]}[e.code]
    if(!delta)return
    e.preventDefault()
    const [el,sign]=delta
    adjust(el,sign*(e.shiftKey?10:2))
  })

  function frame(t){
    if(closed)return
    raf=requestAnimationFrame(frame)
    if(paused()||!view.visible()){stepTime=t;return}
    if(t-stepTime<30)return
    const dt=Math.min(t-stepTime,110);stepTime=t;clock+=dt
    if(burst)detect(dt)
    view.draw({active,level,theory,passed,clock,flash,burst},dirty||clock-flash<500,reduced)
    dirty=clock-flash<500
  }
  api.help('파장(← →)과 두 문 간격(A D)을 바꾸면 분홍색 확률 곡선이 움직여요. Shift와 함께 누르면 다섯 칸씩 바뀝니다. 각 구역의 이론 확률을 모두 목표에 맞춘 뒤 같은 설정으로 1,000개를 검출하세요.\n\n양자원이나 Space로 1개, F로 50개, R로 연사하거나 중지해요. 한 판에 5,000개까지 쏠 수 있어요. 조절하면 새 판이 열리고 이전 판으로 돌아갈 수 있어요.\n\n한 발은 점 하나를 남겨요. 이론 확률은 검출된 양자가 해당 구역에 모일 확률이며 실제 비율은 매번 달라져요. 판정에는 소수 첫째 자리로 반올림한 이론값을 써요. 힌트 없이 목표 미달 2회 이내로 완주하면 별 3개예요.')
  start()
  raf=requestAnimationFrame(frame)
  return ()=>{closed=true;controller.abort();view.dispose();cancelAnimationFrame(raf)}
}
