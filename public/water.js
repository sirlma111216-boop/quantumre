// Two identical, coherent secondary sources in a shallow ripple tank.
// We neglect geometric spreading, so a single opening always gives I / Imax = 1/4.
window.startWater = function startWater(root,stage,api) {
  const TAU = Math.PI*2, gateX = 37, travel = 40, span = 46
  const distance = (x,side) => Math.hypot(x-side*gateX,travel)
  const waveLength = 2*(distance(span/5,-1)-distance(span/5,1))
  const k = TAU / waveLength
  const tank = document.createElement('section')
  tank.className = 'wt'
  tank.innerHTML = `
    <div class="wt-head">
      <div class="wt-num">1 / 3</div>
      <div class="wt-copy" aria-live="polite"><strong></strong><div></div></div>
      <button class="wt-hint" type="button">힌트</button>
    </div>
    <div class="wt-sea">
      <canvas aria-label="두 수문에서 퍼지는 물결과 등대 부표"></canvas>
      <input class="wt-track" type="range" min="-100" max="100" value="0" aria-label="부표 좌우 이동">
      <button type="button" class="wt-gate wt-left"></button>
      <button type="button" class="wt-gate wt-right"></button>
      <div class="wt-legend"><i>+</i> 마루 <i>−</i> 골</div>
      <div class="wt-source">↑ &nbsp; 한 파원에서 오는 물결 &nbsp; ↑</div>
    </div>
    <div class="wt-dock"><div class="wt-meter">
      <div><span>물결 세기</span> <b></b><small></small></div>
      <div class="wt-scale"><i></i><em></em></div>
    </div>
    <button type="button" class="wt-scan">신호 확인</button></div>`
  root.appendChild(tank)
  const $ = s => tank.querySelector(s)
  const sea = $('.wt-sea'), canvas = $('canvas'), ctx = canvas.getContext('2d')
  const beacon=new Image()
  beacon.src='art/water-buoy.webp'
  const field = document.createElement('canvas'), fctx = field.getContext('2d')
  const gates = [$('.wt-left'),$('.wt-right')], active=[true,false]
  const track = $('.wt-track'), scan = $('.wt-scan'), hint = $('.wt-hint')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const rounds = [
    ['등대에 힘을 보내세요','수문을 조절해 가운데 부표의 불을 최대로 밝혀요.','두 수문을 열면 가운데에서 마루와 마루가 만나요.','보강 간섭! 두 물결의 마루가 만나 부표가 크게 흔들려요.','90% 이상'],
    ['잔잔한 곳을 찾으세요','두 문을 열고 부표를 좌우로 끌어 불을 약하게 만들어요.','표시된 원 안으로 부표를 옮겨 보세요. 마루와 골이 만나는 곳이에요.','상쇄 간섭! 마루와 골이 만나 부표가 거의 멈췄어요.','5% 이하'],
    ['꺼진 등대를 살리세요','부표를 옮기지 않고 물결 세기를 25%로 올려 보세요.','왼쪽 또는 오른쪽 수문을 눌러 한쪽만 닫아요.','한쪽 물결이 사라지자 나머지 물결이 부표를 다시 흔들어요.','25%']
  ]
  let round=0, hinted=false, usedHint=false, clear=false, finished=false, attempts=0, low=0
  let x=0, intensity=0, phase=0, time=0, pulse=-10, previous=0, raf, dirty=true
  let W,H,cx,gy,by,unit,buoyScale,pixels,cs,sn,alpha,disposed=false
  api.help('수문 버튼이나 A·D로 문을 여닫으세요. 두 번째 임무에서는 부표를 끌거나 ← → 키로 움직이세요. 목표 세기에 맞으면 신호 확인 또는 스페이스바를 누르세요. 세기는 시간 평균값으로, 두 물결이 가장 강하게 겹칠 때가 100%예요. 물결이 멀어져도 진폭이 일정하다고 가정했어요. 힌트 없이 세 신호를 한 번씩에 맞히면 별 세 개를 얻어요.')

  function message(text) {
    $('.wt-copy div').textContent = text
  }
  function measure(){
    const [a,b]=active.map(Number)
    const delta = k*(distance(x,-1)-distance(x,1))
    intensity=(a+b+2*a*b*Math.cos(delta))/4
    const pct=Math.round(intensity*100)
    $('.wt-meter b').textContent = pct+'%'
    $('.wt-scale i').style.width = pct+'%'
    const ok = round===0 ? pct>=90 : round===1 ? a+b===2&&pct<=5 : a+b===1
    scan.classList.toggle('wt-ready',ok)
    $('.wt-meter').classList.toggle('wt-ready',ok)
    track.setAttribute('aria-valuetext','부표 위치 '+track.value+', 세기 '+pct+'%')
    return ok
  }
  function display(){
    const data=rounds[round]
    $('.wt-num').textContent=(round+1)+' / 3'
    $('.wt-copy strong').textContent=clear?'신호 수신 성공!':data[0]
    message(clear ? data[3] : data[hinted?2:1])
    $('.wt-meter small').textContent='목표 '+data[4]
    $('.wt-scale em').style.left=[90,5,25][round]+'%'
    hint.disabled=clear||hinted
    hint.textContent=hinted?'힌트 켬':'힌트'
    track.disabled=clear||round!==1
    scan.textContent=clear?(round===2?'미션 완료':'다음 임무'):'신호 확인'
    gates.forEach((el,i)=>{
      el.innerHTML='<span>'+(i?'오른쪽':'왼쪽')+' 문</span><b>'+(active[i]?'열림':'닫힘')+'</b>'
      el.setAttribute('aria-pressed',active[i])
      el.disabled=clear
    })
    measure()
    dirty=true
  }
  function toggle(i){
    if(clear||finished||api.paused()) return
    active[i]=!active[i]
    display()
    api.sound('click')
  }
  gates.forEach((el,i)=>el.onclick=()=>toggle(i))
  sea.onclick=e=>{
    if(e.target!==sea||Math.abs(e.offsetY-gy)>20)return
    if(Math.abs(Math.abs(e.offsetX-cx)-gateX*unit)<Math.max(24,unit*4))toggle(Number(e.offsetX>cx))
  }
  hint.onclick=()=>{
    if(clear||finished||api.paused())return
    hinted=usedHint=true
    display()
    api.sound('click')
  }
  track.oninput=()=>{
    if(track.disabled||api.paused())return
    x=Number(track.value)*span/100
    measure()
    message(rounds[round][hinted?2:1])
  }
  scan.onclick=()=>{
    if(finished||api.paused())return
    if(clear){
      if(round===2){
        finished=true
        api.done(1+Number(!usedHint)+Number(attempts===0),'부표를 옮겨 물결 세기를 100%에서 '+low+'%로 낮췄어요. 같은 자리에서 문 하나를 닫자 25%로 올라갔어요!')
        return
      }
      round++
      clear=hinted=false
      display()
      api.sound('click')
      return
    }
    if(!measure()){
      attempts++
      message(round===1&&(!active[0]||!active[1])?'상쇄 간섭을 보려면 두 문이 모두 열려 있어야 해요.':
        ['세기가 약해요. 문을 더 열어 보세요.','아직 많이 흔들려요. 부표를 조금씩 옮겨 보세요.','문 하나만 열어 물결을 보내 보세요.'][round])
      api.sound('miss')
      return
    }
    if(round===1)low=Math.round(intensity*100)
    clear=true
    pulse=time
    display()
    api.sound('hit')
  }
  function key(e){
    if(api.paused()||finished||e.altKey||e.ctrlKey||e.metaKey)return
    if(['KeyA','KeyD','Space'].includes(e.code)){
      e.preventDefault()
      if(e.repeat)return
      if(e.code==='Space')scan.click()
      else toggle(Number(e.code==='KeyD'))
    }else if(!track.disabled&&['ArrowLeft','ArrowRight'].includes(e.code)){
      e.preventDefault()
      track.value=Number(track.value)+(e.code==='ArrowLeft'?-1:1)
      track.oninput()
    }
  }
  window.addEventListener('keydown',key)

  // Cache spatial phasors. Only the common time component changes each frame.
  function resize(){
    W=sea.clientWidth; H=sea.clientHeight
    if(!W||!H)return
    const d=Math.min(devicePixelRatio||1,2)
    canvas.width=W*d;canvas.height=H*d;ctx.setTransform(d,0,0,d,0,0)
    cx=W/2;unit=Math.min(W/132,H/100);gy=Math.min(H*.78,H-47);by=gy-travel*unit
    gates.forEach((el,i)=>{
      el.style.left=cx+(i?1:-1)*gateX*unit+'px'
      el.style.top=gy+7+'px'
    })
    buoyScale=Math.min(1.32,Math.max(.5,unit/4.2),by/136)
    track.style.width=span*unit*2+32+'px'
    track.style.top=by-41*buoyScale+'px'
    track.style.height=141*buoyScale+'px'
    $('.wt-source').hidden=H-gy<90
    const scale=Math.min(1,Math.sqrt(180000/(W*H)))
    field.width=Math.ceil(W*scale);field.height=Math.ceil(H*scale)
    pixels=fctx.createImageData(field.width,field.height)
    cs=new Float32Array(field.width*field.height)
    sn=new Float32Array(cs.length)
    alpha=new Float32Array(cs.length)
    dirty=true
  }
  function bake(){
    const w=field.width,h=field.height
    for(let j=0,p=0;j<h;j++){
      const dy=(gy-(j+.5)*H/h)/unit
      for(let i=0;i<w;i++,p++){
        const dx=((i+.5)*W/w-cx)/unit
        const edge=Math.min(i,w-i)/w
        // The lighthouse cliffs are outside the tank. Feather wave fronts at the shore.
        alpha[p]=Math.min(1,Math.max(0,(edge-.12)/.14),Math.min(1,j/h*10)+.18)
        if(dy<0){
          cs[p]=Math.cos(k*dy);sn[p]=Math.sin(k*dy)
        }else{
          const l=Math.hypot(dx+gateX,dy)*k,r=Math.hypot(dx-gateX,dy)*k
          cs[p]=(active[0]?Math.cos(l):0)+(active[1]?Math.cos(r):0)
          sn[p]=(active[0]?Math.sin(l):0)+(active[1]?Math.sin(r):0)
        }
      }
    }
    dirty=false
  }
  const colors=Array.from({length:257},(_,j)=>{
    const v=(j-128)/128
    return v<0 ? [1,8,49,225*(-v)**.8] :
      [30+190*v**3,209+46*v,255,255*v**1.32]
  })
  function surface(){
    if(dirty)bake()
    const a=Math.cos(phase)*64,b=Math.sin(phase)*64,data=pixels.data
    for(let i=0,j=0;i<cs.length;i++,j+=4){
      const rgb=colors[Math.round(128+cs[i]*a+sn[i]*b)]
      data[j]=rgb[0];data[j+1]=rgb[1];data[j+2]=rgb[2];data[j+3]=rgb[3]*alpha[i]
    }
    fctx.putImageData(pixels,0,0)
    ctx.clearRect(0,0,W,H)
    ctx.drawImage(field,0,0,W,H)
    for(let i=0;i<80;i++){
      ctx.fillStyle='rgba(189,250,255,'+(.18+.15*Math.cos(i*19+time*3))+')'
      ctx.fillRect((i*113.19)%W,(i*49.4+Math.sin(i+time)*2+H)%H,i%3+1,1.5)
    }
  }
  function circle(x,y,r,fill,stroke,width=1){
    ctx.beginPath();ctx.arc(x,y,r,0,TAU)
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
  }
  function apparatus(){
    const g=gateX*unit,half=Math.max(8,unit*3.7)
    const wall=ctx.createLinearGradient(0,gy-8,0,gy+8)
    ;['#fff1ac','#cf822d','#754315','#11344b','#092039','#bb782b','#ffdd7c','#66370e','#031936'].forEach((c,i)=>wall.addColorStop(i/8,c))
    ctx.fillStyle=wall
    // Leave clear gaps showing the continuous surface through opened gates.
    const bank=W*.072
    ctx.fillRect(bank,gy-8,cx-g-half-bank,16)
    ctx.fillRect(cx-g+half,gy-8,2*(g-half),16)
    ctx.fillRect(cx+g+half,gy-8,cx-g-half-bank,16)
    for(let i=bank+18;i<W-bank;i+=36)if(Math.abs(Math.abs(i-cx)-g)>half+3)circle(i,gy-1,1.7,'#ffe49b')
    for(const anchor of [bank,W-bank]){
      circle(anchor,gy,11,'#0b3246','#f4ae44',3)
      circle(anchor,gy,5,'#aaf9ff','#168ab0',2)
    }
    gates.forEach((el,i)=>{
      const mid=cx+(i?g:-g)
      if(!active[i]){
        ctx.fillStyle='#132441';ctx.fillRect(mid-half,gy-8,2*half,16)
        ctx.save();ctx.beginPath();ctx.rect(mid-half,gy-8,2*half,16);ctx.clip()
        for(let x=mid-half-10;x<mid+half+8;x+=9){
          ctx.strokeStyle='#ff9c5a';ctx.lineWidth=4
          ctx.beginPath();ctx.moveTo(x,gy+8);ctx.lineTo(x+10,gy-8);ctx.stroke()
        }
        ctx.restore()
      }
      ctx.save()
      ctx.shadowColor=ctx.fillStyle=active[i]?'#5bffea':'#ff9665';ctx.shadowBlur=12
      for(const d of [-1,1])ctx.fillRect(mid+d*half-2,gy-11,4,22)
      ctx.restore()
    })
    const bx=cx+x*unit
    if(hinted){
      ctx.save();ctx.setLineDash([4,5])
      for(const d of [-1,1]){
        ctx.strokeStyle='#ccf9ffa8';ctx.lineWidth=1.5
        ctx.beginPath();ctx.moveTo(cx+d*g,gy-9);ctx.lineTo(bx,by);ctx.stroke()
        // The second quiet zone stays visible beside the buoy even on small screens.
        if(round===1)circle(cx+d*span*.64*unit,by,14,'#ffdc4444','#ffe985',2)
      }
      ctx.restore()
    }
    if(round===1&&!clear){
      const r=span*unit
      ctx.fillStyle='#d6fcff9e';ctx.fillRect(cx-r,by-1,r*2,2)
      for(const d of [-1,1]){
        const end=cx+d*r
        ctx.strokeStyle='#ecffff';ctx.lineWidth=3
        ctx.beginPath();ctx.moveTo(end-d*8,by-7);ctx.lineTo(end,by);ctx.lineTo(end-d*8,by+7);ctx.stroke()
      }
    }
    const height=((active[0]?Math.cos(distance(x,-1)*k-phase):0)+(active[1]?Math.cos(distance(x,1)*k-phase):0))/2
    const s=buoyScale
    ctx.save();ctx.translate(bx,by);ctx.scale(s,s)
    for(let i=0;i<2;i++){
      const p=(time*.65+i*.5)%1
      ctx.strokeStyle='rgba(205,255,255,'+(.7*(1-p))+')';ctx.lineWidth=2
      ctx.beginPath();ctx.ellipse(0,8,38+p*34,15+p*13,0,0,TAU);ctx.stroke()
    }
    ctx.translate(0,-height*11);ctx.rotate(height*.11)
    if(beacon.naturalWidth){
      ctx.drawImage(beacon,-52,-108,104,130)
      const glow=ctx.createRadialGradient(0,-75,0,0,-75,55)
      glow.addColorStop(0,'#fffde1')
      glow.addColorStop(.19,'#fffdb8')
      glow.addColorStop(.37,'#ffc533b5')
      glow.addColorStop(1,'#ffa60000')
      ctx.globalAlpha=Math.sqrt(intensity)*(.94+.06*Math.sin(time*5))
      ctx.globalCompositeOperation='lighter'
      ctx.fillStyle=glow;ctx.fillRect(-55,-130,110,110)
    }
    ctx.restore()
    const age=time-pulse
    if(age<1&&!reduced){
      for(let i=0;i<24;i++){
        const a=TAU*i/24,r=(26+age*(58+i%4*20))*s
        circle(bx+r*Math.cos(a),by+r*Math.sin(a),3*(1-age),'#ffe16d')
      }
    }
  }
  function frame(now){
    if(disposed)return
    raf=requestAnimationFrame(frame)
    const dt=Math.min(.08,(now-previous)/1000)
    if(api.paused()){previous=now;return}
    if(now-previous<30||!W||!H)return
    previous=now
    time+=dt*(reduced ? .35 : 1)
    phase=TAU*time*.72
    surface()
    apparatus()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(sea)
  resize()
  display()
  raf=requestAnimationFrame(frame)
  return ()=>{
    disposed=true
    cancelAnimationFrame(raf)
    observer.disconnect()
    window.removeEventListener('keydown',key)
    tank.remove()
  }
}
