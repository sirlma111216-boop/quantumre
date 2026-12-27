// End-to-end smoke test: run with npm test or BASE_URL=https://... npm test.
const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const url=process.env.BASE_URL || pathToFileURL(path.resolve('public/index.html')).href
fs.mkdirSync('test-results',{recursive:true})
// Drive the same three sliders as a player. All observations come from the
// on-screen stage and its DOM attributes. No application internals are called.
function cannon(page){
  const game=page.locator('.cn-game')
  const fire=game.locator('.cn-fire')
  const slider=name=>game.locator('input[type=range][name="'+name+'"]')
  const state=async()=>{
    const data=await game.evaluate(el=>({...el.dataset}))
    const s={}
    for(const name of ['round','range','wind','height','center','amplitude','frequency','clock','radius']){
      s[name]=Number(data[name])
      assert.ok(Number.isFinite(s[name]),'Missing or invalid data-'+name+' on cannon stage')
    }
    return s
  }
  const set=async(name,value)=>{
    const el=slider(name)
    await el.fill(String(value),{timeout:2000})
    assert.equal(Number(await el.inputValue()),value,'Slider '+name)
  }
  const ready=()=>page.locator('.cn-fire:enabled, dialog.a-complete[open]').first().waitFor()
  const target=(s,t)=>s.center+s.amplitude*Math.sin(t*s.frequency)
  const rad=Math.PI/180
  function aim(s,angle,power){
    const v=.32*power
    const base=s.range/(v*Math.cos(angle*rad))
    const vertical=v*Math.sin(angle*rad)
    // Yaw changes time of flight, drift and the moving target's position.
    let t=base, yaw=0
    for(let i=0;i<5;i++){
      const x=target(s,s.clock+.32*t+.055)-.5*s.wind*t*t
      yaw=Math.max(-20,Math.min(20,Math.round(4*Math.atan(x/s.range)/rad)/4))
      t=base/Math.cos(yaw*rad)
    }
    const dx=s.range*Math.tan(yaw*rad)+.5*s.wind*t*t-target(s,s.clock+.32*t+.055)
    const dy=vertical*t-4.905*t*t-s.height
    return {angle,power,yaw,error:Math.hypot(dx,dy)}
  }
  async function shoot(){
    const s=await state()
    let best
    // Arc over the mid-range obstacle, then prefer the closest impact.
    const [min,max]=s.round===4?[17,27]:[43,49]
    for(let a=min;a<=max;a++)for(let power=25;power<=100;power++){
      const shot=aim(s,a,power)
      if(!best||shot.error<best.error)best=shot
    }
    await set('angle',best.angle)
    await set('power',best.power)
    // Measure the clock again after the first two controls have settled.
    const fresh=aim(await state(),best.angle,best.power)
    await set('yaw',fresh.yaw)
    await fire.click({timeout:2000})
    return fresh
  }
  async function verifyPause(){
    await page.keyboard.press('Escape')
    await page.locator('dialog[open]').waitFor()
    const before=await state()
    await page.waitForTimeout(1200)
    const paused=await state()
    assert.equal(paused.clock,before.clock,'Flight clock advanced during pause')
    assert.equal(paused.round,before.round)
    await page.locator('dialog [data-act=close]').last().click()
  }
  return {game,state,ready,fire,slider,set,shoot,verifyPause,target}
}
// The solver picks values, but every shot and round transition uses the UI.
function water(page){
  const {levels,solve,win}=require('../public/tides.js')
  const game=page.locator('.wt')
  const scan=game.locator('.wt-scan')
  const hint=game.locator('.wt-hint')
  const slider=name=>game.locator('input[name="'+name+'"]')
  const value=async name=>Number(await slider(name).inputValue())
  const cleared=async()=>await game.getAttribute('data-cleared')==='true'
  const ready=()=>game.locator('.wt-scan:enabled').waitFor()
  const startRound=async n=>{
    await page.locator('.wt[data-round="'+n+'"]').waitFor()
    await ready()
    assert.equal(await cleared(),false,'Stale success at round '+n)
    assert.equal(await slider('wave').isDisabled(),n===2,'Wave lock at round '+n)
    assert.equal(await slider('gap').isDisabled(),n===1,'Gap lock at round '+n)
  }
  async function align(n){
    const level=levels[n-1]
    const target=solve(level,await value('wave'),await value('gap'))
    assert.ok(target&&win(level,target.wave,target.gap),'No solution at round '+n)
    for(const name of ['wave','gap']){
      const el=slider(name)
      if(await el.isEnabled())await el.fill(String(target[name]))
      assert.equal(await value(name),target[name],name+' at round '+n)
    }
    console.log('Water',n,'wave',target.wave,'gap',target.gap)
  }
  async function keys(name,up,down,locked=false){
    const before=await value(name)
    const grow=before<Number(await slider(name).getAttribute('max'))
    await page.keyboard.press(grow?up:down)
    assert.equal(await value(name),before+(locked?0:grow?1:-1),name+' keyboard control')
    await page.keyboard.press(grow?down:up)
    assert.equal(await value(name),before,name+' reverse key')
  }
  async function verifyMiss(){
    assert.equal(win(levels[0],await value('wave'),await value('gap')),false)
    await page.keyboard.press('Space')
    await game.locator('.wt-scan:disabled').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('dialog[open]').waitFor()
    await page.waitForTimeout(1500)
    assert.ok(await scan.isDisabled(),'Shot finished while paused')
    await page.locator('dialog [data-act=close]').last().click()
    await ready()
    assert.equal(await cleared(),false,'Miss incorrectly counted as success')
    assert.equal(await game.getAttribute('data-round'),'1')
  }
  async function hit(touch=false){
    if(touch)await scan.tap()
    else await scan.click()
    await game.locator('.wt-scan:disabled').waitFor()
    await ready()
    assert.ok(await cleared(),'Shot should have cleared round '+await game.getAttribute('data-round'))
    if(touch)await scan.tap()
    else await scan.click()
  }
  return {game,scan,hint,slider,value,keys,startRound,align,verifyMiss,hit}
}

