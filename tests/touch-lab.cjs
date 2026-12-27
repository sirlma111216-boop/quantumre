// From quantumre: node tests/touch-lab.cjs, optionally setting BASE_URL.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')
const {freeLab}=require('./play.cjs')
const link=new URL(process.env.BASE_URL||pathToFileURL(path.resolve('public/index.html')).href)
link.searchParams.set('mission','6')

async function play(browser,width,height){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
  page.setDefaultTimeout(30000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
  const act=id=>page.locator('[data-act="'+id+'"]').last().tap()
  const snap=name=>page.screenshot({path:'test-results/'+name+'-'+width+'.jpg',quality:85})
  const lab=freeLab(page,true)
  try{
    await page.goto(link.href,{waitUntil:'domcontentloaded',timeout:60000})
    await act('audio')
    await lab.exercise(snap)
    await act('pause')
    await act('home')
    await act('map')
    await act('s6')
    await lab.fresh()
    await snap('lab-new-session')
    assert.deepEqual(errors,[])
    console.log('Lab touch, detector, saved plates, three modes and clean session passed at '+width+'x'+height)
  }catch(e){
    await snap('lab-failure')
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
