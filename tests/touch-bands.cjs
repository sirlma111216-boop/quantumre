// From quantumre: node tests/touch-bands.cjs, optionally setting BASE_URL.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')
const {bands}=require('./play.cjs')
const link=new URL(process.env.BASE_URL||pathToFileURL(path.resolve('public/index.html')).href)
link.searchParams.set('mission','3')

async function checkRecovery(browser){
  const p=await browser.newPage()
  try{
    const home=new URL(link)
    home.searchParams.delete('mission')
    // Simulate a cached page that lacks the new mission script.
    await p.route('**/bands.js',route=>route.abort(),{times:1})
    await p.goto(home.href,{waitUntil:'domcontentloaded',timeout:60000})
    await p.locator('[data-act=map]').click()
    await p.locator('[data-act=s3]').click()
    await bands(p).startRound(1)
    assert.equal(new URL(p.url()).searchParams.get('reloadBands'),'1')
    console.log('Mission 3 recovered after a missing script')
  }finally{await p.close()}
}

async function play(browser,width,height){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
  page.setDefaultTimeout(25000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
  const act=id=>page.locator('[data-act="'+id+'"]').last().tap()
  const snap=name=>page.screenshot({path:'test-results/bands-'+name+'-'+width+'.jpg',quality:85})
  const lab=bands(page,true)
  async function slide(name){
    const el=lab.slider(name)
    const before=await lab.value(name)
    const rect=await el.boundingBox()
    assert.ok(rect&&rect.width>0&&rect.height>0,'Missing slider '+name)
    const up=before<=110
    await el.tap({position:{x:Math.round(rect.width*(up?.83:.17)),y:Math.round(rect.height/2)}})
    const after=await lab.value(name)
    assert.ok(up?after>before:after<before,'Tap did not move '+name)
    assert.ok(after>=60&&after<=160&&after%2===0,'Invalid step on '+name)
    await lab.idle(0)
  }
  try{
    await page.goto(link.href,{waitUntil:'domcontentloaded',timeout:60000})
    await act('audio')
    for(let n=1;n<=6;n++){
      await lab.startRound(n)
      if(n===1){
        await snap('start')
        await lab.toggle()
        await lab.press('single')
        await lab.idle(1)
        await lab.press('fifty')
        await lab.idle(51)
        await lab.checkZones(n)
        await snap('first')
        await slide('wave')
        await lab.checkZones(n)
        // A tap may already reach the goal. Return to the first, unsolved
        // plate so the hint is available and check the sample was preserved.
        await lab.press('back')
        await lab.idle(51)
        await lab.checkZones(n)
        await lab.press('hint')
        await lab.press('back')
        await lab.idle(0)
      }else if(n===2){
        await lab.stopEarly()
        await slide('gap')
        await lab.checkZones(n)
      }else if(n===3){
        await lab.keys('wave')
        await lab.keys('gap')
        const before=await lab.value('wave')
        await lab.game.locator('.qb-minus').first().tap()
        assert.equal(await lab.value('wave'),before-2)
        await lab.game.locator('.qb-plus').first().tap()
        assert.equal(await lab.value('wave'),before)
        await slide('wave')
        await slide('gap')
      }
      await lab.clear(n)
      if(n===4||n===6)await snap(n===4?'dual':'triple')
      await lab.press('next')
    }
    await page.locator('dialog.a-complete[open]').waitFor()
    await snap('win')
    await act('retry')
    await lab.startRound(1)
    await act('pause')
    await act('home')
    await page.locator('[data-act=map]').waitFor()
    assert.deepEqual(errors,[])
    console.log('Bands touch, keyboard, six rounds and retry passed at '+width+'x'+height)
  }catch(e){
    await snap('failure')
    console.error(errors)
    throw e
  }finally{await page.close()}
}

;(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
  try{
    await checkRecovery(browser)
    await play(browser,390,844)
    await play(browser,844,390)
  }finally{await browser.close()}
})()
