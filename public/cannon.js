'use strict'
window.startCannon=function(root,stage,api){
  const {course,target,trajectory,result}=window.ballistics
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), rad=Math.PI/180
  const fmt=v=>Math.abs(v).toFixed(1)
  const controls=[
    ['yaw','좌우 방향','← →',-20,20,.25,-10.5],
    ['angle','포신 각도','↑ ↓',10,62,1,16],
    ['power','발사 세기','A D',25,100,1,53]
  ]
  const slider=([key,label,keys,min,max,step,value])=>'<label class="cn-dial '+key+'"><span>'+label+' <kbd>'+keys+'</kbd><output></output></span>'+
    '<input type="range" aria-label="'+label+'" name="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"></label>'
  root.innerHTML='<section class="cn-game"><div class="cn-field"><canvas aria-label="화면을 누르거나 드래그해 좌우 방향을 정하세요"></canvas>'+
    '<div class="cn-info"><div class="cn-level"></div><div class="cn-data"></div><div class="cn-count"></div></div>'+
    '<div class="cn-notice" role="status"></div>'+
    '<button class="cn-assist" aria-pressed="false">궤적 도움</button></div>'+
    '<div class="cn-controls"><div class="cn-scope"></div>'+controls.map(slider).join('')+
    '<button class="cn-fire">발사 <kbd>Space</kbd></button></div></section>'
  const $=s=>root.querySelector(s), game=$('.cn-game'), field=$('.cn-field')
  const canvas=$('canvas'), c=canvas.getContext('2d'), fire=$('.cn-fire'), help=$('.cn-assist')
  const challenge=stage===7?window.createChallenge(game,api):null
  const scope=window.createScope?.($('.cn-scope'))
  const input=Object.fromEntries(controls.map(([key])=>[key,$('input[name='+key+']')]))
  const sprite=name=>{const im=new Image();im.src='art/'+name+'.webp';return im}
  const castle=sprite('courtyard'),tallCastle=sprite('courtyard-tall'),brass=sprite('gun-brass')
  const bullseye=sprite('gun-target'),ruby=sprite('ruby')
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
  const stop=new AbortController(), on=(obj,evt,fn)=>obj.addEventListener(evt,fn,{signal:stop.signal})
  const hint=[
    '포신 각도와 세기를 바꿔 십자선을 과녁에 맞히세요',
    '오른쪽 과녁을 누르고 더 멀리 쏘세요',
    '각도를 높여 중간 방패를 넘기세요',
    '오른쪽으로 보정하고, 낮은 각도로 강하게 쏘세요',
    '방패를 넘겨 과녁이 도착할 자리를 노리세요',
    '바람과 과녁의 이동을 함께 고려하세요'
  ]
  if(challenge){input.yaw.value=0;input.angle.value=30;input.power.value=50}
  api.help('과녁을 누르거나 ← → 키로 좌우 방향을 정하세요. ↑ ↓ 키로 포신 각도를, A와 D로 세기를 바꿔요. 스페이스바나 발사 버튼으로 한 발씩 쏘세요.\n\n공은 중력 때문에 아래로 휘어요. 각도를 높이면 방패를 넘기 좋고 세기를 높이면 더 멀리 날아가요. 바람은 비행 시간이 길수록 큰 영향을 줘요.\n\n'+
    (challenge?'과녁이나 1·2·3 키로 현재 위치를 겨냥해요. 첫 발에 45초가 시작돼요. 시계는 +5초(최대 30초), 별은 +200점, 보라색은 다음 명중 점수가 두 배예요. 남은 시간이 0이 돼도 이미 쏜 공은 끝까지 날아가요.\n\n명중 100점, 정중앙 +50점, 콤보 한 단계마다 +10점(최대 100점). 세 과녁을 다 맞히면 따로 100점을 더 받아요. 빗나가면 50점을 잃고 콤보가 끊겨요. 두 배 효과는 다음 명중까지 남아요.':'한 단계에 한 번씩 총 6번 맞히세요. 후반에는 궤적 일부만 보여요. 궤적 도움으로 끝까지 볼 수 있어요. 완주하면 별 하나, 도움 없이 하나, 실패 5회 이하이면 하나를 더 받아요.'))
  let level,clock=0,elapsed=0,shots=0,misses=0,roundMisses=0,goals=0,bulls=0
  let shot=null,previous=null,guide=false,used=false
  let transition=0,feedback=0,ended=false,settings,preview,particles=[],impactAt=-10,fireAt=-10
  let w,h,u,cx,cy,gy,size,scale,portrait,frame,last=performance.now(),drag
  const active=()=>!ended&&!api.paused()&&!document.hidden
  const ready=()=>active()&&!shot&&!transition&&(!challenge||challenge.remaining()>0)
  function resize(){
    w=field.clientWidth;h=field.clientHeight;const d=Math.min(2,devicePixelRatio||1)
    canvas.width=w*d;canvas.height=h*d;c.setTransform(d,0,0,d,0,0)
    portrait=w<h*.89
    u=portrait?Math.max(2*w,Math.min(h*1.13,w*2.25)):Math.max(w,h*1.97)
    cx=w/2;cy=h*.813;gy=h*(portrait?.494:.522)
    size=Math.min(u*.198,h*.305)
    if(challenge&&w<=620&&innerHeight>490)cy=Math.min(cy,h-55-size*.38)
    scale=challenge?Math.min(w/14.8,h*.058):Math.min(.01967*u,h*.053)
  }
  const watcher=new ResizeObserver(resize);watcher.observe(field);resize()
  function stats(){
    if(challenge)return
    const count=goals+' / 6 명중　·　'+shots+'발'
    if($('.cn-count').textContent!==count)$('.cn-count').textContent=count
  }
  function say(text,tone=''){
    const msg=$('.cn-notice')
    msg.textContent=text;msg.dataset.tone=tone
  }
  function load(){
    level=challenge?challenge.load():course(goals+1)
    clock=0;roundMisses=0;previous=null;transition=0;feedback=0;guide=false
    Object.assign(game.dataset,level,{round:level.n,clock:0})
    help.hidden=!!challenge||level.n<3
    help.setAttribute('aria-pressed','false')
    if(challenge){update();return}
    $('.cn-level').innerHTML='<b>'+level.n+' / 6</b> '+level.title
    $('.cn-data').innerHTML='<span>거리 <b>'+level.range+' m</b></span><span>높이 <b>'+level.height+' m</b></span><span>바람 <b>'+
      (level.wind?(level.wind<0?'← ':'→ ')+fmt(level.wind)+' m/s²':'없음')+'</b></span>'
    update();stats()
  }
  function update(){
    settings={}
    for(const [key] of controls){
      const el=input[key],value=settings[key]=+el.value
      el.style.setProperty('--fill',100*(value-el.min)/(el.max-el.min)+'%')
      el.previousElementSibling.querySelector('output').textContent=(key==='yaw'?(value<0?'좌 ':value>0?'우 ':''):'')+Math.abs(value)+(key==='power'?'%':'°')
    }
    preview=trajectory(level,settings)
    if(!feedback&&!shot&&!transition){
      if(challenge)say(challenge.instruction(preview))
      else if(guide && preview.blocked)say('방패에 막혀요 · 각도를 높여 보세요','miss')
      else if(guide && level.amplitude)say('과녁이 십자선에 오기 조금 전에 쏘세요')
      else say(hint[level.n-1])
    }
  }
  function lock(v){
    for(const el of Object.values(input))el.disabled=v
    fire.disabled=help.disabled=v
    challenge?.lock(v)
  }
  function launch(){
    if(!ready()||(challenge&&!challenge.launch()))return
    fireAt=elapsed;shots++;feedback=0
    shot={...preview,age:0,start:clock}
    lock(true);stats();say('발사!');api.sound('shot')
  }
  function missText(s,res){
    if(s.blocked)return '방패에 맞았어요 · 각도를 올리고 세기를 다시 맞춰 보세요'
    if(s.end<1)return '과녁까지 '+fmt(level.range-s.impact.z)+' m 부족 · '+(settings.power>=94?'각도를 40° 쪽으로 바꿔 보세요':'세기를 높여 보세요')
    const shift=Math.abs(res.dx)>.35?(res.dx>0?'오른쪽 ':'왼쪽 ')+fmt(res.dx)+' m':''
    const vertical=Math.abs(res.dy)>.35?(res.dy>0?'높게 ':'낮게 ')+fmt(res.dy)+' m':''
    return [shift,vertical].filter(Boolean).join(' · ')+(Math.abs(res.dy)>level.radius?(res.dy>0?'　세기 ↓':'　세기 ↑'):'　방향 조절')
  }
  function land(){
    const prize=challenge?.resolve(shot,elapsed)
    const res=prize?prize.res:result(level,shot,shot.start)
    previous=shot;shot=null;impactAt=elapsed
    if(res.hit){
      goals++;if(res.bull)bulls++
      if(prize){
        level=prize.level
        transition=prize.finished ? .68 : .36
        say(prize.note,'ok')
      }else{
        transition=1.28
        say((res.bull?'정중앙 명중!':'명중!')+(goals<6?'　다음 단계로 이동합니다':'　모든 과녁 성공!'),'ok')
      }
      api.sound('hit')
    }else{
      misses++;roundMisses++
      feedback=challenge?2:3.8;lock(false)
      say((prize?.points?prize.points+'점 · ':'')+missText(previous,res),'miss');api.sound('miss')
      if(!challenge&&level.n>=3&&roundMisses>=2)help.classList.add('cn-highlight')
    }
    if(!reduced)particles=Array.from({length:res.hit?34:12},()=>({angle:Math.random()*Math.PI*2,dist:Math.random()*65+30}))
    stats()
  }
  function complete(){
    ended=true
    if(challenge)challenge.done()
    else api.done(1+Number(!used)+Number(misses<=5),'6단계 돌파 · '+shots+'발 중 6발 명중 · 정중앙 '+bulls+'회')
  }
  matchInputs()
  function matchInputs(){
    for(const el of Object.values(input))on(el,'input',()=>{feedback=0;update()})
    on(fire,'click',launch)
    on(help,'click',()=>{
      if(!ready())return
      guide=!guide;used=true;help.classList.remove('cn-highlight')
      help.setAttribute('aria-pressed',String(guide))
      say(guide?'전체 궤적 표시 · 움직이는 과녁은 미리 겨냥하세요':hint[level.n-1])
    })
    function pick(id){
      if(!ready()||!challenge.available(id))return
      level=challenge.select(id)
      setDirection(target(level,clock))
      api.sound('click')
    }
    if(challenge){
      for(const el of game.querySelectorAll('[data-pick]'))on(el,'click',()=>pick(+el.dataset.pick))
      on(document,'visibilitychange',()=>{
        last=performance.now()
        challenge.sync(last,false)
      })
    }
    function aim(e){
      if(!ready())return
      const rect=canvas.getBoundingClientRect()
      const x=(e.clientX-rect.left-cx)/scale
      if(challenge&&e.type==='pointerdown'){
        const hit=challenge.hitTest(x,2.25-(e.clientY-rect.top-gy)/scale,clock)
        if(hit)return pick(hit.id)
      }
      setDirection(x)
    }
    function setDirection(x){
      input.yaw.value=Math.round(Math.atan2(x,level.range)/rad*4)/4
      feedback=0;update()
    }
    on(canvas,'pointerdown',e=>{
      if(!ready()||e.button!==0)return
      drag=e.pointerId;canvas.setPointerCapture(drag);aim(e)
    })
    on(canvas,'pointermove',e=>{if(drag===e.pointerId)aim(e)})
    on(canvas,'lostpointercapture',()=>{drag=null})
    on(window,'keydown',e=>{
      if(!ready()||e.ctrlKey||e.altKey||e.metaKey)return
      if(challenge&&/^Digit[123]$/.test(e.code)){
        e.preventDefault();if(!e.repeat)pick(Number(e.code.slice(-1))-1);return
      }
      if(e.code==='Space'){
        e.preventDefault();if(!e.repeat)launch();return
      }
      const key={KeyA:['power',-1],KeyD:['power',1],ArrowLeft:['yaw',-.25],ArrowRight:['yaw',.25],ArrowUp:['angle',1],ArrowDown:['angle',-1]}[e.code]
      if(!key)return
      e.preventDefault()
      const el=input[key[0]]
      el.value=+el.value+key[1]*(e.shiftKey?4:1);feedback=0;update()
    })
  }
  function disk(x,y,r,color,outline=0){
    c.beginPath();c.arc(x,y,r,0,2*Math.PI)
    if(outline){c.strokeStyle=color;c.lineWidth=outline;c.stroke()}
    else {c.fillStyle=color;c.fill()}
  }
  const targetY=()=>gy+(2.25-level.height)*scale
  const swivel=()=>settings.yaw*rad*.65
  const rise=()=>size*(.235+.00195*settings.angle)
  function project(p,v){
    // Perspective view calibrated at the target plane. Compress very high arcs
    // near the top of the screen without changing world-space hit testing.
    const mx=cx+Math.sin(swivel())*(rise()+size*.15)
    const x=mx+(cx-mx)*p+scale*v.x
    const barrel=(size*.30-rise())*Math.max(0,1-2*p)
    // Keep the top of a close barrier below the distant target in this view.
    const verticalScale=level.wall ? .14+.86*p**4 : .32+.68*p
    let y=(cy-size*.30)*(1-p)+barrel+(gy+2.25*scale)*p-scale*v.y*verticalScale
    if(y<h*.27)y=h*(.27-.18*Math.tanh((.27-y/h)/.18))
    return [x,y]
  }
  function scenery(){
    const bg=portrait?tallCastle:castle
    const width=portrait?u/2:u, height=portrait?Math.max(h,width*1.55):Math.max(h,u/2.7)
    if(bg.naturalWidth)c.drawImage(bg,cx-width/2,gy-height*(portrait?.494:.522),width,height)
    else {c.fillStyle='#153961';c.fillRect(0,0,w,h)}
    const g=c.createLinearGradient(0,0,0,h)
    g.addColorStop(0,'#04163873');g.addColorStop(.4,'#04163800');g.addColorStop(1,'#23134745')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    if(level.wind){
      c.strokeStyle='#ffffffac';c.lineWidth=1.5
      const dir=Math.sign(level.wind)
      for(let i=0;i<14;i++){
        const x=w*((i*.618+elapsed*.28*dir+500)%1),y=h*(.23+.44*((i*.31)%1))
        c.beginPath();c.moveTo(x,y);c.lineTo(x+dir*(14+i),y);c.stroke()
      }
    }
  }
  function drawTarget(){
    if(challenge)challenge.draw(c,{cx,gy,scale,clock,elapsed,reduced,shot,transition})
    else{
      const x=cx+target(level,clock)*scale,y=targetY(),r=level.radius*scale
      if(level.amplitude){
        const left=cx+(level.center-level.amplitude)*scale,length=2*level.amplitude*scale
        c.fillStyle='#0a1638bb';c.fillRect(left,y-4,length,8)
        for(const dx of [0,length])disk(left+dx,y,5,'#ffe699')
      }
      c.save()
      c.shadowBlur=12;c.shadowColor='#502016'
      if(bullseye.naturalWidth)c.drawImage(bullseye,x-r*1.045,y-r*1.045,r*2.09,r*2.09)
      else {disk(x,y,r,'#f04840');disk(x,y,r*.6,'white')}
      c.restore()
    }
    if(level.wall){
      const [,top]=project(.5,{x:0,y:level.wall})
      const width=Math.min(w*.83,scale*15),height=Math.min(width*.2,h*.061)
      if(ruby.naturalWidth)c.drawImage(ruby,cx-width/2,top,width,height)
      else {c.fillStyle='#a1221a';c.fillRect(cx-width/2,top,width,height)}
    }
  }
  function cannon(){
    const kick=reduced?0:Math.max(0,1-(elapsed-fireAt)*6)*size*.046
    c.fillStyle='#12213e90';c.beginPath();c.ellipse(cx,cy+size*.35,size*.365,size*.065,0,0,Math.PI*2);c.fill()
    if(brass.naturalWidth){
      c.save();c.translate(cx,cy+size*.15+kick);c.transform(1,0,-Math.tan(swivel()),1,0,0)
      c.drawImage(brass,-size*.37,-rise()-size*.174,size*.74,rise()+size*.401);c.restore()
    }
  }
  function pathLine(s,end,color,dashes,width){
    c.save();c.lineWidth=width;c.strokeStyle=color;c.lineCap='round'
    c.setLineDash(dashes);c.beginPath()
    for(let i=0;i<=55;i++){
      const p=end*i/55
      c.lineTo(...project(p,s.at(p)))
    }
    c.stroke();c.restore()
  }
  function flightView(visible){
    if(previous){
      const [x,y]=project(previous.end,previous.impact)
      if(!transition){
        pathLine(previous,previous.end,'#50264185',[3,6],2)
        disk(x,y,6,'#592336');disk(x,y,7,'#ffad77',2)
      }
      const age=(elapsed-impactAt)/.55
      if(age<1){
        c.save();c.globalAlpha=1-age
        for(const a of particles)disk(x+Math.cos(a.angle)*a.dist*age,y+Math.sin(a.angle)*a.dist*age+24*age*age,3.5,transition?'#ffef76':'#ff7b39')
        disk(x,y,8+age*scale*2,transition?'#fffbc1':'#ff6060',4);c.restore()
      }
    }
    if(transition)return
    if(shot){
      const p=Math.min(shot.end,shot.age/(shot.time*.32))
      pathLine(shot,p,'#fff3aedb',[],3)
      const [x,y]=project(p,shot.at(p)),r=clamp(u*.008,7,16)*(1-.32*p)
      const g=c.createRadialGradient(x-r*.35,y-r*.35,1,x,y,r)
      g.addColorStop(0,'#fff');g.addColorStop(.3,'#ffde59');g.addColorStop(1,'#b54a09')
      disk(x,y,r+2,'#5a271c');disk(x,y,r,g)
    }else{
      const end=preview.end*visible
      const color=preview.blocked||preview.end<1?'#ffb398':'#a9fff5'
      pathLine(preview,end,'#18142ace',[2,8],5)
      pathLine(preview,end,color,[2,8],2.8)
      const [x,y]=project(end,preview.at(end))
      if(visible===1){
        const r=clamp(.46*scale,9,19)
        for(const [tone,width] of [['#08152a',4],[color,2]]){
          disk(x,y,r,tone,width)
          c.strokeStyle=tone;c.lineWidth=width
          c.beginPath();c.moveTo(x-r*1.4,y);c.lineTo(x+r*1.4,y);c.moveTo(x,y-r*1.4);c.lineTo(x,y+r*1.4);c.stroke()
        }
      }else disk(x,y,4,color)
    }
  }
  function render(){
    const visible=guide?1:level.preview
    scenery();drawTarget();flightView(visible);cannon()
    scope?.({...level,...settings,visible:visible*preview.end,flight:shot?shot.age/(shot.time*.32):null})
  }
  function tick(dt){
    elapsed+=dt
    if(!transition)clock+=dt
    game.dataset.clock=clock.toFixed(4)
    if(feedback>0){feedback-=dt;if(feedback<=0){feedback=0;update()}}
    if(shot){
      shot.age+=dt
      if(shot.age>=shot.duration){clock=shot.start+shot.duration;land()}
    }else if(transition){
      transition-=dt
      if(transition<=0){
        if(!challenge&&goals===6)return complete()
        if(challenge&&!challenge.remaining())return complete()
        help.classList.remove('cn-highlight')
        lock(false)
        if(!challenge||challenge.next())load()
        else{
          transition=0
          previous=null
          feedback=.48
          update()
        }
      }
    }
    if(challenge&&!challenge.remaining()&&!shot&&!transition)complete()
  }
  function loop(now){
    const dt=Math.min(.25,Math.max(0,(now-last)/1000));last=now
    const playing=active()
    challenge?.sync(now,playing)
    if(playing){tick(dt);render()}
    if(!ended)frame=requestAnimationFrame(loop)
  }
  load()
  frame=requestAnimationFrame(loop)
  return ()=>{ended=true;cancelAnimationFrame(frame);watcher.disconnect();stop.abort()}
}
