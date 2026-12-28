// Runs the script of index.html with a pretend page: nothing is drawn, but every
// button can be pressed, and an error in any drawing step makes the test fail.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {cafe,everyOrder} from './cash.mjs'
import {answerOf} from './answer.mjs'
const html=readFileSync(new URL('index.html',import.meta.url),'utf8'),script=/<script>([\s\S]*)<\/script>/.exec(html)[1]
const ids=new Set([...html.matchAll(/ id="(\w+)"/g)].map(m=>m[1]))
function open(language='#en',search=''){
  const elements={}
  const element=()=>({innerHTML:'',textContent:'',hidden:false,dataset:{},classList:{toggle(){}},attributes:{},firstChild:{append(){}},
    setAttribute(k,v){this.attributes[k]=v},getAttribute(k){return this.attributes[k]??'M0 0'},scrollIntoView(){},focus(){},beginElement(){},append(){},
    getBoundingClientRect:()=>({top:0,bottom:100}),querySelector:()=>element()})
  const $=id=>{assert(ids.has(id)||/^why\d$/.test(id),'no element #'+id);return elements[id]??=element()}
  const world={$,location:{hash:language,search},navigator:{languages:['en']},innerWidth:1200,innerHeight:900,history:{replaceState(){}},setTimeout,clearTimeout,setInterval,clearInterval,console,AbortController,
    matchMedia:()=>({matches:true}),IntersectionObserver:class{observe(){}},
    document:{documentElement:{},head:{append(){}},getElementById:$,createElementNS:element,querySelector:element,querySelectorAll:()=>[]}}
  world.window=world
  vm.runInNewContext(script+';Object.assign(window,{own,run,when,me,month,terms})',world)
  const type=(row,key,value)=>$('ownRows').oninput({target:{closest:()=>({dataset:{row}}),dataset:{k:key},value}})
  const paste=(row,text)=>$('ownRows').onpaste({target:{closest:()=>({dataset:{row}})},clipboardData:{getData:()=>text},preventDefault(){}})
  const pick=(box,key,value)=>$(box).onclick({target:{closest:()=>({dataset:{key,value:String(value)}})}})
  return Object.assign(world,{type,paste,pick})
}
test('the example is as simple as it gets: three people, one circle, one payment',()=>{
  const en=open('#en').$('ownResult').innerHTML,ru=open('#ru').$('ownResult').innerHTML
  assert.match(en,/\$1,000<\/s> → \$100.*Eligible for netting: <b>\$900<\/b>\. Each of the 3 invoices in the cycle is reduced by \$300.*Remaining balance: <b>\$100<\/b>\. Starting funds for payments: Mechanic \$100\. Payment: Mechanic → Baker <b>\$100<\/b>/s)
  assert.match(ru,/К взаимозачёту: <b>\$900<\/b>\. Каждый из счетов цикла \(3\) уменьшается на \$300.*Исходные средства для платежей: Механик \$100\. Платёж: Механик → Пекарь <b>\$100<\/b>/s)
  for(const html of [en,ru])assert.match(html,/<details ontoggle/) // the working is one press away
})
const four='Baker\tFarmer\t300\nFarmer\tMechanic\t380\nMechanic\tBaker\t400\nMechanic\tTailor\t100\nTailor\tFarmer\t80'
test('two circles that share a bill',()=>{
  const p=open()
  p.$('ownReset').onclick()
  p.paste(0,four)
  const html=p.$('ownResult').innerHTML
  assert.match(html,/Eligible for netting: <b>\$1,140<\/b>/)
  assert.match(html,/2 cycles found/)
  assert.match(html,/Starting funds for payments: Mechanic \$120\./)
  assert.match(html,/Mechanic: payable \$500, receivable \$380/)
})
test('every step says something, in both languages',()=>{
  for(const language of ['#en','#ru']){
    const p=open(language)
    for(const id of ['steps','ownSteps','datesSteps','monthSteps']){
      const lines=[...p.$(id).innerHTML.matchAll(/<strong>(.*?)<\/strong><p>(.*?)<\/p>/g)]
      assert(lines.length>2)
      for(const [,title,detail] of lines)assert(title.length>9&&detail.length>4,id+': '+title+' / '+detail)
    }
  }
})
test('what it is and how a group uses it: complete in both languages',()=>{
  for(const [language,first,next] of [['#en',/Once.*Every day.*Once a month/s,/not there yet/],['#ru',/Один раз.*Каждый день.*Раз в месяц/s,/этого пока нет/]]){
    const p=open(language),all=['what','phases','answers','today'].map(id=>p.$(id).innerHTML).join('').replace(/data:image[^"]*/g,'')
    assert.match(p.$('phases').innerHTML,first)
    assert.deepEqual([...p.$('phases').innerHTML.matchAll(/<i>(\d)<\/i>/g)].map(m=>m[1]).join(''),'123456')
    assert.match(p.$('today').innerHTML,next)
    assert.doesNotMatch(all,/undefined|NaN/)
  }
})
test('no sum without an owner: every picture says how much each person has',()=>{
  const p=open(),purses=id=>[...p.$(id).innerHTML.matchAll(/>has (\$[\d,.]+)</g)].map(m=>m[1])
  assert.deepEqual(purses('people'),['$30','$0','$0'])
  assert.deepEqual(purses('datesPicture'),['$500','$0'])
  assert.deepEqual(purses('monthPicture'),['$30','$0','$0'])
  assert.deepEqual(purses('t_people'),['$30','$0','$0'])
  assert.deepEqual(purses('ownPicture'),['$0','$0','$100']) // Baker, Farmer, Mechanic
  assert.match(p.$('ownMoney').innerHTML,/Starting funds: <b>Mechanic \$100<\/b>, the others have \$0/)
  p.type(0,'sum','310')
  assert.match(p.$('ownMoney').innerHTML,/test funds, supplied automatically/)
  assert.match(p.$('ownResult').innerHTML,/Starting funds for payments: (Baker \$10?, )?Mechanic \$100/)
  p.type(0,'sum','300')
  assert.match(p.$('ownResult').innerHTML,/Remaining balance: <b>\$100<\/b>\. Starting funds for payments: Mechanic \$100\./)
  assert.match(p.$('ownResult').innerHTML,/Mechanic: payable \$400, receivable \$300/)
})
test('start from zero empties the picture, also when the language changes',()=>{
  const p=open()
  assert.match(p.$('ownPicture').innerHTML,/Baker/)
  p.$('ownReset').onclick()
  assert.doesNotMatch(p.$('ownPicture').innerHTML,/Baker/)
  assert.match(p.$('ownResult').innerHTML,/first invoice/)
  p.$('locale').onclick()
  assert.match(p.$('datesRun').textContent,/Проверить/)
  p.type(0,'from','Mia');p.type(0,'to','Leo');p.type(0,'sum','12,50')
  assert.match(p.$('ownPicture').innerHTML,/12,50/)
  p.$('ownReset').onclick()
  assert.match(p.$('ownPicture').innerHTML,/Пекарь/)
})
test('whatever somebody types: debts outside the circle are explained, the calculation stays',()=>{
  const p=open(),pairs=n=>Array.from({length:n},(_,i)=>'\nX'+i+'\tY'+i+'\t'+(25+i)).join(''),circle='Baker\tFarmer\t300\nFarmer\tMechanic\t300\nMechanic\tBaker\t400'
  p.$('ownReset').onclick();p.paste(0,circle+pairs(2)) // seven people
  assert.match(p.$('ownResult').innerHTML,/\$1,051<\/s> → \$151.*reduced by \$300.*Invoices outside cycles: X0 → Y0 \$25, X1 → Y1 \$26\. These obligations remain payable/s)
  assert.equal(p.$('ownRun').disabled,false)
  assert.equal([...p.$('ownPicture').innerHTML.matchAll(/outside cycles/g)].length,2)
  assert.match(p.$('ownResult').innerHTML,/Remaining balance: <b>\$151<\/b>\. Starting funds for payments: Mechanic \$100, X0 \$25, X1 \$26/)
  p.$('ownReset').onclick();p.$('ownReset').onclick();p.paste(0,circle+pairs(5)) // thirteen
  assert.match(p.$('ownResult').innerHTML,/reduced by \$300/)
  assert.match(p.$('ownNote').innerHTML,/You have 13/)
  assert.equal(p.$('ownRun').disabled,true)
  p.$('ownReset').onclick();p.$('ownReset').onclick();p.paste(0,'A\tB\t5\nC\tD\t6')
  assert.match(p.$('ownResult').innerHTML,/No cycle of obligations was found\. These invoices remain payable/)
})
test('a bill that a circle could use, but none does, is not called outside the circle',()=>{
  const p=open() // typed in by the owner of the project
  p.$('ownReset').onclick();p.paste(0,'Baker\tFarmer\t300\nFarmer\tMechanic\t300\nMechanic\tBaker\t400\nfarmer\tdoctor\t250\ndoctor\tMechanic\t700\nBaker\tBarber\t70\nBarber\tdoctor\t1200\nBarber\tFarmer\t100')
  const html=p.$('ownResult').innerHTML
  assert.match(html,/\$3,320<\/s> → \$1,890.*Eligible for netting: <b>\$1,430<\/b>/s)
  assert.match(html,/Not reduced by netting: Barber → doctor \$1,200\./)
  assert.doesNotMatch(html+p.$('ownPicture').innerHTML,/[Oo]utside cycles/)
  assert.match(html,/maximum netting amount, checked/)
})
test('a long table, a table that cannot be read',()=>{
  const p=open()
  p.paste(0,Array.from({length:9},(_,i)=>'P'+i+'\tP'+(i+1)+'\t10').join('\n'))
  assert.match(p.$('ownNote').innerHTML,/Left out: 1/)
  p.paste(0,'a,b,3\nb,a,3')
  assert.match(p.$('ownNote').innerHTML,/exactly three columns/)
  assert.equal(p.own.rows.length,8)
})
test('an own wallet: every question is shown, and every reason to stop has its words',async()=>{
  const p=open('#en','?wallet'),tx='https://stellar.expert/explorer/testnet/tx/'+'b'.repeat(64),screen=()=>p.$('phone').innerHTML
  const account='https://stellar.expert/explorer/testnet/account/G'+'A'.repeat(55),settle=()=>new Promise(r=>setTimeout(r,80))
  assert.match(p.$('wallet').textContent,/Connect your own/)
  p.$('wallet').onclick()
  assert.equal(p.$('walletInfo').hidden,false)
  const seen=[]
  p.IBITILive={anna:async(step,ask)=>{
    for(const n of [1,2,3,4]){ask(n);seen.push(screen());ask(0)}
    step('accounts',{account,seconds:1});step('opened',{tx,open:[1000,980,970],seconds:2});step('netted',{tx,open:[30,10,0],seconds:3});step('paid',{tx,seconds:4});step('even',{tx,open:[0,0,0],seconds:5});step('refused',{tx,code:5,seconds:6})
  }}
  p.$('connect').onclick();await settle()
  assert.equal(p.me.state,'done')
  assert.match(seen.join(),/your address.*1 of 3.*2 of 3.*3 of 3/s)
  for(const [reason,words] of Object.entries({missing:/cannot find/,declined:/You said no/,network:/not on the test network/,account:/Another account/,other:/did not use it/,failed:/did not work as expected/,poor:/too little/,fee:/high fee/,signers:/more than one signature/,busy:/something else/,late:/half an hour/})){
    p.IBITILive.anna=async()=>{throw Object.assign(Error('x'),{wallet:reason})}
    p.$('connect').onclick();await settle()
    assert.match(screen(),words)
  }
  // "Stop" while the wallet is silent: the page is free again, and a late answer changes nothing.
  let late
  p.IBITILive.anna=async(step,ask)=>{ask(2);await new Promise(r=>late=r);ask(0);step('accounts',{account,seconds:9})}
  p.$('connect').onclick();await settle()
  p.$('phone').onclick({target:{closest:()=>({dataset:{tap:'stop'}})}})
  late();await settle()
  assert.match(screen(),/Stopped/)
  assert.deepEqual([p.me.state,Object.keys(p.me.steps).length],['failed',0])
})
test('Anna’s phone: nothing goes on before a tap, and “No” stops it',async()=>{
  assert.equal(open().$('wallet').hidden,true) // not promised before it was tried
  const p=open(),tx='https://stellar.expert/explorer/testnet/tx/'+'c'.repeat(64),wait=()=>new Promise(r=>setTimeout(r,80))
  const press=tap=>p.$('phone').onclick({target:{closest:()=>({dataset:{tap}})}}),screen=()=>p.$('phone').innerHTML
  const signed=[]
  p.IBITILive={tap:async(step,phone)=>{
    step('accounts',{account:'https://stellar.expert/explorer/testnet/account/G'+'A'.repeat(55),seconds:1})
    phone.balance(3000)
    await phone.confirm('bills');signed.push('bills');step('opened',{tx,open:[1000,980,970],seconds:2})
    await phone.confirm('clear');signed.push('clear');step('netted',{tx,open:[30,10,0],seconds:3})
    await phone.confirm('pay');signed.push('pay');step('paid',{tx,seconds:4});phone.balance(0);step('even',{tx,open:[0,0,0],seconds:5});step('refused',{tx,code:5,seconds:6})
  }}
  assert.match(screen(),/You are Anna.*Start/s)
  press('start');await wait()
  assert.match(screen(),/1 \/ 3.*Confirm your invoices/s)
  assert.deepEqual(signed,[])
  press('yes');await wait()
  assert.deepEqual(signed,['bills'])
  assert.match(screen(),/2 \/ 3.*Execute netting/s)
  press('yes');await wait()
  assert.deepEqual(signed,['bills','clear'])
  assert.match(p.$('t_people').innerHTML,/Anna = you/)
  press('yes');await wait()
  assert.match(screen(),/All obligations settled/)
  assert.match(p.$('t_big').textContent,/\$0/)
  assert.equal(p.run.state,'idle') // the story above is another round
  press('start');await wait();press('no');await wait()
  assert.match(screen(),/You tapped/)
  assert.equal(signed.length,3)
})
test('the month: the calendar follows the ledger, and only a finished month is a success',async()=>{
  const p=open(),tx='https://stellar.expert/explorer/testnet/tx/'+'d'.repeat(64),wait=()=>new Promise(r=>setTimeout(r,80)),day=()=>/class="now[^"]*"><rect[^>]*><text[^>]*>(\d+)</.exec(p.$('calendar').innerHTML)?.[1]
  assert.equal(day(),undefined)
  assert.match(p.$('monthRun').textContent,/Confirm and start/)
  let go,seen=[]
  const round=last=>async(step,solve)=>{
    assert.equal(typeof solve,'function')
    const now=5000 // the ledger's clock, far from ours
    step('opened',{tx,now,start:now-4*2,day:2,first:now+14,length:20,seconds:9});seen.push(day())
    step('refused',{tx,code:18,cash:[30,0,0],seconds:14})
    assert.match(p.$('monthSteps').innerHTML,/Contract rejected the request\. The agreed clearing day is 12 January/)
    await new Promise(r=>go=r)
    step('cleared',{tx,open:[30,10,0,500],seconds:40});seen.push(day())
    step('paid',{tx,open:last,cash:[0,20,10],seconds:60});seen.push(day())
  }
  p.IBITILive={month:round([0,0,0,500])}
  p.$('monthRun').onclick();await wait()
  assert.equal(p.$('monthRun').disabled,true)
  assert.match(p.$('monthHead').textContent,/Days until 12 January: [67]/)
  go();await wait()
  assert.deepEqual(seen,['5','12','13'])
  assert.equal(p.month.state,'done')
  assert.match(p.$('monthCaption').textContent,/All three invoices are settled/)
  assert.deepEqual([...p.$('monthPicture').innerHTML.matchAll(/>has (\$[\d,.]+)</g)].map(m=>m[1]),['$0','$20','$10'])
  p.IBITILive.month=round([0,0,0,0]) // the debt of summer must stay
  p.$('monthRun').onclick();await wait();go();await wait()
  assert.equal(p.month.state,'failed')
  assert.match(p.$('monthProblem').innerHTML,/Our recorded run/)
  assert.doesNotMatch(p.$('monthCaption').textContent,/invoices are settled/)
})
test('the month on the visitor’s terms: without money or permission the debt stays, and nothing else is accepted',async()=>{
  const tx='https://stellar.expert/explorer/testnet/tx/'+'e'.repeat(64),wait=()=>new Promise(r=>setTimeout(r,80))
  for(const [cash,limit,why] of [[0,100,/Anna has \$0 in her wallet, but \$30 is due/],[30,20,/allowed only \$20/],[30,0,/no permission/],[0,0,/no permission/]]){
    const p=open(),purses=()=>[...p.$('monthPicture').innerHTML.matchAll(/>has (\$[\d,.]+)</g)].map(m=>m[1])
    assert.match(p.$('monthForecast').innerHTML,/three January invoices are settled\. The \$500 for summer stay open/)
    p.pick('monthChoose','cash',cash);p.pick('monthChoose','limit',limit)
    assert.match(p.$('monthForecast').innerHTML,why)
    assert.match(p.$('monthForecast').innerHTML,/still owe Jessica \$30, and Jessica John \$10\. They can pay by hand on any day/)
    assert.deepEqual(purses(),['$'+cash,'$0','$0'])
    let end={open:[30,10,0,500],cash:[cash,0,0]},last='unpaid',asked
    p.IBITILive={month:async(step,solve,choice)=>{
      asked=choice
      step('opened',{tx,now:5000,start:4992,day:2,first:5014,length:20,seconds:9});step('refused',{tx,code:18,cash:[cash,0,0],seconds:14})
      p.pick('monthChoose','cash',30) // too late: it runs already
      step('cleared',{tx,open:[30,10,0,500],seconds:40});step(last,{tx,...end,seconds:60})
    }}
    p.$('monthRun').onclick();await wait()
    assert.deepEqual({...asked},{cash,limit})
    assert.equal(p.month.state,'done')
    assert.match(p.$('monthHead').textContent,/\$30 and \$10 are still owed/)
    assert.match(p.$('monthSteps').innerHTML,/Request rejected: /)
    assert.match(p.$('monthSteps').innerHTML,why)
    assert.deepEqual(purses(),['$'+cash,'$0','$0'])
    assert.match(p.$('monthPicture').innerHTML,/>\$30</);assert.match(p.$('monthPicture').innerHTML,/>\$10</)
    // Somebody helped out in secret, or the page claims a payment nobody expected: never a success.
    end={open:[30,10,0,500],cash:[30+cash,0,0]};p.$('monthRun').onclick();await wait()
    assert.equal(p.month.state,'failed')
    end={open:[0,0,0,500],cash:[0,20,10]};last='paid';p.$('monthRun').onclick();await wait()
    assert.equal(p.month.state,'failed')
  }
})
test('due dates on the visitor’s terms: with Jessica’s permission the same request goes through',async()=>{
  const p=open(),tx='https://stellar.expert/explorer/testnet/tx/'+'f'.repeat(64),wait=()=>new Promise(r=>setTimeout(r,80))
  p.pick('datesChoose','shift',200)
  let cash=[500,0],asked
  p.IBITILive={rent:async(step,choice)=>{asked=choice;step('opened',{tx,seconds:1});step('agreed',{tx,cash:[500,0],seconds:2});step('netted',{tx,open:[0,0],cash,seconds:3})}}
  await p.$('datesRun').onclick()
  assert.deepEqual([{...asked},p.when.state],[{shift:200},'done'])
  assert.match(p.$('datesSteps').innerHTML,/both \$500 are cleared, no transfer/)
  assert.match(p.$('datesPicture').innerHTML,/pay today!/)
  cash=[0,500];await p.$('datesRun').onclick()
  assert.equal(p.when.state,'failed')
  p.pick('datesChoose','shift',0)
  assert.match(p.$('datesSteps').innerHTML,/His trick did not work/)
})
test('the comparison says what the calculation says',()=>{
  assert.deepEqual(everyOrder(cafe).map(x=>x.funds).sort((a,b)=>a-b),[1000,1000,1010,1970,1980,1980])
  for(const [language,sums,rule] of [['#en',/\$2,950.*\$1,000.*\$30.*\$2,910.*\$40/s,/one after another, each in full, with no part payments/],['#ru',/\$2\u00a0950.*\$1\u00a0000.*\$30.*\$2\u00a0910.*\$40/s,/по очереди, каждый целиком, без дробления/]]){
    assert.match(open(language).$('compareBody').innerHTML,sums)
    assert.match(html,rule)
  }
})
test('a payment the token refused is told from a refusal of our own contract',()=>{
  const event=(contract_id,contract)=>({event:{contract_id,body:{v0:{topics:[{symbol:'error'},{error:{contract}}]}}}}),ours={contract:'L',finish:'F'}
  const answer=(...events)=>answerOf({status:'FAILED',diagnosticEventsJson:events},ours).refused
  assert.deepEqual([answer(event('T',10),event('L',10)),answer(event('T',9),event('L',9)),answer(event('L',18)),answer(event('F',1)),answer(event('L',9))],['funds','limit',18,'plan',9])
})
test('the address may name a block, and keeps its language',()=>{
  for(const [hash,words] of [['#ru/month',/Подтвердить/],['#en/month',/Confirm/]])assert.match(open(hash).$('monthRun').textContent,words)
})
test('the short way: the buttons under the first story lead to blocks that exist',()=>{
  for(const language of ['#en','#ru']){
    const p=open(language)
    for(const [button,block] of [['toMonth','month'],['toDates','dates'],['toGroup','group']]){
      let seen=false
      p.$(block).scrollIntoView=()=>{seen=true}
      assert(html.includes('id="'+button+'"'))
      p.$(button).onclick()
      assert(seen,block)
    }
    assert.equal([...p.$('checks').innerHTML.matchAll(/<li>/g)].length,4)
    assert.match(p.$('proofs').innerHTML,/\$117.*\$272/s) // the separate run is not Anna's $2,910
    assert.equal([...p.$('proofs').innerHTML.matchAll(/receipt\.html#(en|ru)\/[a-f0-9]{64}/g)].length,3)
  }
})
test('a receipt says why, in both languages, for every number the contract can give there',()=>{
  const page=readFileSync(new URL('receipt.html',import.meta.url),'utf8'),saved=JSON.parse(readFileSync(new URL('../deployments/runs/answers.json',import.meta.url),'utf8')).answers
  const why=/const why=\{([\s\S]*?)\n\}/.exec(page)[1],known=new Set([...why.matchAll(/^(\w+):\['[^']{15,}','[^']{15,}'\]/gm)].map(m=>m[1]))
  for(const [tx,{refused}] of Object.entries(saved)){
    assert(page.includes(tx))
    if(refused)assert(known.has(String(refused)),tx+' '+refused)
  }
})
test('a name is only text',()=>{
  const p=open()
  p.type(0,'from','<img src=x>')
  for(const id of ['ownPicture','ownResult','ownNames'])assert.doesNotMatch(p.$(id).innerHTML,/<img/)
})
test('the live rounds end well, and a wrong answer is never shown as success',async()=>{
  const p=open(),tx='https://stellar.expert/explorer/testnet/tx/'+'a'.repeat(64),wait=()=>new Promise(r=>setTimeout(r,80))
  let open_=[0,0,0]
  p.IBITILive={
    own:async(plan,step)=>{step('accounts',{seconds:1});step('opened',{tx,seconds:2});step('even',{tx,open:open_,seconds:3})},
    rent:async step=>{step('opened',{tx,seconds:1});step('refused',{tx,code:14,cash:[500,0],seconds:2});step('paid',{tx,open:[0,500],cash:[0,500],seconds:3});step('rent',{tx,cash:[0,0],seconds:4})},
    run:async step=>{step('accounts',{seconds:1});step('opened',{tx,open:[1000,980,970],seconds:2});step('netted',{tx,open:[30,10,0],seconds:3});step('paid',{tx,seconds:4});step('even',{tx,open:[0,0,0],seconds:5});step('refused',{tx,code:5,seconds:6})}
  }
  for(const id of ['live','ownRun','datesRun'])await p.$(id).onclick()
  await wait()
  assert.deepEqual([p.run.state,p.own.state,p.when.state],['done','done','done'])
  assert.match(p.$('ownResult').innerHTML,/All obligations are settled\. Participants’ starting funds: Mechanic \$100/)
  assert.match(p.$('datesPicture').innerHTML,/RENT \$500.*✓ paid/)
  assert.match(p.$('steps').innerHTML,/receipt\.html#en\/a{64}/)
  assert.deepEqual([...p.$('ownPicture').innerHTML.matchAll(/>has (\$[\d,.]+)</g)].map(m=>m[1]),['$100','$0','$0'])
  open_=[0,0,5]
  await p.$('ownRun').onclick()
  assert.equal(p.own.state,'failed')
  assert.doesNotMatch(p.$('ownResult').innerHTML,/obligations are settled/)
  p.IBITILive.own=async()=>{throw Object.assign(Error('no answer'),{tx})}
  await p.$('ownRun').onclick()
  assert.match(p.$('ownProblem').innerHTML,/The transaction is confirmed.*receipt\.html/)
})
