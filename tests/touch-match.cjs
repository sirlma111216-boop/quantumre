// From quantumre: node tests/touch-match.cjs, optionally setting BASE_URL.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')
const {matchGame}=require('./play.cjs')
const link=new URL(process.env.BASE_URL||pathToFileURL(path.resolve('public/index.html')).href)
link.searchParams.set('mission','5')

async function play(browser,width,height){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
  page.setDefaultTimeout(30000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
  const act=id=>page.locator('[data-act="'+id+'"]').last().tap()
  const snap=name=>page.screenshot({path:'test-results/'+name+'-'+width+'.jpg',quality:85})
  const mystery=matchGame(page,true)
  try{
    await page.goto(link.href,{waitUntil:'domcontentloaded',timeout:60000})
    await act('audio')
    const first=await mystery.campaign(snap)
    await snap('match-ending')
    await act('retry')
    const retry=await mystery.startRound(1)
    assert.notEqual(retry,first,'Retry should select a different opening mystery')
    await snap('match-retry')
    await act('pause')
    await act('home')
    await page.locator('[data-act=map]').waitFor()
    assert.deepEqual(errors,[])
    console.log('Match touch, six rounds and new retry variant passed at '+width+'x'+height)
  }catch(e){
    await snap('match-failure')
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
