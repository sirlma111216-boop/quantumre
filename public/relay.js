'use strict'
;(()=>{
  function shuffle(last,random=Math.random){
    const deck=[7,8,9,10,11]
    for(let i=4;i>0;i--){
      const j=Math.floor(random()*(i+1))
      ;[deck[i],deck[j]]=[deck[j],deck[i]]
    }
    if(deck[0]===last)[deck[0],deck[1]]=[deck[1],deck[0]]
    return deck
  }
  if(typeof module!=='undefined')module.exports={shuffle}
  if(typeof window==='undefined')return
  window.startRelay=function(root,stage,api){
    const games={
      7:[window.startCannon,'대포','과녁 세 개를 모두 맞히세요. 과녁을 누른 뒤 각도와 세기를 조절하고 Space로 발사하세요. 시계는 5초 추가예요.'],
      8:[window.startWater,'물대포','파장과 문 간격으로 모든 부표를 금빛 구간에 넣고 Space로 발사하세요.'],
      9:[window.startPulse,'어둠의 띠','파장과 문 간격을 조절하고 R로 연사해 수집기를 채우세요. 추천 확률을 넘기면 두 배로 빨라져요.'],
      10:[window.startHunt,'차원사냥꾼','관측 강도를 낮춰 간섭 계수를 금빛 구간에 넣으세요. 최소 추적 조건을 지키고 Space로 복구하세요.'],
      11:[window.startMatch,'간섭무늬','황금색 목표와 하늘색 곡선을 겹치고 Space로 복원하세요. 파장과 문 간격은 띠 사이 거리, 관측은 선명도, 위상은 위치를 바꿔요.']
    }
    let deck=[],order,id,passed=0,score=0,time=120,stop,frame,closed=false,waiting=false
    const title=()=>Math.floor(passed/5)+1+'회전 · '+(passed%5+1)+'/5 · '+games[id][1]
    const finish=points=>{
      if(closed||waiting)return
      closed=true
      api.done(points,'미션 '+passed+'개 성공 · '+Math.floor(passed/5)+'회전 완주\n마지막 종목 · '+games[id][1])
    }
    function load(){
      if(!deck.length){deck=shuffle(id);order=deck.slice()}
      id=deck.shift()
      const [init,name,help]=games[id]
      const difficulty=[1,3,5,7,9][Math.floor(passed/5)]??11+Math.floor((passed-25)/5)
      root.dataset.relay=id
      root.dataset.passed=passed
      root.dataset.difficulty=difficulty
      api.title(title(),order,passed%5)
      api.help(help+'\n\n120초 동안 다섯 종목을 무작위 순서로 한 번씩 도전해요. 종목별 점수와 남은 시간이 이어지고 콤보는 새로 시작해요. 처음 세 바퀴는 완주할 때마다 15초를 더 받아요. Esc로 멈출 수 있어요.')
      stop=init(root,id,{...api,paused:()=>closed||waiting||api.paused(),help:()=>{},done:finish,
        relay:{time,score,difficulty,pass}})
    }
    function pass(points,left){
      if(waiting||closed)return
      waiting=true
      passed++
      const bonus=passed%5===0&&passed<=15?15:0
      time=left+bonus
      score=points
      const banner=document.createElement('div')
      banner.className='relay-win'
      banner.setAttribute('role','status')
      banner.textContent=deck.length?games[id][1]+' 성공!  다음 → '+games[deck[0]][1]:
        '한 바퀴 완주! 난이도 상승'+(bonus?'  +15초':'')
      root.append(banner)
      let last=null,age=0
      function next(now){
        if(closed)return
        if(api.paused())last=null
        else{age+=last===null?0:now-last;last=now}
        if(age<950){frame=requestAnimationFrame(next);return}
        waiting=false
        if(time<=0){banner.remove();finish(score);return}
        stop()
        root.replaceChildren()
        load()
      }
      frame=requestAnimationFrame(next)
    }
    load()
    return ()=>{closed=true;cancelAnimationFrame(frame);stop?.();delete root.dataset.relay;delete root.dataset.passed;delete root.dataset.difficulty}
  }
})()
