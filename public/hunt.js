'use strict'
window.startHunt=function(root,stage,api){
  const {levels,config,solve}=window.observation
  const {board,distribution,emit,quantumBrush}=window.quanta
  const titles=['사라진 줄무늬','추적 신호','갈라진 감시망','뒤틀린 위상','엇갈린 신호','마지막 방어선']
  const briefs=[
    '사냥꾼이 두 문을 감시해요. 관측 강도를 낮춰 띠를 되살리세요.',
    '사냥꾼을 추적하려면 일부 기록을 남겨야 해요. 두 조건을 함께 맞추세요.',
    '왼쪽과 오른쪽의 추적 조건이 달라요. 양쪽 기록을 따로 조절하세요.',
    '띠의 위치까지 바뀌었어요. 위상을 돌려 청록색 봉우리를 금빛 선에 맞추세요.',
    '감시가 왼쪽에 집중됐어요. 추적 신호를 유지하며 위상 오차를 줄이세요.',
    '마지막 방어막이에요. 양쪽 기록과 간섭, 위상을 모두 맞추세요.'
  ]
  const findings=[
    '어느 문을 지났는지 덜 기록하니 새 점들에서 다시 띠가 나타났어요.',
    '경로 정보가 일부 남아도 간섭무늬가 희미하게 나타날 수 있어요.',
    '한쪽만 완전히 기록해도 어느 문인지 구별할 수 있어 간섭이 사라져요.',
    '위상을 바꾸면 밝은 띠와 어두운 띠가 이동해요.',
    '두 경로가 구별될수록 간섭은 약해져요. 앞서 찍힌 점은 그대로예요.',
    '사냥꾼 격퇴! 새 검출판에 간섭무늬를 되살렸어요.'
  ]
  const dial=(name,title,keys)=>'<div class="qh-dial"><div><span>'+title+'</span><kbd>'+keys+'</kbd><small></small><output></output></div>'+
    '<button aria-label="'+title+' 줄이기">−</button><input type="range" aria-label="'+title+'" name="'+name+'" '+
    (name==='phase'?'min="-180" max="180" step="5"':'min="0" max="100" step="1"')+
    '><button aria-label="'+title+' 늘리기">+</button></div>'
  root.innerHTML='<section class="qh"><div class="qh-scene">'+
    '<div class="qh-tools"><span><i></i>원래 무늬</span><span><i></i>내 설정</span>'+
    '<button class="qh-compare" aria-pressed="false" disabled>직전 실험</button><button class="qh-curve" aria-pressed="true">이론선</button></div>'+
    '<div class="qh-view"><canvas role="img" aria-label="침입 직후와 복구 중인 검출판"></canvas></div></div>'+
    '<section class="qh-panel" aria-label="간섭무늬 복구 작전">'+
    '<header><div><small></small><strong></strong></div><button class="qh-hint">힌트</button></header>'+
    '<div class="qh-shield"><span>사냥꾼 방어막</span><div>'+levels.map(()=>'<i></i>').join('')+'</div><b></b></div>'+
    '<p class="qh-info" role="status"></p>'+
    '<div class="qh-meter"><div>간섭 계수 <span></span><strong></strong></div><div class="qh-track"><i></i><b></b></div></div>'+
    '<div class="qh-inputs">'+dial('left','왼쪽 관측','← →')+dial('right','오른쪽 관측','A D')+dial('phase','위상','Q E')+'</div>'+
    '<div class="qh-actions"><button class="qh-test">시험 발사<small>500개</small></button><button class="qh-fire">복구 발사<small>2,000개</small></button><button class="qh-next" hidden></button></div>'+
    '</section></section>'
  const $=s=>root.querySelector(s),game=$('.qh'),canvas=$('canvas'),c=canvas.getContext('2d')
  const raid=stage===10?window.createRaidView(game,api):null
  const {check}=raid?window.raid:window.observation
  const {box,ellipse,line,text,shine,grad,rig}=quantumBrush(c)
  const bot=new Image()
  bot.src='art/dimension-hunter.webp'
  const info=$('.qh-info'),meter=$('.qh-meter'),hint=$('.qh-hint'),curve=$('.qh-curve'),compare=$('.qh-compare')
  const test=$('.qh-test'),fire=$('.qh-fire'),next=$('.qh-next')
  const sliders=Array.from(root.querySelectorAll('input'))
  const [left,right,phase]=sliders
  const rowOf=el=>el.closest('.qh-dial')
  const minus=el=>rowOf(el).querySelector('button')
  const plus=el=>rowOf(el).lastElementChild
  const controller=new AbortController()
  const on=(node,event,fn)=>node.addEventListener(event,fn,{signal:controller.signal})
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const blue='#76faff',pink='#ff80b9',gold='#ffda7b',mint='#7fffd3',tau=2*Math.PI
  const fmt=n=>n.toLocaleString('ko-KR')
  const degrees=n=>(n>0?'+':'')+n+'°'
  let round=(api.relay?.difficulty||1)-1,level,settings,judgement,invaded,current,prior,ideal,peak
  let hints=0,assisted=false,failures=0,trials=0,clear=false,finished=false,shot=null
  let theory=true,showPrior=false,dirty=true,clock=0,tick=0,impact=-2000,raf,w,h,deck
  const paused=()=>finished||api.paused()
  const state=()=>({left:+left.value,right:+right.value,phase:+phase.value})
  const count=()=>current.points.length
  function start(){
    level=raid?raid.load(round+1):levels[round];clear=false;hints=0;impact=-2000
    prior=null;showPrior=false
    game.dataset.round=round+1
    if(!raid)$('header strong').textContent=titles[round]
    for(const slider of sliders)slider.value=level.start[slider.name]
    const label=level.linked?'두 문 관측 강도':'왼쪽 관측'
    rowOf(left).querySelector('span').textContent=label
    left.setAttribute('aria-label',label)
    minus(left).setAttribute('aria-label',label+' 줄이기')
    plus(left).setAttribute('aria-label',label+' 늘리기')
    rowOf(right).hidden=level.linked
    rowOf(phase).hidden=!level.phaseOn
    invaded=board(config(level,level.start))
    invaded.state=level.start
    emit(invaded,2000)
    const reference=config(level,{left:0,right:0,phase:level.target})
    if(raid)reference.visibility=level.goal/100
    ideal=distribution(reference).weights
    peak=Math.max(...distribution(config(level,{left:0,right:0,phase:0})).weights)
    tune(true)
  }
  function tune(initial=false){
    if(!initial&&(paused()||shot||clear))return
    if(level.linked)right.value=left.value
    const s=state()
    if(!initial){
      if(sliders.every(el=>s[el.name]===settings[el.name]))return
      if(raid&&!raid.begin())return
      if(count())prior=current
    }
    settings=s;judgement=check(level,s)
    current=board(config(level,s))
    current.state=s
    dirty=true;controls();message()
  }
  function campaignControls({power,win}){
    $('header small').textContent='작전 '+(round+1)+' / '+levels.length+(clear?'　복구 성공!':'')
    const destroyed=round+Number(clear)
    Array.from($('.qh-shield div').children).forEach((item,i)=>item.classList.toggle('gone',i<destroyed))
    $('.qh-shield b').textContent=(levels.length-destroyed)+' / '+levels.length
    meter.querySelector('strong').textContent=power+'%'
    meter.querySelector('span').textContent=level.need+'% 이상'
    meter.classList.toggle('met',power>=level.need)
    meter.querySelector('i').style.width=power+'%'
    meter.querySelector('b').style.left=level.need+'%'
    test.disabled=fire.disabled=!!shot
    test.hidden=fire.hidden=clear
    next.hidden=!clear
    next.textContent=round===levels.length-1?'작전 완료':'다음 방어막 →'
    hint.disabled=!!shot||clear||win||hints===2
    hint.textContent=hints===0?'힌트':hints===1?'추가 힌트':'힌트 켬'
  }
  function controls(){
    const {power,error,win}=judgement
    game.dataset.busy=String(!!shot)
    game.dataset.count=count()
    game.dataset.cleared=String(clear)
    game.dataset.power=power
    game.classList.toggle('qh-ready',win)
    if(raid)raid.controls(judgement,!!shot,clear)
    else campaignControls(judgement)
    for(const el of sliders){
      const row=rowOf(el),isPhase=el===phase
      const min=el===left?level.minLeft:level.minRight
      const ok=isPhase?error<=level.tolerance:+el.value>=min
      el.disabled=row.hidden||!!shot||clear
      minus(el).disabled=el.disabled||el.value===el.min
      plus(el).disabled=el.disabled||el.value===el.max
      el.style.setProperty('--fill',(el.value-el.min)/(el.max-el.min)*100+'%')
      row.classList.toggle('met',ok&&(isPhase||min>0))
      row.querySelector('output').textContent=isPhase?degrees(+el.value):el.value+'%'
      row.querySelector('small').textContent=isPhase&&level.phaseOn?'오차 '+error+'° / '+level.tolerance+'° 이내':min?'추적 '+min+'% 이상':''
    }
    compare.disabled=!prior||!!shot
    compare.setAttribute('aria-pressed',String(showPrior))
    compare.textContent=showPrior?'침입 직후':'직전 실험'
    const reference=showPrior?'직전 실험':'침입 직후 기록'
    canvas.setAttribute('aria-label',reference+'과 내 검출판 비교. 간섭 계수 '+power+'%, '+(shot?'검출 중':fmt(count())+'개 검출'))
  }
  function message(){
    if(raid)return raid.message(judgement,count(),clear)
    if(clear){info.textContent=findings[round];return}
    if(judgement.win){info.textContent='복구 조건 달성! 복구 발사로 사냥꾼의 방어막을 깨세요.';return}
    if(hints){
      const best=solve(level,settings),parts=[]
      for(const [key,name] of [['left',level.linked?'두 문':'왼쪽'],['right','오른쪽'],['phase','위상']]){
        if(key==='right'&&level.linked||best[key]===settings[key])continue
        const unit=key==='phase'?degrees(best[key]):best[key]+'%'
        parts.push(name+' '+(hints===2?unit:best[key]>settings[key]?'↑':'↓'))
      }
      info.textContent='힌트　'+parts.join(' · ');return
    }
    if(count()===2000){
      if(settings.left<level.minLeft||settings.right<level.minRight)info.textContent='사냥꾼의 흔적을 놓쳤어요. 각 문의 최소 추적 기록을 확보하세요.'
      else if(judgement.power<level.need)info.textContent='경로 기록이 너무 많아요. 관측 강도를 내려 간섭을 되살리세요.'
      else info.textContent='띠의 위치가 달라요. 위상을 움직여 오차를 줄이세요.'
    }else if(count())info.textContent='500개의 점을 모았어요. 강도를 바꾸면 새 검출판이 열려요.'
    else if(level.phaseOn&&judgement.power===0)info.textContent='한쪽만 100%여도 띠가 사라져요. 100%인 문의 관측 강도부터 낮추세요.'
    else if(level.phaseOn&&!theory)info.textContent='위상 오차를 줄이세요. 이론선을 켜면 원래 띠의 위치를 볼 수 있어요.'
    else info.textContent=briefs[round]
  }
  function adjust(el,step){
    if(paused()||el.disabled)return
    el.value=+el.value+step*Number(el.step)
    tune()
  }
  for(const el of sliders){
    on(el,'input',()=>tune())
    on(minus(el),'click',()=>adjust(el,-1))
    on(plus(el),'click',()=>adjust(el,1))
  }
  on(hint,'click',()=>{
    if(paused()||hint.disabled)return
    if(raid){
      if(!raid.begin())return
      raid.guide(settings)
    }
    assisted=true;hints++;controls();message();api.sound('click')
  })
  on(curve,'click',()=>{
    if(paused())return
    theory=!theory;dirty=true;curve.setAttribute('aria-pressed',String(theory))
    if(!shot)message()
  })
  on(compare,'click',()=>{
    if(paused()||compare.disabled)return
    showPrior=!showPrior;dirty=true;controls()
  })
  function shoot(trial){
    if(paused()||shot||clear||(raid&&!raid.begin()))return
    if(count()){
      prior=current
      current=board(config(level,settings))
      current.state=settings
    }
    shot={trial,age:0,n:trial?500:2000,duration:raid?(trial?720:1100):(trial?1100:2250)}
    info.textContent=trial?'시험 중 · 점이 많이 모이는 곳을 살펴보세요.':'복구 중 · 새 검출판에 간섭무늬를 모으고 있어요.'
    dirty=true;controls();api.sound('shot')
  }
  function advance(){
    if(raid||!clear||paused())return
    if(round+1<levels.length){round++;start();api.sound('click');return}
    finished=true
    api.done(1+Number(!assisted)+Number(failures<=2),'방어막 6개 파괴 · 시험 '+trials+'회 · 복구 실패 '+failures+'회')
  }
  on(test,'click',()=>shoot(true));on(fire,'click',()=>shoot(false));on(next,'click',advance)
  on(window,'keydown',e=>{
    if(paused()||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.code==='Space'||e.code==='KeyF'){
      e.preventDefault()
      if(!e.repeat){if(clear&&e.code==='Space')advance();else shoot(e.code==='KeyF')}
      return
    }
    const move={ArrowLeft:[left,-1],ArrowRight:[left,1],KeyA:[right,-1],KeyD:[right,1],KeyQ:[phase,-1],KeyE:[phase,1]}[e.code]
    if(move){e.preventDefault();adjust(move[0],move[1]*(e.shiftKey?5:1))}
  })
  function detect(dt){
    shot.age+=dt
    const {age,duration,n,trial}=shot
    const f=Math.max(0,Math.min(1,(age-340)/(duration-340)))
    emit(current,Math.floor(n*f**1.3)-count())
    game.dataset.count=count();dirty=true
    if(age<duration)return
    shot=null
    if(trial){trials++;api.sound('click')}
    else if(judgement.win){clear=true;impact=clock;api.sound('hit')}
    else{failures++;api.sound('miss')}
    if(raid&&!trial)raid.land(judgement,clock)
    controls();message()
  }
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight
    const d=Math.min(devicePixelRatio||1,2)
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
    c.setTransform(d,0,0,d,0,0)
    deck=Math.round(h*(w<500?.61:.605))
    dirty=true
  }
  function detector(b,y,bh,reference){
    const margin=Math.max(12,w*.047),width=w-margin*2
    const font=Math.min(w<500?12:16,Math.max(10,bh*.135))
    const header=font*1.85,top=y+header,height=bh-header-6
    if(height<1||width<10)return
    const bottom=top+height,col=reference?pink:blue
    box(margin-6,y,width+12,bh,10,grad(y,bh,reference?'#482249fa':'#123c5ffa','#09122efa'),reference?'#af5d94':'#4dadd2')
    const label=reference?(showPrior?'직전 실험':'침입 직후'):(clear?'복구 성공':shot?'검출 중':count()?'내 검출판':'복구 예측')
    const ty=y+header*.51
    text(label,margin+4,ty,font,col,'left')
    const s=b.state
    const context=(w>570?'왼쪽 ':'')+s.left+'%  /  '+(w>570?'오른쪽 ':'')+s.right+'%'+(level.phaseOn?'  ·  '+degrees(s.phase):'')
    if(width>260)text(context,w/2,ty,font*.89,'#d5dff7')
    text(!reference&&!count()&&!shot?'미리보기':fmt(b.points.length)+'개',margin+width-4,ty,font,col,'right')
    box(margin,top,width,height,5,'#050922','#6275aa70')
    c.save()
    c.beginPath();c.rect(margin,top,width,height);c.clip()
    const density=b.model.weights
    if(!b.points.length&&!shot){
      // An expected intensity ribbon is distinct from irreversible detection dots.
      for(let i=0;i<density.length;i+=2){
        const v=density[i]/peak
        c.globalAlpha=Math.min(1,v*.68)
        c.fillStyle=blue;c.fillRect(margin+width*i/density.length,top,2*width/density.length+.5,height)
      }
      c.globalAlpha=1
      c.fillStyle=grad(top,height,'#02092cb3','#0b215700','#02092cb3')
      c.fillRect(margin,top,width,height)
    }
    for(let i=1;i<16;i++)line(margin+i*width/16,top,margin+i*width/16,bottom,'#b6caff1a')
    for(let i=1;i<4;i++)line(margin,top+height*i/4,margin+width,top+height*i/4,'#b6caff1a')
    const size=Math.max(1.1,Math.min(2.5,Math.sqrt(width*height)*.0064))
    c.fillStyle=col+'e5'
    for(const [x,z] of b.points)c.fillRect(margin+x*width-size*.5,top+z*height-size*.5,size,size)
    if(!reference&&shot&&count()){
      const [x,z]=b.points.at(-1)
      shine(margin+x*width,top+z*height,16,'#cefffffc')
    }
    if(theory){
      function graph(weights,color,dashed){
        c.beginPath()
        for(let i=0;i<weights.length;i++){
          const x=margin+(i+.5)/weights.length*width
          c.lineTo(x,bottom-height*(.045+.87*weights[i]/peak))
        }
        c.setLineDash(dashed?[6,4]:[])
        c.lineWidth=w<500?1.5:2.2;c.strokeStyle=color
        c.shadowColor='#000a31';c.shadowBlur=4;c.stroke()
      }
      graph(density,col,false)
      if(!reference)graph(ideal,gold,true)
    }
    c.restore()
  }
  function plots(){
    c.clearRect(0,0,w,deck)
    const pad=Math.max(4,Math.min(12,h*.017)),bh=(deck-pad*3)/2
    detector(showPrior?prior:invaded,pad,bh,true)
    detector(current,pad*2+bh,bh,false)
    dirty=false
  }
  function field(){
    const depth=h-deck
    c.clearRect(0,deck,w,depth)
    const age=(clock-impact)/1000
    const time=reduced?0:clock
    const boss=raid&&level.n%3===0
    const scale=boss?Math.min(w*.29,depth*.74,260):Math.min(w*.224,depth*.65,208)
    const x=w*.84,y=deck+depth*(boss?.605:.62)+Math.sin(time*.0028)*scale*.025
    const cx=w/2,cy=deck+depth*.67
    const gap=level.gap*w*.119,gy=deck+depth*.23
    c.save();c.beginPath();c.rect(0,deck,w,depth);c.clip()
    if(!clear){
      // Each sensor has a different coupling to the hunter's recorder.
      for(const sign of [-1,1]){
        const a=(sign<0?settings.left:settings.right)/100
        if(!a)continue
        c.save();c.globalAlpha=.23+.65*a
        c.setLineDash([6,5]);c.lineDashOffset=-time*.036
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(cx+gap*sign,deck+depth*(sign<0?.46:.68),cx+gap*sign,gy)
        c.lineWidth=1.5+a*1.4;c.strokeStyle=pink;c.shadowBlur=7;c.shadowColor='#ff0857';c.stroke();c.restore()
      }
    }
    rig(w,deck,depth,current.config,reduced?null:shot,time,settings,true)
    const beamTime=raid?380:700
    if(shot&&!shot.trial&&shot.age>shot.duration-beamTime&&!reduced){
      const t=Math.min(1,1+(shot.age-shot.duration)/beamTime),col=judgement.win?mint:gold
      c.save();c.shadowBlur=10;c.shadowColor=col
      line(cx,cy,cx+(x-cx)*t,cy+(y-cy)*t,col,3)
      shine(cx+(x-cx)*t,cy+(y-cy)*t,20,'#cafffff5');c.restore()
    }
    const final=!!raid||round===levels.length-1
    const damage=clear?Math.min(1,reduced?1:age*1.7):0
    c.save()
    c.translate(x,y)
    if(!reduced)c.rotate(clear?damage*.28+Math.sin(age*30)*Math.max(0,1-age)*.3:Math.sin(time*.0019)*.035)
    c.globalAlpha=1-damage*(final?1:.55)
    shine(0,0,scale*.72,clear?'#54fffab4':'#ff0c886d')
    const hunter=boss&&raid.boss.naturalWidth?raid.boss:bot
    if(hunter.naturalWidth)c.drawImage(hunter,-scale*.5,-scale*.51,scale,scale)
    c.restore()
    if(clear&&!reduced&&age<1){
      c.save();c.globalAlpha=1-age
      shine(x,y,scale*.75,'#ffffffff')
      for(let j=0;j<32;j++){
        const a=j*2.4,r=scale*age*(.6+(j%5)*.15)
        ellipse(x+Math.cos(a)*r,y+Math.sin(a)*r+age*age*50,3,3,j%2?mint:gold)
      }
      c.restore()
    }
    if(clear&&final&&damage===1)text('격퇴 성공!',x,y,Math.min(22,w*.04),mint)
    c.restore()
  }
  if(raid)on(document,'visibilitychange',()=>{
    if(document.hidden)raid.tick(performance.now(),false,clock)
  })
  function frame(t){
    if(finished)return
    raf=requestAnimationFrame(frame)
    if(paused()||w<40||h<40){
      raid?.tick(t,false,clock)
      tick=t;return
    }
    if(t-tick<30)return
    const dt=Math.min(t-tick,105);tick=t;clock+=dt
    raid?.tick(t,true,clock)
    if(shot)detect(dt)
    // A recovery launched before zero still lands and may earn more time.
    if(raid&&!shot&&(!clear||clock-impact>=770)){
      if(raid.expired()){
        finished=true
        raid.finish(trials)
        return
      }
      if(clear){round++;start()}
    }
    if(dirty)plots()
    field()
  }
  if(!raid)api.help('사냥꾼이 어느 문을 지나는지 기록해 띠를 지웠어요. 관측 강도는 그 문을 지날 때 경로가 기록될 확률이에요. 간섭 계수는 두 경로의 간섭항이 남은 비율이에요. 어느 한쪽이라도 100% 기록되면 경로가 구별돼 간섭이 사라져요. 사람이 화면을 보는 것과는 무관해요.\n\n간섭 계수를 목표 이상으로 높이고 추적에 필요한 최소 기록은 남기세요. 위상이 열리면 금빛 점선과 청록색 곡선의 봉우리 위치를 맞추세요. 목표는 새로운 검출판에서 띠를 회복하는 거예요.\n\n← →로 두 문 또는 왼쪽, A D로 오른쪽, Q E로 위상을 바꿔요. Shift는 다섯 칸, F는 500개 시험, Space는 2,000개 복구 발사예요. 매번 새 판을 씁니다. 시험은 무료예요. 힌트 없이 복구 실패 2회 이내로 완주하면 별 3개예요.')
  start();resize()
  const watcher=new ResizeObserver(resize)
  watcher.observe(canvas)
  raf=requestAnimationFrame(frame)
  return ()=>{finished=true;controller.abort();cancelAnimationFrame(raf);watcher.disconnect()}
}
