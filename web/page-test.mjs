// Runs the script of index.html with a pretend page: nothing is drawn, but every
// button can be pressed, and an error in any drawing step makes the test fail.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const html=readFileSync(new URL('index.html',import.meta.url),'utf8'),script=/<script>([\s\S]*)<\/script>/.exec(html)[1]
const ids=new Set([...html.matchAll(/ id="(\w+)"/g)].map(m=>m[1]))
function open(language='#en',search=''){
  const elements={}
  const element=()=>({innerHTML:'',textContent:'',hidden:false,dataset:{},classList:{toggle(){}},attributes:{},firstChild:{append(){}},
    setAttribute(k,v){this.attributes[k]=v},getAttribute(k){return this.attributes[k]??'M0 0'},scrollIntoView(){},focus(){},beginElement(){},append(){},
    getBoundingClientRect:()=>({top:0,bottom:100}),querySelector:()=>element()})
  const $=id=>{assert(ids.has(id)||/^why\d$/.test(id),'no element #'+id);return elements[id]??=element()}
  const world={$,location:{hash:language,search},navigator:{languages:['en']},innerWidth:1200,innerHeight:900,history:{replaceState(){}},setTimeout,clearTimeout,console,AbortController,
    matchMedia:()=>({matches:true}),IntersectionObserver:class{observe(){}},
    document:{documentElement:{},head:{append(){}},getElementById:$,createElementNS:element,querySelector:element,querySelectorAll:()=>[]}}
  world.window=world
  vm.runInNewContext(script+';Object.assign(window,{own,run,when})',world)
  const type=(row,key,value)=>$('ownRows').oninput({target:{closest:()=>({dataset:{row}}),dataset:{k:key},value}})
  const paste=(row,text)=>$('ownRows').onpaste({target:{closest:()=>({dataset:{row}})},clipboardData:{getData:()=>text},preventDefault(){}})
  return Object.assign(world,{type,paste})
}
test('starts in both languages, the example has two circles',()=>{
  assert.match(open('#en').$('ownResult').innerHTML,/2 circles found/)
  assert.match(open('#ru').$('ownResult').innerHTML,/Найдено кругов: 2/)
})
test('start from zero empties the picture, also when the language changes',()=>{
  const p=open()
  assert.match(p.$('ownPicture').innerHTML,/Baker/)
  p.$('ownReset').onclick()
  assert.doesNotMatch(p.$('ownPicture').innerHTML,/Baker/)
  assert.match(p.$('ownResult').innerHTML,/first bill/)
  p.$('locale').onclick()
  assert.match(p.$('datesRun').textContent,/Проверить/)
  p.type(0,'from','Mia');p.type(0,'to','Leo');p.type(0,'sum','12,50')
  assert.match(p.$('ownPicture').innerHTML,/12,50/)
  p.$('ownReset').onclick()
  assert.match(p.$('ownPicture').innerHTML,/Пекарь/)
})
test('seven people, a long table, a table that cannot be read',()=>{
  const p=open()
  p.paste(0,Array.from({length:9},(_,i)=>'P'+i+'\tP'+(i+1)+'\t10').join('\n'))
  assert.match(p.$('ownResult').innerHTML,/You have 9/)
  assert.match(p.$('ownNote').innerHTML,/Left out: 1/)
  p.paste(0,'a,b,3\nb,a,3')
  assert.match(p.$('ownNote').innerHTML,/exactly three columns/)
  assert.equal(p.own.rows.length,8)
})
test('a wallet: every question is shown, and every reason to stop has its words',async()=>{
  assert.equal(open().$('wallet').hidden,true)
  const p=open('#en','?wallet'),tx='https://stellar.expert/explorer/testnet/tx/'+'b'.repeat(64)
  assert.equal(p.$('wallet').hidden,false)
  p.$('wallet').onclick()
  assert.equal(p.$('walletInfo').hidden,false)
  const seen=[]
  p.IBITILive={anna:async(step,ask)=>{
    for(const n of [1,2,3,4]){ask(n);seen.push(p.$('ask').innerHTML);ask(0);assert.equal(p.$('ask').hidden,true)}
    step('accounts',{seconds:1});step('opened',{tx,open:[1000,980,970],seconds:2});step('netted',{tx,open:[30,10,0],seconds:3});step('paid',{tx,seconds:4});step('even',{tx,open:[0,0,0],seconds:5});step('refused',{tx,code:5,seconds:6})
  }}
  await p.$('connect').onclick()
  assert.equal(p.run.state,'done')
  assert.match(seen.join(),/your address.*1 of 3.*2 of 3.*3 of 3/)
  assert.match(p.$('people').innerHTML,/Anna = you/)
  for(const [reason,words] of Object.entries({missing:/cannot find/,declined:/You said no/,network:/not on the test network/,account:/Another account/,other:/did not use it/,failed:/did not work as expected/,poor:/too little/,fee:/high fee/,signers:/more than one signature/,busy:/something else/,late:/half an hour/})){
    p.IBITILive.anna=async()=>{throw Object.assign(Error('x'),{wallet:reason})}
    await p.$('connect').onclick()
    assert.match(p.$('problem').textContent,words)
  }
  // "Stop" while the wallet is silent: the page is free again, and a late answer changes nothing.
  let late
  p.IBITILive.anna=async(step,ask)=>{ask(2);await new Promise(r=>late=r);ask(0);step('accounts',{seconds:9})}
  const silent=p.$('connect').onclick()
  await new Promise(r=>setTimeout(r,5))
  assert.equal(p.$('stop').hidden,false)
  p.$('stop').onclick()
  late();await silent
  assert.match(p.$('problem').textContent,/Stopped/)
  assert.deepEqual([p.run.state,p.$('live').disabled,Object.keys(p.run.steps).length],['failed',false,0])
  p.IBITILive.run=async()=>{throw Error('down')}
  await p.$('live').onclick()
  assert.match(p.$('problem').textContent,/did not answer/)
})
test('a name is only text',()=>{
  const p=open()
  p.type(0,'from','<img src=x>')
  for(const id of ['ownPicture','ownResult','ownNames'])assert.doesNotMatch(p.$(id).innerHTML,/<img/)
})
test('the live rounds end well, and a wrong answer is never shown as success',async()=>{
  const p=open(),tx='https://stellar.expert/explorer/testnet/tx/'+'a'.repeat(64),wait=()=>new Promise(r=>setTimeout(r,20))
  let open_=[0,0,0,0,0]
  p.IBITILive={
    own:async(plan,step)=>{step('accounts',{seconds:1});step('opened',{tx,seconds:2});step('even',{tx,open:open_,seconds:3})},
    dates:async step=>{step('opened',{tx,seconds:1});step('refused',{tx,code:14,seconds:2});step('agreed',{tx,seconds:3});step('netted',{tx,open:[0,0],seconds:4})},
    run:async step=>{step('accounts',{seconds:1});step('opened',{tx,open:[1000,980,970],seconds:2});step('netted',{tx,open:[30,10,0],seconds:3});step('paid',{tx,seconds:4});step('even',{tx,open:[0,0,0],seconds:5});step('refused',{tx,code:5,seconds:6})}
  }
  for(const id of ['live','ownRun','datesRun'])await p.$(id).onclick()
  await wait()
  assert.deepEqual([p.run.state,p.own.state,p.when.state],['done','done','done'])
  assert.match(p.$('ownResult').innerHTML,/It took only \$120 of cash/)
  assert.match(p.$('steps').innerHTML,/receipt\.html#en\/a{64}/)
  open_=[0,0,0,5,0]
  await p.$('ownRun').onclick()
  assert.equal(p.own.state,'failed')
  assert.doesNotMatch(p.$('ownResult').innerHTML,/Everybody is even/)
  p.IBITILive.own=async()=>{throw Object.assign(Error('no answer'),{tx})}
  await p.$('ownRun').onclick()
  assert.match(p.$('ownProblem').innerHTML,/The debts are cleared.*receipt\.html/)
})
