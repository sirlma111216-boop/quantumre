// Run from quantumre with node tests/arcade.cjs. BASE_URL can point to a deployment.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')
const {cannon}=require('./play.cjs')
const {trajectory,target}=require('../public/ballistics.js')
const url=process.env.BASE_URL||pathToFileURL(path.resolve('public/index.html')).href

// Aim with the same SI units as the game. Estimate time to impact, then
// correct for lateral drift and motion. No game state is written here.
function aim(scene,goal,angle,power,delay){
  let yaw=0
  for(let i=0;i<5;i++){
    const t=trajectory(scene,{angle,power,yaw}).time
    const x=target(goal,scene.clock+delay+.32*t)-.5*scene.wind*t*t
    yaw=Math.max(-20,Math.min(20,Math.round(Math.atan2(x,scene.range)*720/Math.PI)/4))
  }
  const shot=trajectory(scene,{angle,power,yaw})
  if(shot.blocked||shot.end<1)return null
  const dx=shot.impact.x-target(goal,scene.clock+delay+shot.duration)
  const error=Math.hypot(dx,shot.impact.y-goal.height)/goal.radius
  return {yaw,angle,power,error,cost:error+.025*shot.duration}
}

function arcade(page,touch=false){
  const gun=cannon(page)
  const action=touch?'tap':'click'
  const act=id=>page.locator('[data-act="'+id+'"]').last()[action]()
  const completed=page.locator('dialog.a-complete[open]')
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
  const snap=id=>page.screenshot({path:'test-results/arcade-'+id+(touch?'-'+page.viewportSize().width:'')+'.jpg',quality:86})
  async function state(){
    const data=await gun.game.evaluate(el=>({...el.dataset}))
    const s={targets:JSON.parse(data.targets),double:data.double==='true'}
    assert.match(data.double,/^(true|false)$/)
    for(const name of ['round','clock','range','wall','wind','selected','score','combo','hits','bonusTime','remaining']){
      s[name]=Number(data[name])
      assert.ok(Number.isFinite(s[name]),'Missing or invalid arcade data-'+name)
    }
    return s
  }
  async function wave(n,kinds){
    await gun.ready()
    const s=await state()
    assert.equal(s.round,n,'Wrong wave number')
    assert.equal(s.targets.length,3,'A fresh wave must have three targets')
    for(const id of [0,1,2]){
      const goal=s.targets.find(t=>t.id===id)
      assert.ok(goal,'Missing arcade target '+id)
      if(kinds)assert.equal(goal.kind,kinds[id])
      await gun.game.locator('button[data-pick="'+id+'"]').waitFor()
    }
    return s
  }
  async function fresh(){
    const check=s=>{
      for(const k of ['score','hits','combo','bonusTime'])assert.equal(s[k],0,k+' did not reset')
      assert.equal(s.double,false)
      assert.ok(Math.abs(s.remaining-45)<.1,'Clock started before first shot')
    }
    check(await wave(1,['normal','clock','star']))
    await page.waitForTimeout(1250)
    check(await state())
  }
  async function open(){
    const link=new URL(url)
    if(touch)link.searchParams.set('mission','7')
    else link.searchParams.delete('mission')
    await page.goto(link.href,{waitUntil:'domcontentloaded',timeout:60000})
    if(!touch)await act('arcade')
    await page.locator('dialog[open] [data-act=s7]').waitFor()
    await snap('intro')
    await act('s7')
    await fresh()
    await snap('start')
  }
  async function pause(){
    await page.keyboard.press('Escape')
    await page.locator('dialog[open]').waitFor()
    const a=await state()
    await page.waitForTimeout(1200)
    const b=await state()
    assert.equal(b.remaining,a.remaining,'Countdown continued while paused')
    assert.equal(b.clock,a.clock,'Target clock continued while paused')
    await snap('pause')
    await act('close')
    await page.waitForTimeout(1250)
    assert.ok((await state()).remaining<a.remaining,'Countdown did not resume')
  }
  async function miss(){
    const before=await state()
    assert.ok(before.combo>0&&before.score>=100)
    await gun.set('angle',10)
    await gun.set('power',25)
    await gun.fire[action]()
    await gun.ready()
    const after=await state()
    assert.equal(after.combo,0)
    assert.equal(after.score,Math.max(0,before.score-50))
    assert.equal(after.hits,before.hits)
    assert.equal(after.bonusTime,before.bonusTime)
    assert.equal(after.targets.length,before.targets.length)
    await snap('miss')
  }
  async function shoot(id){
    await gun.ready()
    await gun.game.locator('button[data-pick="'+id+'"]')[action]()
    const before=await state()
    assert.equal(before.selected,id,'Target picker did not switch')
    const goal=before.targets.find(t=>t.id===id)
    assert.ok(goal,'Attempt to shoot a removed target')
    let best
    const delay=touch?.11:.065
    for(let angle=10;angle<=62;angle++)for(let power=25;power<=100;power++){
      const shot=aim(before,goal,angle,power,delay)
      if(shot&&(!best||shot.cost<best.cost))best=shot
    }
    assert.ok(best,'No viable trajectory')
    await gun.set('angle',best.angle)
    await gun.set('power',best.power)
    const fresh=aim(await state(),goal,best.angle,best.power,delay)
    await gun.set('yaw',fresh?.yaw??best.yaw)
    await gun.fire[action]()
    await gun.ready()
    const after=await state()
    if(after.hits===before.hits){
      assert.equal(after.score,Math.max(0,before.score-50))
      assert.equal(after.combo,0)
      return false
    }
    assert.equal(after.hits,before.hits+1)
    assert.equal(after.combo,before.combo+1)
    const complete=before.targets.length===1
    assert.equal(after.round,before.round+(complete?1:0))
    assert.equal(after.targets.length,complete?3:before.targets.length-1)
    if(!complete)assert.ok(!after.targets.some(t=>t.id===id),'Wrong target removed')
    const points=100+Math.min(100,10*before.combo)+(goal.kind==='star'?200:0)
    const multiplier=before.double?2:1
    const gain=after.score-before.score
    const valid=[0,50].map(bull=>(points+bull)*multiplier+(complete?100:0))
    assert.ok(valid.includes(gain),goal.kind+' gave '+gain+' points, expected '+valid.join(' or '))
    assert.equal(after.double,goal.kind==='double','Double bonus was not armed or consumed correctly')
    const seconds=goal.kind==='clock'?5:0
    assert.equal(after.bonusTime,Math.min(30,before.bonusTime+seconds))
    console.log('Arcade',before.round,goal.kind,'+'+gain,'score',after.score,'time',after.remaining)
    return true
  }
  async function hit(id){
    for(let attempt=0;attempt<3;attempt++)if(await shoot(id))return
    assert.fail('Repeated misses for target '+id)
  }
  return {act,snap,open,fresh,state,wave,pause,miss,hit,completed,errors}
}
module.exports={arcade,aim}

