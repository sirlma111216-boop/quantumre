// Educational two-slit model. Samples are conditioned on reaching the detector.
// No slit label is assigned to a coherent detection.
;(() => {
'use strict'
const N=800
const setup=(mode=0)=>({gates:mode===2?1:3,visibility:mode===1?0:1,gap:1,wave:1})
function distribution({gates,visibility,gap,wave}){
  const weights=new Float64Array(N), cdf=new Float64Array(N)
  let sum=0
  for(let i=0;i<N;i++){
    const x=(i+.5)*2/N-1, envelope=d=>Math.exp(-.5*((x+d)/(.31*wave))**2)
    const a=(gates&1)?envelope(.23*gap):0, b=(gates&2)?envelope(-.23*gap):0
    const phase=2*Math.PI*x*gap/(.34*wave)
    weights[i]=Math.max(0,a+b+2*visibility*Math.sqrt(a*b)*Math.cos(phase))
    sum+=weights[i]
  }
  if(sum===0)return null
  let total=0
  for(let i=0;i<N;i++)cdf[i]=total+=(weights[i]/=sum)
  cdf[N-1]=1
  return {weights,cdf}
}
function sample(cdf,random=Math.random){
  let a=0,b=N-1,p=random()
  while(a<b){
    const i=(a+b)>>1
    if(cdf[i]>p)b=i
    else a=i+1
  }
  return (a+random())/N
}
function board(config,title){
  return {config:{...config},title,model:distribution(config),points:[]}
}
function emit(b,count,random=Math.random){
  if(!b.model)return
  for(let i=0;i<count;i++)b.points.push([sample(b.model.cdf,random),.04+.92*random()])
}
if(typeof module!=='undefined'&&module.exports)module.exports={distribution,sample,board,setup,emit}
if(typeof window==='undefined')return

window.startQuantum=function(root,stage,api){
  const lab=stage===6, band=stage===3, hunt=stage===4
  const mystery=Math.floor(3*Math.random()), modes=['두 문 열림','두 문 + 경로 기록','왼쪽 문만 열림']
  const digits=n=>n.toLocaleString('ko-KR')
  const letters=['A','B','C']
  const centers=[[-.34,-.17,0],[-.51,-.34,-.17],[0,.17,.34],[.17,.34,.51]][Math.floor(4*Math.random())]
  let record=null, live=board(setup(),band?'검출판':hunt?'침입 전':'내 실험')
  let step=0, prediction=-1, chosen=-1, note='',usedHint=false,wrong=false
  let burst=null,time=0,frameId,closed=false,prevTime=performance.now(),theory=false,refocus=false
  if(stage===5){
    record=board(setup(mystery),'수수께끼의 기록')
    emit(record,2000)
  }
  root.innerHTML='<div class="qs"><div class="qscene"><canvas role="img" aria-label="두 문과 검출판"></canvas></div><section class="qcontrol" aria-label="실험 조작"></section></div>'
  const canvas=root.querySelector('.qs canvas'),panel=root.querySelector('.qcontrol')
  const ctx=canvas.getContext('2d')
  const emitter=new Image()
  emitter.src='art/quantum-emitter.webp'
  const button=(action,label,cls='',pressed=null,off=false)=>'<button type="button" class="'+cls+'" data-qa="'+action+'"'+(pressed===null?'':' aria-pressed="'+pressed+'"')+(off?' disabled':'')+'>'+label+'</button>'
  const main=(a,s)=>button(a,s,'qprimary')
  const row=s=>'<div class="qrow">'+s+'</div>'
  const range=(key,title)=>'<label><span class="qstat">'+title+'<b>'+live.config[key].toFixed(1)+'배</b></span><input type="range" aria-label="'+title+'" min="6" max="16" step="1" value="'+Math.round(live.config[key]*10)+'" data-qrange="'+key+'"></label>'
  const counts=()=>centers.map(x=>live.points.filter(p=>Math.abs((2*p[0]-1)-x)<.046).length)
  const ready=()=>!api.paused()&&!closed&&!burst
  function present(title,body,actions,hint='',choices=false){
    const isBot=hunt&&step>0&&step<4
    const focused=panel.querySelector('button:focus')?.dataset.qa
    if(burst)refocus=!!focused
    const spec=lab?'자유 실험':band?'실험 '+(step+1)+' / 5':hunt?'작전 '+(step+1)+' / 5':'최종 추리'
    panel.innerHTML='<div class="qhead"><img alt="" src="art/'+(isBot?'bot':'hero-orbit')+'.webp"><div><small>'+spec+'</small><strong>'+title+'</strong></div></div>'+
      (body?'<p class="qwords">'+body+'</p>':'')+
      (note?'<div role="status" class="qnote">'+note+'</div>':'')+
      '<div class="qactions'+(choices?' qchoices':'')+'">'+actions+'</div>'+
      (hint?button('hint','힌트 보기','qtip'):'')
    panel.dataset.hint=hint
    panel.scrollTop=0
    if(!burst&&(focused||refocus)){
      const same=focused&&panel.querySelector('[data-qa="'+focused+'"]:enabled')
      ;(same||panel.querySelector('button:enabled'))?.focus({preventScroll:true})
      refocus=false
    }
  }
  function update(){
    canvas.setAttribute('aria-label',(record?record.title+' '+record.points.length+'개, ':'')+live.title+' '+live.points.length+'개 검출')
    if(lab){
      const c=live.config
      const control=row(['왼쪽 문','오른쪽 문'].map((v,i)=>button('gate'+i,v+(c.gates&(1<<i)?' 열림':' 닫힘'),'',!!(c.gates&(1<<i)))).join(''))+
        '<div class="qstat">경로 기록</div>'+row(['끄기','부분','완전'].map((v,i)=>button('vis'+i,v,'',c.visibility===1-i*.5,c.gates!==3)).join(''))+
        range('gap','문 간격')+range('wave','파장')+
        (c.gates?row([1,50,500,2000].map(n=>button('add'+n,'+'+digits(n),'',null,live.points.length>=10000)).join('')):'<div class="qnote">문을 열어야 검출할 수 있어.</div>')+
        row(button('curve','이론 분포','',theory)+button('pin','비교판 고정','',null,!live.points.length)+button('reset','초기화'))+
        '<div class="qmini">조건을 바꾸면 새 판을 시작해. 검출 수를 맞춰 비교해 봐. 각 판은 10,000개까지 기록해.</div>'
      present('내가 만드는 무늬','',control)
    }else if(band){
      const tally=counts()
      if(step===0)present('한 번에 하나씩','두 문을 모두 열었어. 양자 하나를 보내면 검출판에 어떤 흔적이 남을까?',main('first','양자 1개 보내기'))
      if(step===1)present('어디가 어두울까?','점 하나가 찍혔어! 이제 <b>가장 적게</b> 찍힐 구역을 예상해 봐. 예측은 점수와 무관해.',row(letters.map((v,i)=>button('pick'+i,v+' 구역')).join('')))
      if(step===2)present('점을 모아 보자','<b>'+letters[prediction]+' 구역</b>을 골랐구나. '+(live.points.length===50?'아직 점이 적어. 조금 더 모아 봐.':'밝은 띠와 어두운 띠가 보이기 시작해.'),main('more',live.points.length===50?'500개까지 연사':'2,000개까지 연사'))
      if(step===3)present('기록을 읽어 봐','예상은 <b>'+letters[prediction]+' 구역</b>이었어. 실제로 점이 가장 적게 찍힌 구역은 어디일까?',row(tally.map((n,i)=>button('read'+i,letters[i]+' · '+n+'개')).join('')),'세 구역의 폭은 같아. 검출 수가 가장 작은 곳을 찾아봐.')
      if(step===4)present('띠가 생긴 이유','한 번에는 한 점씩 찍혔어. 두 문을 모두 열었는데 왜 점이 거의 없는 곳도 있을까?',button('no','양자끼리 서로 부딪혀서')+button('yes','두 경로의 가능성이 간섭해서'),'양자를 하나씩 보내도 띠가 생겨. 물결이 서로 약해지는 곳을 떠올려 봐.',true)
    }else if(hunt){
      if(step===0)present('원래 무늬를 저장해','차원사냥꾼이 다가와! 먼저 두 문을 열고 경로를 기록하지 않은 무늬를 확보하자.',main('base','기준 무늬 수집'))
      if(step===1)present('수상한 장치 발견','차원사냥꾼이 장치를 몰래 바꿨어. 같은 수만큼 다시 검출해서 위아래 무늬를 비교해 봐.',main('spy','침입 후 무늬 수집'))
      if(step===2)present('띠가 사라졌어!','문은 둘 다 열려 있고 파장과 문 간격도 같아. 무늬가 달라진 이유는 뭘까?',button('no','보낸 양자가 너무 적어서')+button('cause','지나간 문을 기록해서'),'두 실험의 검출 수는 같아. 빨간 장치가 경로 정보를 남겼을까?',true)
      if(step===3)present('기록 장치를 꺼 봐','이미 찍힌 점은 바뀌지 않아. 기록을 끄고 <b>새 검출판</b>으로 간섭을 회복해 보자.',main('restore','기록 끄고 다시 실험'))
      if(step===4)present('간섭 회복 성공','경로를 구별할 수 없게 하니 새 검출판에 띠가 다시 나타났어. 침입 후의 기록과 비교해 봐.',main('finish','작전 완료'))
    }else{
      const opts=modes.map((v,i)=>button('test'+i,v,'',i===chosen)).join('')
      const guide='띠가 있다면 두 문과 간섭, 왼쪽으로 치우쳤다면 왼쪽 문, 중앙에 넓게 퍼졌다면 경로 기록을 의심해 봐.'
      if(chosen<0)present('장치를 복원해 봐','위쪽에 남겨진 무늬와 비슷한 결과를 만들어야 해. 어떤 장치로 실험해 볼까?',opts,guide,true)
      else present('무늬가 일치할까?','위아래의 <b>띠와 중심 위치</b>를 비교해 봐. 점 하나하나의 위치는 달라도 돼.',opts+main('submit','이 결과로 추리 확정'),guide)
    }
  }
  function shoot(n,done){
    const start=live.points.length
    burst={start,n,age:0,duration:n-start===1?1050:n-start<100?1200:1850,done}
    api.sound('shot')
    present('검출 중','', '<div class="qstat"><span>모인 점</span><b></b></div><div class="qtrack"><i></i></div>')
    progress()
  }
  function progress(){
    panel.querySelector('.qstat b').textContent=digits(live.points.length)+' / '+digits(burst.n)
    panel.querySelector('.qtrack i').style.width=live.points.length/burst.n*100+'%'
  }
  function challengeError(msg){
    note=msg;wrong=true;api.sound('miss');update()
  }
  function finish(){
    closed=true
    const msg=band?'한 번의 검출은 한 점이지만, 점을 모으면 두 경로의 간섭이 드러나.':hunt?'경로가 완전히 구별되면 간섭이 사라져. 기록을 끈 새 실험에서 간섭을 회복했어.':[
      '두 문을 열고 경로를 기록하지 않으니 간섭무늬가 나타났어.',
      '경로를 완전히 기록하면 두 문에서 온 분포가 간섭 없이 더해져.',
      '왼쪽 문만 열면 이 모형에서는 점이 왼쪽에 더 많이 모여.'
    ][mystery]
    api.done(1+Number(!usedHint)+Number(!wrong),msg)
  }
  function change(config){
    if(!record&&live.points.length)record={...live,title:'이전 판'}
    live=board(config,'내 실험')
  }
  function act(id){
    if(!ready())return
    note=''
    const i=Number(id.slice(-1))
    if(id==='hint'){
      usedHint=true;note=panel.dataset.hint;update();return
    }
    if(lab){
      if(id.startsWith('add'))return shoot(Math.min(10000,live.points.length+Number(id.slice(3))),update)
      if(id.startsWith('gate'))change({...live.config,gates:live.config.gates^(1<<i)})
      if(id.startsWith('vis')&&live.config.visibility!==1-i*.5)change({...live.config,visibility:1-i*.5})
      if(id==='curve')theory=!theory
      if(id==='pin'&&live.points.length){
        record={...live,title:'고정한 판'}
        live=board(live.config,'내 실험')
      }
      if(id==='reset'){record=null;live=board(setup(),'내 실험');theory=false}
      api.sound('click');update();return
    }
    const next=()=>{step++;update()}
    if(id==='first')return shoot(1,next)
    if(id.startsWith('pick')){prediction=i;return shoot(50,next)}
    if(id==='more')return live.points.length===50?shoot(500,update):shoot(2000,next)
    if(id.startsWith('read')){
      if(counts()[i]!==Math.min(...counts()))return challengeError('다시 비교해 봐. 가장 작은 숫자를 찾아봐.')
      api.sound('hit');return next()
    }
    if(id==='yes'||id==='finish')return finish()
    if(id==='no')return challengeError(band?'한 번에 하나씩 보내서 서로 부딪히지 않아.':'두 판 모두 2,000개야. 무엇이 바뀌었을까?')
    if(id==='base')return shoot(2000,()=>{record=live;live=board(setup(1),'침입 후');next()})
    if(id==='spy')return shoot(2000,next)
    if(id==='cause'){api.sound('hit');return next()}
    if(id==='restore'){record=live;live=board(setup(),'복구 후');return shoot(2000,next)}
    if(id.startsWith('test')){chosen=i;live=board(setup(i),'내 실험');return shoot(2000,update)}
    if(id==='submit'){
      if(chosen===mystery)return finish()
      return challengeError('다른 조건으로 실험해 봐. 띠가 있는지, 점이 한쪽에 몰렸는지 확인해 봐.')
    }
  }
  panel.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!b.disabled)act(b.dataset.qa)})
  panel.addEventListener('input',e=>{
    const key=e.target.dataset.qrange
    if(!key||!ready())return
    const val=+e.target.value/10
    change({...live.config,[key]:val})
    e.target.parentElement.querySelector('b').textContent=val.toFixed(1)+'배'
    panel.querySelector('[data-qa=pin]').disabled=true
    panel.querySelectorAll('[data-qa^=add]').forEach(b=>b.disabled=false)
  })
  const aqua='#78f8ff',gold='#ffe086',red='#ff799c',tau=2*Math.PI
  let w,h,scale
  const c=ctx
  function box(x,y,a,b,r,fill,stroke){
    c.beginPath();c.roundRect(x,y,a,b,r)
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.stroke()}
  }
  function line(x,y,a,b,col,width=1){
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=width;c.strokeStyle=col;c.stroke();c.lineWidth=1
  }
  function shine(x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  function text(value,x,y,size,color='#eef9ff',align='center'){
    c.font='700 '+size+'px system-ui, sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(value,x,y)
  }
  function grad(y,height,...stops){
    const g=c.createLinearGradient(0,y,0,y+height)
    stops.forEach((col,i)=>g.addColorStop(i/(stops.length-1),col));return g
  }
  function ellipse(x,y,a,b,fill,stroke){
    c.beginPath();c.ellipse(x,y,a,b,0,0,tau)
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.stroke()}
  }
  function device(b,y,height,ref=false){
    const config=b.config,large=w>670&&height>190
    const fs=large?18:w>465?15:12
    const left=w*(w>650?.10:.055)+7,width=w-left*2
    const top=y+fs*1.8+7,dh=height-(top-y)-9
    const col=ref?gold:aqua
    const shown=!ref||stage!==5
    const key=(!shown||!config.gates)?'':config.gates===3?(config.visibility===1?'두 문 · 기록 꺼짐':config.visibility===0?'두 문 · 완전 기록':'두 문 · 부분 기록'):config.gates===1?'왼쪽 문':'오른쪽 문'
    const conceal=hunt&&!ref&&step<3&&step>0
    const short=w<600
    const desc=short?' · '+config.gap.toFixed(1)+' / '+config.wave.toFixed(1):' · 간격 '+config.gap.toFixed(1)+' · 파장 '+config.wave.toFixed(1)
    const info=conceal?'장치 미상':key+(lab&&w>=385?desc:'')
    box(left-13,y-4,width+26,height+8,17,'#071733b5')
    box(left-9,y,width+18,height,14,grad(y,height,'#213f66f5','#0f2646eb','#0a1941ec'),'#e5b56d')
    line(left+9,y+1,left+width-9,y+1,'#fffbd9b3')
    const ly=y+fs*1.05
    text(b.title,left+5,ly,fs,'#f6fbff','left')
    text(info,w*.5,ly,fs*.88,'#a9cbe9')
    text(digits(b.points.length)+'개',left+width-5,ly,fs,col,'right')
    if(dh<3)return
    box(left,top,width,dh,7,grad(top,dh,'#050920','#0b1531','#060f25'),'#3c5680')
    for(let i=1;i<20;i++)line(left+i*width/20,top+1,left+i*width/20,top+dh-1,i===10?'#7794bd69':'#7197d120')
    for(let i=1;i<5;i++)line(left+1,top+i*dh/5,left+width-1,top+i*dh/5,'#7794bd25')
    if(!b.points.length){
      const sy=top+dh*.51
      text(ref?'검출 기록 없음':'검출 대기 중',w/2,sy,Math.min(fs,dh*.5),'#a4b7cf')
      for(const s of [-1,1])line(w/2+s*fs*4,sy,w/2+s*width*.34,sy,'#527596')
    }
    const radius=Math.min(3,Math.max(1.1,Math.sqrt(dh*width)*.006))
    c.fillStyle=col+'dc'
    for(const [x,z] of b.points)c.fillRect(left+x*width-radius*.5,top+z*dh-radius*.5,radius,radius)
    if(b.points.length&&(!ref&&burst||b.points.length===1)){
      const [x,z]=b.points[b.points.length-1],px=left+x*width,py=top+z*dh
      shine(px,py,22,col+'e9')
      ellipse(px,py,3,3,'white')
      if(b.points.length===1){
        const radius=10+2*Math.sin(time*.006)
        ellipse(px,py,radius,radius,null,col)
      }
    }
    if(theory&&b.model){
      const p=b.model.weights,max=Math.max(...p)
      c.beginPath()
      for(let i=0;i<p.length;i++)c.lineTo(left+width*i/N,top+dh*(.96-.85*p[i]/max))
      c.lineWidth=2;c.strokeStyle='#ff8dbf';c.stroke();c.lineWidth=1
      text('이론',left+8,top+11,12,'#ffb2d6','left')
    }
    if(band&&step>0&&step<=3){
      centers.forEach((x,i)=>{
        const px=w/2+width*x/2,sw=width*.046,active=i===prediction
        box(px-sw/2,top,sw,dh,3,active?'#ffe17423':'#a3cafe12',active?gold:'#bfdefeb3')
        const rad=Math.max(8,fs*.68)
        ellipse(px,top+dh,rad,rad,active?gold:'#d6eaff')
        text(letters[i],px,top+dh,fs*.88,'#07203b')
      })
    }
  }
  function rig(y,depth){
    const cx=w/2,s=Math.min(w/565,depth/245,1.95),gy=y+depth*.23,ey=y+depth*.75
    const config=live.config
    const gap=config.gap*w*.119,slot=w*.048
    // A single coherent source illuminates both openings.
    shine(cx,ey,128*s,'#37ceff66')
    if(burst){
      const t=burst.age/1000
      c.fillStyle=grad(gy,ey-gy,'#5fd5ff15','#5fd5ff36','#a6fbff86')
      c.beginPath();c.moveTo(cx,ey);c.lineTo(cx-gap-slot,gy);c.lineTo(cx+gap+slot,gy);c.fill()
      const single=burst.n-burst.start===1
      const n=single?1:8
      for(let i=0;i<n;i++){
        const z=single?t/.63:(t*1.7+i/n)%1
        if(z>1)continue
        c.beginPath();c.ellipse(cx,ey,(gap+slot)*1.4*z,(ey-gy)*z,0,-2.39,-.75)
        c.strokeStyle=single?'#ffffff':'#8cfeffc0';c.lineWidth=single?4:2;c.stroke();c.lineWidth=1
      }
    }
    const gh=40*s
    function steel(x,b){
      const top=gy-gh*.5
      box(x,top+4*s,b,gh,5*s,'#0c1b40a6')
      box(x,top,b,gh,5*s,grad(top,gh,'#fff5b1','#be6c21','#523115','#eb9b31','#fff0a7','#92521c'),'#f9d99a')
      box(x+3*s,top+5*s,b-6*s,gh-10*s,3*s,grad(top,gh,'#031633','#254bb0','#0c1a43','#295199'),'#673f11')
      for(const d of [-1,1]){
        const edge=x+b/2+d*(b/2-6*s)
        line(edge,gy-12*s,edge,gy+12*s,'#9afffd',2*s)
        if(b>65*s){
          line(x+b/2,gy,edge-d*8*s,gy,'#f0bf69',s)
          line(edge-d*11*s,gy-5*s,edge-d*11*s,gy+5*s,'#fee09d',2*s)
        }
      }
      // Reuse the pedestal's gold star inlay on the movable ends of the barrier.
      if(emitter.naturalWidth&&b>52*s){
        c.save()
        c.beginPath();c.arc(x+b/2,gy,gh*.55,0,tau);c.clip()
        c.drawImage(emitter,668,565,299,299,x+b/2-gh*.55,gy-gh*.55,gh*1.1,gh*1.1)
        c.restore()
      }
    }
    steel(w*.135,cx-gap-slot/2-w*.135)
    steel(cx-gap+slot/2,gap*2-slot)
    steel(cx+gap+slot/2,w*.365-gap-slot/2)
    for(const sign of [-1,1]){
      const x=cx+sign*gap,open=config.gates&(sign<0?1:2)
      const color=open?aqua:red
      if(!open)steel(x-slot/2,slot)
      else shine(x,gy,42*s,'#70efff95')
      for(const d of [-1,1])line(x+d*slot/2,gy-gh*.49,x+d*slot/2,gy+gh*.49,color,3*s)
      if(!open){
        for(const d of [-1,1])line(x-slot*.32,gy+d*gh*.26,x+slot*.32,gy-d*gh*.26,red,2.5*s)
      }else if(config.visibility!==1&&config.gates===3){
        const laser=gy+gh*.35*Math.sin(time*.005)
        line(x-slot*.5,laser,x+slot*.5,laser,red,config.visibility===0?4:2)
        ellipse(x,gy-gh*.5,10*s,10*s,'#9d265f',red)
        ellipse(x,gy-gh*.5,4*s,4*s,'#ffdce5')
      }
    }
    c.save();c.translate(cx,ey);c.scale(s,s)
    ellipse(0,36,93,17,'#050921a8')
    if(emitter.naturalWidth)c.drawImage(emitter,-96,-62,192,113)
    shine(0,-31,burst?61:29+7*Math.sin(time*.003),'#baffff8e')
    for(let i=0;i<14;i++){
      const t=(i*.618+time*(burst?.0014:.00039))%1
      const x=Math.sin(i*75+t*2)*(24+13*t)
      const r=(burst?2.2:1.2)*Math.sin(Math.PI*t)
      ellipse(x,-18-t*58,r,r,'#ceffffde')
    }
    c.restore()
    const fs=Math.min(18,Math.max(11,15*s))
    c.save()
    c.shadowColor='#021238';c.shadowBlur=6
    text('양자원',cx-w*.214,ey,fs,'#d9ffff','right')
    line(cx-w*.202,ey,cx-s*98,ey,'#a1eaffce')
    if(hunt&&step>0&&step<4&&config.visibility===0)text('침입 감지',cx+w*.214,ey,fs,'#ffd2d2','left')
    c.restore()
  }
  function boardsHeight(){return h*(record?(h>480?.545:.615):(h>480?.405:.475))}
  function paint(){
    if(w<40||h<40)return
    c.clearRect(0,0,w,h)
    const margin=Math.min(w*.03,h*.037), boardsH=boardsHeight()
    const bh=record?(boardsH-margin*.5)/2:boardsH
    if(record)device(record,margin,bh,true)
    device(live,margin+(record?bh+margin*.5:0),bh)
    const y=margin+boardsH+6
    rig(y,h-y)
  }
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;scale=Math.min(2,window.devicePixelRatio||1)
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
    c.setTransform(scale,0,0,scale,0,0);paint()
  }
  const watcher=new ResizeObserver(resize)
  watcher.observe(canvas)
  function frame(t){
    if(closed)return
    const dt=Math.max(0,Math.min(70,t-prevTime));prevTime=t
    if(!api.paused()&&!document.hidden){
      time+=dt
      const wasBurst=!!burst
      if(burst){
        burst.age+=dt
        const {start,n,age,duration,done}=burst
        const target=start+Math.floor((n-start)*Math.min(1,Math.max(0,(age-320)/(duration-320))))
        emit(live,target-live.points.length)
        progress()
        if(age>=duration){burst=null;api.sound('hit');done()}
      }
      // Idle boards can hold 20,000 points. Animate only the emitter and gates.
      if(wasBurst||prevLive!==live||prevStep!==step||prevTheory!==theory){
        paint();prevLive=live;prevStep=step;prevTheory=theory
      }else if(w>=40&&h>=40){
        const y=Math.min(w*.03,h*.037)+boardsHeight()+6
        c.save();c.beginPath();c.rect(0,y,w,h-y);c.clip()
        c.clearRect(0,y,w,h-y);rig(y,h-y);c.restore()
      }
    }
    frameId=requestAnimationFrame(frame)
  }
  let prevLive,prevStep,prevTheory
  api.help(lab?'문을 열고 검출할 수를 선택하세요. 비교판을 고정하고 조건 하나만 바꾸세요. 분홍색 이론선은 각 판의 최댓값에 맞춘 확률 분포예요. 이 모형은 검출된 점만 비교해요.':band?'한 번에 한 개의 양자를 보내고 점을 모으세요. A, B, C 구역의 점 수를 서로 비교하세요.':hunt?'위쪽에 저장한 무늬와 아래쪽 새 검출판을 비교하세요. 빨간색 장치는 지나간 문을 기록해요.':'과거의 기록을 보고 같은 무늬를 재현하세요. 두 문 열림은 경로 기록이 꺼진 상태예요. 여러 번 실험할 수 있어요.')
  update();resize()
  frameId=requestAnimationFrame(frame)
  return ()=>{closed=true;cancelAnimationFrame(frameId);watcher.disconnect();panel.remove()}
}
})()
