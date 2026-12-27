'use strict';
window.startCannon = function startCannon(root, stage, api) {
  const arcade=stage===7, duration=45;
  let points=0, combo=0, best=0, goals=0, bonusGate=Math.random()<.5?0:1;
  const svg = body => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" aria-hidden="true">'+body+'</svg>';
  const reticle = svg('<circle cx="12" cy="12" r="8"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/><circle cx="12" cy="12" r="2"/>');
  const meter = '<div class="cn-hits"><b></b><b></b><b></b></div>';
  root.innerHTML = `<section class="cn-game">
    <div class="cn-field">
      <canvas aria-label="성문을 누르거나 좌우 방향키로 조준하세요"></canvas>
      <button type="button" class="cn-door" aria-label="왼쪽 성문 조준"></button>
      <button type="button" class="cn-door" aria-label="오른쪽 성문 조준"></button>
      <div class="cn-head">
        <div class="cn-status" role="status"></div>
        <div class="cn-readout">왼쪽 ${meter}<i></i> 오른쪽 ${meter}</div>
      </div>
    </div>
    <div class="cn-controls">
      <div><span class="cn-label">이동</span>
        <button class="cn-shift" aria-label="대포를 왼쪽으로 이동">${svg('<path d="m15 5-7 7 7 7"/>')}<kbd>A</kbd></button>
        <button class="cn-shift" aria-label="대포를 오른쪽으로 이동"><kbd>D</kbd>${svg('<path d="m9 5 7 7-7 7"/>')}</button>
      </div>
      <div class="cn-help">성문 클릭 또는 <kbd>←</kbd> <kbd>→</kbd> 조준<br><kbd>Space</kbd> 길게 눌러 연사</div>
      <button class="cn-assist">${reticle}조준 도움</button>
      <button class="cn-fire">${svg('<path fill="currentColor" d="M14 2 4 14h7l-1 8 10-13h-7Z"/>')}발사 <small>길게 연사</small></button>
    </div>
  </section>`;
  api.help('두 성문에 공을 각각 3개씩 통과시키세요. 성문을 누르거나 ← → 키로 조준하고 발사 버튼 또는 스페이스바를 길게 누르면 연사해요. 방어막이 생기면 A와 D 또는 이동 버튼으로 대포를 옮기세요. 조준 도움 없이 성공하면 별 하나, 한 발도 놓치지 않으면 별 하나를 더 얻어요.');
  const $ = s => root.querySelector(s), all = s => Array.from(root.querySelectorAll(s));
  const canvas = $('.cn-field canvas'), c = canvas.getContext('2d');
  const field = $('.cn-field'), doors = all('.cn-door'), meters = all('.cn-hits');
  const shifts = all('.cn-shift'), fire = $('.cn-fire'), msg = $('.cn-status');
  if (arcade) {
    $('.cn-game').classList.add('cn-arcade');
    $('.cn-assist').hidden=true;
    $('.cn-help').innerHTML='표적 또는 <kbd>←</kbd> <kbd>→</kbd> 조준<br><kbd>Space</kbd> 한 번에 한 발';
    $('.cn-fire small').textContent='한 발씩';
    $('.cn-readout').innerHTML='<strong>45초</strong><i></i><span>0점</span><i></i><span>0 콤보</span>';
    api.help('45초 안에 금빛 표적을 맞히세요. 성문을 누르거나 ← → 키로 왼쪽과 오른쪽 문을 선택하세요. 움직이는 방패에 막히면 A·D 또는 이동 버튼으로 대포를 옮기거나 기다리세요. 조준선이 민트색일 때 발사 버튼이나 스페이스바를 한 번 눌러 한 발씩 쏩니다. 한 발에 100점, 연속 명중할 때마다 10점씩 더해 최대 200점을 얻어요. 빗나가거나 방패 또는 다른 문을 맞히면 50점이 깎이고 콤보가 초기화돼요.');
  }
  const scoreFields=all('.cn-readout strong, .cn-readout span');
  const stop = new AbortController();
  const on = (obj, evt, cb) => obj.addEventListener(evt, cb, {signal:stop.signal});
  const sprite = name => { const im = new Image(); im.src = 'art/'+name+'.webp'; return im; };
  const brass = sprite('gun-brass'), bullseye = sprite('gun-target');
  const castle = sprite('courtyard'), tallCastle = sprite('courtyard-tall'), ruby = sprite('ruby');
  const clamp = (x,a,b) => Math.min(b,Math.max(a,x)), mix = (x,y,t) => x+(y-x)*t;
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI*2, GOLD='#ffda58', CYAN='#71ffed', RED='#ff805d';

  // Both paintings use the same logical arena. Only the camera changes on rotation.
  const gate = [-.059,.059], radius=.005, opening=.031, barrier=arcade?.042:.052, shieldPlane=.27;
  let w,h,u,cx,gy,cy,size,dpr;
  function resize() {
    w=field.clientWidth; h=field.clientHeight; dpr=Math.min(2,devicePixelRatio||1);
    canvas.width=w*dpr; canvas.height=h*dpr;
    c.setTransform(dpr,0,0,dpr,0,0);
    u=w<h*.89 ? Math.max(2*w,Math.min(h*1.13,w*2.25)) : Math.max(w,h*1.97);
    cx=w/2; gy=h*(w<h*.89?.494:.522); cy=h*.818; size=Math.min(u*.203,h*.318);
    doors.forEach((d,i)=> Object.assign(d.style,{
      left:cx+u*gate[i]+'px', top:gy+'px',
      width:Math.min(u*.087,Math.max(44,u*.068))+'px',height:Math.min(h*.25,u*.148)+'px'
    }));
  }
  resize();
  const observer = new ResizeObserver(resize); observer.observe(field);
  const keys = new Set(), hits = [[],[]], shots = [], marks = [], sparks = [];
  let aim=0, pos=0, time=0, lastShot=-1, missed=0, usedHelp=false, startShield=null;
  let finish=null, flashUntil=0, raf, last=performance.now(), alive=true, aimPointer;
  const active = () => alive && finish===null && !api.paused() && !document.hidden;
  const count = i => hits[i].length;
  const target = () => gate.findIndex(x=>Math.abs(x-aim)+radius<=opening);
  const shieldX = t => arcade ? .132*Math.sin(t*1.42+t*t*.012) : 0;
  const blocked = (src,dst) => (arcade || startShield!==null) &&
    Math.abs(mix(src,dst,shieldPlane)-shieldX(time+.45*shieldPlane))<barrier+radius;
  function gun() {
    // Pivot around the axle. Shot and aiming guide share the same barrel tip.
    const angle=clamp(Math.atan2(aim-pos,.205)*.31,-.185,.185);
    return {angle, muzzle:pos+Math.sin(angle)*.465*size/u};
  }
  function path(shot,p) {
    return [cx+u*mix(shot.src,shot.dst,p),mix(cy-size*.28,gy,p)-Math.sin(p*Math.PI)*h*.032];
  }
  function say(text,tone='',hold=0) {
    if (msg.textContent!==text) msg.textContent=text;
    if (msg.dataset.tone!==tone) msg.dataset.tone=tone;
    flashUntil=time+hold;
  }
  function guide() {
    if (finish!==null || time<flashUntil) return;
    const i=target();
    if (arcade) {
      const side=bonusGate?'오른쪽':'왼쪽';
      if (shots.length) say('발사! 표적을 확인하세요');
      else if (i!==bonusGate) say(side+' 금빛 표적을 누르세요');
      else if (blocked(gun().muzzle,aim)) say('방패 주의! 이동하거나 기다리세요','warn');
      else say('지금 발사!','ok');
      return;
    }
    if (i<0) {
      if (startShield!==null) say((count(0)===3?'오른쪽':'왼쪽')+' 성문의 표적을 누르세요');
      else say('두 표적에 공을 3개씩! 먼저 성문을 누르세요');
    } else if (count(i)===3) say('통과 성공! '+(i?'왼쪽':'오른쪽')+' 표적을 누르세요','ok');
    else if (blocked(gun().muzzle,aim)) say(i?'오른쪽 이동 버튼이나 D로 방어막을 피하세요':'왼쪽 이동 버튼이나 A로 방어막을 피하세요','warn');
    else say('조준 완료! 발사를 길게 눌러 연사하세요','ok');
  }
  function fireOnce() {
    if (!active() || time-lastShot<.21) return;
    if (arcade && (shots.length || time>=duration)) return;
    const src=gun().muzzle, i=target();
    // Never spend extra ammunition on a completed door while the key is held.
    const inbound = j=>count(j)+shots.filter(s=>s.gate===j).length;
    if (i>=0 && inbound(i)>=3) return;
    if (startShield===null && (inbound(0)===3 || inbound(1)===3)) return;
    const shield=blocked(src,aim);
    shots.push({src,dst:aim,at:time,gate:shield || (arcade && i!==bonusGate)?-1:i,limit:shield?shieldPlane:1});
    lastShot=time; api.sound('shot');
  }
  function impact(shot) {
    const i=shot.gate, p=shot.limit, x=mix(shot.src,shot.dst,p);
    if (i<0) {
      missed++;
      marks.push({x,p,at:time});
      if (marks.length>10) marks.shift();
      api.sound('miss');
      if (arcade) {
        const loss=Math.min(points,50);points-=loss;combo=0;
        say((p<1?'방패에 막힘':'표적을 놓쳤어요')+'  −'+loss+'점','warn',.4);
      } else say(p<1?'방어막에 막혔어요! 대포를 옮기세요':'성벽에 맞았어요. 둥근 표적을 눌러 보세요','warn',.72);
    } else if (arcade) {
      const gained=100+Math.min(combo,10)*10;
      points+=gained; combo++; goals++; best=Math.max(combo,best);
      if (Math.random()<.79) bonusGate=1-bonusGate;
      say('+'+gained+'점! 다음은 '+(bonusGate?'오른쪽':'왼쪽'),'ok',.36);
      api.sound('hit');
    } else {
      hits[i].push(x);
      meters[i].children[count(i)-1].classList.add('active');
      meters[i].setAttribute('aria-label',count(i)+'개 통과');
      api.sound('hit');
      if (count(i)===3) {
        if (count(1-i)===3) {
          finish=time; say('두 문 모두 통과!','ok'); release();
        } else startShield=time;
      }
    }
    if (motion) for (let j=0;j<24;j++) {
      const theta=Math.random()*TAU,speed=.025+Math.random()*.092;
      sparks.push({x,p,at:time,vx:Math.cos(theta)*speed,vy:Math.sin(theta)*speed,color:j%3===0?'#fff':i<0?RED:GOLD});
    }
  }
  function move(dir,amount) { pos=clamp(pos+dir*amount,-.166,.166);flashUntil=0; }
  function point(x) { aim=clamp(x,-.194,.194);flashUntil=0; }
  function touchAim(e) {
    const b=field.getBoundingClientRect(), x=(e.clientX-b.left-cx)/u;
    const snap=gate.find(g=>Math.abs(g-x)<=opening && Math.abs(e.clientY-b.top-gy)<u*.12);
    point(snap??x);
  }
  on(field,'pointerdown',e=>{
    if (!active() || e.button!==0 || !e.isPrimary) return;
    const i=doors.indexOf(e.target);
    if (i>=0) point(gate[i]); else touchAim(e);
    aimPointer=e.pointerId; field.setPointerCapture(e.pointerId);
  });
  on(field,'pointermove',e=>{if (active() && aimPointer===e.pointerId) touchAim(e);});
  on(field,'lostpointercapture',()=>{aimPointer=undefined;});
  doors.forEach((button,i)=>on(button,'click',e=>{if (active() && e.detail===0) point(gate[i]);}));
  on($('.cn-assist'),'click',()=>{
    if (!active() || arcade) return;
    const i=target()>=0 && count(target())<3 ? target() : count(0)<3 ? 0 : 1;
    usedHelp=true; point(gate[i]); pos=i?.14:-.14; api.sound('click');
  });
  function bindHold(button,key,press) {
    on(button,'pointerdown',e=>{
      if (!active() || e.button!==0) return;
      button.setPointerCapture(e.pointerId); keys.add(key); press();
    });
    for (const evt of ['lostpointercapture','pointerup','pointercancel']) on(button,evt,()=>keys.delete(key));
    on(button,'click',e=>{if (active() && e.detail===0) press();});
    on(button,'contextmenu',e=>e.preventDefault());
  }
  shifts.forEach((btn,i)=>bindHold(btn,'move'+i,()=>move(i?1:-1,.044)));
  bindHold(fire,'fire',fireOnce);
  on(window,'keydown',e=>{
    if (!active() || e.altKey || e.metaKey || e.ctrlKey) return;
    if (!['Space','KeyA','KeyD','ArrowLeft','ArrowRight'].includes(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code==='Space') fireOnce();
    if (e.code==='KeyA' || e.code==='KeyD') move(e.code==='KeyA'?-1:1,.01);
    if (e.code.startsWith('Arrow')) point(arcade?gate[Number(e.code==='ArrowRight')]:aim+(e.code==='ArrowLeft'?-.004:.004));
  });
  on(window,'keyup',e=>keys.delete(e.code));
  function release() { keys.clear(); aimPointer=undefined; }
  on(window,'blur',release); on(document,'visibilitychange',release);
  function tick(dt) {
    time+=dt;
    const left=keys.has('KeyA')||keys.has('move0'), right=keys.has('KeyD')||keys.has('move1');
    const firing=keys.has('Space')||keys.has('fire');
    if (left!==right) move(right?1:-1,dt*.255);
    if (!arcade && keys.has('ArrowLeft')!==keys.has('ArrowRight')) point(aim+(keys.has('ArrowLeft')?-1:1)*.117*dt);
    if (firing && !arcade) fireOnce();
    shifts[0].classList.toggle('cn-held',left); shifts[1].classList.toggle('cn-held',right);
    fire.classList.toggle('cn-held',firing);
    for (let j=shots.length-1;j>=0;j--) {
      const s=shots[j];
      if ((time-s.at)/.45>=s.limit) {shots.splice(j,1);impact(s);}
    }
    if (arcade) {
      const left=Math.max(0,Math.ceil(duration-time));
      [left+'초',points.toLocaleString('ko-KR')+'점',combo+' 콤보'].forEach((s,i)=>{
        if (scoreFields[i].textContent!==s) scoreFields[i].textContent=s;
      });
      scoreFields[0].classList.toggle('cn-urgent',left<=10);
      fire.disabled=!!shots.length || left===0 || time-lastShot<.21;
      if (time>=duration && !shots.length && finish===null) {
        finish=time;release();say('시간 종료! '+points.toLocaleString('ko-KR')+'점','ok');
      }
    }
    guide();
  }
  function paint(color,width) {
    if (width) {c.strokeStyle=color;c.lineWidth=width;c.stroke();}
    else {c.fillStyle=color;c.fill();}
  }
  function dot(x,y,r,color,width) {
    c.beginPath();c.arc(x,y,r,0,TAU);paint(color,width);
  }
  function line(x,y,dx,dy,color,width) {
    c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);paint(color,width);
  }
  function gradient(y,bottom,...stops) {
    const g=c.createLinearGradient(0,y,0,bottom);
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
  }
  function landscape() {
    c.fillStyle=gradient(0,h,'#318bfa','#a0ecff','#98aa9f','#42425e');
    c.fillRect(0,0,w,h);
    const tall=w<h*.89, image=tall?tallCastle:castle;
    const width=tall?u/2:u, height=tall?Math.max(h,width*1.55):Math.max(h,u/2.7);
    if (image.naturalWidth) c.drawImage(image,cx-width/2,gy-height*(tall?.494:.522),width,height);
    c.fillStyle=gradient(0,h,'#101c4e56','#17144800','#15143400','#1e1a3c00','#0b092f57');
    c.fillRect(0,0,w,h);
    // Perspective marks along the cannon track
    c.save();c.translate(cx,cy+size*.35);
    c.fillStyle='#08143772'; c.beginPath();c.roundRect(-.19*u,-6,.38*u,12,6);c.fill();
    for (let i=-9;i<=9;i++) line(i*.02*u,-2,0,4,i%3?'#9fb8e078':'#fffacc',2);
    c.restore();
    if (motion) for(let i=0;i<27;i++) {
      const phase=i*31+time*.38;
      dot(w*((i*.618)%1)+10*Math.sin(phase),h-(h*.75*((i*.38+time*.045)%1)),1.1+.7*Math.sin(phase),'#fff5b98c');
    }
  }
  function drawDoor(i) {
    const x=cx+gate[i]*u, cleared=count(i)===3;
    const inactive=arcade && i!==bonusGate;
    const pulse=motion&&!inactive&&!cleared?Math.sin(4.6*time)*.033:0;
    const r=Math.max(15,u*.028)*(1+pulse);
    c.save();c.translate(x,gy);
    c.shadowBlur=inactive?0:14;c.shadowColor=cleared?CYAN:GOLD;
    if (bullseye.naturalWidth) c.drawImage(bullseye,-r,-r,r*2,r*2);
    else dot(0,0,r,GOLD);
    c.shadowBlur=0;
    if (inactive) {
      dot(0,0,r,'#0e1736dd');dot(0,0,r,'#a6c6d9',1.5);
      for (let s of [-1,1]) line(-r*.35,s*r*.35,r*.7,-s*r*.7,'#adc5ea',3);
    } else if (cleared) {
      dot(0,0,r*.765,'#003847');dot(0,0,r*.765,CYAN,2);
      c.beginPath();c.moveTo(-r*.4,0);c.lineTo(-r*.1,r*.29);c.lineTo(r*.43,-r*.33);paint(CYAN,3);
    } else {
      const y=-r*1.74+(motion?Math.sin(4.6*time)*2:0);
      c.beginPath();c.moveTo(-r*.37,y);c.lineTo(0,y+r*.31);c.lineTo(r*.37,y);
      paint('#5a2b0e',5);paint(GOLD,3);
    }
    hits[i].forEach((v,n)=>dot((v-gate[i])*u+(n-1)*r*.36,r*1.27,r*.12,CYAN));
    c.restore();
  }
  function drawShield() {
    const by=path({src:0,dst:0},shieldPlane)[1], half=u*barrier, height=Math.min(h*.078,half*.66);
    c.save();c.translate(cx+u*shieldX(time),by);
    c.shadowBlur=10;c.shadowColor='#ff5252';
    if(ruby.naturalWidth) c.drawImage(ruby,-half,-height/2,half*2,height);
    else {c.fillStyle='#bf3342';c.fillRect(-half,-height/2,half*2,height)}
    c.shadowBlur=0;
    if (arcade) {
      c.scale(shieldX(time+.08)>shieldX(time)?1:-1,1);
      c.beginPath();c.moveTo(half+5,-6);c.lineTo(half+12,0);c.lineTo(half+5,6);
      paint('#71223c',6);paint('#ffefb4',3);
    } else if (target()>=0 && count(target())<3 && blocked(gun().muzzle,aim)) {
      const dx=(target()===0?-1:1);
      c.scale(dx,1);
      for (let n=0;n<2;n++) {
        const x=half+10+n*10+(motion?Math.sin(time*6)*3:0);
        c.beginPath();c.moveTo(x,-7);c.lineTo(x+7,0);c.lineTo(x,7);paint('#562344',7);paint('#ffeb97',3);
      }
    }
    c.restore();
  }
  function drawAim(src) {
    if(!arcade && target()>=0 && count(target())===3)return;
    const s={src,dst:aim}, blockedNow=blocked(src,aim), limit=blockedNow?shieldPlane:1;
    const color=blockedNow || (arcade && target()>=0 && target()!==bonusGate)?RED:(target()>=0?CYAN:'#fff');
    const [x,y]=path(s,limit);
    c.save();
    c.beginPath();
    for (let i=0;i<=20;i++) c.lineTo(...path(s,limit*i/20));
    paint('#130f3770',5);
    c.setLineDash([6,9]); c.lineDashOffset=motion?-time*24:0;
    paint(color,2.5); c.setLineDash([]);
    const r=Math.max(13,.032*u);
    c.shadowBlur=6;c.shadowColor='#05102e';
    dot(x,y,r,color,2);
    for(let i=0;i<4;i++) {
      const a=i*TAU/4;
      line(x+Math.sin(a)*r*.7,y+Math.cos(a)*r*.7,Math.sin(a)*r*.84,Math.cos(a)*r*.84,color,2.5);
    }
    c.restore();
  }
  function drawCannon(angle,muzzle) {
    const x=cx+u*pos, age=time-lastShot;
    const kick=motion && age<.154?Math.sin(age*Math.PI/.154)*size*.062:0;
    c.beginPath();c.ellipse(x,cy+size*.35,size*.36,size*.07,0,0,TAU);paint('#0c153798');
    if (brass.naturalWidth) {
      c.save();
      c.translate(x,cy+size*.15+kick);c.rotate(angle);
      c.drawImage(brass,-size*.37,-size*.515,size*.74,size*.74);
      c.restore();
    }
    if (motion && age<.11) {
      const fx=cx+u*muzzle,fy=cy-size*.28,r=size*.18*(1-age/.11);
      const g=c.createRadialGradient(fx,fy,0,fx,fy,r);
      g.addColorStop(0,'#fff');g.addColorStop(.32,'#ffde70');g.addColorStop(1,'#ff800000');
      dot(fx,fy,r,g);
    }
  }
  function drawEffects() {
    for (const s of shots) {
      const p=(time-s.at)/.45, [x,y]=path(s,p), r=u*radius*(1+(1-p)*1.28);
      for(let i=6;i>0;i--) {
        if (p>i*.018) dot(...path(s,p-i*.018),r*(1-i*.12),'#ffe16b9c');
      }
      dot(x,y,r+1,'#6b3720');dot(x,y,r,GOLD);dot(x-r*.27,y-r*.31,r*.55,'#fffceb');
    }
    for (let j=marks.length-1;j>=0;j--) {
      const m=marks[j], age=time-m.at;
      if (age>1.5) { marks.splice(j,1); continue; }
      const [,y]=path({src:m.x,dst:m.x},m.p),x=cx+m.x*u;
      c.globalAlpha=Math.min(1,(1.5-age)*2);dot(x,y,u*radius*1.5,'#612034');
      dot(x,y,u*radius*1.5,'#ffa77c',1.5);c.globalAlpha=1;
    }
    for (let j=sparks.length-1;j>=0;j--) {
      const sp=sparks[j], t=(time-sp.at)/.48;
      if (t>=1) { sparks.splice(j,1); continue; }
      const [,y]=path({src:sp.x,dst:sp.x},sp.p);
      dot(cx+(sp.x+sp.vx*t)*u,y+u*(sp.vy*t+.055*t*t),(1-t)*3.4,sp.color);
    }
  }
  function paintFrame() {
    const {angle,muzzle}=gun();
    c.lineCap='round'; c.lineJoin='round';
    landscape();drawDoor(0);drawDoor(1);
    if(arcade || startShield!==null) drawShield();
    if(finish===null) drawAim(muzzle);
    drawCannon(angle,muzzle);drawEffects();
  }
  function loop(now) {
    const dt=clamp((now-last)/1000,0,.08);last=now;
    if (!api.paused() && !document.hidden) {
      tick(dt);paintFrame();
      if (arcade && finish!==null && time-finish>.55) {
        api.done(points, '명중 '+goals+'회 · 실패 '+missed+'회 · 최고 '+best+'콤보');
        return;
      }
      if (!arcade && finish!==null && time-finish>.82) {
        api.done(1+Number(!usedHelp)+Number(!missed),'왼쪽 3개 · 오른쪽 3개 통과 · 실패 '+missed+'회');
        return;
      }
    } else release();
    if (alive) raf=requestAnimationFrame(loop);
  }
  guide(); raf=requestAnimationFrame(loop);
  return ()=>{alive=false;release();cancelAnimationFrame(raf);observer.disconnect();stop.abort();};
};
