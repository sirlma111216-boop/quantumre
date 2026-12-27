// SI units. z points downrange, x right, y upwards relative to the muzzle.
;(() => {
  const g=9.81, rad=Math.PI/180
  const courses=[
    ['첫 포물선',16,1.8,-3,1.55,0,0,0,1],
    ['멀어진 성문',24,3.1,3,1.35,0,0,0,1],
    ['방패 너머',22,1.5,-3,1.2,0,0,0,.84],
    ['강한 옆바람',27,2.5,3,1.08,-4.8,0,0,.76],
    ['흔들리는 표적',29,1.9,-3,1,0,1.56,1.52,.69],
    ['바람 속 사격',32,2.9,3,.9,2.1,2.25,1.86,.61]
  ]
  function course(n,extra=false,random=Math.random){
    const [title,range,height,center,radius,wind,amplitude,frequency,preview]=courses[n-1]
    const wall=range*(n===3 ? .196 : n===5 ? .22 : 0)
    const level={n,title,range,height,center,radius,wind,amplitude,frequency,preview,wall}
    if(extra){
      level.range=26+Math.floor(9*random())
      level.center=random()<.5?3:-3
      level.wind=(random()<.5?-1:1)*(1.5+Math.floor(11*random())/10)
      level.height=1.6+Math.floor(17*random())/10
    }
    return level
  }
  function target(level,clock){
    return level.center+level.amplitude*Math.sin(clock*level.frequency)
  }
  // Evaluate the same analytic trajectory for aiming, animation and collision.
  function trajectory(level,{angle,power,yaw}){
    const v=.32*power, horiz=v*Math.cos(angle*rad)
    const vy=v*Math.sin(angle*rad),vx=horiz*Math.sin(yaw*rad),vz=horiz*Math.cos(yaw*rad)
    const time=level.range/vz
    function at(f){
      const t=time*f
      return {x:vx*t+.5*level.wind*t*t,y:vy*t-.5*g*t*t,z:vz*t}
    }
    const ground=(vy+Math.sqrt(vy*vy+2*g*1.6))/g/time
    const blocked=level.wall>0 && ground>=.5 && at(.5).y<=level.wall
    const end=blocked ? .5 : Math.min(ground,1)
    return {at,time,blocked,end,impact:at(end),duration:time*.32*end}
  }
  function result(level,shot,start){
    const dx=shot.impact.x-target(level,start+shot.duration),dy=shot.impact.y-level.height
    const error=Math.hypot(dx,dy)/level.radius
    const hit=shot.end===1 && error<=1
    return {dx,dy,error,hit,bull:hit&&error<=.33}
  }
  const model={course,target,trajectory,result}
  if(typeof module!=='undefined')module.exports=model
  else window.ballistics=model
})()
