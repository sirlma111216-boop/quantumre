// From quantumre: node tests/surf.cjs [--touch]. Set BASE_URL to test a deployment.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')
const {solve,win}=require('../public/tides.js')
const url=process.env.BASE_URL||pathToFileURL(path.resolve('public/index.html')).href

async function play(browser,width,height,touch=false){
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
  page.setDefaultTimeout(30000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
  const game=page.locator('.wt.surf-game')
  const scan=game.locator('.wt-scan')
  const completed=page.locator('dialog.a-complete[open]')
  const slider=name=>game.locator('input[name="'+name+'"]')
  const value=async name=>Number(await slider(name).inputValue())
  const action=touch?'tap':'click'
  const act=id=>page.locator('[data-act="'+id+'"]').last()[action]()
  const snap=id=>page.screenshot({path:'test-results/surf-'+id+(touch?'-'+width:'')+'.jpg',quality:85})
  const ready=()=>game.locator('.wt-scan:enabled').waitFor()
  async function state(){
    const data=await game.evaluate(el=>({...el.dataset}))
    const s={targets:JSON.parse(data.targets)}
    for(const name of ['round','remaining','bonusTime','score','combo','hits','misses']){
      s[name]=Number(data[name])
      assert.ok(Number.isFinite(s[name]),'Missing or invalid surf data-'+name)
    }
    return s
  }
  async function fresh(){
    await ready()
    assert.equal(await value('wave'),20)
    assert.equal(await value('gap'),48)
    for(const name of ['wave','gap'])assert.ok(await slider(name).isEnabled())
    await page.waitForTimeout(1200)
    const s=await state()
    assert.equal(s.round,1)
    for(const name of ['score','combo','hits','misses','bonusTime'])assert.equal(s[name],0,name+' did not reset')
    assert.ok(Math.abs(s.remaining-60)<.1,'Clock started before the first action')
    assert.equal(win({targets:s.targets,lock:''},20,48),false,'The opening shot must miss')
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
    const min=Number(await el.getAttribute('min')),max=Number(await el.getAttribute('max'))
    const up=before<=(min+max)/2
    const x=Math.round(rect.width*(up?.82:.18)),y=Math.round(rect.height/2)
    await el.tap({position:{x,y}})
    const after=await value(name)
    assert.ok(up?after>before:after<before,'Touch did not move '+name)
  }
  async function pause(){
    await page.keyboard.press('Escape')
    await page.locator('dialog[open]').waitFor()
    const before=await state()
    await page.waitForTimeout(1350)
    const after=await state()
    for(const key of ['remaining','round','hits','misses','score']){
      assert.equal(after[key],before[key],key+' changed while paused')
    }
    await snap('pause')
    await act('close')
  }
  async function miss(opening){
    await ready()
    const before=await state()
    if(!opening){
      assert.ok(before.combo>=2,'Expected a streak before testing the combo reset')
      // The generated targets vary. Find a setting that cannot satisfy all of them.
      let wrong
      for(let wave=8;wave<=32&&!wrong;wave++)for(let gap=24;gap<=80;gap++){
        if(!win({targets:before.targets,lock:''},wave,gap)){wrong={wave,gap};break}
      }
      assert.ok(wrong,'Every setting clears this round')
      await set(wrong)
    }
    await scan.click()
    if(opening)await pause()
    await page.locator('.wt.surf-game[data-misses="'+(before.misses+1)+'"]').waitFor()
    await ready()
    const after=await state()
    assert.equal(after.round,before.round,'Miss advanced the round')
    assert.equal(after.combo,0)
    assert.equal(after.hits,before.hits)
    assert.equal(after.misses,before.misses+1)
    assert.equal(after.bonusTime,before.bonusTime)
    assert.ok(after.score>=0&&after.score<=before.score,'Miss increased the score or made it negative')
    assert.ok(after.remaining<before.remaining,'Timer did not run after firing')
    await snap(opening?'first-miss':'broken-combo')
  }
  async function hit(n){
    await ready()
    const before=await state()
    assert.equal(before.round,n)
    assert.equal(before.targets.length,n<=3?1:n<=6?2:3,'Wrong number of simultaneous targets')
    const level={targets:before.targets,lock:''}
    const answer=solve(level,await value('wave'),await value('gap'))
    assert.ok(answer&&win(level,answer.wave,answer.gap),'No solution for round '+n)
    await set(answer)
    const preview=Number((await scan.innerText()).replace(/\D/g,''))
    assert.ok(preview>0,'No score preview for a valid shot')
    if([1,4,7,9].includes(n))await snap('round-'+n)
    const remaining=(await state()).remaining
    const fired=Date.now()
    await scan[action]()
    await page.locator('.wt.surf-game[data-round="'+(n+1)+'"]').waitFor()
    await ready()
    const after=await state()
    const extra=[3,6,9].includes(n)?6:0
    assert.equal(after.hits,before.hits+1,'Expected one successful wave')
    assert.equal(after.misses,before.misses)
    assert.ok(after.score>before.score,'Correct solution did not earn points')
    assert.equal(after.score-before.score,preview,'Shot did not earn the score shown on the button')
    if(!touch)assert.equal(after.combo,before.combo+1,'Streak did not increase')
    assert.equal(after.bonusTime,before.bonusTime+extra,'Wrong time bonus at round '+n)
    if(extra){
      const elapsed=(Date.now()-fired)/1000
      assert.ok(after.remaining>=remaining+extra-elapsed-3,'Bonus missing from countdown')
      await snap('bonus-'+n)
    }
    console.log('Surf',n,'wave',answer.wave,'gap',answer.gap,'score',after.score,'seconds',after.remaining)
  }
  try{
    const link=new URL(url)
    if(touch)link.searchParams.set('mission','8')
    else link.searchParams.delete('mission')
    await page.goto(link.href,{waitUntil:'domcontentloaded',timeout:60000})
    if(!touch)await act('surf')
    await page.locator('dialog[open] [data-act=s8]').waitFor()
    await snap('intro')
    await act('s8')
    await fresh()
    await snap('start')
    const start=Date.now()
    if(touch){
      await slide('wave')
      await page.waitForTimeout(1200)
      assert.ok((await state()).remaining<60,'Touch adjustment did not start countdown')
      await slide('gap')
      // A random buoy can already be in range at the sampled slider position.
      if(await game.locator('.wt-hint').isDisabled())await set({wave:20,gap:48})
      await game.locator('.wt-hint').tap()
      await snap('hint')
    }else await miss(true)
    for(let n=1;n<=(touch?4:9);n++){
      if(!touch&&n===3)await miss(false)
      await hit(n)
    }
    const last=await state()
    assert.equal(last.hits,touch?4:9)
    assert.equal(last.bonusTime,touch?6:18)
    await snap('streak')
    if(!touch){
      assert.equal(last.misses,2)
      // Stop shooting after all three bonuses. The game must finish on its own.
      await completed.waitFor({timeout:125000})
      assert.ok((Date.now()-start)/1000>=60+last.bonusTime-4,'Challenge ended too early')
      await snap('ending')
      const score=Number((await completed.locator('.a-points').innerText()).replace(/\D/g,''))
      assert.equal(score,last.score,'Ending score changed without a shot')
      await act('retry')
      await fresh()
      await snap('retry')
      await act('pause')
      await act('home')
      await page.reload({waitUntil:'domcontentloaded',timeout:60000})
      await act('surf')
      const intro=await page.locator('dialog[open]').innerText()
      assert.ok(intro.includes(score.toLocaleString('ko-KR'))||intro.includes(String(score)),'High score lost on reload')
      await snap('record')
    }
    assert.deepEqual(errors,[])
    console.log('Surf challenge passed at '+width+'x'+height)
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
    }else await play(browser,1366,768)
  }finally{await browser.close()}
})()
