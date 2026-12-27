// From quantumre: node tests/raid.cjs [--touch]. BASE_URL can point to a deployment.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')
const {solve}=require('../public/raid.js')
const url=process.env.BASE_URL||pathToFileURL(path.resolve('public/index.html')).href

async function play(browser,width,height,touch=false){
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
  page.setDefaultTimeout(30000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
  const root='.qh.raid-game'
  const game=page.locator(root)
  const completed=page.locator('dialog.a-complete[open]')
  const control=name=>game.locator('.qh-'+name)
  const slider=name=>game.locator('input[name="'+name+'"]')
  const value=async name=>Number(await slider(name).inputValue())
  const settings=async()=>({left:await value('left'),right:await value('right'),phase:0})
  const act=id=>page.locator('[data-act="'+id+'"]').last()[touch?'tap':'click']()
  const snap=id=>page.screenshot({path:'test-results/raid-'+id+(touch?'-'+width:'')+'.jpg',quality:85})
  const ready=n=>page.locator(root+'[data-round="'+n+'"][data-busy="false"][data-cleared="false"]').waitFor()
  const fire=()=>touch?control('fire').tap():page.keyboard.press('Space')
  async function state(){
    const data=await game.evaluate(el=>({...el.dataset}))
    const s={level:JSON.parse(data.level)}
    for(const name of ['round','remaining','bonusTime','score','hits','misses','power']){
      s[name]=Number(data[name])
      assert.ok(Number.isFinite(s[name]),'Missing or invalid raid data-'+name)
    }
    for(const name of ['busy','cleared']){
      assert.match(data[name],/^(true|false)$/)
      s[name]=data[name]==='true'
    }
    return s
  }
  async function fresh(){
    await ready(1)
    await page.waitForTimeout(1200)
    const s=await state()
    for(const name of ['score','hits','misses','bonusTime','power'])assert.equal(s[name],0,name+' did not reset')
    assert.ok(Math.abs(s.remaining-60)<.1,'Clock started without player input')
    assert.equal(await value('left'),await value('right'),'Linked detectors disagree')
  }
  async function slide(name){
    const el=slider(name)
    const rect=await el.boundingBox()
    assert.ok(rect&&rect.width>0&&rect.height>0,'Missing '+name+' slider')
    const before=await value(name)
    const up=before<=50
    const x=Math.round(rect.width*(up?.82:.18)),y=Math.round(rect.height/2)
    await el.tap({position:{x,y}})
    const after=await value(name)
    assert.ok(up?after>before:after<before,'Tap did not move '+name)
  }
  async function pauseMiss(){
    await fire()
    await page.locator(root+'[data-busy="true"]').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('dialog[open]').waitFor()
    const before=await state()
    await page.waitForTimeout(1300)
    const after=await state()
    for(const key of ['remaining','round','hits','misses','score','busy']){
      assert.equal(after[key],before[key],key+' changed while paused')
    }
    await snap('pause')
    await act('close')
    await page.locator(root+'[data-misses="1"]').waitFor()
    await ready(1)
    const missed=await state()
    assert.equal(missed.hits,0)
    assert.equal(missed.score,0,'Opening miss should not produce a negative score')
    assert.equal(missed.bonusTime,0)
    assert.ok(missed.remaining<60,'Firing did not start the timer')
    await snap('miss')
  }
  async function trial(){
    const before=await state()
    const dials=await settings()
    if(touch)await control('test').tap()
    else await page.keyboard.press('KeyF')
    await page.locator(root+'[data-busy="true"]').waitFor()
    await ready(before.round)
    const after=await state()
    assert.equal(await game.getAttribute('data-count'),'500')
    assert.deepEqual(await settings(),dials,'Trial disturbed the detector settings')
    for(const name of ['round','score','hits','misses','power','bonusTime']){
      assert.equal(after[name],before[name],'Free trial changed '+name)
    }
    await snap('trial')
    if(!touch){
      // The miss is still available after a new trial. Comparing never mutates either board.
      await control('compare').click()
      assert.equal(await control('compare').getAttribute('aria-pressed'),'true')
      assert.equal(await game.getAttribute('data-count'),'500')
      await control('compare').click()
    }
  }
  async function hit(n){
    await ready(n)
    const before=await state()
    const linked=n<=2
    assert.ok(await slider('left').isEnabled())
    assert.equal(await slider('right').isHidden(),linked,'Unexpected right detector visibility in round '+n)
    if(touch&&(n===1||n===3)){
      await slide('left')
      if(linked)assert.equal(await value('left'),await value('right'))
      else await slide('right')
    }
    const answer=solve(before.level,await settings())
    assert.ok(answer,'Unsolvable raid round '+n)
    for(const name of ['left','right']){
      if(!(linked&&name==='right')&&await value(name)!==answer[name]){
        await slider(name).fill(String(answer[name]))
      }
      assert.equal(await value(name),answer[name],name+' detector in round '+n)
    }
    // A fully tuned trial should still leave this wave intact.
    if(n===1)await trial()
    if([1,3,4,7,9].includes(n))await snap('round-'+n)
    const tuned=await state()
    assert.equal(tuned.power,before.level.goal)
    const overflow=await control('panel').evaluate(el=>el.scrollHeight-el.clientHeight)
    assert.ok(overflow<=2,'Controls exceed the viewport by '+overflow+'px')
    const fired=Date.now()
    await fire()
    await ready(n+1)
    const after=await state()
    assert.equal(after.hits,before.hits+1,'Restoration not credited')
    assert.equal(after.misses,before.misses,'Valid solution counted as a miss')
    const points=(n%3===0?200:100)+50+20*Math.min(5,n-1)
    assert.equal(after.score,before.score+(touch&&n===1?points/2:points))
    const bonus=[3,6,9].includes(n)?6:0
    assert.equal(after.bonusTime,before.bonusTime+bonus,'Wrong time bonus at round '+n)
    if(bonus){
      const elapsed=(Date.now()-fired)/1000
      assert.ok(after.remaining>=tuned.remaining+bonus-elapsed-3,'Countdown omitted the time bonus')
      await snap('bonus-'+n)
    }
    console.log('Raid',n,'left',answer.left,'right',answer.right,'power',tuned.power,'score',after.score,'seconds',after.remaining)
  }
  try{
    const link=new URL(url)
    if(touch)link.searchParams.set('mission','10')
    else link.searchParams.delete('mission')
    await page.goto(link.href,{waitUntil:'domcontentloaded',timeout:60000})
    if(!touch)await act('raid')
    await page.locator('dialog[open] [data-act=s10]').waitFor()
    await snap('intro')
    await act('s10')
    await fresh()
    await snap('start')
    const start=Date.now()
    if(touch){
      await control('hint').tap()
      await snap('hint')
    }else await pauseMiss()
    const curve=control('curve')
    const initial=await curve.getAttribute('aria-pressed')
    assert.match(initial,/^(true|false)$/)
    await curve[touch?'tap':'click']()
    assert.notEqual(await curve.getAttribute('aria-pressed'),initial)
    await snap('curve')
    await curve[touch?'tap':'click']()
    assert.equal(await curve.getAttribute('aria-pressed'),initial)
    for(let n=1;n<=(touch?4:9);n++)await hit(n)
    const last=await state()
    assert.equal(last.hits,touch?4:9)
    assert.equal(last.misses,touch?0:1)
    assert.equal(last.bonusTime,touch?6:18)
    await snap('streak')
    if(!touch){
      // Idle after earning all three bonuses. No final shot should be needed.
      await completed.waitFor({timeout:125000})
      assert.ok((Date.now()-start)/1000>=60+last.bonusTime-4,'Challenge ended too soon')
      await snap('ending')
      const score=Number((await completed.locator('.a-points').innerText()).replace(/\D/g,''))
      assert.equal(score,last.score,'Ending score changed without another shot')
      await act('retry')
      await fresh()
      await snap('retry')
      await act('pause')
      await act('home')
      await page.reload({waitUntil:'domcontentloaded',timeout:60000})
      await act('raid')
      const intro=await page.locator('dialog[open]').innerText()
      assert.ok(intro.includes(score.toLocaleString('ko-KR'))||intro.includes(String(score)),'Raid high score lost on reload')
      assert.equal(await page.evaluate(()=>Number(localStorage.getItem('adventure2.raidScore'))),score)
      await snap('record')
    }
    assert.deepEqual(errors,[])
    console.log('Raid challenge passed at '+width+'x'+height)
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
      await play(browser,320,480,true)
      await play(browser,480,320,true)
    }else await play(browser,1366,768)
  }finally{await browser.close()}
})()
