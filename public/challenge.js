// Arcade presentation and session state. The cannon, aim and trajectories are
// shared with the campaign, but a shot can hit any remaining target here.
;(() => {
'use strict'
const prizes={
  normal:['일반','100점','gun-target','#ffb294'],
  clock:['시계','+5초','arc-clock','#68faff'],
  star:['별','+200점','arc-star','#ffdc59'],
  double:['두 배','다음 ×2','arc-double','#edb4ff']
}
const format=n=>n.toLocaleString('ko-KR')
const remainingLabel=seconds=>(seconds>10?Math.ceil(seconds):Math.ceil(seconds*10)/10)+'초'

window.createChallenge=function(game,api){
  const model=window.arcade,{target}=window.ballistics
  const $=s=>game.querySelector(s)
  const field=$('.cn-field')
  game.classList.add('arc-game')
  $('.cn-info').innerHTML=
    '<div class="arc-wave"><span></span><small></small></div>'+
    '<div class="arc-time"><div><span>남은 시간</span><strong>45초</strong></div><div class="arc-track"><i></i></div></div>'+
    '<div class="arc-score"><strong>0점</strong><span>0 콤보</span></div>'
  field.insertAdjacentHTML('beforeend',
    '<div class="arc-picks" aria-label="과녁 선택">'+[0,1,2].map(i=>
      '<button data-pick="'+i+'"><kbd>'+(i+1)+'</kbd><img alt=""><span></span></button>').join('')+'</div>'+
    '<div class="arc-chain"><span></span><b></b></div>')
  const picks=Array.from(game.querySelectorAll('[data-pick]'))
  const display=$('.arc-time strong'),meter=$('.arc-track i')
  const description=$('.arc-wave small')
  const images={}
  for(const [kind,[,,name]] of Object.entries(prizes)){
    images[kind]=new Image()
    images[kind].src='art/'+name+'.webp'
  }
  const cleared=new Set()
  let state=model.initial(),round,selected,started=false,locked=false
  let spent=0,stamp=null,charge=null,maxTime=45
  const initialTime=api.relay?.time??45
  if(api.relay){state.score=api.relay.score;started=true;maxTime=initialTime}
  const remaining=()=>Math.max(0,initialTime+state.bonusTime-spent)
  const targets=()=>round.targets.filter(t=>!cleared.has(t.id))
  const label=kind=>prizes[kind][0]+' 과녁'
  const current=()=>round.targets[selected]
  function timer(){
    const left=remaining(),value=remainingLabel(left)
    game.dataset.remaining=left.toFixed(3)
    if(display.textContent!==value)display.textContent=value
    maxTime=Math.max(maxTime,left)
    meter.style.transform='scaleX('+left/maxTime+')'
    game.classList.toggle('arc-low',left<=10)
  }
  // Count real active time, independently of the animation's capped frame step.
  // A shot already in flight may still win time after the display reaches 0.
  function sync(now,active){
    if(started&&stamp!==null&&active)spent+=Math.max(0,now-stamp)/1000
    stamp=started&&active?Math.max(stamp??0,now):null
    if(started&&active)timer()
  }
  function launch(){
    sync(performance.now(),true)
    if(!remaining())return false
    if(!started){
      stamp=performance.now()
      started=true
      $('.arc-time span').textContent='남은 시간'
    }
    return true
  }
  function lock(value){
    locked=value
    picks.forEach((b,i)=>b.disabled=locked||cleared.has(i))
  }
  function select(id){
    if(!cleared.has(id))selected=id
    const t=current()
    const {n,range,wall,wind,preview}=round
    const level={n,range,wall,wind,preview,...t}
    Object.assign(game.dataset,level,{selected,round:n,targets:JSON.stringify(targets())})
    picks.forEach((el,i)=>el.setAttribute('aria-pressed',i===selected&&!cleared.has(i)))
    description.textContent=range+' m · 높이 '+t.height+' m · '+(wind?'바람 '+(wind<0?'←':'→')+Math.abs(wind).toFixed(1):'무풍')
    return level
  }
  function stats(){
    const {score,hits,bulls,combo,bonusTime,double,misses}=state
    Object.assign(game.dataset,{score,hits,bulls,combo,bonusTime,double,misses})
    $('.arc-score strong').textContent=format(score)+'점'
    $('.arc-score span').textContent=combo+' 콤보'
    $('.arc-wave span').textContent='제'+round.n+'세트  ·  '+round.title
    game.classList.toggle('arc-charged',double)
    $('.arc-chain span').textContent=double?'다음 명중 ×2':'세트 보너스 +100'
    $('.arc-chain b').textContent=cleared.size+' / 3'
    for(const [i,b] of picks.entries()){
      b.classList.toggle('arc-hit',cleared.has(i))
      b.querySelector('span').textContent=cleared.has(i)?'명중':prizes[round.targets[i].kind][1]
    }
    lock(locked)
    timer()
  }
  function load(){
    round=model.wave(api.relay?.difficulty||state.clears+1)
    cleared.clear()
    charge=null
    for(const [i,b] of picks.entries()){
      const t=round.targets[i],[name,reward,file,color]=prizes[t.kind]
      b.querySelector('img').src='art/'+file+'.webp'
      b.dataset.kind=t.kind
      b.style.setProperty('--prize',color)
      b.title=(i+1)+'번 '+name+' 과녁 · '+reward+' · 높이 '+t.height+' m'
      b.setAttribute('aria-label',b.title)
    }
    const level=select(1)
    stats()
    return level
  }
  function instruction(preview){
    if(!started)return '과녁을 고르고 발사! 첫 발부터 45초가 흘러요'
    if(preview.blocked)return '방패에 막혀요 · 각도를 더 높여 보세요'
    if(preview.end<1)return '더 멀리! 발사 세기를 높여 보세요'
    if(state.double&&targets().some(t=>t.kind==='star'))return '두 배 준비! 별을 노리면 보너스도 두 배'
    if(round.wall)return '높은 포물선으로 방패를 넘겨 보세요'
    if(round.wind)return '바람 반대쪽으로 조준하고 움직임을 예측하세요'
    if(round.n===2)return '보라색 과녁을 맞히면 다음 명중 점수가 두 배!'
    return '세 과녁을 모두 맞히면 100점 추가!'
  }
  function hitTest(x,y,clock){
    return targets().find(t=>Math.hypot(x-target(t,clock),y-t.height)<=t.radius*1.17)
  }
  function resolve(shot,elapsed){
    const res=model.resolve(round,cleared,shot,shot.start)
    const t=res.target
    if(res.hit)cleared.add(t.id)
    const finished=cleared.size===3
    const {state:next,points,seconds,multiplier}=model.award(state,res.hit?t.kind:null,res.bull,finished)
    state=next
    if(finished)api.relay?.pass(state.score,remaining())
    const text=seconds?'+'+seconds+'초':res.hit&&t.kind==='double'?'다음 ×2':multiplier===2?'×2 적용':''
    let note=''
    if(res.hit){
      note=(finished?'세트 완료!':res.bull?'정중앙!':label(t.kind)+' 명중!')+'  +'+format(points)+'점'+(text?'  ·  '+text:'')
      charge={at:elapsed,x:shot.impact.x,y:shot.impact.y,color:prizes[t.kind][3],text:'+'+format(points)+(text?'   '+text:'')}
    }
    const selectedNow=cleared.has(selected)&&!finished?targets()[0].id:selected
    const level=select(selectedNow)
    stats()
    return {res,level,note,points,finished}
  }
  function done(){
    const {hits,misses,record,bulls,clears,bonusTime,stars,doubles}=state
    api.done(state.score,'세트 완료 '+clears+'회 · '+(hits+misses)+'발 중 '+hits+'발 명중\n정중앙 '+bulls+'회 · 최고 '+record+'콤보\n시계 +'+bonusTime+'초 · 별 '+stars+'개 · 두 배 '+doubles+'개')
  }
  if(!api.relay)$('.arc-time span').textContent='첫 발부터'

  function draw(c,{cx,gy,scale,clock,elapsed,reduced,shot,transition}){
    const ring=(x,y,r,color,width)=>{
      c.beginPath();c.arc(x,y,r,0,Math.PI*2)
      c.strokeStyle=color;c.lineWidth=width;c.stroke()
    }
    c.save()
    for(const t of targets()){
      const image=images[t.kind],color=prizes[t.kind][3]
      const x=cx+scale*target(t,clock),y=gy+(2.25-t.height)*scale,r=scale*t.radius
      if(t.amplitude){
        c.beginPath()
        c.moveTo(cx+(t.center-t.amplitude)*scale,y);c.lineTo(cx+(t.center+t.amplitude)*scale,y)
        c.lineWidth=7;c.strokeStyle='#112242ce';c.stroke()
        c.lineWidth=2;c.strokeStyle=color;c.stroke()
      }
      if(!shot&&!transition&&t.id===selected){
        const pulse=reduced?0:1.6*Math.sin(elapsed*5)
        ring(x,y,r+4,'#07224de6',5)
        ring(x,y,r+4,'#fffaa3',2.3)
        const size=Math.min(12,r*.39)
        const v=y-r-6+Math.min(0,pulse)
        c.beginPath();c.moveTo(x,v);c.lineTo(x-size,v-size);c.lineTo(x+size,v-size);c.closePath()
        c.lineWidth=3;c.strokeStyle='#411e14';c.stroke()
        c.fillStyle='#ffff9e';c.fill()
      }
      c.save()
      c.shadowBlur=12;c.shadowColor='#211138'
      if(image.naturalWidth)c.drawImage(image,x-r*1.03,y-r*1.03,r*2.06,r*2.06)
      else{
        c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
        c.font='900 '+Math.max(9,r*.6)+'px system-ui'
        c.textAlign='center';c.textBaseline='middle';c.fillStyle='#131940'
        c.fillText(prizes[t.kind][0],x,y)
      }
      c.restore()
    }
    if(charge){
      const age=elapsed-charge.at
      if(age>=1.1)charge=null
      else{
        const y=gy+(2.25-charge.y)*scale-(reduced?8:age*scale*1.9)
        c.globalAlpha=Math.min(1,(1.1-age)*3)
        c.font='900 '+Math.min(32,Math.max(15,scale*.87))+'px system-ui, sans-serif'
        c.textBaseline='middle';c.textAlign='center';c.lineJoin='round'
        const edge=c.measureText(charge.text).width/2+6
        const x=Math.max(edge,Math.min(2*cx-edge,cx+charge.x*scale))
        c.lineWidth=6;c.strokeStyle='#0c1539';c.fillStyle=charge.color
        c.strokeText(charge.text,x,y);c.fillText(charge.text,x,y)
      }
    }
    c.restore()
  }
  return {load,select,hitTest,lock,instruction,launch,resolve,draw,sync,remaining,done,
    next:()=>cleared.size===3,available:id=>!!round.targets[id]&&!cleared.has(id)}
}
})()
