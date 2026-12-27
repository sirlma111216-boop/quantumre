// Touch playthrough of the first wave only. No countdown wait on mobile.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {arcade}=require('./arcade.cjs')

async function play(browser,width,height){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
  page.setDefaultTimeout(25000)
  const game=arcade(page,true)
  try{
    await game.open()
    await game.hit(1)
    await game.snap('clock')
    await game.hit(2)
    await game.snap('star')
    await game.hit(0)
    const second=await game.wave(2,['double','clock','star'])
    assert.equal(second.hits,3)
    assert.equal(second.bonusTime,5)
    await game.snap('second')
    await game.act('pause')
    await game.act('home')
    await page.locator('[data-act=arcade]').waitFor()
    assert.deepEqual(game.errors,[])
    console.log('Arcade touch wave passed at '+width+'x'+height)
  }catch(e){
    await game.snap('failure')
    console.error(game.errors)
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