// Stage 3. Exact probabilities are deterministic, individual hits are random.
function bands(page,touch=false){
  const {levels,solve,read,win}=require('../public/fringes.js')
  const timeout=25000
  const game=page.locator('.qb')
  const slider=name=>game.locator('input[name="'+name+'"]')
  const value=async name=>Number(await slider(name).inputValue())
  const button=id=>game.locator('.qb-'+id)
  const press=id=>button(id)[touch?'tap':'click']({timeout})
  const count=async()=>Number(await game.getAttribute('data-count'))
  const wait=state=>page.locator('.qb'+state).waitFor({timeout})
  const idle=n=>wait('[data-busy="false"][data-count="'+n+'"]')
  async function checkZones(n){
    const expected=read(levels[n-1],await value('wave'),await value('gap'))
    const seen=await button('target').evaluateAll(nodes=>nodes.map(el=>({
      prob:parseFloat(el.dataset.prob),hits:parseFloat(el.dataset.hits)
    })))
    const total=await count()
    assert.equal(seen.length,expected.length,'Wrong number of target zones')
    if(n===6)assert.equal(seen.length,3)
    seen.forEach(({prob,hits},i)=>{
      assert.ok(Math.abs(prob-expected[i])<=.050001,'Theory mismatch at '+n+'/'+i+': '+prob+' vs '+expected[i])
      assert.ok(Number.isInteger(hits)&&hits>=0&&hits<=total,'Invalid hit count at '+n+'/'+i)
    })
  }
  async function startRound(n){
    const level=levels[n-1]
    await wait('[data-round="'+n+'"]')
    await idle(0)
    assert.notEqual(await game.getAttribute('data-cleared'),'true')
    for(const name of ['wave','gap']){
      assert.equal(await value(name),level[name],name+' initial value at round '+n)
      assert.equal(await slider(name).isDisabled(),name==='gap'?n===1:n===2,name+' lock at round '+n)
    }
    assert.equal(win(level,level.wave,level.gap),false,'Round begins pre-solved')
    await checkZones(n)
  }
  async function keys(name,locked=false){
    const before=await value(name)
    const grow=before<160
    const pair=name==='wave'?['ArrowRight','ArrowLeft']:['KeyD','KeyA']
    if(!grow)pair.reverse()
    await page.keyboard.press(pair[0])
    assert.equal(await value(name),before+(locked?0:grow?2:-2),name+' key step')
    await page.keyboard.press(pair[1])
    assert.equal(await value(name),before,name+' reverse key')
  }
  async function toggle(){
    const curve=button('curve')
    assert.equal(await curve.getAttribute('aria-pressed'),'true')
    for(const state of ['false','true']){
      await press('curve')
      assert.equal(await curve.getAttribute('aria-pressed'),state)
    }
  }
  async function beginBurst(){
    await press('burst')
    await wait('[data-busy="true"]:not([data-count="0"])')
  }
  async function pauseMiss(){
    await beginBurst()
    await page.keyboard.press('Escape')
    await page.locator('dialog[open]').waitFor({timeout})
    const before=await count()
    assert.ok(before>0&&before<1000,'Expected an unfinished burst')
    await page.waitForTimeout(750)
    assert.equal(await count(),before,'Detections advanced during pause')
    await page.locator('dialog [data-act=close]').last().click()
    await idle(1000)
    assert.notEqual(await game.getAttribute('data-cleared'),'true','Unsolved target accepted')
    await checkZones(1)
  }
  async function stopEarly(){
    await beginBurst()
    await press('burst')
    await wait('[data-busy="false"]')
    const partial=await count()
    assert.ok(partial>0&&partial<1000,'Second tap should stop the burst early')
    await page.waitForTimeout(350)
    assert.equal(await count(),partial,'Stopped burst kept firing')
  }
  async function clear(n){
    const level=levels[n-1]
    const solution=solve(level,await value('wave'),await value('gap'))
    assert.ok(solution&&win(level,solution.wave,solution.gap),'No solution for round '+n)
    for(const name of ['wave','gap']){
      const el=slider(name)
      if(await el.isEnabled())await el.fill(String(solution[name]))
      assert.equal(await value(name),solution[name])
    }
    await idle(0)
    await checkZones(n)
    assert.notEqual(await game.getAttribute('data-cleared'),'true','Solution requires detections')
    await press('burst')
    await idle(1000)
    await wait('[data-cleared="true"]')
    await checkZones(n)
    console.log('Bands',n,'wave',solution.wave,'gap',solution.gap)
  }
  return {game,slider,value,press,idle,checkZones,startRound,keys,toggle,pauseMiss,stopEarly,clear}
}

