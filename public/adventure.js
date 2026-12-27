(() => {
'use strict'
const root = document.querySelector('#playfield')
const panel = document.querySelector('#panel')
const bar = document.querySelector('#bar')
const titles = ['', '성문 돌파', '물결의 비밀', '어둠의 띠', '차원사냥꾼의 습격', '사라진 간섭무늬', '자유 실험실', '대포 챌린지', '물대포 챌린지', '어둠의 띠 챌린지', '차원사냥꾼의 습격 챌린지','사라진 간섭무늬 챌린지','종합 챌린지']
const challenges={
  7:{action:'arcade',key:'arcadeScore',scene:'courtyard',symbol:'star'},
  8:{action:'surf',key:'surfScore',scene:'water-lagoon',symbol:'tide'},
  9:{action:'pulse',key:'pulseScore',scene:'quantum-station',symbol:'atom'},
  10:{action:'raid',key:'raidScore',scene:'quantum-station',symbol:'shield',label:'차원사냥꾼 챌린지'},
  11:{action:'prism',key:'prismScore',scene:'prism-gate',symbol:'prism',label:'간섭무늬 챌린지'},
  12:{action:'relay',key:'relayScore',scene:'prism-gate',symbol:'star'}
}
const highScore = n => Math.max(0,Number(read(challenges[n].key))||0)
const pastScore = () => Math.max(0,Number(read('ballisticScore'))||0)
const badges = ['gun-brass','water-buoy','hero-orbit','dimension-hunter','prism-gate','quantum-emitter']
const badge = i => '<img class="a-badge" src="art/'+badges[i]+'.webp" alt="">'
const quests = ['', '두 성문 너머의 표적을 맞혀라', '물대포로 부표마다 다른 세기의 물결을 보내라', '파장과 문 간격을 조절해 목표 구역에 양자를 모아라', '관측 강도를 조절해 간섭무늬를 복구하고 사냥꾼을 막아라', '여섯 무늬를 재현해 마지막 차원문을 열어라', '공·물결·양자로 실험하고 세 가지 결과를 비교해 봐']
const insights = ['', '공 하나는 한 문만 지나가. 두 문을 모두 열면 각 문을 지난 공의 자국이 한 판에 모여.',
  '물결의 마루와 골이 만나면 진동이 작아져. 문 하나를 닫았는데 오히려 부표가 더 크게 움직일 수도 있어!',
  '양자는 한 번에 한 점으로 검출돼. 같은 조건에서 많이 모으면 두 경로의 가능성이 간섭한 무늬가 드러나.',
  '어느 문을 지났는지 구별할 수 있는 기록이 남으면 간섭이 약해져. 사람이 기록을 읽지 않아도 그래.',
  '차원문이 열렸어! 점이 찍힌 자리는 매번 달라도, 같은 조건에서 많은 점을 모으면 같은 확률분포가 드러나.']
const symbols = {
  prism:'<path d="M12 2 2 12l10 10 10-10Z M12 2 8 12l4 10 4-10Z M2 12h20"/>',
  shield:'<path d="M12 2 3 6v5q0 7 9 11 9-4 9-11V6Z"/><path d="M6.5 11q5.5-7 11 0-5.5 7-11 0Z"/><circle cx="12" cy="11" r="1.5" fill="currentColor"/>',
  tide:'<path d="M2 6q2.5-3 5 0t5 0 5 0 5 0M2 12q2.5-3 5 0t5 0 5 0 5 0M2 18q2.5-3 5 0t5 0 5 0 5 0"/>',
  atom:'<ellipse cx="12" cy="12" rx="11" ry="4.3"/><ellipse cx="12" cy="12" rx="11" ry="4.3" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="11" ry="4.3" transform="rotate(-60 12 12)"/><circle cx="12" cy="12" r="1.7" fill="#ffdf62" stroke="none"/>',
  play:'<path fill="currentColor" d="M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z"/>',
  list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1" stroke-width="2.7"/>',
  sound:'<path d="M11 4 6 8H3v8h3l5 4zM15 8a5 5 0 0 1 0 8M18 4a10 10 0 0 1 0 16"/>',
  mute:'<path d="M11 4 6 8H3v8h3l5 4zM16 9l6 6m0-6-6 6"/>',
  full:'<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/>',
  small:'<path d="M8 4v5H3m18 0h-5V4M3 15h5v5m8 0v-5h5"/>',
  help:'<path d="M8 8a4 4 0 1 1 6 3.45q-2 1-2 3M12 18.5v.3" stroke-width="2.7"/>',
  home:'<path d="m2 11 10-9 10 9M4 10v11h6v-7h4v7h6V10"/>',
  next:'<path d="m9 5 7 7-7 7"/>',
  close:'<path d="M5 5l14 14M5 19 19 5"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  film:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m10 9 5 3-5 3z" fill="currentColor"/>',
  reset:'<path d="M4 11a8 8 0 1 1 1.6 6M4 4v7h7"/>',
  star:'<path d="m12 2 3 6.4 7 1-5 5 1.2 7L12 18l-6.2 3.4 1.2-7-5-5 7-1Z" fill="currentColor"/>',
  lab:'<path d="M8 3h8m-6 0v7L3 20q0 1 1 1h16q1 0 1-1l-7-10V3M7 15h10"/>',
  book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>'
}
const icon = name => '<svg class="a-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9">'+symbols[name]+'</svg>'
const btn = (id, text, sym, kind='') => '<button type="button" data-act="'+id+'" class="a-btn '+kind+'">'+(sym?icon(sym):'')+text+'</button>'
const round = (id, label, sym=id) => '<button type="button" class="a-round" data-act="'+id+'" title="'+label+'" aria-label="'+label+'">'+icon(sym)+'</button>'
const read = k => { try { return localStorage.getItem('adventure2.'+k) } catch { return null } }
const save = (k,v) => { try { localStorage.setItem('adventure2.'+k,v) } catch {} }
const best = n => Math.max(0,Math.min(3,Number(read(n))||0))
const total = () => titles.slice(1,6).reduce((v,_,i)=>v+best(i+1),0)
const stars = n => '<span class="a-stars" aria-label="별 '+n+'개">'+[1,2,3].map(i=>'<i class="'+(i<=n?'lit':'')+'">'+icon('star')+'</i>').join('')+'</span>'
let muted = read('muted')==='1', stage=0, cleanup, locked=false, helpText='', finished=false
const bg = new Audio(), voice = new Audio()
bg.loop=true
bg.volume=.1
const fx = {}
const play = a => a.play().catch(()=>{})
function sound(type) {
  if (muted || document.hidden) return
  const files = {shot:'s1178',hit:'s132',miss:'s113',win:'s1180',click:'s1170'}
  if (!files[type]) return
  const a = fx[type] ||= new Audio('audio/'+files[type]+'.mp3')
  a.volume=type==='click'?.1:.24
  a.currentTime=0
  play(a)
}
function syncAudio() {
  if (muted || document.hidden || panel.open || !stage) bg.pause()
  else play(bg)
  if(muted || document.hidden || panel.open) {
    Object.values(fx).forEach(a=>a.pause())
    voice.pause()
  }
}
let relayTitle='',relayProgress=''
function header() {
  const left = stage ? round('pause','일시 정지')+'<div class="a-name"><b>'+(challenges[stage]?icon(challenges[stage].symbol):stage===6?'LAB':'0'+stage)+'</b>'+ (stage===12&&relayTitle?relayTitle:titles[stage])+'</div>' :
    '<div class="a-brand">'+icon('atom')+'<span>QUANTUM <b>EDU</b></span></div>'
  bar.innerHTML=left+(stage===12?relayProgress:'')+'<div class="a-spacer"></div>'+
    (!stage?'<button data-act="log" class="a-count" aria-label="탐험 기록">'+icon('star')+total()+' <small>/ 15</small></button>':'')+
    (!stage?round('film','실험 영상'):'')+round('help','게임 방법')+round('audio',muted?'소리 켜기':'소리 끄기',muted?'mute':'sound')+
    (document.fullscreenEnabled?round('full',document.fullscreenElement?'전체 화면 종료':'전체 화면',document.fullscreenElement?'small':'full'):'')
}
function dismiss(resume=true) {
  voice.pause()
  panel.querySelector('video')?.pause()
  panel.close()
  panel.replaceChildren()
  locked=false
  if(resume)syncAudio()
}
function modal(title, body, fixed=false, style='') {
  locked=fixed
  panel.className=style
  panel.innerHTML=(fixed?'':round('close','닫기'))+'<h2 id="panel-title">'+title+'</h2>'+body
  if (!panel.open) panel.showModal()
  panel.scrollTop=0
  syncAudio()
  panel.querySelector('.a-gold')?.focus({preventScroll:true})
}
function reset(n) {
  cleanup?.()
  cleanup=null
  root.replaceChildren()
  stage=n
  finished=false
  helpText=''
  dismiss(!n)
  document.body.className=n?'in-stage':'at-home'
  header()
}
function home() {
  reset(0)
  root.innerHTML='<div class="a-night" aria-hidden="true"></div>'+
    '<section class="a-hero"><h1><span>퀀텀의</span><strong>양자 대모험<em>2</em></strong></h1>'+
    '<div class="a-tag">사라진 간섭무늬</div>'+
    '<div class="a-main">'+btn('start',total()&&total()<15&&titles.slice(1,6).some((_,i)=>!best(i+1))?'이어하기':'모험 시작','play','a-gold')+
    btn('map','미션 선택','list')+'</div></section>'+
    '<nav class="a-links">'+Object.entries(challenges).filter(([id])=>id!=='12').map(([id,ch])=>btn(ch.action,ch.label||titles[id],ch.symbol)).join('')+
    btn('s6','자유 실험실','lab')+'</nav>'+btn('relay','종합 챌린지','star','relay-link')
  const sky=root.querySelector('.a-night')
  for(let i=0;i<44;i++){
    const star=document.createElement('i')
    star.style.cssText='left:'+Math.random()*98+'%;top:'+Math.random()*90+'%;animation-delay:-'+Math.random()*4+'s'
    sky.append(star)
  }
}
function begin(n) {
  // A page opened during deployment can have the previous index and a new
  // mission menu. Fetch the whole game once before replacing the playfield.
  const init=[null,window.startCannon,window.startWater,window.startBands,window.startHunt,window.startMatch,window.startLab,window.startCannon,window.startWater,window.startPulse,window.startHunt,window.startMatch,window.startRelay][n]
  const models={3:window.fringes,4:window.observation,5:window.resonance,6:window.observation&&window.resonance&&window.laboratory,
    9:window.pulse&&window.pulseRun&&window.bandScene,
    10:window.observation&&window.raid&&window.createChallengeRun&&window.createRaidView,
    11:window.resonance&&window.prism&&window.createChallengeRun,
    12:window.prism&&window.raid&&window.pulseRun&&window.createChallengeRun&&window.createSurfView&&window.createChallenge}
  if(!init||(n in models&&(!models[n]||!window.quanta))||(n===7&&(!window.arcade||!window.createChallenge))||
    (n===8&&(!window.tides||!window.surf||!window.surfRun?.create||!window.createSurfView))){
    const url=new URL(location.href)
    const key=n===3?'reloadBands':'reloadMission'+n
    if(!url.searchParams.has(key)){
      url.searchParams.set('mission',String(n))
      url.searchParams.set(key,'1')
      location.replace(url.href)
      return
    }
    home()
    modal('미션을 열 수 없어요','<p>게임 파일이 모두 로드되지 않았어요. 연결 상태를 확인하고 다시 열어 주세요.</p>'+
      btn('reload','다시 열기','reset','a-gold'))
    return
  }
  reset(n)
  bg.src='audio/'+['','s1188','s1188','s94','s118','s118','s94','s1188','s1188','s94','s118','s118','s94'][n]+'.mp3'
  syncAudio()
  cleanup=init(root,n,{
    paused:()=>panel.open||document.hidden||stage!==n,
    title:(t,order,current)=>{
      relayTitle=t
      relayProgress='<div class="relay-progress" aria-hidden="true">'+order.map((id,i)=>
        '<span class="'+(i===current?'now':i<current?'won':'')+'">'+badge(id-7)+'</span>').join('')+'</div>'
      header()
    },
    help:t=>helpText=t,
    sound,
    done:(score,summary)=>{
      if(stage!==n || finished)return
      finished=true
      if(challenges[n]){
        const prev=highScore(n)
        panel.style.setProperty('--scene','url(art/'+challenges[n].scene+'.webp)')
        save(challenges[n].key,Math.max(prev,score))
        modal(score>prev?'최고 기록 갱신!':'도전 완료!', '<strong class="a-points">'+score.toLocaleString()+'점</strong><p class="a-summary"></p><p>개인 최고 '+Math.max(prev,score).toLocaleString()+'점</p><div class="a-actions">'+btn('retry','다시 도전','reset','a-gold')+btn('home','처음 화면','home')+'</div>',true,'a-complete arc-result')
        panel.querySelector('.a-summary').textContent=summary
        sound('win')
        return
      }
      const earned=Math.min(3,Math.max(1,Math.floor(score)||1))
      save(n,Math.max(earned,best(n)))
      const end=n===5
      modal(end?'사건 해결!':'미션 성공!',stars(earned)+'<p class="a-summary"></p>'+
        '<div class="a-note">'+insights[n]+'</div>'+
        '<div class="a-actions">'+btn(end?'log':'s'+(n+1),end?'탐험 기록':'다음 미션','next','a-gold')+btn('retry','다시 도전','reset')+round('home','처음 화면')+'</div>',true,'a-complete')
      panel.querySelector('.a-summary').textContent=summary||titles[n]
      panel.style.setProperty('--scene', 'url(art/'+['','courtyard','water-lagoon','quantum-station','quantum-station','prism-gate'][n]+'.webp)')
      sound('win')
    }
  })
}
function map() {
  modal('미션 선택','<div class="a-list">'+titles.slice(1,7).map((name,i)=>
    '<button data-act="s'+(i+1)+'">'+badge(i)+'<span>'+(i===5?'':'0'+(i+1)+'　')+name+'<small>'+quests[i+1]+'</small></span>'+
    (i<5?stars(best(i+1)):'')+icon('next')+'</button>').join('')+'</div>'+ (stage?btn('home','처음 화면','home'):''))
}
function log() {
  modal('탐험 기록 · '+total()+' / 15','<div class="a-list a-log">'+titles.slice(1,6).map((name,i)=>
    '<button data-act="s'+(i+1)+'"><span>'+name+' '+stars(best(i+1))+'<small>'+(best(i+1)?insights[i+1]:quests[i+1])+'</small></span>'+icon('next')+'</button>').join('')+'</div>'+
    '<p class="a-tiny">이 브라우저의 최고 기록<br>'+Object.keys(challenges).map(n=>titles[n]+' '+highScore(n).toLocaleString()+'점').join('<br>')+'</p><div class="a-actions">'+btn('s6','자유 실험실','lab','a-gold')+btn('home','처음 화면','home')+'</div>',finished)
}
function pause() {
  if(!stage||panel.open)return
  modal('잠시 멈춤','<p>'+titles[stage]+'</p><div class="a-actions">'+btn('close','계속하기','play','a-gold')+btn('retry','다시 시작','reset')+btn('map','미션 선택','list')+btn('home','처음 화면','home')+'</div>')
}
function start() {
  const next = titles.slice(1,6).findIndex((_,i)=>!best(i+1))+1
  if(next>1){begin(next);return}
  modal('퀀텀의 구조 요청','<div class="a-intro"><img src="art/hero-orbit.webp" alt="퀀텀"><p>성 뒤에 있던 빛의 띠가 사라졌어!<br>차원사냥꾼이 무슨 짓을 한 걸까?</p></div><div class="a-note">먼저 여섯 과녁을 차례로 맞혀 보자. 과녁을 누르면 좌우 방향이 바뀌어. 포신 각도와 세기를 직접 조절해 공을 날려 봐!</div>'+btn('s1','성문으로 출발','play','a-gold'))
  if(!muted){voice.src='audio/0-1.mp3';play(voice)}
}
const actions = {
  reload:()=>location.reload(),
  arcade:()=>modal('대포 챌린지',
    '<div class="arc-intro-score">첫 발부터 45초 · 최고 '+highScore(7).toLocaleString()+'점</div>'+
    '<div class="arc-prizes">'+
      [['clock','시계','+5초'],['star','별','+200점'],['double','두 배','다음 명중 ×2']].map(([art,name,reward])=>
        '<div><img alt="" src="art/arc-'+art+'.webp"><b>'+name+'</b><span>'+reward+'</span></div>').join('')+'</div>'+
    '<div class="a-note">과녁을 누르거나 1·2·3 키로 방향을 정하세요. 포신 각도와 세기를 조절해 십자선을 맞추고 발사!<br><br>세 과녁을 모두 맞히면 100점을 더 받고 더 어려운 세트가 열려요. 시계로 최대 30초를 더 벌 수 있어요.</div>'+
    (pastScore()?'<p class="a-tiny">이전 단일 과녁 기록 '+pastScore().toLocaleString()+'점</p>':'')+
    btn('s7','도전 시작','play','a-gold'),false,'arc-intro'),
  surf:()=>modal('물대포 챌린지',
    '<div class="arc-intro-score">제한 시간 60초 · 최고 '+highScore(8).toLocaleString()+'점</div>'+
    '<div class="arc-prizes">'+
      [['moon','달','약하게'],['sun','태양','강하게'],['gem','보석','중간 세기']].map(([art,name,goal])=>
        '<div><img alt="" src="art/surf-'+art+'.webp"><b>'+name+' 부표</b><span>'+goal+'</span></div>').join('')+'</div>'+
    '<div class="a-note">파장과 두 문 간격을 조절해 부표마다 흰 표시를 금빛 구간에 맞추세요. 모두 맞으면 물대포를 발사하세요!<br><br>첫 조작부터 시간이 흘러요. 3·6·9단계를 통과할 때마다 6초를 더 받아요. 연속으로 성공하면 콤보 점수도 올라가요.</div>'+
    btn('s8','도전 시작','play','a-gold'),false,'arc-intro surf-intro'),
  pulse:()=>modal('어둠의 띠 챌린지',
    '<div class="arc-intro-score">첫 조작부터 60초 · 최고 '+highScore(9).toLocaleString()+'점</div>'+
    '<div class="arc-prizes">'+
      [['quantum-emitter','양자원','직접 발사'],['pulse-core','수집기','목표 채우기'],['arc-clock','3·6·9단계','각 +6초']].map(([art,name,goal])=>
        '<div><img alt="" src="art/'+art+'.webp"><b>'+name+'</b><span>'+goal+'</span></div>').join('')+'</div>'+
    '<div class="a-note">파장과 두 문 간격을 바꿔 분홍색 봉우리를 목표 구역에 맞추세요. 남은 구역의 추천 확률을 모두 넘기면 연사 속도가 두 배가 돼요.<br><br>직접 발사해 각 구역에 도착한 양자로 수집기를 채우세요. 연사 중에도 조절할 수 있어요. 검출판은 새로 시작해도 모은 개수는 그대로예요.</div>'+
    btn('s9','도전 시작','play','a-gold'),false,'arc-intro pulse-intro'),
  raid:()=>modal(titles[10],
    '<div class="arc-intro-score">첫 조작부터 60초 · 최고 '+highScore(10).toLocaleString()+'점</div>'+
    '<div class="arc-prizes">'+
      [['dimension-hunter','경로 관측','강도 조절'],['raid-boss','사냥꾼 대장','3단계마다'],['arc-clock','3·6·9단계','각 +6초']].map(([art,name,goal])=>
        '<div><img alt="" src="art/'+art+'.webp"><b>'+name+'</b><span>'+goal+'</span></div>').join('')+'</div>'+
    '<div class="a-note">사냥꾼이 양자의 경로를 기록해 띠가 사라졌어요. 관측 강도를 낮춰 간섭 계수를 금빛 구간에 맞추고 <b>복구 발사</b>를 누르세요.<br><br>3단계부터는 두 문을 따로 조절해요. 사냥꾼을 추적할 수 있게 각 문의 최소 관측 강도도 지켜 주세요.</div>'+
    btn('s10','도전 시작','play','a-gold'),false,'arc-intro raid-intro'),
  prism:()=>modal(titles[11],
    '<div class="arc-intro-score">첫 조작부터 60초 · 최고 '+highScore(11).toLocaleString()+'점</div>'+
    '<div class="arc-prizes">'+[['quantum-emitter','복원 발사','2,000개'],['prism-gate','완전 일치','+50점'],['arc-clock','3·6·9단계','각 +6초']].map(([art,name,value])=>
      '<div><img src="art/'+art+'.webp" alt=""><b>'+name+'</b><span>'+value+'</span></div>').join('')+'</div>'+
    '<div class="a-note">황금색 목표 무늬 위에 하늘색 곡선을 맞추세요. 목표 일치도에 도달하면 복원 발사를 누르세요.<br><br>파장과 문 간격으로 띠 간격을, 관측 강도로 선명도를, 위상으로 위치를 조절해요. 10단계부터는 100% 일치해야 해요.</div>'+
    btn('s11','도전 시작','play','a-gold'),false,'arc-intro pulse-intro'),
  relay:()=>modal('종합 챌린지',
    '<div class="arc-intro-score">120초 · 최고 '+highScore(12).toLocaleString()+'점</div>'+
    '<div class="relay-art">'+badges.slice(0,5).map((_,i)=>badge(i)).join('')+'</div>'+
    '<div class="a-note">대포, 물대포, 어둠의 띠, 차원사냥꾼, 간섭무늬가 한 번씩 무작위로 나와요. 대포는 과녁 세 개, 나머지는 한 판을 성공하면 다음 종목으로 넘어가요.<br><br>도전 시작과 함께 시간이 흘러요. 한 바퀴마다 난이도가 올라가고 처음 세 바퀴는 각각 15초를 더 받아요.</div>'+
    btn('s12','도전 시작','play','a-gold'),false,'arc-intro'),
  home, start, map, pause, log, close:dismiss, retry:()=>begin(stage),
  help:()=>{
    modal('게임 방법','<div class="a-note a-help"></div>'+btn('close','확인',null,'a-gold'))
    panel.querySelector('.a-help').textContent=helpText||'성문에서 시작해 다섯 미션을 해결하세요. 미션 선택에서 원하는 곳으로 바로 갈 수 있어요.\n\n컴퓨터는 마우스와 키보드, 휴대폰은 화면 버튼을 사용해요. 왼쪽 위 일시 정지 또는 Esc로 미션을 바꾸거나 처음으로 돌아갑니다.\n\n자유 실험실에서 공·물결·양자를 바꿔 가며 두 문과 파장, 관측 강도, 위상을 조절해 보세요. 실험 기록을 저장하면 결과를 겹쳐 볼 수 있어요.'
  },
  audio:()=>{muted=!muted;save('muted',muted?'1':'0');header();syncAudio()},
  full:async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{modal('전체 화면','<p>이 브라우저에서 전체 화면을 사용할 수 없어요.</p>')}},
  film:()=>{modal('이중슬릿 실험','<video controls playsinline src="experiment.mp4" aria-label="이중슬릿 실험 영상"></video>','', 'a-film');const v=panel.querySelector('video');v.muted=muted;play(v)}
}
document.addEventListener('click',e=>{
  const id=e.target.closest('[data-act]')?.dataset.act
  if(!id)return
  if(/^s(?:[1-9]|1[012])$/.test(id))begin(Number(id.slice(1)))
  else actions[id]?.()
})
document.addEventListener('fullscreenchange',header)
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!panel.open&&stage&&!e.repeat){e.preventDefault();pause()}
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pause();panel.querySelector('video')?.pause()}
  syncAudio()
})
panel.addEventListener('cancel',e=>{e.preventDefault();if(!locked)dismiss()})
const entry = new URLSearchParams(location.search).get('mission')
if(/^[1-6]$/.test(entry)){
  begin(Number(entry))
  // A direct link may load before the browser allows audio playback.
  document.addEventListener('click',syncAudio,{once:true})
  document.addEventListener('keydown',syncAudio,{once:true})
}else{
  home()
  if(entry&&Object.hasOwn(challenges,entry))actions[challenges[entry].action]()
}
})()
