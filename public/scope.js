'use strict';
// The side view follows the shot's horizontal direction, including its yaw.
window.createScope = function createScope(container) {
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  container.classList.add('ballistic-scope');
  container.replaceChildren(c);
  c.setAttribute('role','img');
  const gun = new Image();
  const tau = 2*Math.PI, rad = Math.PI/180;
  let state, dirty = true;
  gun.onload=()=>{ dirty=true; if (state) update(state); };
  gun.src='art/gun-side.webp';
  function line(x1,y1,x2,y2,color,width=1) {
    ctx.strokeStyle=color;ctx.lineWidth=width;
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
  }
  function dot(x,y,r,color) {
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  }
  function label(x,y,text,color,align='left') {
    ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(text,x,y);
  }
  function update({angle,power,range,height,radius,visible=1,flight=null,yaw=0,wall=0}) {
    const w=container.clientWidth,h=container.clientHeight;
    if (!w || !h) return;
    const dpr=Math.min(3,window.devicePixelRatio||1);
    const next={angle,power,range,height,radius,visible,flight,yaw,wall,w,h,dpr};
    if (!dirty && Object.keys(next).every(k=>next[k]===state[k])) return;
    state=next;dirty=false;
    if (c.width!==Math.round(w*dpr) || c.height!==Math.round(h*dpr)) {
      c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const theta=angle*rad, speed=.32*power;
    const distance=range/Math.cos(yaw*rad), vx=speed*Math.cos(theta), vy=speed*Math.sin(theta);
    const targetTime=distance/vx;
    const yAt=t=>vy*t-4.905*t*t;
    const size=Math.min(49,h*.5,w*.27), px=5+size*.39,py=h-size*.31-5;
    // Wheel axle and bore tip measured on the side-view sprite.
    const x0=px+size*(.73*Math.cos(theta)-.127*Math.sin(theta));
    const y0=py-size*(.73*Math.sin(theta)+.127*Math.cos(theta));
    const endX=w-15;
    const amount=Math.min(1,Math.max(visible,flight??0,0));
    const peak=yAt(Math.min(vy/9.81,targetTime*amount));
    // Fit only the revealed trajectory, without exposing the hidden landing point.
    const scale=Math.min(7,(y0-22)/Math.max(.5,height+radius,wall,peak));
    const targetY=y0-height*scale;
    const lower=h-17;
    const x=f=>x0+(endX-x0)*f, y=f=>y0-yAt(targetTime*f)*scale;
    ctx.lineCap='round';ctx.font='bold 12px Arial, sans-serif';
    const info='고도 '+Math.round(angle)+'도, 속력 '+speed.toFixed(1)+' m/s, 거리 '+distance.toFixed(1)+' m';
    if(c.getAttribute('aria-label')!==info)c.setAttribute('aria-label',info);
    label(9,15,Math.round(angle)+'°','#ffe18a');
    label(w-9,15,flight==null?speed.toFixed(1)+' m/s':(targetTime*flight).toFixed(2)+' s','#a6e7ff','right');
    ctx.font='bold 11px Arial, sans-serif';
    label(w-9,h-5,distance.toFixed(1)+' m','#b4ccdc','right');
    ctx.setLineDash([3,4]);
    line(x0,y0,endX,y0,'#527da6');
    line(endX,20,endX,lower,'#77a2ca');
    ctx.setLineDash([]);
    if (wall>0) {
      const mid=x(.5), top=y0-wall*scale;
      ctx.fillStyle='#992e4490';ctx.fillRect(mid-4,top,8,lower-top);
      for(let j=top+6;j<lower;j+=6)line(mid-3,j,mid+3,j-4,'#ffa089',1.5);
      line(mid-5,top,mid+5,top,'#ff8b53',2);
    }
    const reach=radius*scale;
    line(endX,targetY-reach,endX,targetY+reach,'#ffdc73',2);
    for(const dy of [-reach,reach])line(endX-4,targetY+dy,endX+4,targetY+dy,'#ffdc73',1.5);
    dot(endX,targetY,4.5,'#ffcf54');dot(endX,targetY,3.4,'#d84133');dot(endX,targetY,1.7,'white');
    const segments=Math.ceil((endX-x0)/6);
    for(let i=0;i<=segments*amount;i++) {
      const f=i/segments;
      if (y(f)>lower) break;
      dot(x(f),y(f),1.6,f<=(flight??-1)?'#ffec97':'#7df8ff');
    }
    ctx.save();ctx.translate(px,py);ctx.rotate(-theta);
    if(gun.naturalWidth)ctx.drawImage(gun,-size*.247,-size*.30,size,size*.484);
    ctx.restore();
    if (flight!=null) {
      const fx=x(flight),fy=Math.min(lower,y(flight));
      ctx.save();ctx.shadowColor='#ffb42c';ctx.shadowBlur=6;
      dot(fx,fy,3.6,'#ffd14d');dot(fx-.6,fy-.7,1.7,'#fff');ctx.restore();
    }
  }
  return update;
};
