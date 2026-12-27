'use strict'
window.createRaidView=function(game,api){
  const run=window.createChallengeRun(api.relay),s=run.state
  const $=selector=>game.querySelector(selector)
  const fmt=n=>n.toLocaleString('ko-KR')
  const hint=$('.qh-hint'),fire=$('.qh-fire'),info=$('.qh-info'),meter=$('.qh-meter')
  const boss=new Image()
  boss.src='art/raid-boss.webp'
  game.classList.add('raid-game')
  $('.qh-shield').remove()
  $('.qh-panel').insertAdjacentHTML('afterbegin',
    '<div class="raid-hud"><img src="art/arc-clock.webp" alt=""><div class="raid-time"><span>첫 조작부터</span><strong>60초</strong></div>'+
    '<div class="raid-total"><strong>0점</strong><span>0 콤보</span></div><div class="raid-countdown"><i></i></div></div>')
  $('.qh-view').insertAdjacentHTML('beforeend','<div class="raid-gain" hidden></div>')
  const gain=$('.raid-gain'),time=$('.raid-time strong'),bar=$('.raid-countdown i')
  const dials=Array.from(game.querySelectorAll('.qh-dial')).slice(0,2)
  for(const dial of dials){
    const slider=dial.querySelector('input')
    const track=document.createElement('span')
    track.className='raid-slider'
    slider.before(track)
    track.append(slider)
  }
  let level,aim,until=0,peak=60
  const targets=()=>level.n%3===0?2:1
  api.help('차원사냥꾼이 양자가 지나는 문을 기록해 띠가 사라졌어요. 관측 강도는 그 문을 지난 양자의 경로를 기록할 확률이에요. 한쪽이라도 100%면 두 경로가 구별돼 간섭이 사라져요. 강도를 낮추면 새로 쏘는 양자에서 띠가 살아나요.\n\n간섭 계수를 금빛 구간에 넣으세요. 3단계부터는 사냥꾼을 추적할 수 있도록 각 문의 관측 강도도 표시된 최소값 이상으로 유지하세요. 금빛 점선은 정밀 보너스를 받는 목표 무늬예요.\n\n← →로 두 문 또는 왼쪽, A D로 오른쪽을 조절해요. Shift를 누르면 5%p씩 바뀌어요. F로 500개를 시험하고 Space로 2,000개를 쏴 복구하세요. 발사할 때마다 새 판을 씁니다. 점수는 표시된 계수와 추적 조건으로 정해요.\n\n첫 조절·힌트·발사부터 60초예요. 종료 전에 쏜 양자는 끝까지 판정해요. 3·6·9단계 복구 시 6초씩 추가돼요. 복구 100점, 3단계마다 대장 격퇴 200점, 목표 계수에 정확히 맞추면 50점 추가예요. 연속 성공하면 최대 100점까지 20점씩 더 받아요. 힌트는 이번 단계 점수를 절반으로 줄여요. 복구 실패 시 콤보가 끊기고 30점을 잃어요.')
  function timer(){
    const left=s.remaining
    const label=(left>10?Math.ceil(left):Math.ceil(left*10)/10)+'초'
    if(time.textContent!==label)time.textContent=label
    game.dataset.remaining=left.toFixed(3)
    peak=Math.max(peak,left)
    bar.style.transform='scaleX('+left/peak+')'
    game.classList.toggle('raid-low',left<=10)
  }
  function stats(){
    const {score,combo,hits,misses,bonusTime}=s
    Object.assign(game.dataset,{score,combo,hits,misses,bonusTime})
    $('.raid-total strong').textContent=fmt(score)+'점'
    $('.raid-total span').textContent=combo+' 콤보'
    timer()
  }
  function load(n){
    if(api.relay)$('.raid-time span').textContent='남은 시간'
    level=window.raid.round(n)
    aim=null
    game.dataset.level=JSON.stringify(level)
    game.classList.toggle('raid-boss',n%3===0)
    $('header small').textContent=n+'단계'+(n%3===0?' · 대장'+(!api.relay&&n<=9?' +6초':''):'')
    $('header strong').textContent=level.title
    $('.qh-tools span').innerHTML='<i></i>목표 '+level.goal+'%'
    meter.querySelector('span').textContent=level.need+'~'+level.max+'%'
    meter.style.setProperty('--start',level.need+'%')
    meter.style.setProperty('--span',(level.max-level.need)+'%')
    meter.style.setProperty('--center',level.goal+'%')
    dials.forEach((dial,i)=>{
      const min=i?level.minRight:level.minLeft
      dial.classList.toggle('raid-min',min>0)
      dial.style.setProperty('--min',min/100)
      dial.classList.remove('raid-aim')
    })
    stats()
    return level
  }
  function begin(){
    if(!s.started)$('.raid-time span').textContent='남은 시간'
    gain.hidden=true
    return run.begin(performance.now())
  }
  function tick(now,active,clock){
    run.sync(now,active)
    if(active&&s.started){
      timer()
      if(clock>=until&&!gain.hidden)gain.hidden=true
    }
  }
  function guide(settings){
    aim=window.raid.solve(level,settings)
    dials.forEach((dial,i)=>{
      dial.style.setProperty('--goal',(i?aim.right:aim.left)/100)
      dial.classList.add('raid-aim')
    })
  }
  function controls(j,busy,clear){
    meter.classList.toggle('met',j.bandOK)
    meter.querySelector('i').style.width=j.power+'%'
    meter.querySelector('strong').textContent=j.power+'%'
    hint.disabled=busy||clear||!!aim||j.win
    hint.textContent=aim?'힌트 적용':'힌트 ×½'
    hint.title='추천 관측 강도 표시 · 이번 단계 점수 절반'
    fire.disabled=$('.qh-test').disabled=busy||clear
    const points=run.projected(targets(),Number(j.exact),!!aim)
    fire.querySelector('small').textContent=clear?'복구 성공':busy?'검출 중':j.win?(j.exact?'★ ':'')+'+'+points+'점':'2,000개'
  }
  function message(j,count,clear){
    if(clear){info.textContent=(j.exact?'정밀 복구! ':'복구 성공! ')+gain.textContent;return}
    if(j.win){
      info.textContent=(j.exact?'★ 목표 무늬 일치! ':'조건 달성! ')+'복구 발사로 '+(targets()===2?'대장':'사냥꾼')+'을 격퇴하세요.'
      return
    }
    const prefix=count===2000?'복구 실패! ':count?'시험 완료! ':''
    let tip
    if(aim)tip='힌트　'+(level.linked?'두 문 '+aim.left+'%':'왼쪽 '+aim.left+'% · 오른쪽 '+aim.right+'%')
    else if(!j.leftOK||!j.rightOK)tip=(!j.leftOK&&!j.rightOK?'양쪽':!j.leftOK?'왼쪽':'오른쪽')+' 관측을 높여 최소 추적 강도를 확보하세요.'
    else if(j.power>level.max)tip='띠가 너무 선명해요. 관측 강도를 높여 간섭을 줄이세요.'
    else if(level.n===1)tip='두 문 관측을 낮춰 간섭 계수를 60% 이상으로 올리세요.'
    else if(j.power===0)tip='100%로 기록하는 문의 관측 강도를 낮춰 띠를 되살리세요.'
    else tip='관측을 더 낮춰 간섭 계수를 금빛 구간까지 올리세요.'
    info.textContent=prefix+tip
  }
  function land(j,clock){
    const {points,seconds}=run.settle(j.win,Number(j.exact),targets(),!!aim)
    stats()
    gain.classList.toggle('raid-miss',!j.win)
    gain.textContent=j.win?'+'+points+'점'+(seconds?'  +6초':''):points?'−30점':'다시 조절!'
    gain.hidden=false
    until=clock+1550
  }
  function finish(trials){
    api.done(s.score,s.hits+'단계 복구 · 대장 '+Math.floor(s.hits/3)+'회 격퇴\n최고 '+s.best+'콤보 · 정밀 복구 '+s.exact+'회\n시험 '+trials+'회 · 실패 '+s.misses+'회 · 추가 시간 +'+s.bonusTime+'초')
  }
  return {load,begin,tick,guide,controls,message,land,finish,boss,expired:()=>s.remaining<=0}
}