if(require.main===module)(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  page.setDefaultTimeout(25000)
  const game=arcade(page)
  try{
    await game.open()
    const start=Date.now()
    await game.hit(1)
    await game.snap('clock')
    await game.pause()
    await game.miss()
    await game.hit(2)
    await game.snap('star')
    await game.hit(0)
    await game.wave(2,['double','clock','star'])
    await game.snap('second')
    await game.hit(0)
    await game.snap('double')
    await game.hit(2)
    await game.hit(1)
    const third=await game.wave(3)
    assert.equal(third.hits,6)
    assert.equal(third.bonusTime,10)
    await game.snap('third')
    const extra=third.targets.find(t=>t.kind!=='clock')
    if(extra)await game.hit(extra.id)
    // No more shots. The game must finish when the countdown reaches zero.
    const last=await game.state()
    await game.completed.waitFor({timeout:95000})
    assert.ok((Date.now()-start)/1000>=45+last.bonusTime-4,'Round expired prematurely')
    await game.snap('ending')
    const score=Number((await game.completed.locator('.a-points').innerText()).replace(/\D/g,''))
    assert.equal(score,last.score,'Ending score did not match the final hit')
    await game.act('retry')
    await game.fresh()
    await game.snap('retry')
    await game.act('pause')
    await game.act('home')
    await page.reload({waitUntil:'domcontentloaded',timeout:60000})
    await game.act('arcade')
    const intro=await page.locator('dialog[open]').innerText()
    assert.ok(intro.includes(score.toLocaleString('ko-KR'))||intro.includes(String(score)),'High score not retained')
    await game.snap('record')
    assert.deepEqual(game.errors,[])
  }catch(e){
    await game.snap('failure')
    console.error(game.errors)
    throw e
  }finally{await browser.close()}
})()
