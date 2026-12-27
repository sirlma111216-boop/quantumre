const {chromium}=require('playwright')
const {arcade,aim}=require('./arcade.cjs')
const {cannon}=require('./play.cjs')
const {shuffle}=require('../public/relay.js')
const assert=require('node:assert/strict')
for(let n=0;n<200;n++){
  const last=7+n%5,deck=shuffle(last)
  assert.notEqual(deck[0],last)
  assert.deepEqual(deck.sort((a,b)=>a-b),[7,8,9,10,11])
}
;(async()=>{
  const b=await chromium.launch({channel:'chrome'})
  const p=await b.newPage({viewport:{width:1280,height:720},hasTouch:true})
  p.setDefaultTimeout(10000)
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  try{
    await p.clock.install()
    await p.goto(process.env.BASE_URL||require('url').pathToFileURL(require('path').resolve('public/index.html')).href)
    const act=id=>p.locator('[data-act='+id+']').last().click()
    const snap=id=>p.screenshot({path:'test-results/relay-'+id+'.jpg'})
    await snap('home')
    await act('relay');await act('s12')
    const state=()=>p.locator('#playfield > :first-child').evaluate(el=>({...el.dataset}))
    const dial=k=>p.locator('[name='+k+']')
    let previous,seen=new Set(),score=0
    for(let n=0;n<10;n++){
      await p.locator('#playfield[data-passed="'+n+'"]').waitFor()
      const id=Number(await p.locator('#playfield').getAttribute('data-relay'))
      assert.notEqual(id,previous)
      previous=id
      if(n%5===0)seen.clear()
      assert.ok(!seen.has(id))
      seen.add(id)
      await p.waitForTimeout(260)
      const s=await state()
      console.log(n,id,s.remaining,s.score)
      assert.ok(+s.remaining>0&&+s.score>=score)
      score=+s.score
      assert.equal(await p.locator('#playfield').getAttribute('data-difficulty'),n<5?'1':'3')
      await snap(n)
      if(!n){
        await p.keyboard.press('Escape')
        await p.waitForTimeout(180)
        const t=await state()
        await p.waitForTimeout(500)
        assert.equal((await state()).remaining,t.remaining)
        await act('close')
      }
      if(id===7){
        const gun=cannon(p),a=arcade(p)
        for(let shot=0;shot<10;shot++){
          await gun.ready()
          const scene=await a.state(),goal=scene.targets[0]
          await p.locator('[data-pick="'+goal.id+'"]').click()
          let best
          for(let angle=10;angle<=62;angle++)for(let power=25;power<=100;power++){
            const v=aim(scene,goal,angle,power,.08)
            if(v&&(!best||v.cost<best.cost))best=v
          }
          for(const key of ['angle','power'])await gun.set(key,best[key])
          await gun.set('yaw',aim(await a.state(),goal,best.angle,best.power,.08)?.yaw??best.yaw)
          await gun.fire.click()
          await p.waitForFunction(h=>document.querySelector('.relay-win')||Number(document.querySelector('.arc-game').dataset.hits)+Number(document.querySelector('.arc-game').dataset.misses)>h,shot)
          if(await p.locator('.relay-win').count())break
        }
      }else{
        let answer
        if(id<=9){
          const model=require('../public/'+(id===8?'tides':'pulse')+'.js')
          answer=model.solve({targets:JSON.parse(s.targets)},+await dial('wave').inputValue(),+await dial('gap').inputValue())
        }else answer=id===10?require('../public/raid.js').solve(JSON.parse(s.level)):JSON.parse(s.target)
        for(const input of await p.locator('input[type=range]:visible').all())await input.fill(String(answer[await input.getAttribute('name')]))
        await p.locator(({8:'.wt-scan',9:'.qb-burst',10:'.qh-fire',11:'.qm-submit'})[id]).tap()
      }
      await p.locator('.relay-win').waitFor({timeout:16000})
      if(n%5===4)assert.match(await p.locator('.relay-win').innerText(),/15초/)
    }
    await p.locator('#playfield[data-passed="10"]').waitFor()
    await p.waitForTimeout(300)
    const finalScore=(await state()).score
    await p.clock.fastForward(200000)
    await p.locator('.a-complete[open]').waitFor()
    assert.equal(await p.evaluate(()=>localStorage.getItem('adventure2.relayScore')),finalScore)
    await act('retry')
    assert.equal((await state()).score,'0')
    await p.keyboard.press('Escape');await act('home')
    assert.equal(await p.locator('[data-relay]').count(),0)
    assert.deepEqual(errors,[])
    console.log('Relay OK')
  }catch(e){await p.screenshot({path:'test-results/relay-error.jpg'});throw e}
  finally{await b.close()}
})()
