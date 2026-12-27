const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {cannon}=require('./play.cjs')
fs.mkdirSync('test-results',{recursive:true})
;(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
  try{
    const p=await browser.newPage({viewport:{width:1366,height:768}})
    p.setDefaultTimeout(8000)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto(process.env.BASE_URL||pathToFileURL(path.resolve('public/index.html')).href)
    const act=id=>p.locator('[data-act="'+id+'"]').last().click()
    await act('arcade')
    await act('s7')
    const gun=cannon(p)
    const completed=p.locator('dialog.a-complete[open]')
    await p.waitForTimeout(700)
    await p.screenshot({path:'test-results/arcade.jpg'})
    await gun.ready()
    await gun.verifyPause()
    const start=Date.now()
    let attempts=0
    // Score a few hits and let the timer finish on its own. Keeping the gun
    // idle at the end also checks that a final shot isn't needed to end play.
    while(Date.now()-start<33000 && attempts<10){
      await gun.ready()
      if(await completed.count())break
      const s=await gun.state()
      if(s.round>=4)break
      const shot=await gun.shoot()
      console.log('Arcade shot',++attempts,s.round,shot.angle,shot.power,shot.yaw)
    }
    assert.ok(attempts>0,'No arcade shot fired')
    await completed.waitFor({timeout:80000})
    assert.ok(Date.now()-start>=41000,'45 second arcade ended prematurely')
    console.log(await completed.innerText())
    const score=Number((await completed.locator('.a-points').innerText()).replace(/\D/g,''))
    assert.ok(score>=100)
    await act('retry')
    await gun.ready()
    const restarted=await gun.state()
    assert.equal(restarted.round,1)
    assert.ok(restarted.clock<3,'Retry did not reset the clock')
    await act('pause')
    await act('home')
    await p.reload()
    await act('arcade')
    assert.ok((await p.locator('dialog').innerText()).includes(score.toLocaleString('ko-KR')))
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})()
