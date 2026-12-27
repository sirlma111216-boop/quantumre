'use strict'
window.startWater=function(root,stage,api){
  const {levels,strength,solve,win}=window.tides
  const TAU=Math.PI*2, letters='ABC', names=['등대 점화','고요한 만','출렁이는 다리','두 개의 신호','쌍둥이 등대','세 부표의 수수께끼']
  const goals=[
    '파장을 조절해 A에 강한 물결을 보내세요.',
    '문 간격을 바꿔 A의 진동을 줄이세요.',
    '너무 세지도 약하지도 않게, 금빛 구간에 맞추세요.',
    '한쪽은 강하게, 다른 쪽은 약하게 만드세요.',
    '두 부표를 동시에 밝히세요.',
    '세 부표의 목표를 한 번에 맞추세요.'
  ]
  const lessons=[
    '두 물결이 같은 방향으로 움직이면 진동이 커져요.',
    '마루와 골이 만나면 물결이 서로 약해져요.',
    '두 물결이 조금 어긋나면 중간 세기도 만들 수 있어요.',
    '같은 파장이라도 위치에 따라 두 경로의 길이 차이가 달라요.',
    '경로 차이가 파장의 정수 배에 가까운 곳은 밝아져요.',
    '같은 두 문에서 보낸 물결이 위치마다 다른 세기를 만들었어요!'
  ]
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
  const meter=(key,label,keys,min,max)=>{
    const tag=stage===8?'div':'label'
    const adjust=sign=>'<button data-step="'+sign+'" aria-label="'+label+(sign>0?' 늘리기':' 줄이기')+'">'+(sign>0?'+':'−')+'</button>'
    return '<'+tag+' class="wt-dial"><span>'+label+' <kbd>'+keys+'</kbd><output></output></span>'+
      '<input type="range" name="'+key+'" aria-label="'+label+'" min="'+min+'" max="'+max+'" step="1">'+
      (stage===8?adjust(-1)+adjust(1)+'<i></i>':'')+'</'+tag+'>'
  }
  root.innerHTML='<section class="wt">'+
    '<div class="wt-head"><b class="wt-num"></b><div class="wt-copy"><strong></strong><div role="status"></div></div><div class="wt-actions"><button class="wt-lab">자유 실험</button><button class="wt-hint">힌트</button></div></div>'+
    '<div class="wt-sea"><canvas aria-label="두 문에서 퍼져 나오는 물결과 목표 부표"></canvas>'+
    '<div class="wt-targets"></div><div class="wt-labels"></div><div class="wt-legend">마루 <i></i> 골 <i></i></div>'+
    '<div class="wt-score"></div><button class="wt-gate left"></button><button class="wt-gate right"></button></div>'+
    '<div class="wt-dock">'+meter('wave','파장','← →',8,32)+meter('gap','두 문 간격','A D',24,80)+
    '<button class="wt-scan"></button></div></section>'
  const $=s=>root.querySelector(s),tank=$('.wt'),sea=$('.wt-sea'),canvas=$('canvas'),c=canvas.getContext('2d')
  const wave=$('[name=wave]'),gap=$('[name=gap]'),scan=$('.wt-scan'),hint=$('.wt-hint'),lab=$('.wt-lab')
  const gates=[$('.left'),$('.right')],beacon=new Image(),gun=new Image()
  beacon.src='art/water-buoy.webp';gun.src='art/water-cannon.webp'
  const field=document.createElement('canvas'),fctx=field.getContext('2d')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const controller=new AbortController()
  const on=(el,event,fn)=>el.addEventListener(event,fn,{signal:controller.signal})
  let round=0,level,points=[],values=[],open=[true,true],free=false,saved,clear=false,hints=0,assisted=false
  let failed=0,shots=0,streak=0,best=0,lit=0,flight=null,celebrate=-10,finished=false
  let phase=0,time=0,last=0,raf,dirty=true,pointer=null,travel=1.16
  let w,h,cx,unit,gy,size,cs,sn,pixels,alpha,gateX,k
  const text=s=>$('.wt-copy div').textContent=s
  const waiting=()=>api.paused()||finished||flight!==null
  const meets=(t,v)=>v>=t.min&&v<=t.max
  const goal=t=>t.min===0?t.max+'% 이하':t.max===100?t.min+'% 이상':t.min+'~'+t.max+'%'
  const percent=i=>letters[i]+' '+values[i]+'%'
  const surf=stage===8?window.createSurfView(tank,api):null
  if(!surf)api.help('← →로 파장을, A와 D로 두 문 사이 간격을 바꿔요. 화면의 막대도 사용할 수 있어요. Shift를 함께 누르면 4 m씩 바뀌어요.\n\n각 부표의 흰 표시가 금빛 범위에 들어오면 물대포를 발사하세요. 스페이스바로도 쏠 수 있어요. 세기는 두 물결이 가장 강하게 겹칠 때를 100%로 잡은 시간 평균값이에요.\n\n힌트 없이 완주하고 실패가 3회 이하면 별 3개예요. 자유 실험에서는 부표를 끌고 문을 여닫아 볼 수 있어요.')
  function start(){
    level=surf?surf.load(api.relay?.difficulty||round+1,round?+wave.value:20,round?+gap.value:48):levels[round]
    clear=false;hints=0;celebrate=-10
    wave.value=level.wave;gap.value=level.gap
    points=level.targets
    layout()
  }
  function layout(){
    tank.dataset.round=api.relay?.difficulty||round+1
    tank.classList.toggle('wt-free',free)
    if(!surf)$('.wt-num').textContent=free?'LAB':(round+1)+' / '+levels.length
    $('.wt-targets').innerHTML=points.map((t,i)=>'<div class="wt-card"><div><b>'+letters[i]+'</b><strong></strong><small>'+(free?'세기':goal(t))+'</small></div><div class="wt-track"><i style="left:'+t.min+'%;width:'+(t.max-t.min)+'%"></i><em></em></div></div>').join('')
    $('.wt-labels').innerHTML=points.map((t,i)=>'<span>'+letters[i]+'</span>').join('')
    surf?.decorate()
    lab.textContent=free?'미션 복귀':'자유 실험'
    hint.hidden=free
    gates.forEach(el=>el.hidden=!free)
    controls();measure();prompt();place()
  }
  function controls(){
    tank.dataset.cleared=String(clear)
    const busy=flight!==null
    for(const el of [wave,gap]){
      const locked=!free&&level.lock===el.name
      el.disabled=busy||clear||locked
      el.parentElement.classList.toggle('wt-locked',locked)
      el.previousElementSibling.querySelector('kbd').textContent=locked?'고정':el===wave?'← →':'A D'
    }
    gates.forEach((el,i)=>{
      el.disabled=busy
      el.textContent=(i?'오른쪽':'왼쪽')+(open[i]?' 열림':' 닫힘')
      el.setAttribute('aria-pressed',String(open[i]))
    })
    if(surf)return surf.controls(busy,clear)
    scan.disabled=busy||!open.some(Boolean);hint.disabled=busy||clear||hints>=2;lab.disabled=busy||clear
    hint.textContent=hints===0?'힌트':hints===1?'추가 힌트':'힌트 켬'
    scan.textContent=busy?'물결 전달 중':clear?(round===levels.length-1?'미션 완료':'다음 단계 →'):'물대포 발사'
    $('.wt-score').textContent='발사 '+shots+'회'+(streak?' · '+streak+'연속 성공':'')
    $('.wt-copy strong').textContent=free?'물결 실험실':(clear?'성공!　':'')+names[round]
  }
  function prompt(){
    if(surf)return surf.prompt(lit)
    if(free){
      text(open.every(Boolean)?'부표를 옮기거나 한쪽 문을 닫아 세기를 비교하세요.':open.some(Boolean)?'문 하나만 열면 어디서나 세기가 25%예요.':'두 문이 닫혔어요. 문을 열어 물결을 보내세요.')
      return
    }
    if(clear){text(lessons[round]);return}
    if(!hints){text(goals[round]);return}
    const next=solve(level,+wave.value,+gap.value)
    const parts=[]
    for(const [el,label] of [[wave,'파장'],[gap,'간격']]){
      const value=next[el.name]
      if(+el.value===value)continue
      parts.push(label+' '+(hints===2?value+' m':value>+el.value?'늘리기':'줄이기'))
    }
    text(parts.length?'가까운 해법　'+parts.join(' · '):'모든 부표가 목표 범위에 들어왔어요. 발사하세요!')
  }
  function measure(){
    gateX=+gap.value/2;k=TAU/+wave.value
    for(const el of [wave,gap]){
      el.style.setProperty('--fill',100*(el.value-el.min)/(el.max-el.min)+'%')
      el.previousElementSibling.querySelector('output').textContent=el.value+' m'
    }
    values=points.map(t=>open[0]&&open[1]?Math.round(strength(t.x,t.y,+wave.value,+gap.value)):open.some(Boolean)?25:0)
    lit=0
    points.forEach((t,i)=>{
      const card=$('.wt-targets').children[i],v=values[i],pass=!free&&meets(t,v)
      if(pass)lit++
      card.querySelector('strong').textContent=v+'%'
      card.querySelector('em').style.left=v+'%'
      card.classList.toggle('matched',pass)
      $('.wt-labels').children[i].classList.toggle('matched',pass)
    })
    scan.classList.toggle('wt-ready',clear||(free?open.some(Boolean):lit===points.length))
    surf?.measure(values,lit)
    dirty=true
  }
  function tune(){
    if(waiting()||clear||(surf&&!surf.begin()))return
    measure();prompt();place()
  }
  for(const el of [wave,gap])on(el,'input',tune)
  for(const b of tank.querySelectorAll('[data-step]'))on(b,'click',()=>{
    if(waiting()||clear)return
    const el=b.parentElement.querySelector('input')
    el.value=+el.value+Number(b.dataset.step);tune()
  })
  on(hint,'click',()=>{
    if(waiting()||clear||free)return
    if(surf){
      if(!surf.begin())return
      surf.guide(+wave.value,+gap.value)
    }
    hints++;assisted=true;controls();prompt();api.sound('click')
  })
  on(lab,'click',()=>{
    if(waiting()||clear)return
    free=!free
    if(free){
      saved=[wave.value,gap.value]
      points=[{x:0,y:38,min:0,max:100}]
    }else{
      points=level.targets;[wave.value,gap.value]=saved;open=[true,true]
    }
    layout()
  })
  gates.forEach((el,i)=>on(el,'click',()=>{
    if(!free||waiting())return
    open[i]=!open[i];controls();tune()
  }))
  function drag(e){
    if(!free||waiting())return
    const r=canvas.getBoundingClientRect()
    points[0].x=clamp((e.clientX-r.left-cx)/unit,-45,45)
    points[0].y=clamp((gy-e.clientY+r.top)/unit,23,46)
    measure();place()
  }
  on(canvas,'pointerdown',e=>{
    if(!free||waiting())return
    pointer=e.pointerId;canvas.setPointerCapture(pointer);drag(e)
  })
  on(canvas,'pointermove',e=>{if(e.pointerId===pointer)drag(e)})
  on(canvas,'lostpointercapture',()=>{pointer=null})
  function fire(){
    if(waiting()||scan.disabled)return
    if(surf&&!surf.begin())return
    if(clear){
      if(round===levels.length-1){
        finished=true
        api.done(1+Number(!assisted)+Number(failed<=3),'6단계 성공 · 총 '+shots+'발 · 최고 '+best+'연속 성공')
      }else{round++;start();api.sound('click')}
      return
    }
    if(!free)shots++
    // Wait until the slower of the two wave fronts reaches every buoy.
    if(surf)travel=.18+Math.max(...points.map(p=>Math.hypot(Math.abs(p.x)+gateX,p.y)))/102
    flight=0;controls();api.sound('shot')
    text('물결이 부표에 도착하고 있어요.')
  }
  function land(){
    flight=null
    if(surf){
      clear=win(level,+wave.value,+gap.value)
      if(clear)celebrate=time
      surf.land(clear,values,time)
      api.sound(clear?'hit':'miss')
      controls();measure()
      return
    }
    if(free){text('측정한 세기 '+values[0]+'% · '+(open.every(Boolean)?'부표를 움직여 무늬를 살펴보세요.':'문 하나만 열면 어디서나 25%예요.'))}
    else if(win(level,+wave.value,+gap.value)){
      clear=true;celebrate=time;streak++;best=Math.max(best,streak)
      prompt();api.sound('hit')
    }else{
      streak=0;failed++
      const wrong=points.map((t,i)=>meets(t,values[i])?'':percent(i)+(values[i]<t.min?' ↑':' ↓')).filter(Boolean)
      text('다시 조절해 보세요　'+wrong.join(' · '));api.sound('miss')
    }
    controls();measure()
  }
  on(scan,'click',fire)
  on(window,'keydown',e=>{
    if(waiting()||e.altKey||e.metaKey||e.ctrlKey)return
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)fire();return}
    const pair={ArrowLeft:[wave,-1],ArrowRight:[wave,1],KeyA:[gap,-1],KeyD:[gap,1]}[e.code]
    if(!pair)return
    e.preventDefault()
    const [el,sign]=pair
    if(el.disabled)return
    el.value=+el.value+sign*(e.shiftKey?4:1);tune()
  })
  function place(){
    if(!w||!h)return
    points.forEach((t,i)=>{
      const el=$('.wt-labels').children[i]
      el.style.left=cx+t.x*unit+'px'
      el.style.top=gy-t.y*unit+size*.2+'px'
    })
  }
  function resize(){
    w=sea.clientWidth;h=sea.clientHeight
    if(!w||!h)return
    const d=Math.min(devicePixelRatio||1,2)
    canvas.width=w*d;canvas.height=h*d;c.setTransform(d,0,0,d,0,0)
    cx=w/2
    const top=$('.wt-targets').offsetHeight+12,room=Math.max(1,h-top)
    gy=h-room*.21;unit=Math.min(w/122,room/91)
    if(surf)sea.style.setProperty('--surf-gain-y',gy-12*unit+'px')
    size=Math.min(109,unit*21,room*.245)
    const scale=Math.min(1,Math.sqrt(146000/(w*h)))
    field.width=Math.ceil(w*scale);field.height=Math.ceil(h*scale)
    pixels=fctx.createImageData(field.width,field.height)
    cs=new Float32Array(field.width*field.height)
    sn=new Float32Array(cs.length);alpha=new Float32Array(cs.length)
    dirty=true;place()
  }
  // Cache the two complex amplitudes. Updating the wave phase only needs two
  // multiplications per pixel; dragging a slider rebuilds at most once per frame.
  function bake(){
    const cols=field.width,rows=field.height
    for(let j=0,p=0;j<rows;j++){
      const dy=(gy-(j+.5)*h/rows)/unit
      for(let i=0;i<cols;i++,p++){
        const dx=((i+.5)*w/cols-cx)/unit
        const edge=Math.min(i,cols-i)/cols
        alpha[p]=clamp((edge-.07)/.12,0,1)*clamp(j/rows*7,.08,1)
        if(dy<0){
          cs[p]=Math.cos(k*dy);sn[p]=Math.sin(k*dy)
        }else{
          const a=dx+gateX,b=dx-gateX
          const l=Math.sqrt(a*a+dy*dy)*k,r=Math.sqrt(b*b+dy*dy)*k
          cs[p]=(open[0]?Math.cos(l):0)+(open[1]?Math.cos(r):0)
          sn[p]=(open[0]?Math.sin(l):0)+(open[1]?Math.sin(r):0)
        }
      }
    }
    dirty=false
  }
  const palette=Array.from({length:257},(_,i)=>{
    const v=(i-128)/128
    return v<0?[0,7,38,215*(-v)**.8]:[30+190*v**3,209+46*v,255,255*v**1.35]
  })
  function water(){
    if(dirty)bake()
    const a=64*Math.cos(phase),b=64*Math.sin(phase),data=pixels.data
    for(let i=0,j=0;i<cs.length;i++,j+=4){
      const rgba=palette[Math.round(128+cs[i]*a+sn[i]*b)]
      data[j]=rgba[0];data[j+1]=rgba[1];data[j+2]=rgba[2];data[j+3]=rgba[3]*alpha[i]
    }
    fctx.putImageData(pixels,0,0)
    c.clearRect(0,0,w,h);c.drawImage(field,0,0,w,h)
  }
  function circle(x,y,r,color,line=0){
    c.beginPath();c.arc(x,y,r,0,TAU)
    if(line){c.strokeStyle=color;c.lineWidth=line;c.stroke()}else{c.fillStyle=color;c.fill()}
  }
  function apparatus(){
    const g=gateX*unit,half=Math.max(4,unit*3.3),bank=.068*w
    const thick=clamp(unit*1.55,3,9)
    const wall=c.createLinearGradient(0,gy-thick,0,gy+thick)
    ;['#fff1ac','#cf822d','#754315','#11344b','#092039','#bb782b','#ffdd7c','#66370e','#031936'].forEach((v,i)=>wall.addColorStop(i/8,v))
    for(const [a,b] of [[bank,cx-g-half],[cx-g+half,cx+g-half],[cx+g+half,w-bank]]){
      c.fillStyle=wall
      c.fillRect(a,gy-thick,b-a,2*thick)
      for(let x=a+16;x<b-4;x+=38)circle(x,gy-1,1.5,'#ffe49b')
    }
    for(const x of [bank,w-bank]){
      circle(x,gy,thick+3,'#0b3246');circle(x,gy,thick+3,'#ffbf55',2);circle(x,gy,thick*.6,'#9cffff')
    }
    const gunSize=Math.min(144,(h-gy)*1.05,w*.24)
    const y=h-gunSize*.77
    for(let i=0;i<2;i++){
      const x=cx+(i?g:-g)
      if(!open[i]){c.fillStyle='#b7522b';c.fillRect(x-half,gy-thick,half*2,thick*2)}
      c.save();c.shadowBlur=10;c.fillStyle=c.shadowColor=open[i]?'#6cffff':'#ffbb86'
      for(const sign of [-1,1])c.fillRect(x+sign*half-2,gy-thick-3,4,2*thick+6)
      c.restore()
      if(flight!==null&&open[i]){
        const f=Math.min(1,flight/.2)
        c.save();c.beginPath();c.rect(bank,0,w-2*bank,gy);c.clip()
        const r=(flight-.18)*102*unit
        for(let j=0;j<2;j++)if(r>j*unit*4){
          circle(x,gy,r-j*unit*4,j?'#aaffff64':'#fffbe2c9',j?1.5:2)
        }
        c.restore()
        for(let j=0;j<18;j++){
          const v=(f+j*.057+flight*4)%1
          if(v<=f)circle(cx+(x-cx)*v,y+(gy-y)*v+Math.sin(j*21+time*4)*2,1+j%3,'#a5fbffba')
        }
      }
    }
    if(gun.naturalWidth)c.drawImage(gun,cx-gunSize*.675,y+(flight===null?0:4*Math.sin(flight*26)),gunSize*1.35,gunSize)
    if(hints&&!free){
      c.save();c.setLineDash([5,6]);c.lineWidth=1.5;c.strokeStyle='#eafffeba'
      for(const p of points)for(const side of [-1,1]){
        c.beginPath();c.moveTo(cx+side*g,gy);c.lineTo(cx+p.x*unit,gy-p.y*unit);c.stroke()
      }
      c.restore()
    }
  }
  function buoy(t,i){
    const bx=cx+t.x*unit,by=gy-t.y*unit
    const shift=open.reduce((v,enabled,j)=>v+(enabled?Math.cos(k*Math.hypot(t.x+(j?-gateX:gateX),t.y)-phase):0),0)/2
    const s=size/130
    const age=time-celebrate
    c.save();c.translate(bx,by);c.scale(s,s)
    const ok=meets(t,values[i])&&!free
    for(let j=0;j<2;j++){
      const p=(time*.68+j*.5)%1
      c.strokeStyle='rgba('+(ok?'109,255,205,':'211,243,255,')+.79*(1-p)+')'
      c.lineWidth=2.5;c.beginPath();c.ellipse(0,6,40+p*35,14+p*12,0,0,TAU);c.stroke()
    }
    if(age<1&&!reduced)for(let j=0;j<28;j++){
      const a=TAU*j/28,r=age*(65+j%5*17)
      circle(r*Math.cos(a),r*Math.sin(a)-50,4*(1-age),'#ffed89')
    }
    c.translate(0,-shift*9);c.rotate(shift*.1)
    const sprite=surf?.image(t)
    if(sprite?.naturalWidth)c.drawImage(sprite,-62,-106,124,124)
    else if(beacon.naturalWidth)c.drawImage(beacon,-52,-110,104,130)
    const glow=c.createRadialGradient(0,-75,0,0,-75,59)
    glow.addColorStop(0,'#fffde1');glow.addColorStop(.2,'#fffdab');glow.addColorStop(.5,'#ffa229b8');glow.addColorStop(1,'#ffaa0000')
    c.globalCompositeOperation='lighter';c.globalAlpha=Math.sqrt(values[i]/100)*(sprite?.naturalWidth ? .23 : 1)
    c.fillStyle=glow;c.fillRect(-60,-135,120,120)
    c.restore()
  }
  function frame(now){
    if(finished)return
    const active=!api.paused()&&w>0&&h>0
    if(surf&&!surf.tick(now,active,time)&&flight===null){
      finished=true
      surf.finish()
      return
    }
    raf=requestAnimationFrame(frame)
    if(!active){last=now;return}
    if(now-last<31)return
    const dt=Math.min(.12,(now-last)/1000)
    last=now;time+=dt
    phase=(phase+dt*k*(reduced?3:15))%TAU
    if(surf&&clear&&time-celebrate>=.44){
      round++;start()
    }
    if(flight!==null){
      flight+=dt
      if(flight>=travel)land()
    }
    water();apparatus();points.forEach(buoy)
  }
  start();resize()
  const observer=new ResizeObserver(resize);observer.observe(sea)
  raf=requestAnimationFrame(frame)
  return ()=>{finished=true;cancelAnimationFrame(raf);observer.disconnect();controller.abort()}
}