// Mission 4. Select dial settings with the model and use the public controls
// for both the short trial and the full restoration.
function hunt(page,touch=false){
  const {levels,check,solve}=require('../public/observation.js')
  const timeout=25000
  const game=page.locator('.qh')
  const slider=name=>game.locator('input[name="'+name+'"]')
  const value=async name=>Number(await slider(name).inputValue())
  const button=id=>game.locator('.qh-'+id)
  const press=id=>button(id)[touch?'tap':'click']({timeout})
  const wait=state=>page.locator('.qh'+state).waitFor({timeout})
  const idle=n=>wait('[data-busy="false"][data-count="'+n+'"]')
  const names=['left','right','phase']
  const settings=async()=>Object.fromEntries(await Promise.all(names.map(async name=>[name,await value(name)])))
  async function verify(n){
    const level=levels[n-1],s=await settings()
    if(level.linked)assert.equal(s.left,s.right,'Linked detectors disagree')
    if(!level.phaseOn)assert.equal(s.phase,0,'Locked phase was changed')
    const expected=check(level,s)
    const power=await game.getAttribute('data-power')
    assert.match(power,/^\d+$/)
    assert.equal(Number(power),Math.round(expected.power),'Visibility at round '+n)
    return expected
  }
  async function startRound(n){
    const level=levels[n-1]
    await wait('[data-round="'+n+'"][data-cleared="false"]')
    await idle(0)
    for(const name of names){
      const locked=name==='right'?level.linked:name==='phase'?!level.phaseOn:false
      assert.equal(await slider(name).isDisabled(),locked,name+' lock at round '+n)
      assert.equal(await value(name),level.start[name],name+' initial value at round '+n)
    }
    assert.equal((await verify(n)).win,false,'Round '+n+' already solved')
  }
  async function keys(n,name,afterStep){
    const before=await value(name)
    const step=name==='phase'?5:1
    const grow=before<(name==='phase'?180:100)
    const locked=await slider(name).isDisabled()
    const pair={left:['ArrowRight','ArrowLeft'],right:['KeyD','KeyA'],phase:['KeyE','KeyQ']}[name]
    if(!grow)pair.reverse()
    await page.keyboard.press(pair[0])
    assert.equal(await value(name),before+(locked?0:grow?step:-step),name+' key step')
    await verify(n)
    if(afterStep)await afterStep()
    await page.keyboard.press(pair[1])
    assert.equal(await value(name),before,name+' reverse key')
    await verify(n)
  }
  async function toggle(){
    assert.equal(await button('curve').getAttribute('aria-pressed'),'true')
    for(const state of ['false','true']){
      await press('curve')
      assert.equal(await button('curve').getAttribute('aria-pressed'),state)
    }
  }
  async function pauseMiss(){
    await page.keyboard.press('Space')
    await wait('[data-busy="true"]:not([data-count="0"])')
    await page.keyboard.press('Escape')
    await page.locator('dialog[open]').waitFor({timeout})
    const before=Number(await game.getAttribute('data-count'))
    assert.ok(before>0&&before<2000,'Expected an incomplete restoration')
    assert.ok(await slider('left').isDisabled(),'Detector still enabled in flight')
    await page.waitForTimeout(850)
    assert.equal(Number(await game.getAttribute('data-count')),before,'Shot advanced during pause')
    await page.locator('dialog [data-act=close]').last().click()
    await idle(2000)
    assert.equal(await game.getAttribute('data-cleared'),'false','Failed restoration counted as a win')
    assert.ok(await slider('left').isEnabled())
  }
  async function trial(){
    await press('test')
    await idle(500)
    assert.equal(await game.getAttribute('data-cleared'),'false','A trial should never clear the round')
  }
  async function compare(){
    await idle(0)
    const label=()=>button('compare').getAttribute('aria-pressed')
    const before=await label()
    await press('compare')
    assert.notEqual(await label(),before,'Comparison did not switch')
    await press('compare')
    assert.equal(await label(),before,'Comparison did not switch back')
    await idle(0)
  }
  async function clear(n){
    const level=levels[n-1],answer=solve(level,await settings())
    assert.ok(answer&&check(level,answer).win,'No solution for round '+n)
    for(const name of names){
      const el=slider(name)
      if(await el.isEnabled()&&await value(name)!==answer[name])await el.fill(String(answer[name]))
      assert.equal(await value(name),answer[name],name+' at round '+n)
    }
    assert.ok((await verify(n)).win,'Invalid restoration settings')
    if(n===6)await trial()
    await press('fire')
    await idle(2000)
    await wait('[data-cleared="true"]')
    await button('next').waitFor({timeout})
    console.log('Hunt',n,'left',answer.left,'right',answer.right,'phase',answer.phase)
  }
  return {game,slider,value,press,idle,verify,startRound,keys,toggle,pauseMiss,trial,compare,clear}
}

