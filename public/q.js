// Educational two-slit model. Samples are conditioned on reaching the detector.
// No slit label is assigned to a coherent detection.
;(() => {
'use strict'
const N=800
const setup=(mode=0)=>({gates:mode===2?1:3,visibility:mode===1?0:1,gap:1,wave:1})
function distribution({gates,visibility,gap,wave,phase=0}){
  const weights=new Float64Array(N), cdf=new Float64Array(N)
  let sum=0
  for(let i=0;i<N;i++){
    const x=(i+.5)*2/N-1, envelope=d=>Math.exp(-.5*((x+d)/(.31*wave))**2)
    const a=(gates&1)?envelope(.23*gap):0, b=(gates&2)?envelope(-.23*gap):0
    const angle=2*Math.PI*x*gap/(.34*wave)+phase
    weights[i]=Math.max(0,a+b+2*visibility*Math.sqrt(a*b)*Math.cos(angle))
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

function quantumBrush(c){
  const emitter=new Image()
  emitter.src='art/quantum-emitter.webp'
  const aqua='#78f8ff',gold='#ffe086',red='#ff799c',tau=2*Math.PI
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
  function rig(w,y,depth,config,burst,time,markers=null,interactive=false,source=null){
    const cx=w/2,s=Math.min(w/565,depth/245,1.95),gy=y+depth*.23,ey=y+depth*.75
    const gap=config.gap*w*.119,slot=w*.048
    // A single coherent source illuminates both openings.
    shine(cx,ey,128*s,'#37ceff66')
    if(burst&&interactive){
      const {age,first}=burst
      const period=105*config.wave
      const total=first?1:Math.min(8,1+Math.floor(age/period))
      c.save()
      c.beginPath();c.rect(w*.045,y,w*.91,depth);c.clip()
      c.globalCompositeOperation='lighter'
      const origin=ey-31*s
      for(let j=0;j<total;j++){
        const t=(first?age:age%period+j*period)/650
        if(t<.56){
          const a=t/.56
          const z=origin+(gy-origin)*a, wide=(gap+slot)*a
          c.beginPath();c.moveTo(cx-wide,z+8*s*a)
          c.quadraticCurveTo(cx,z-11*s*a,cx+wide,z+8*s*a)
          c.strokeStyle=first?'#bfffff':'#62dcff91';c.lineWidth=first?3:2;c.stroke()
        }else if(t<1.04){
          const a=(t-.56)/.48
          c.save();c.beginPath();c.rect(0,y,w,gy-y);c.clip()
          for(const side of [-1,1]){
            c.beginPath();c.ellipse(cx+side*gap,gy,Math.max(.01,a*w*.32),Math.max(.01,(gy-y)*a*1.3),0,Math.PI,tau)
            c.strokeStyle=first?'#cffbff':'#8abfff9a';c.lineWidth=first?3:1.75;c.stroke()
          }
          c.restore()
        }
      }
      c.restore()
    }else if(burst){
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
      }else if(config.gates===3){
        const strength=markers?(sign<0?markers.left:markers.right)/100:1-config.visibility
        if(strength>0){
          const laser=gy+gh*.35*Math.sin(time*.005)
          c.save();c.globalAlpha=.34+.66*strength
          shine(x,laser,slot*(.42+.58*strength),'#ff217bbb')
          line(x-slot*.5,laser,x+slot*.5,laser,red,1+strength*3)
          ellipse(x,gy-gh*.5,10*s,10*s,'#9d265f',red)
          ellipse(x,gy-gh*.5,4*s,4*s,'#ffdce5')
          c.restore()
        }
      }
    }
    c.save();c.translate(cx,ey);c.scale(s,s)
    ellipse(0,36,93,17,'#050921a8')
    if(source){
      if(source.naturalWidth){
        const width=119*source.naturalWidth/source.naturalHeight
        c.drawImage(source,-width/2,-66,width,119)
      }
      c.restore()
      return
    }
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
    if(!interactive){
      text('양자원',cx-w*.214,ey,fs,'#d9ffff','right')
      line(cx-w*.202,ey,cx-s*98,ey,'#a1eaffce')
    }
    c.restore()
  }
  return {aqua,gold,red,tau,box,line,shine,text,grad,ellipse,rig}
}
window.quanta={distribution,sample,board,setup,emit,quantumBrush}
})()
