'use strict'
window.createSurfView=function(tank,api){
  const {create,kind,precise}=window.surfRun
  const run=create(api.relay),s=run.state
  const $=sel=>tank.querySelector(sel)
  const format=n=>n.toLocaleString('ko-KR')
  const names={sun:'강하게',moon:'약하게',gem:'중간'}
  const art={}
  for(const k of Object.keys(names)){
    art[k]=new Image()
    art[k].src='art/surf-'+k+'.webp'
  }
  const hint=$('.wt-hint'),scan=$('.wt-scan')
  tank.classList.add('surf-game')
  $('.wt-lab').hidden=true
  $('.wt-num').remove()
  $('.wt-copy').insertAdjacentHTML('afterend',
    '<div class="surf-time"><span>첫 조작부터</span><strong>60초</strong><div><i></i></div></div>'+
    '<div class="surf-total"><strong></strong><span></span></div>')
  $('.wt-sea').insertAdjacentHTML('beforeend','<div class="surf-gain" hidden></div>')
  const clock=$('.surf-time strong'),bar=$('.surf-time i'),status=$('.wt-copy div')
  const popup=$('.surf-gain'),legend=$('.wt-legend')
  const steps=tank.querySelectorAll('[data-step]')
  let peak=60,level,aim,earnedUntil=0
  api.help('← →로 파장을, A와 D로 두 문 간격을 조절하세요. Shift를 함께 누르면 4 m씩 바뀌어요. 화면의 막대와 − ＋ 버튼도 쓸 수 있어요.\n\n태양은 강하게, 달은 약하게, 보석은 중간 세기로 맞추세요. 흰 눈금이 모두 금빛 구간에 들면 스페이스바나 발사 버튼을 누르세요. 부표 밑 화살표는 필요한 물결 세기 변화를 가리켜요.\n\n첫 조작부터 60초예요. 3·6·9단계를 통과하면 6초씩 더 받아요. 시간 안에 쏜 마지막 물결도 점수에 들어가요.\n\n부표당 100점, 정밀 조절은 개당 50점 추가예요. 태양은 98% 이상, 달은 2% 이하, 보석은 48~52%가 정밀 구간이에요. 연속 성공하면 최대 100점까지 20점씩 더 받아요. 힌트를 쓰면 이번 단계 점수는 절반이에요. 실패하면 30점을 잃고 콤보가 끊겨요.')
  function timer(){
    const left=s.remaining
    const label=(left>10?Math.ceil(left):Math.ceil(left*10)/10)+'초'
    if(clock.textContent!==label)clock.textContent=label
    peak=Math.max(left,peak)
    bar.style.transform='scaleX('+left/peak+')'
    tank.dataset.remaining=left.toFixed(3)
    tank.classList.toggle('surf-low',left<=10)
  }
  function stats(){
    const {score,combo,hits,misses,bonusTime}=s
    Object.assign(tank.dataset,{score,combo,hits,misses,bonusTime})
    $('.surf-total strong').textContent=format(score)+'점'
    $('.surf-total span').textContent=combo+' 콤보'
    timer()
  }
  function begin(){
    if(!s.started)$('.surf-time span').textContent='남은 시간'
    popup.hidden=true
    return run.begin(performance.now())
  }
  function tick(now,active,time){
    run.sync(now,active)
    if(!active)return true
    if(s.started)timer()
    if(!popup.hidden&&time>=earnedUntil)popup.hidden=true
    return s.remaining>0
  }
  function load(n,wave,gap){
    level=window.surf.round(n,wave,gap)
    aim=null
    tank.dataset.targets=JSON.stringify(level.targets)
    $('.wt-copy strong').textContent=n+'단계 · '+level.title
    if(api.relay)$('.surf-time span').textContent='남은 시간'
    legend.innerHTML=api.relay?'종합 챌린지':n<=9?'<img src="art/arc-clock.webp" alt="">'+(Math.ceil(n/3)*3)+'단계 통과 <b>+6초</b>':'추가 시간 소진'
    tank.querySelectorAll('.wt-dial').forEach(el=>el.classList.remove('surf-guided'))
    stats()
    return level
  }
  function decorate(){
    level.targets.forEach((target,i)=>{
      const k=kind(target),card=$('.wt-targets').children[i]
      card.dataset.kind=k
      card.querySelector('b').insertAdjacentHTML('beforebegin','<img src="art/surf-'+k+'.webp" alt="">')
      card.querySelector('b').insertAdjacentHTML('afterend','<span>'+names[k]+'</span>')
    })
  }
  function controls(busy,clear){
    scan.disabled=busy||clear
    hint.disabled=busy||clear||!!aim
    hint.textContent=aim?'힌트 적용':'힌트 ×½'
    hint.title='가까운 해법 보기 · 이번 단계 점수 절반'
    for(const b of steps)b.disabled=busy||clear
    scan.textContent=busy?'전달 중…':clear?'성공!':'물대포 발사'
  }
  function guide(wave,gap){
    aim=window.tides.solve(level,wave,gap)
    for(const el of tank.querySelectorAll('input[type=range]')){
      const dial=el.parentElement
      dial.classList.add('surf-guided')
      const pct=(aim[el.name]-el.min)/(el.max-el.min)
      dial.style.setProperty('--goal','calc('+(100*pct)+'% + '+((.5-pct)*22)+'px)')
    }
  }
  function measure(values,lit){
    const all=lit===values.length
    let exact=0
    level.targets.forEach((target,i)=>{
      const v=values[i],mark=v<target.min?'↑':v>target.max?'↓':'✓'
      const perfect=precise(target,v)
      if(perfect)exact++
      $('.wt-targets').children[i].classList.toggle('surf-exact',perfect)
      $('.wt-labels').children[i].textContent='ABC'[i]+' '+(perfect?'★':mark)
    })
    $('.wt-score').textContent='정밀 '+exact+' / '+values.length
    if(!scan.disabled){
      hint.disabled=all||!!aim
      scan.textContent=all?'발사  +'+run.projected(values.length,exact,!!aim)+'점':'물대포 발사'
    }
  }
  function prompt(lit){
    const total=level.targets.length
    if(lit===total)status.textContent='모든 부표가 목표에 들어왔어요. 발사!'
    else if(aim)status.textContent='파장 '+aim.wave+' m · 간격 '+aim.gap+' m · 점수 ½'
    else if(!s.started)status.textContent='파장이나 간격을 바꿔 물결을 키우세요'
    else if(total===1)status.textContent=['세기를 높여 보세요','세기를 낮춰 보세요','금빛 구간에 맞춰 보세요'][level.n-1]
    else status.textContent=lit+' / '+total+' 성공 범위 · 한 번에 맞추세요'
  }
  function land(success,values,time){
    const exact=level.targets.filter((t,i)=>precise(t,values[i])).length
    const {points,seconds}=run.settle(success,exact,values.length,!!aim)
    stats()
    popup.hidden=false
    popup.classList.toggle('surf-miss',!success)
    popup.textContent=success?(exact?'정밀 ×'+exact+'  ':'')+'+'+points+'점'+(seconds?'  +6초':''):
      '다시 조절!'+(points?'  −30점':'')
    status.textContent=success?level.n+'단계 성공!':'화살표를 보고 세기를 조절하세요'
    earnedUntil=time+(seconds?1.8:1.25)
  }
  function finish(){
    api.done(s.score,s.hits+'단계 통과 · '+(s.hits+s.misses)+'회 발사\n최고 '+s.best+'콤보 · 정밀 조절 '+s.exact+'회\n추가 시간 +'+s.bonusTime+'초')
  }
  const image=t=>art[kind(t)]
  return {load,decorate,begin,guide,controls,measure,prompt,tick,land,finish,image}
}