// Mission 5 compares probability distributions. A sampled histogram need not
// have an exact match, even when the two sets of controls are identical.
function matchGame(page,touch=false){
  const {levels,match}=require('../public/resonance.js')
  const timeout=30000
  const game=page.locator('.qm')
  const keys={wave:['ArrowRight','ArrowLeft'],gap:['KeyD','KeyA'],mark:['KeyE','KeyQ'],phase:['KeyX','KeyZ']}
  const names=Object.keys(keys)
  const button=id=>game.locator('.qm-'+id)
  const press=id=>button(id)[touch?'tap':'click']({timeout})
  const slider=name=>game.locator('input[name="'+name+'"]')
  const value=async name=>Number(await slider(name).inputValue({timeout}))
  const state=async()=>Object.fromEntries(await Promise.all(names.map(async name=>[name,await value(name)])))
  const wait=attrs=>page.locator('.qm'+attrs).waitFor({timeout})
  const idle=count=>wait('[data-busy="false"][data-count="'+count+'"]')
  let level,variant
  async function verify(){
    const current=await state()
    const predicted=match(level,current)
    const percent=await game.getAttribute('data-percent')
    assert.ok(percent!==null&&percent.trim()!=='','Missing match percentage')
    assert.equal(Number(percent),predicted.percent,'Displayed match percentage')
    return predicted
  }
  async function startRound(n){
    await wait('[data-round="'+n+'"][data-cleared="false"]')
    await idle(0)
    const id=await game.getAttribute('data-variant')
    assert.match(id,/^[012]$/,'Missing or invalid mystery variant')
    variant=Number(id)
    level=levels[n-1][variant]
    const initial=await state()
    for(const name of names){
      assert.equal(initial[name],level.start[name],name+' start in round '+n)
      assert.equal(await slider(name).isEnabled(),level.active.includes(name),name+' lock in round '+n)
    }
    assert.equal((await verify()).win,false,'Mystery already solved on entry')
    return variant
  }
  async function keyStep(name,reverse=true){
    const before=await value(name)
    const step=name==='phase'?5:2
    const enabled=level.active.includes(name)
    const grow=before<Number(await slider(name).getAttribute('max'))
    await page.keyboard.press(keys[name][grow?0:1])
    assert.equal(await value(name),before+(enabled?(grow?step:-step):0),name+' shortcut')
    await verify()
    if(reverse){
      await page.keyboard.press(keys[name][grow?1:0])
      assert.equal(await value(name),before,name+' reverse shortcut')
    }
  }
  async function tapDial(name){
    const control=slider(name)
    const before=await value(name)
    const min=Number(await control.getAttribute('min')),max=Number(await control.getAttribute('max'))
    const up=before<=(min+max)/2
    const box=await control.boundingBox()
    assert.ok(box&&box.width>0&&box.height>0,'Missing '+name+' slider')
    const x=Math.round(box.width*(up?.83:.17)),y=Math.round(box.height/2)
    await control.tap({position:{x,y},timeout})
    const after=await value(name)
    assert.ok(up?after>before:after<before,'Tap did not change '+name)
    assert.ok(after>=min&&after<=max&&(after-min)%(name==='phase'?5:2)===0,'Invalid step on '+name)
    await verify()
  }
  async function toggle(id,initial,snap){
    const pressed=()=>button(id).getAttribute('aria-pressed')
    assert.equal(await pressed(),String(initial))
    await press(id)
    assert.equal(await pressed(),String(!initial))
    if(snap)await snap()
    await press(id)
    assert.equal(await pressed(),String(initial))
  }
  async function pauseMiss(){
    await page.keyboard.press('Space')
    await wait('[data-busy="true"]:not([data-count="0"])')
    await page.keyboard.press('Escape')
    await page.locator('dialog[open]').waitFor({timeout})
    const paused=Number(await game.getAttribute('data-count'))
    assert.ok(paused>0&&paused<2000,'Expected a partially completed submission')
    await page.waitForTimeout(850)
    assert.equal(Number(await game.getAttribute('data-count')),paused,'Detections continued while paused')
    await page.locator('dialog [data-act=close]').last().click({timeout})
    await idle(2000)
    assert.equal(await game.getAttribute('data-cleared'),'false','Incorrect match cleared the round')
  }
  async function trial(){
    if(touch)await press('test')
    else await page.keyboard.press('KeyF')
    await wait('[data-busy="true"]')
    for(const name of level.active)assert.ok(await slider(name).isDisabled())
    await idle(500)
    assert.equal(await game.getAttribute('data-cleared'),'false','Trial counts as a submission')
    await verify()
  }
  async function restoreBest(){
    const tested=await state()
    const name=level.active[0]
    if(touch)await tapDial(name)
    else await keyStep(name,false)
    await idle(0)
    await press('best')
    await idle(0)
    assert.deepEqual(await state(),tested,'Did not restore best tested settings')
    await verify()
  }
  async function campaign(snap){
    let first
    for(let n=1;n<=6;n++){
      const id=await startRound(n)
      if(n===1){
        first=id
        await snap('match-start')
        if(!touch){
          await pauseMiss()
          await snap('match-miss')
        }
        await toggle('curve',true)
        await toggle('merge',false,()=>snap('match-merge'))
      }
      if(n===2){
        await trial()
        await snap('match-trial')
        await restoreBest()
        await press('hint')
        await snap('match-hint')
      }
      if(!touch){
        for(const name of (n===1?names:level.active))await keyStep(name)
      }else if(n!==2){
        for(const name of level.active)await tapDial(name)
      }
      for(const name of level.active){
        if(await value(name)!==level.target[name])await slider(name).fill(String(level.target[name]),{timeout})
      }
      const result=await verify()
      assert.ok(result.win&&result.percent===100,'Target should give an exact match at round '+n)
      if(n===6){
        await trial()
        await snap('match-final')
        const dial=game.locator('.qm-dial').filter({has:page.locator('[name="phase"]')})
        const change=async sign=>dial.locator('[data-step="'+sign+'"]')[touch?'tap':'click']()
        await change(1)
        assert.equal((await verify()).win,false,'Final stage must reject a one-step phase error')
        await press('merge')
        await snap('match-difference')
        await change(-1)
        assert.equal((await verify()).percent,100)
        await snap('match-aligned')
        await press('merge')
      }
      await press('submit')
      await idle(2000)
      await wait('[data-cleared="true"]')
      assert.equal((await verify()).percent,100,'Exact submission changed the match')
      await button('next').waitFor({timeout})
      if(n===6)await snap('match-restored')
      console.log('Match',n,'variant',variant,'100%')
      await press('next')
    }
    await page.locator('dialog.a-complete[open]').waitFor({timeout})
    return first
  }
  return {campaign,startRound}
}
// A lab session has one working plate and up to three independent snapshots.
// The reference curve depends on settings, never on sampled point counts.
function freeLab(page,touch=false){
  const {create,overlap}=require('../public/laboratory.js')
  const timeout=30000
  const game=page.locator('.ql')
  const button=id=>game.locator('button[data-qa="'+id+'"]')
  const slider=name=>game.locator('input[name="'+name+'"]')
  const value=async name=>Number(await slider(name).inputValue({timeout}))
  const event=touch?'tap':'click'
  const press=id=>button(id)[event]({timeout})
  const attr=name=>game.getAttribute('data-'+name,{timeout})
  const expect=async props=>{
    for(const [name,v] of Object.entries(props))assert.equal(await attr(name),String(v),'Lab '+name)
  }
  const idle=count=>page.locator('.ql[data-busy="false"][data-count="'+count+'"]').waitFor({timeout})
  const controls=['wave','gap','left','right','phase']
  const dials=async()=>Object.fromEntries(await Promise.all(controls.map(async name=>[name,await value(name)])))
  async function fresh(){
    await idle(0)
    await expect({mode:'quantum',gates:3,saved:0,ref:0,overlap:'',zone:368})
    assert.deepEqual(await dials(),{wave:100,gap:100,left:0,right:0,phase:0})
    assert.ok(await slider('right').isHidden())
  }
  async function flip(name,initial){
    const state=()=>button(name).getAttribute('aria-pressed')
    assert.equal(await state(),String(initial),name+' initial state')
    await press(name)
    assert.equal(await state(),String(!initial),name+' toggle')
  }
  async function moveZone(){
    const canvas=game.locator('canvas.ql-detector')
    const box=await canvas.boundingBox()
    assert.ok(box&&box.width>0&&box.height>0,'Detector missing')
    await canvas[event]({position:{x:Math.round(box.width*.25),y:Math.round(box.height*.5)},timeout})
    const zone=await attr('zone')
    assert.ok(zone!==null&&Number(zone)>=0&&Number(zone)<368,'Detector selection did not move left')
  }
  async function shoot(){
    if(touch)await press('add1')
    else await page.keyboard.press('Space')
    await idle(1)
    if(touch)await press('add500')
    else{
      await page.keyboard.press('KeyF')
      await page.locator('.ql[data-busy="true"]:not([data-count="1"])').waitFor({timeout})
      await page.keyboard.press('Escape')
      await page.locator('dialog[open]').waitFor({timeout})
      const count=Number(await attr('count'))
      assert.ok(count>1&&count<501,'Pause missed the burst')
      await page.waitForTimeout(750)
      await expect({count})
      await page.locator('dialog [data-act=close]').last().click({timeout})
    }
    await idle(501)
  }
  async function exportCsv(){
    const [file]=await Promise.all([page.waitForEvent('download',{timeout}),press('csv')])
    assert.match(file.suggestedFilename(),/\.csv$/i)
    const stream=await file.createReadStream()
    const chunks=[]
    for await(const chunk of stream)chunks.push(chunk)
    const [header,...rows]=Buffer.concat(chunks).toString('utf8').trim().split(/\r?\n/)
    assert.match(header,/검출 수/)
    assert.equal(rows.length,800,'Expected one detector with 800 bins')
    let total=0
    rows.forEach((line,index)=>{
      const cols=line.split(',')
      assert.equal(cols[1],'quantum')
      assert.equal(Number(cols[10]),index)
      assert.equal(Number(cols[14]),501)
      total+=Number(cols[13])
    })
    assert.equal(total,501,'CSV lost detections')
  }
  async function adjust(name){
    const el=slider(name)
    const before=await value(name)
    if(touch||name==='right'){
      const box=await el.boundingBox()
      assert.ok(box&&box.width>0&&box.height>0,'Missing '+name+' slider')
      const fraction=name==='right'?.3:.76
      await el[event]({position:{x:Math.round(box.width*fraction),y:Math.round(box.height/2)},timeout})
      assert.notEqual(await value(name),before,name+' slider did not move')
    }else{
      const [up,down]={wave:['ArrowRight','ArrowLeft'],gap:['KeyD','KeyA'],left:['KeyE','KeyQ'],phase:['KeyX','KeyZ']}[name]
      await page.keyboard.press(up)
      assert.equal(await value(name),before+1,name+' keyboard step')
      await page.keyboard.press(down)
      assert.equal(await value(name),before,name+' reverse step')
      await el.fill(String({wave:128,gap:81,left:55,phase:90}[name]),{timeout})
    }
    await idle(0)
  }
  async function blocked(){
    for(const n of [1,50,500,2000]){
      const el=button('add'+n)
      assert.ok(await el.isHidden()||await el.isDisabled(),'Firing still possible with '+n+' shots')
    }
    await idle(0)
  }
  async function exercise(snap){
    await fresh()
    await shoot()
    await moveZone()
    await expect({count:501,saved:0})
    if(!touch)await exportCsv()
    await snap('lab-zone')
    await press('phaseInc')
    await idle(0)
    await expect({saved:0,ref:0})
    await press('restore')
    await idle(501)
    assert.equal(await value('phase'),0,'Temporary reference must recover the previous plate')
    await press('remove')
    await flip('curve',true)
    await flip('curve',false)
    await press('pin')
    await expect({saved:1,ref:1,count:501,overlap:100})
    await press('add50')
    await idle(551)
    await press('pin')
    await expect({saved:2,ref:2,count:551,overlap:100})
    await press('clear')
    await idle(0)
    await press('restore')
    await idle(551)
    await press('slot1')
    await expect({ref:1,count:551})
    await press('slot1')
    await expect({ref:0,overlap:''})
    await press('slot1')
    await press('restore')
    await idle(501)
    for(const name of ['wave','gap','phase','left'])await adjust(name)
    await expect({saved:2,ref:1})
    await flip('link',true)
    await slider('right').waitFor({timeout})
    assert.equal(await value('right'),await value('left'),'Linked detector did not follow')
    await adjust('right')
    const changed=await dials()
    assert.notEqual(changed.left,changed.right)
    await press('add2000')
    await idle(2000)
    await expect({overlap:overlap(create(changed),create())})
    await flip('merge',false)
    await snap('lab')
    await flip('merge',true)
    await press('pin')
    await expect({saved:3,ref:3,overlap:100,count:2000})
    await press('reset')
    await idle(0)
    await expect({mode:'quantum',gates:3,saved:3})
    if(await attr('ref')!=='3')await press('slot3')
    await press('restore')
    await idle(2000)
    assert.deepEqual(await dials(),changed,'Restored conditions changed')
    await press('remove')
    await expect({saved:2})
    await press('gate0')
    await idle(0)
    await expect({gates:2})
    await press('gate1')
    await expect({gates:0})
    await blocked()
    await snap('lab-closed')
    await press('gate0')
    await press('gate1')
    await press('ball')
    await expect({mode:'ball',gates:3})
    await press('add50')
    await idle(50)
    await press('pin')
    await expect({saved:3,ref:3,count:50})
    await snap('lab-ball')
    await press('water')
    await blocked()
    await expect({mode:'water',saved:3,ref:3})
    await snap('lab-water')
    await press('remove')
    await press('pin')
    await expect({saved:3,ref:3,count:0,overlap:100})
    await press('quantum')
    await expect({mode:'quantum',saved:3})
    await press('slot1')
    await press('restore')
    await idle(501)
    await expect({mode:'quantum',gates:3})
    await snap('lab-restored')
    const menu=game.locator('select')
    for(const [i,mode,count] of [[0,'quantum',2000],[1,'water',0],[2,'quantum',500],
      [3,'quantum',2000],[4,'quantum',2000],[5,'quantum',2000],[6,'quantum',2000]]){
      await menu.selectOption(String(i))
      await idle(count)
      await expect({mode,saved:3})
      if(i===0||i===2)await expect({overlap:100})
      else assert.ok(Number(await attr('overlap'))<100)
      if(i===1){
        await flip('freeze',false)
        await flip('slow',false)
        await flip('freeze',true)
        await snap('lab-example')
      }
    }
    await snap('lab-phase')
    await press('add2000')
    await page.locator('.ql[data-busy="true"]:not([data-count="2000"])').waitFor({timeout})
    await press('stop')
    const partial=Number(await attr('count'))
    assert.ok(partial>2000&&partial<4000,'Early stop must keep the new detections')
    await idle(partial)
    await press('slot1')
    await press('restore')
    await idle(501)
    await expect({overlap:100})
  }
  return {exercise,fresh}
}
module.exports={cannon,water,bands,hunt,matchGame,freeLab}

