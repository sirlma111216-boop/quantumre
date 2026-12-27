// From quantumre: node tests/pulse.cjs [--touch]. BASE_URL can point to a deployment.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')
const {solve}=require('../public/pulse.js')
const {read}=require('../public/fringes.js')
const url=process.env.BASE_URL||pathToFileURL(path.resolve('public/index.html')).href

async function play(browser,width,height,touch=false){
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
  page.setDefaultTimeout(30000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
  const root='.qb.pulse-game'
  const game=page.locator(root)
  const completed=page.locator('dialog.a-complete[open]')
  const slider=name=>game.locator('input[name="'+name+'"]')
  const value=async name=>Number(await slider(name).inputValue())
  const action=touch?'tap':'click'
  const act=id=>page.locator('[data-act="'+id+'"]').last()[action]()
  const button=id=>game.locator('.qb-'+id)
  const snap=id=>page.screenshot({path:'test-results/pulse-'+id+(touch?'-'+width:'')+'.jpg',quality:85})
  const ready=n=>page.locator(root+'[data-round="'+n+'"][data-busy="false"][data-cleared="false"]').waitFor()
  const shot=kind=>touch?button(kind).tap():page.keyboard.press({single:'Space',fifty:'KeyF',burst:'KeyR'}[kind])
  async function state(){
    const data=await game.evaluate(el=>({...el.dataset}))
    const s={targets:JSON.parse(data.targets),hits:JSON.parse(data.hits)}
    for(const name of ['round','remaining','bonusTime','score','count','total']){
      s[name]=Number(data[name])
      assert.ok(Number.isFinite(s[name]),'Missing or invalid data-'+name)
    }
    for(const name of ['busy','cleared']){
      assert.match(data[name],/^(true|false)$/)
      s[name]=data[name]==='true'
    }
    assert.ok(s.total>=s.count&&s.count>=0)
    assert.equal(s.hits.length,s.targets.length)
    s.hits.forEach((v,i)=>assert.ok(Number.isInteger(v)&&v>=0&&v<=s.targets[i].need,'Invalid zone count'))
    return s
  }
  async function fresh(){
    await ready(1)
    const clock=game.locator('.pl-time strong')
    assert.ok(await clock.isVisible(),'Timer was hidden')
    assert.equal(await clock.innerText(),'60초')
    for(const name of ['wave','gap'])assert.equal(await value(name),100)
    await page.waitForTimeout(1100)
    const s=await state()
    assert.ok(Math.abs(s.remaining-60)<.1,'Countdown started without input')
    for(const name of ['bonusTime','score','count','total'])assert.equal(s[name],0,name+' did not reset')
    assert.deepEqual(s.hits,[0])
  }
  async function set({wave,gap}){
    for(const [name,v] of Object.entries({wave,gap})){
      if(await value(name)!==v)await slider(name).fill(String(v))
      assert.equal(await value(name),v,name+' control')
    }
  }
  async function slide(name){
    const el=slider(name)
    const rect=await el.boundingBox()
    assert.ok(rect&&rect.width>0&&rect.height>0,'Missing '+name+' slider')
    const before=await value(name)
    const up=before<=110
    await el.tap({position:{x:Math.round(rect.width*(up?.82:.18)),y:Math.round(rect.height/2)}})
    const after=await value(name)
    assert.ok(up?after>before:after<before,'Touch did not move '+name)
    assert.ok(after>=60&&after<=160&&after%2===0)
  }
  async function hint(){
    // The sampled slider positions may already satisfy the probability goal.
    const {targets}=await state()
    if(await button('hint').isDisabled()){
      let wrong
      for(let wave=60;wave<=160&&!wrong;wave+=10)for(let gap=60;gap<=160;gap+=10){
        const mass=read({targets},wave,gap)
        if(mass.some((v,i)=>v<targets[i].min)){wrong={wave,gap};break}
      }
      assert.ok(wrong,'No off-target setting for hint')
      await set(wrong)
    }
    await button('hint').tap()
    await snap('hint')
  }
  async function curve(){
    const pressed=()=>button('curve').getAttribute('aria-pressed')
    const initial=await pressed()
    assert.match(initial,/^(true|false)$/)
    await button('curve')[action]()
    assert.notEqual(await pressed(),initial)
    await snap('curve')
    await button('curve')[action]()
    assert.equal(await pressed(),initial)
  }
  async function pause(){
    await page.keyboard.press('Escape')
    await page.locator('dialog[open]').waitFor()
    const before=await state()
    await page.waitForTimeout(1200)
    const after=await state()
    for(const name of ['remaining','total','count','hits','score','round']){
      assert.deepEqual(after[name],before[name],name+' changed during pause')
    }
    await snap('pause')
    await act('close')
  }
  async function opening(){
    if(touch){
      await slide('wave')
      await slide('gap')
      await hint()
    }
    await shot('single')
    await page.locator(root+'[data-total="1"][data-busy="false"]').waitFor()
    const first=await state()
    assert.equal(first.count,1)
    assert.ok(first.remaining<60,'Countdown did not start')
    if(!touch)await pause()
    await shot('fifty')
    // A lucky sample can end a round before the scheduled 50 shots finish.
    await page.waitForFunction(sel=>{
      const d=document.querySelector(sel).dataset
      return d.round!=='1'||d.cleared==='true'||(d.busy==='false'&&Number(d.total)>=51)
    },root)
    const after=await state()
    if(after.round===1&&!after.cleared){
      assert.equal(after.count,51)
      assert.equal(after.total,51)
    }
    await snap('fifty')
  }
  async function stopAndRetune(n){
    // Wait for real detections, not a fixed random hit rate or frame count.
    await page.waitForFunction(({sel,n})=>{
      const d=document.querySelector(sel).dataset
      return +d.round!==n||d.cleared==='true'||(d.busy==='true'&&+d.count>0&&JSON.parse(d.hits).some(v=>v>0))
    },{sel:root,n})
    const now=await state()
    if(now.round!==n||now.cleared||!now.busy)return false
    await shot('burst')
    await page.locator(root+'[data-busy="false"]').waitFor()
    const stopped=await state()
    if(stopped.round!==n||stopped.cleared)return false
    assert.ok(stopped.count>0&&stopped.hits.some(v=>v>0))
    await page.waitForTimeout(300)
    assert.equal((await state()).total,stopped.total,'Burst continued after stopping')
    await snap('stopped')
    const wave=await value('wave')
    await slider('wave').fill(String(wave===160?158:wave+2))
    const tuned=await state()
    assert.equal(tuned.count,0,'Tuning must clear the current plate')
    assert.equal(tuned.total,stopped.total)
    assert.deepEqual(tuned.hits,stopped.hits,'Changing wavelength lost collected detections')
    await snap('retuned')
    return true
  }
  async function burst(n){
    const {targets}=await state()
    const answer=solve({targets},await value('wave'),await value('gap'))
    assert.ok(answer,'No solution for round '+n)
    await set(answer)
    if(n===1||n===4||n===7)await snap('round-'+n)
    await shot('burst')
  }
  try{
    const link=new URL(url)
    if(touch)link.searchParams.set('mission','9')
    else link.searchParams.delete('mission')
    await page.goto(link.href,{waitUntil:'domcontentloaded',timeout:60000})
    if(!touch)await act('pulse')
    await page.locator('dialog[open] [data-act=s9]').waitFor()
    await snap('intro')
    await act('s9')
    await fresh()
    await snap('start')
    await curve()
    const start=Date.now()
    let retuned=false
    for(let n=1;n<=(touch?4:7);n++){
      await ready(n)
      const before=await state()
      assert.equal(before.targets.length,n<=3?1:n<=6?2:3,'Wrong number of simultaneous zones')
      const began=Date.now()
      if(n===1)await opening()
      const current=await state()
      if(current.round===n&&!current.cleared){
        await burst(n)
        if(!touch&&!retuned){
          retuned=await stopAndRetune(n)
          if(retuned)await burst(n)
        }
      }
      // Inspect the transition if visible; a slow machine can already be on
      // the next board. The next-round and score assertions always run.
      const finished=await page.waitForFunction(({sel,n})=>{
        const d=document.querySelector(sel).dataset
        if(+d.round!==n)return {advanced:true}
        if(d.cleared==='true')return {hits:JSON.parse(d.hits)}
      },{sel:root,n})
      const result=await finished.jsonValue()
      await finished.dispose()
      if(!result.advanced)assert.deepEqual(result.hits,before.targets.map(t=>t.need),'Cleared before all zones filled')
      await ready(n+1)
      const after=await state()
      assert.ok(after.total>before.total,'No detections registered')
      assert.ok(after.score>before.score,'Missing round score')
      const bonus=n%3===0?6:0
      assert.equal(after.bonusTime,before.bonusTime+bonus,'Time bonus at round '+n)
      if(bonus){
        const elapsed=(Date.now()-began)/1000
        assert.ok(after.remaining>=before.remaining+bonus-elapsed-3,'Countdown omitted bonus')
        await snap('bonus-'+n)
      }
      console.log('Pulse',n,'score',after.score,'detections',after.total,'seconds',after.remaining)
    }
    const last=await state()
    assert.equal(last.bonusTime,touch?6:12)
    await snap('streak')
    if(!touch){
      assert.ok(retuned,'No burst was stopped and retuned')
      await completed.waitFor({timeout:120000})
      assert.ok((Date.now()-start)/1000>=60+last.bonusTime-4,'Challenge ended too early')
      await snap('ending')
      const score=Number((await completed.locator('.a-points').innerText()).replace(/\D/g,''))
      assert.equal(score,last.score,'Score changed after the final burst')
      await act('retry')
      await fresh()
      await snap('retry')
      await act('pause')
      await act('home')
      await page.reload({waitUntil:'domcontentloaded',timeout:60000})
      await act('pulse')
      const intro=await page.locator('dialog[open]').innerText()
      assert.ok(intro.includes(score.toLocaleString('ko-KR'))||intro.includes(String(score)),'High score lost on reload')
      await snap('record')
    }
    assert.deepEqual(errors,[])
    console.log('Pulse challenge passed at '+width+'x'+height)
  }catch(e){
    await snap('failure')
    console.error(errors)
    throw e
  }finally{await page.close()}
}

;(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
  try{
    if(process.argv.includes('--touch')){
      await play(browser,390,844,true)
      await play(browser,844,390,true)
      await play(browser,320,568,true)
      await play(browser,568,320,true)
    }else await play(browser,1366,768)
  }finally{await browser.close()}
})()
