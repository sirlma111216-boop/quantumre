// From quantumre: node tests/touch-hunt.cjs, optionally setting BASE_URL.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')
const {hunt}=require('./play.cjs')
const link=new URL(process.env.BASE_URL||pathToFileURL(path.resolve('public/index.html')).href)
link.searchParams.set('mission','4')

async function play(browser,width,height){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
  page.setDefaultTimeout(25000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
  const act=id=>page.locator('[data-act="'+id+'"]').last().tap()
  const snap=name=>page.screenshot({path:'test-results/hunt-'+name+'-'+width+'.jpg',quality:85})
  const spy=hunt(page,true)
  async function slide(n,name){
    const el=spy.slider(name)
    const before=await spy.value(name)
    const rect=await el.boundingBox()
    assert.ok(rect&&rect.width>0&&rect.height>0,'Missing slider '+name)
    const phase=name==='phase'
    const up=before<=(phase?0:50)
    await el.tap({position:{x:Math.round(rect.width*(up?.83:.17)),y:Math.round(rect.height/2)}})
    const after=await spy.value(name)
    assert.ok(up?after>before:after<before,'Tap did not move '+name)
    assert.ok(phase?Math.abs(after)<=180&&after%5===0:after>=0&&after<=100&&Number.isInteger(after))
    await spy.idle(0)
    await spy.verify(n)
  }
  try{
    await page.goto(link.href,{waitUntil:'domcontentloaded',timeout:60000})
    await act('audio')
    for(let n=1;n<=6;n++){
      await spy.startRound(n)
      if(n===1){
        await snap('start')
        await spy.toggle()
        await spy.trial()
        await snap('trial')
        await slide(n,'left')
        await spy.compare()
      }else if(n===2){
        await spy.press('hint')
        await snap('hint')
      }else if(n===3){
        await spy.keys(n,'right')
        await slide(n,'right')
        await slide(n,'left')
      }else if(n===4){
        await spy.keys(n,'phase')
        await spy.trial()
        await slide(n,'phase')
        await spy.compare()
        await snap('phase')
      }
      await spy.clear(n)
      if(n===6)await snap('final')
      await spy.press('next')
    }
    await page.locator('dialog.a-complete[open]').waitFor()
    await snap('win')
    await act('retry')
    await spy.startRound(1)
    await act('pause')
    await act('home')
    await page.locator('[data-act=map]').waitFor()
    assert.deepEqual(errors,[])
    console.log('Hunt touch, keyboard, six rounds and retry passed at '+width+'x'+height)
  }catch(e){
    await snap('failure')
    console.error(errors)
    throw e
  }finally{await page.close()}
}

;(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
  try{
    await play(browser,390,844)
    await play(browser,844,390)
  }finally{await browser.close()}
})()