if(require.main===module)(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
  const p=await browser.newPage({viewport:{width:1366,height:768}})
  p.setDefaultTimeout(8000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
  const snap=async name=>{
    await p.waitForTimeout(220)
    await p.screenshot({path:'test-results/'+name+'.jpg',quality:82})
    console.log(name, (await p.locator('body').innerText()).replace(/\s+/g,' ').slice(0,140))
  }
  const act=id=>p.locator('[data-act="'+id+'"]').last().click()
  const q=id=>p.locator('[data-qa="'+id+'"]').click()
  const next=async n=>{
    await p.locator('dialog.a-complete[open]').waitFor()
    await snap('won'+(n-1))
    await act('s'+n)
  }
  try{
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
    await p.evaluate(()=>document.fonts.ready)
    await snap('home')
    await act('audio')
    await act('start')
    await snap('intro')
    await act('s1')
    await p.waitForTimeout(450)
    await snap('cannon')
    const gun=cannon(p)
    await gun.ready()
    const initial=await gun.state()
    assert.equal(initial.round,1)
    // Purposely undershoot to the wrong side and pause in flight.
    await gun.set('angle',34)
    await gun.set('power',25)
    await gun.set('yaw',initial.center>=0?-19.75:19.75)
    await gun.fire.click()
    assert.ok(await gun.slider('angle').isDisabled())
    await gun.verifyPause()
    await gun.ready()
    assert.equal((await gun.state()).round,1,'A miss must not advance the stage')
    await snap('miss')
    let moved=false
    for(let round=1;round<=6;round++){
      await gun.ready()
      const s=await gun.state()
      assert.equal(s.round,round)
      if(!moved&&s.amplitude>0&&s.frequency>0){
        await p.waitForTimeout(350)
        const later=await gun.state()
        assert.ok(later.clock>s.clock,'Target clock stalled')
        assert.notEqual(gun.target(s,s.clock),gun.target(later,later.clock))
        moved=true
        await snap('moving')
      }
      if(round===3){
        await gun.set('angle',20)
        await gun.set('power',65)
        await gun.set('yaw',-7.75)
        await gun.fire.click()
        await gun.ready()
        await snap('obstacle')
        assert.match(await p.locator('.cn-notice').innerText(),/방패에 맞았어요/)
        await p.locator('.cn-assist').click()
        assert.equal(await p.locator('.cn-assist').getAttribute('aria-pressed'),'true')
      }
      const progressed=round===6?p.locator('dialog.a-complete[open]'):p.locator('.cn-game[data-round="'+(round+1)+'"]')
      for(let attempt=1;attempt<=5;attempt++){
        await gun.ready()
        if(await progressed.count())break
        const shot=await gun.shoot()
        console.log('Shot',round,attempt,shot.angle,shot.power,shot.yaw)
        await gun.ready()
        if(await progressed.count())break
      }
      await progressed.waitFor({timeout:2500})
    }
    assert.ok(moved,'A campaign target must move')
    await next(2)
    const tides=water(p)
    for(let round=1;round<=6;round++){
      await tides.startRound(round)
      if(round===1){
        await snap('water')
        await tides.keys('wave','ArrowRight','ArrowLeft')
        await tides.keys('gap','KeyD','KeyA',true)
        await tides.verifyMiss()
        await snap('water-miss')
        await tides.hint.click()
        await snap('water-hint')
      }else if(round===2){
        await tides.keys('wave','ArrowRight','ArrowLeft',true)
        await tides.keys('gap','KeyD','KeyA')
      }
      await tides.align(round)
      if(round===3)await snap('buoy')
      if(round===4)await snap('dual')
      if(round===6)await snap('triple')
      await tides.hit()
    }
    await next(3)
    const fringes=bands(p)
    for(let n=1;n<=6;n++){
      await fringes.startRound(n)
      if(n===1){
        await snap('quantum')
        await p.keyboard.press('Space')
        await fringes.idle(1)
        await snap('bands-single')
        await fringes.press('fifty')
        await fringes.idle(51)
        await fringes.checkZones(n)
        await fringes.keys('gap',true)
        await fringes.idle(51)
        await fringes.keys('wave')
        await fringes.idle(0)
        await fringes.toggle()
        await fringes.pauseMiss()
        await snap('bands-miss')
        await fringes.press('hint')
        await snap('bands-hint')
      }else if(n===2){
        await fringes.keys('wave',true)
        await fringes.keys('gap')
      }else if(n===3){
        await fringes.stopEarly()
      }
      await fringes.clear(n)
      if(n===1){
        await snap('counts')
        await p.keyboard.press('r')
        await fringes.idle(2000)
        await fringes.checkZones(n)
        await fringes.toggle()
        await snap('bands-2000')
      }
      if(n===6)await snap('bands-triple')
      await fringes.press('next')
    }
    await next(4)
    const spy=hunt(p)
    for(let n=1;n<=6;n++){
      await spy.startRound(n)
      if(n===1){
        await snap('spy')
        await spy.pauseMiss()
        await snap('hunt-miss')
        await spy.toggle()
        await spy.trial()
        await snap('hunt-trial')
        await spy.keys(n,'left',spy.compare)
        await spy.keys(n,'right')
        await spy.keys(n,'phase')
        await spy.press('hint')
        await snap('hunt-hint')
      }else if(n===3){
        await spy.keys(n,'right')
        await spy.keys(n,'phase')
      }else if(n===4){
        await spy.keys(n,'phase')
        await snap('hunt-phase')
      }
      await spy.clear(n)
      if(n===6)await snap('hunt-final')
      await spy.press('next')
    }
    await next(5)
    await matchGame(p).campaign(snap)
    await p.locator('dialog[open]').waitFor()
    await snap('ending')
    await act('log')
    await snap('log')
    await act('s6')
    const lab=freeLab(p)
    await lab.exercise(snap)
    await act('pause')
    await act('home')
    await act('map')
    await act('s6')
    await lab.fresh()
    await act('pause')
    await act('home')
    await p.reload()
    await p.setViewportSize({width:390,height:844})
    await snap('mobile')
    assert.equal(await p.locator('.a-count').innerText().then(t=>parseInt(t))>0,true)
    for(let i=1;i<=6;i++){
      await act('map')
      await act('s'+i)
      await snap('mobile'+i)
      await act('pause')
      await act('home')
    }
    await act('film')
    await p.locator('video').evaluate(async v=>{await v.play();v.pause()})
    await act('close')
    assert.deepEqual(errors,[])
    console.log('All missions, free play, navigation, video and persistence OK')
  }catch(e){
    console.error(e,errors)
    await snap('failure')
    process.exitCode=1
  }finally{await browser.close()}
})()
