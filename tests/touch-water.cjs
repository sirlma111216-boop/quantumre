// Run from quantumre with node tests/touch-water.cjs, optionally setting BASE_URL.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')
const {water}=require('./play.cjs')
const url=process.env.BASE_URL||pathToFileURL(path.resolve('public/index.html')).href

async function play(browser,width,height){
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
  p.setDefaultTimeout(9000)
  const errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  const act=id=>p.locator('[data-act="'+id+'"]').last().tap()
  const snap=name=>p.screenshot({path:'test-results/'+name+'-'+width+'.jpg',quality:85})
  const tides=water(p)
  async function checkLab(){
    const before=await tides.value('wave')
    const lab=tides.game.locator('.wt-lab')
    const strength=()=>tides.game.locator('.wt-card strong').innerText()
    await lab.tap()
    assert.equal(await strength(),'100%')
    await slide('wave')
    await slide('gap')
    await tides.game.locator('.wt-gate.left').tap()
    assert.equal(await strength(),'25%')
    await tides.game.locator('.wt-gate.right').tap()
    assert.equal(await strength(),'0%')
    await lab.tap()
    await tides.startRound(1)
    assert.equal(await tides.value('wave'),before)
    assert.equal(await tides.value('gap'),45)
  }
  async function slide(name){
    const el=tides.slider(name)
    const before=await tides.value(name)
    const min=Number(await el.getAttribute('min')),max=Number(await el.getAttribute('max'))
    const rect=await el.boundingBox()
    assert.ok(rect&&rect.width>0&&rect.height>0,'Missing slider '+name)
    const up=before<=(max+min)/2
    await el.tap({position:{x:Math.round(rect.width*(up?.83:.17)),y:Math.round(rect.height/2)}})
    const after=await tides.value(name)
    assert.ok(up?after>before:after<before,'Touch on '+name+' did not move the slider')
  }
  try{
    const link=new URL(url)
    const direct=width>height
    if(direct)link.searchParams.set('mission','2')
    await p.goto(link.href,{waitUntil:'domcontentloaded',timeout:60000})
    await act('audio')
    if(!direct){
      await act('map')
      await act('s2')
    }
    for(let n=1;n<=6;n++){
      await tides.startRound(n)
      if(n===1){
        await snap('water')
        await tides.keys('wave','ArrowRight','ArrowLeft')
        await slide('wave')
        await checkLab()
        await tides.hint.tap()
      }else if(n===2){
        await tides.keys('gap','KeyD','KeyA')
        await slide('gap')
      }else if(n===3){
        await slide('wave')
        await slide('gap')
      }
      await tides.align(n)
      if(n===4||n===6)await snap(n===4?'dual':'triple')
      await tides.hit(true)
    }
    await p.locator('dialog.a-complete[open]').waitFor()
    await snap('water-win')
    await act('retry')
    await tides.startRound(1)
    await act('pause')
    await act('home')
    await p.locator('[data-act=map]').waitFor()
    assert.deepEqual(errors,[])
    console.log('Water touch, keyboard, six rounds and retry passed at '+width+'x'+height)
  }catch(e){
    await snap('water-failure')
    console.error(errors)
    throw e
  }finally{await p.close()}
}

;(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
  try{
    await play(browser,390,844)
    await play(browser,844,390)
  }finally{await browser.close()}
})()
