// Two things the visitor can try: their own bills, and the rule about due dates.
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const usd=cents=>money(cents/100)
/** A long name keeps its beginning and its end, so that "… GmbH" and "… Ltd" still differ. */
const brief=name=>{const c=[...name];return c.length>14?c.slice(0,8).join('')+'…'+c.slice(-4).join(''):name}

// ---- Your own bills --------------------------------------------------------
const example=()=>[
[['Baker','Пекарь'],['Farmer','Фермер'],300],
[['Farmer','Фермер'],['Mechanic','Механик'],300],
[['Mechanic','Механик'],['Baker','Пекарь'],400]
].map(([from,to,sum])=>({from:tr(...from),to:tr(...to),sum:String(sum)}))
const colors=['#2659ee','#0b7a5c','#b4460b','#7a3fd0','#b0246a','#35607f','#8a6100','#1b7f9e','#5b6b2b','#8c3b3b']
// `paid`: undefined until Stellar has confirmed the end, then how many of the last payments are already shown.
const own={state:'idle',steps:{},touched:false,rows:[]}
const ownSteps=['accounts','opened','even']
const ownText={
accounts:[['Participants join Stellar','Участники входят в сеть Stellar'],['Names stay on this page. Only test addresses, amounts and dates are sent.','Имена остаются на этой странице. В сеть идут только тестовые адреса, суммы и даты.']],
opened:[['Invoices registered','Счета зарегистрированы'],['Both parties confirmed each invoice.','Каждый счёт подтвердили обе стороны.']],
even:[['Netting and payment of remaining balances','Взаимозачёт и оплата остатка'],['One transaction: either all of it executes, or nothing.','Одна транзакция: выполняется либо всё, либо ничего.']]
}
const mistakes={
self:['Nobody can owe themselves. Change one name.','Нельзя быть должным самому себе. Измените одно имя.'],
sum:['Please write an amount like 1200 or 12.50, up to 999,999.99.','Напишите сумму так: 1200 или 12,50. Не больше 999 999,99.']
}
let plan
function drawForm(){
  $('ownRows').innerHTML=own.rows.map((r,i)=>'<div class="bill" data-row="'+i+'"><input data-k="from" list="ownNames" maxlength="40" autocomplete="off" aria-label="'+tr('Who owes','Кто должен')+'" value="'+esc(r.from)+'"><i aria-hidden="true">→</i><input data-k="to" list="ownNames" maxlength="40" autocomplete="off" aria-label="'+tr('To whom','Кому')+'" value="'+esc(r.to)+'"><span class="money"><input data-k="sum" inputmode="decimal" maxlength="16" autocomplete="off" aria-label="'+tr('How much','Сколько')+'" value="'+esc(r.sum)+'"></span><button type="button" data-drop="'+i+'" aria-label="'+tr('Remove this invoice','Удалить этот счёт')+'">✕</button></div><p class="why" id="why'+i+'" hidden></p>').join('')
}
const route=loop=>[...loop.map(i=>plan.names[plan.bills[i].debtor]),plan.names[plan.bills[loop[0]].debtor]].map(esc).join(' → ')
/** What is still open on each bill, at this moment of the ending. */
function ownLeft(){
  const paid=new Set(plan.payments.slice(0,own.paid).map(p=>p.bill))
  return plan.after.map((sum,i)=>paid.has(i)?0:sum)
}
/** Money in everybody's pocket at this moment. A sum without an owner puzzles people, so the picture always shows it. */
function ownPurses(){
  const purse=[...plan.cash]
  for(const {bill,amount} of plan.payments.slice(0,own.paid??0)){
    purse[plan.bills[bill].debtor]-=amount
    purse[plan.bills[bill].creditor]+=amount
  }
  return purse
}
/** The picture: people on a ring, an arrow for every bill. Curved, so that two bills between the same two people stay apart. */
function drawOwnPicture(){
  const done=own.paid!==undefined,rest=ownLeft(),n=plan.names.length,inLoop=new Set(plan.loops.flat())
  const at=plan.names.map((_,i)=>{const a=-Math.PI/2+2*Math.PI*i/n;return [320+(n<3?190:232)*Math.cos(a+(n===2?Math.PI/2:0)),212+(n>4?166:148)*Math.sin(a+(n===2?Math.PI/2:0))]})
  const r=n>8?22:n>4?29:35,scale=n>8?.74:n>4?.84:1,above=i=>at[i][1]<200,pairs={}
  const bend=plan.bills.map(b=>{
    const same=pairs[b.debtor+'>'+b.creditor]=(pairs[b.debtor+'>'+b.creditor]??0)+1
    return (plan.bills.some(o=>o.debtor===b.creditor&&o.creditor===b.debtor)?42:0)+(same-1)*74 // to the right of the way it goes
  })
  const curves=plan.bills.map((b,i)=>{
    const [x1,y1]=at[b.debtor],[x2,y2]=at[b.creditor],d=Math.hypot(x2-x1,y2-y1)
    const cx=(x1+x2)/2-(y2-y1)/d*bend[i],cy=(y1+y2)/2+(x2-x1)/d*bend[i]
    const cut=(px,py,far)=>{const l=Math.hypot(cx-px,cy-py);return [px+(cx-px)/l*far,py+(cy-py)/l*far]}
    return [...cut(x1,y1,r+7),cx,cy,...cut(x2,y2,r+14)]
  })
  const along=([ax,ay,cx,cy,bx,by],t)=>[(1-t)*(1-t)*ax+2*t*(1-t)*cx+t*t*bx,(1-t)*(1-t)*ay+2*t*(1-t)*cy+t*t*by]
  const dots=curves.map(c=>Array.from({length:25},(_,k)=>along(c,k/24)))
  // The amount slides along its arrow until it covers no person, no name, no other amount and no other arrow.
  const taken=at.flatMap(([x,y],i)=>[[x,y,r+5,r+5],[x,y+(above(i)?-r-27:r+30),Math.max([...brief(plan.names[i])].length*6.6,40)+3,24]])
  const lines=plan.bills.map((b,i)=>{
    const half=(usd(b.amount).length*7+17)*scale,sum=done?rest[i]:b.amount
    const cost=([x,y])=>taken.reduce((s,[a,c,w,h])=>s+Math.max(0,half+w-Math.abs(x-a))*Math.max(0,20*scale+h-Math.abs(y-c)),0)+
      150*dots.reduce((s,list,j)=>s+(j===i?0:list.filter(([a,c])=>Math.abs(a-x)<half+3&&Math.abs(c-y)<20*scale+9).length),0)
    const spots=[.5,.44,.56,.38,.62,.32,.68,.26,.74,.2,.8].map(t=>along(curves[i],t))
    const [x,y]=spots.reduce((best,p)=>cost(p)<cost(best)?p:best)
    taken.push([x,y,half,20*scale])
    const [ax,ay,cx,cy,bx,by]=curves[i].map(Math.round)
    return {path:'M'+[ax,ay]+'Q'+[cx,cy,bx,by],x:Math.round(x),y:Math.round(y),sum,cls:done?(rest[i]?'less':'done'):inLoop.has(i)?'':'idle'}
  })
  const before=own.drawn??[],purse=plan.loops.length?ownPurses():null
  own.drawn=lines.map(l=>l.sum)
  const pill=(l,i)=>{const s=(l.cls==='done'?'✓ ':'')+usd(l.sum),w=s.length*7+16;return '<g transform="translate('+l.x+' '+l.y+') scale('+scale+')" class="'+l.cls+(done&&before[i]!==l.sum?' fresh':'')+'"><rect x="'+-w+'" y="-20" width="'+2*w+'" height="40" rx="12"/><text y="8">'+s+'</text>'+(l.cls==='idle'&&plan.loops.length&&plan.outside.includes(i)&&n<9?'<text y="37" class="out">'+tr('outside cycles','вне цикла')+'</text>':'')+'</g>'}
  if(!n){
    // Nothing typed yet: three people nobody knows.
    own.drawn=[]
    $('ownPicture').innerHTML='<title id="ownAlt">'+firstBill()+'</title>'+[[320,90],[500,330],[140,330]].map(([x,y])=>'<g transform="translate('+x+' '+y+')"><circle r="46" fill="#f3f5fa" stroke="#b9c3d4" stroke-width="3" stroke-dasharray="7 7"/><text class="ghost" y="13">?</text></g>').join('')+'<g id="ownFlying"></g>'
    return lines
  }
  $('ownPicture').innerHTML='<title id="ownAlt">'+plan.bills.map((b,i)=>esc(plan.names[b.debtor])+' → '+esc(plan.names[b.creditor])+' '+usd(lines[i].sum)).join(', ')+'</title><defs><marker id="gray" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto"><path fill="#9aa7bf" d="M0 0L6 3.5L0 7l1.5-3.5Z"/></marker></defs>'+
    lines.map(l=>'<path class="way '+l.cls+'" d="'+l.path+'"/>').join('')+
    plan.names.map((name,i)=>'<g transform="translate('+at[i].map(Math.round)+')"><circle r="'+r+'" fill="'+colors[i%colors.length]+'"/><text class="letter" y="11">'+esc([...name][0].toUpperCase())+'</text><text class="who" y="'+(above(i)?-r-(purse?36:9):r+25)+'">'+esc(brief(name))+'</text>'+(purse?pocket(usd(purse[i]),purse[i],above(i)?-r-10:r+49):'')+'</g>').join('')+
    '<g class="bills">'+lines.map(pill).join('')+'</g><g id="ownFlying"></g>'
  return lines
}
/** Says what is missing, with a button that adds the bill. */
function noCircle(){
  const {debtor,creditor,amount}=plan.missing
  return tr('No cycle of obligations was found. These invoices remain payable using participants’ funds. A cycle appears when the last participant in the chain owes the first.','Замкнутая цепочка обязательств не найдена. Эти счета остаются к оплате средствами участников. Цепочка замкнётся, когда последний участник будет должен первому.')+'</p>'+
    (own.rows.length<OWN.bills||own.rows.some(ownEmpty)?'<button type="button" data-close>'+tr('Close the cycle: ','Замкнуть цепочку: ')+esc(plan.names[debtor])+' → '+esc(plan.names[creditor])+' '+usd(amount)+'</button>':'')
}
const tooMany=()=>tr('For a live try, ten people at most. You have '+plan.names.length+'.','Для живой пробы не больше десяти человек. Сейчас их '+plan.names.length+'.')
const firstBill=()=>tr('Enter the first invoice: who owes, to whom, how much.','Впишите первый счёт: кто должен, кому и сколько.')
function drawOwnResult(){
  // Whose money closes the rest, and why it is just that much.
  const owes=p=>plan.bills.reduce((s,b)=>s+(b.debtor===p?b.amount:0),0),gets=p=>plan.bills.reduce((s,b)=>s+(b.creditor===p?b.amount:0),0)
  const payers=plan.names.map((name,p)=>({name:esc(name),p,sum:plan.cash[p]})).filter(x=>x.sum)
  const pockets=payers.map(x=>x.name+' '+usd(x.sum)).join(', ')
  const gone=plan.total-plan.left,cash=plan.cash.reduce((s,x)=>s+x,0),shown=own.paid!==undefined,done=shown&&own.paid===plan.payments.length
  const sums='<s>'+usd(plan.total)+'</s> → '+usd(shown?ownLeft().reduce((s,x)=>s+x,0):plan.left)
  const found=plan.loops.length===1?tr('One cycle found. ','Найден один цикл. '):tr(plan.loops.length+' cycles found. ','Найдено циклов: '+plan.loops.length+'. ')
  let html
  if(!plan.bills.length)html='<p>'+firstBill()+'</p>'
  else if(!plan.loops.length)html='<p>'+noCircle()
  else{
    // Every name, sum and payment comes from the plan. How it was worked out is one press away.
    const pay=({bill,amount})=>esc(plan.names[plan.bills[bill].debtor])+' → '+esc(plan.names[plan.bills[bill].creditor])+' <b>'+usd(amount)+'</b>'
    const go=tr('Eligible for netting: <b>'+usd(gone)+'</b>. ','К взаимозачёту: <b>'+usd(gone)+'</b>. ')+
      (plan.loops.length===1?tr('Each of the '+plan.loops[0].length+' invoices in the cycle is reduced by '+usd(plan.cuts[0])+', the smallest of them. ','Каждый из счетов цикла ('+plan.loops[0].length+') уменьшается на '+usd(plan.cuts[0])+', это сумма наименьшего из них. '):'')+
      tr('No transfers between participants are required for this part.','Переводы между участниками для этой части не требуются.')
    const rest=!cash?tr('Netting settles all obligations. No payments remain.','Взаимозачёт погашает все обязательства. Платежей не остаётся.'):
      tr('Remaining balance: <b>'+usd(plan.left)+'</b>. Starting funds for payments: '+pockets+'.','Остаётся к оплате: <b>'+usd(plan.left)+'</b>. Исходные средства для платежей: '+pockets+'.')+
      (plan.payments.length===1?tr(' Payment: ',' Платёж: ')+pay(plan.payments[0])+'.':'')+
      (cash<plan.left?tr(' Payments follow the calculated sequence, so received funds are used for the next payments.',' Платежи идут в рассчитанном порядке: полученные средства используются для следующих платежей.'):'')
    const inside=new Set(plan.loops.flat()),list=of=>of.map(i=>esc(plan.names[plan.bills[i].debtor])+' → '+esc(plan.names[plan.bills[i].creditor])+' '+usd(plan.bills[i].amount)).join(', ')
    const alone=list(plan.outside),whole=list([...plan.bills.keys()].filter(i=>!inside.has(i)&&!plan.outside.includes(i)))
    html='<p class="sums"><small>'+tr('Obligations: ','Обязательства: ')+'</small>'+sums+'</p>'+(
      done?'<p>'+tr('All obligations are settled. ','Все обязательства погашены. ')+(cash?tr('Participants’ starting funds: '+pockets+'.','Исходные средства участников: '+pockets+'.'):tr('No transfers were needed.','Переводы не понадобились.'))+'</p>':
      shown?'<p>'+tr(usd(gone)+' cleared through netting. Paying the remaining balances…',usd(gone)+' погашено взаимозачётом. Идёт оплата остатка…')+'</p>':'<p>'+go+'</p>'+
        (whole?'<p class="alone">'+tr('Not reduced by netting: '+whole+'. It could belong to a cycle, but the calculation chose others'+(gone===plan.most?', which net the maximum amount.':'.'),'Взаимозачёт не уменьшает: '+whole+'. Цикл с участием этого обязательства возможен, но расчёт выбрал другие'+(gone===plan.most?': они дают максимальную сумму зачёта.':'.'))+'</p>':'')+
        (alone?'<p class="alone">'+tr('Invoices outside cycles: '+alone+'. These obligations remain payable.','Счета вне замкнутых цепочек: '+alone+'. Эти обязательства остаются к оплате.')+'</p>':'')+'<p>'+rest+'</p>')+
      '<details'+(own.details?' open':'')+' ontoggle="own.details=this.open"><summary>'+tr('Calculation details','Подробности расчёта')+'</summary><ul><li>'+found+'</li>'+
      plan.loops.map((loop,i)=>'<li>'+route(loop)+' <b>'+tr('−'+usd(plan.cuts[i])+' on each invoice','−'+usd(plan.cuts[i])+' по каждому счёту')+'</b></li>').join('')+
      payers.map(x=>'<li>'+tr(x.name+': payable '+usd(owes(x.p))+', receivable '+usd(gets(x.p))+'. Starting funds needed: ',x.name+': к оплате '+usd(owes(x.p))+', к получению '+usd(gets(x.p))+'. Нужны исходные средства: ')+'<b>'+usd(x.sum)+'</b>'+'</li>').join('')+
      (plan.payments.length?'<li>'+tr('Payments, in this order: ','Платежи по порядку: ')+plan.payments.map(pay).join(', ')+'</li>':'')+
      '<li class="most">'+(gone===plan.most?tr('This is the maximum netting amount, checked by the calculation.','Это максимальная сумма взаимозачёта, расчёт это проверил.'):tr('Maximum netting amount: '+usd(plan.most)+'.','Максимальная сумма взаимозачёта: '+usd(plan.most)+'.'))+'</li></ul></details>'
  }
  // Said before any other number: who has money at all, and where it comes from.
  $('ownMoney').innerHTML=(own.touched?'':tr('Example: a baker, a farmer and a mechanic. ','Пример: пекарь, фермер и механик. '))+(!plan.loops.length?'':!payers.length?tr('No funds are needed: netting settles everything.','Средства не нужны: взаимозачёт погашает всё.'):
    tr('Starting funds: <b>'+pockets+'</b>, the others have $0. These are test funds, supplied automatically.','Исходные средства: <b>'+pockets+'</b>, у остальных $0. Это тестовые средства, они предоставляются автоматически.'))
  $('ownShort').innerHTML=plan.loops.length?(shown?'':found)+'<b>'+sums+'</b>':''
  $('ownResult').innerHTML=html
}
/** `form`: also draw the rows again. Not while somebody types in them. */
function drawOwn(form){
  if(!own.touched)own.rows=example() // in the language of the page
  if(form)drawForm()
  plan=ownPlan(own.rows)
  const busy=own.state==='running',done=own.state==='done',ready=plan.loops.length&&!Object.keys(plan.bad).length&&!plan.tooMany
  own.rows.forEach((_,i)=>{
    const why=plan.bad[i]==='empty'?'':plan.bad[i] // still being typed
    document.querySelector('[data-row="'+i+'"]').classList.toggle('bad',!!why)
    $('why'+i).hidden=!why
    $('why'+i).textContent=why?tr(...mistakes[why]):''
  })
  $('ownNames').innerHTML=plan.names.map(n=>'<option value="'+esc(n)+'">').join('')
  $('ownForm').disabled=busy
  $('ownAdd').textContent=tr('+ Add invoice','+ Добавить счёт')
  $('ownAdd').disabled=own.rows.length>=OWN.bills
  $('ownReset').textContent=own.touched?tr('Back to the example','Вернуть пример'):tr('Start from zero','Начать с нуля')
  $('ownRun').disabled=busy||!ready
  $('ownRun').textContent=busy?tr('Running on Stellar…','Идёт в сети Stellar…'):done?tr('Run it again','Запустить ещё раз'):tr('Run on Stellar Testnet','Запустить в Stellar Testnet')
  $('ownNote').innerHTML=(own.message?'<p class="tell">'+tr(...own.message)+'</p>':'')+'<p>'+(
    done?tr('Done in '+own.seconds+' seconds. Confirmed on Stellar: all obligations in this test are settled.','Готово за '+own.seconds+' с. Подтверждено в сети Stellar: все обязательства в этом примере погашены.')+'</p>':
    plan.tooMany?tooMany()+'</p>':
    Object.keys(plan.bad).length?(Object.values(plan.bad).includes('empty')?tr('Finish the line: both names and the amount.','Допишите строку: оба имени и сумму.'):tr('Correct the red line first.','Сначала исправьте красную строку.'))+'</p>':
    !plan.bills.length?firstBill()+'</p>':
    plan.missing?noCircle():
    tr('Free, no wallet, about 20 seconds. Test funds only: your real money and invoices are not affected.','Бесплатно, без кошелька, около 20 секунд. Только тестовые средства: ваши деньги и счета не затрагиваются.')+'</p>')
  $('ownSteps').innerHTML=stepList(ownSteps,ownText,own)
  $('ownProblem').hidden=own.state!=='failed'
  $('ownProblem').innerHTML=own.tx?tr('The transaction is confirmed. Only the final status request to Stellar got no answer. ','Транзакция подтверждена. Не получен только ответ Stellar на последний запрос состояния. ')+receipt(own.tx,tr('Receipt','Чек')):esc(tr(...silent)+(own.error??''))
  drawOwnResult()
  return drawOwnPicture()
}
function edited(form,message){
  Object.assign(own,{state:'idle',steps:{},paid:undefined,touched:true,message})
  drawOwn(form)
}
$('ownRows').oninput=e=>{
  own.rows[e.target.closest('.bill').dataset.row][e.target.dataset.k]=e.target.value
  edited(false)
}
$('ownRows').onpaste=e=>{
  const at=Number(e.target.closest('.bill').dataset.row)
  // The example makes room for real bills, typed ones stay.
  const pasted=ownPaste(own.touched?own.rows:[],own.touched?at:0,e.clipboardData.getData('text'))
  if(!pasted)return
  e.preventDefault()
  if(pasted.unread){
    own.message=['Please copy exactly three columns: who owes, to whom, how much.','Скопируйте ровно три столбца: кто должен, кому, сколько.']
    return drawOwn(false)
  }
  own.rows=pasted.rows
  edited(true,pasted.more?['This page takes 8 invoices. Left out: '+pasted.more+'.','Страница берёт 8 счетов. Не поместилось: '+pasted.more+'.']:undefined)
}
$('ownRows').onclick=e=>{
  const drop=e.target.closest('[data-drop]')
  if(!drop)return
  own.rows.splice(drop.dataset.drop,1)
  if(!own.rows.length)own.rows.push({from:'',to:'',sum:''})
  edited(true)
}
$('ownAdd').onclick=()=>{
  own.rows.push({from:'',to:'',sum:''})
  edited(true)
  $('ownRows').querySelector('[data-row="'+(own.rows.length-1)+'"] input').focus()
}
$('ownReset').onclick=()=>{
  const zero=!own.touched
  Object.assign(own,{state:'idle',steps:{},paid:undefined,message:undefined,touched:zero,rows:[1,2,3].map(()=>({from:'',to:'',sum:''}))})
  drawOwn(true)
  if(zero)$('ownRows').querySelector('input').focus()
}
$('ownResult').onclick=$('ownNote').onclick=e=>{
  if(!e.target.closest('[data-close]'))return
  const {debtor,creditor,amount}=plan.missing,row={from:plan.names[debtor],to:plan.names[creditor],sum:String(amount/100)}
  const free=own.rows.findIndex(ownEmpty)
  if(free<0)own.rows.push(row);else own.rows[free]=row
  edited(true)
}
const pause=ms=>new Promise(done=>setTimeout(done,ms))
/** One confirmed transaction, shown slowly: the circles vanish, then the money travels in the order it was paid. */
async function showEnding(){
  const {bills,after,payments}=plan
  if(still())return void(own.paid=payments.length)
  own.paid=0
  const lines=drawOwn(false)
  inView($('ownPicture'))
  $('ownFlying').innerHTML=lines.map((l,i)=>bills[i].amount>after[i]?'<g transform="translate('+l.x+' '+l.y+')"><text class="minus">−'+usd(bills[i].amount-after[i])+'</text></g>':'').join('')
  await pause(2300)
  const each=Math.max(1100,Math.min(1700,9000/payments.length))
  for(const {bill,amount} of payments){
    travel($('ownFlying'),lines[bill].path,amount/100,each)
    await pause(each+200)
    own.paid++
    drawOwn(false)
  }
}
$('ownRun').onclick=async()=>{
  Object.assign(own,{state:'running',steps:{},paid:undefined,message:undefined,error:'',tx:''})
  drawOwn(false)
  const {bills,loops,payments,cash,cuts}=plan
  try{
    await loadLive()
    await IBITILive.own({bills:bills.map(({debtor,creditor,amount})=>({debtor,creditor,amount})),loops,cuts,payments,cash},(name,data)=>{
      if(name==='even'&&data.open.some(x=>x))throw Error('Unexpected balances '+data.open)
      own.steps[name]=data
      own.seconds=Math.round(data.seconds)
      drawOwn(false)
    })
    await showEnding()
    own.state='done'
  }catch(e){Object.assign(own,{state:'failed',paid:undefined,tx:e?.tx,error:String(e?.message??e).slice(0,160)})}
  drawOwn(false)
}

// ---- Due dates -------------------------------------------------------------
// `shift`: how many days later a debt may be due that Jessica lets her money be netted with. Zero in the story.
const when={state:'idle',steps:{},shift:0}
const dateSteps=()=>when.shift?['opened','agreed','netted']:['opened','refused','paid','rent']
const dateText={
opened:[['John owes Jessica $500 today','Джон должен Джессике $500 сегодня'],['And in summer she has to give him $500.','А летом она обязана отдать ему $500.']],
refused:[['John: “Nobody pays anybody!”','Джон: «Никто никому не платит!»'],['Refused! He has to pay today.','Отказано! Платить надо сегодня.'],['Will it work?','Получится?']],
agreed:[['Jessica agrees: today’s debt may be netted with one due up to 200 days later','Джессика согласна зачесть сегодняшний долг с тем, что надо отдать позже, но не более чем на 200 дней'],['She signs it herself, and it is recorded on Stellar.','Она подписывает это сама, и согласие записано в Stellar.']],
netted:[['John asks to net the two debts','Джон просит зачесть эти два долга'],['The contract accepts it: both $500 are cleared, no transfer. In summer Jessica owes nothing, but she got no money for the rent today.','Контракт принял запрос: оба долга по $500 погашены, перевода нет. Летом Джессика ничего не должна, но и денег на аренду сегодня не получила.'],['Jessica has agreed. Will the contract let it through?','Джессика согласна. Пропустит ли контракт?']],
paid:[['John gives Jessica the $500','Джон отдаёт Джессике $500'],['Now she has money for the rent.','Теперь ей есть чем платить за аренду.'],['His trick did not work: he still owes it today.','Хитрость не прошла, он всё ещё должен сегодня.']],
rent:[['Jessica pays her rent, $500','Джессика платит за аренду $500'],['In time! And in summer she has to give John his $500.','Успела! А летом она обязана отдать Джону его $500.'],['Will she make it today?','Успеет ли она сегодня?']]
}
const dateCaptions={
idle:['Jessica has to pay her rent today. And John does not want to give her the $500.','Джессике сегодня платить за аренду. А Джон не хочет отдавать ей $500.'],
opened:['Now John tries to get out of it…','Сейчас Джон попробует отвертеться…'],
refused:['No luck! He still owes her $500 today.','Не вышло! Он по-прежнему должен ей $500 сегодня.'],
paid:['John gave Jessica the $500. Now she can pay her rent.','Джон отдал Джессике $500. Теперь она может заплатить за аренду.'],
agreed:['It is her decision. Now the contract may net today’s debt with the one of summer.','Это её решение. Теперь контракт может зачесть сегодняшний долг с летним.'],
netted:['Both debts are cleared. John keeps his $500, and Jessica has to find the rent money elsewhere. That is why this is possible only with her consent.','Оба долга погашены. $500 остались у Джона, а деньги на аренду Джессике придётся искать в другом месте. Поэтому без её согласия так сделать нельзя.'],
rent:['The rent is paid. And in summer Jessica has to give John his $500.','Аренда оплачена. А летом Джессика обязана отдать Джону его $500.']
}
// Money in the pockets of John and Jessica.
const datePurses={paid:[0,500],rent:[0,0]}
function drawDates(){
  const real=dateSteps().filter(n=>when.steps[n]).at(-1)??'idle',step=when.shown??real,busy=when.state==='running',done=when.state==='done'
  const netted=step==='netted',paid=step==='paid'||step==='rent'||netted,rent=step==='rent',[his,hers]=datePurses[step]??[500,0]
  const says={idle:[['Nobody pays anybody!','Никто никому не платит!'],['And my rent today?','А чем платить аренду?']],refused:[['Oh…','Эх…'],['Pay me today!','Плати сегодня!']],agreed:[['Then we net it!','Тогда зачёт!'],['I allow it','Я разрешаю']],netted:[['We are even','Мы в расчёте'],['And the rent?','А аренда?']],paid:[['Here you are','Вот, держи'],['Thank you!','Спасибо!']],rent:[['See you in summer!','До лета!'],['I made it!','Я успела!']]}
  const [john,jessica]=says[step]??says.idle
  const face=(x,key,name,mood,has)=>
    '<g transform="translate('+x+' 238)"><circle r="62" fill="'+(mood==='happy'?'#159574':'#f0a020')+'"/><image href="'+faces[key+'-'+mood]+'" x="-58" y="-58" width="116" height="116" clip-path="url(#round)"/><text y="90" class="name">'+tr(...name)+'</text>'+pocket(money(has),has,115)+'</g>'
  const say=(x,words,tip)=>'<g class="say" transform="translate('+x+' 96)"><rect x="-138" y="-28" width="276" height="56" rx="18"/><path d="M'+(tip-14)+' 26h28l-14 24Z"/><text y="7">'+tr(...words)+'</text></g>'
  // The bill of today is big and red, the one of summer is pale: it is far away.
  const bill=(y,cls,label,closed)=>'<g transform="translate(320 '+y+')" class="'+cls+'"><g class="bills"><g class="'+(closed?'done':'')+'"><rect x="-58" y="-23" width="116" height="46" rx="14"/><text y="9">'+(closed?'✓ $0':'$500')+'</text></g></g><g class="when" transform="translate(0 '+(cls==='today'?-40:40)+')"><rect x="-76" y="-15" width="152" height="30" rx="8"/><text y="6">'+label+'</text></g></g>'
  $('datesPicture').innerHTML='<title id="datesAlt">'+tr('Today John has to give Jessica $500, she needs them for the rent. In summer she has to give him $500.','Сегодня Джон должен отдать Джессике $500, они нужны ей на аренду. Летом она должна отдать ему $500.')+'</title>'+
    '<path class="way'+(paid?' done':'')+'" d="M176 208Q320 176 460 206"/><path class="way'+(netted?' done':' idle')+'" d="M464 276Q320 312 180 278"/>'+
    face(110,'john',['John','Джон'],step==='refused'?'worry':'happy',his)+face(530,'jessica',['Jessica','Джессика'],step==='idle'||step==='opened'||step==='agreed'||netted?'worry':'happy',hers)+
    say(146,john,-34)+say(494,jessica,34)+
    bill(192,'today',tr('TODAY','СЕГОДНЯ'),paid)+bill(296,'later',tr('IN SUMMER','ЛЕТОМ'),netted)+
    '<g class="rent'+(rent?' paid':'')+'" transform="translate(530 398)"><rect x="-100" y="-29" width="200" height="58" rx="8"/><text y="-5">'+tr('RENT $500','АРЕНДА $500')+'</text><text y="19">'+(rent?tr('✓ paid','✓ оплачена'):tr('pay today!','платить сегодня!'))+'</text></g>'+
    (step==='refused'?'<g class="no" transform="translate(320 244) rotate(-7)"><rect x="-124" y="-33" width="248" height="66" rx="12"/><text y="12">'+tr('REFUSED','ОТКАЗАНО')+'</text></g>':'')+'<g id="datesFlying"></g>'
  $('datesCaption').textContent=tr(...dateCaptions[step])
  $('datesHead').textContent=done&&when.shift?tr('Netted, because Jessica allowed it','Зачтено, потому что Джессика разрешила'):done?tr('Jessica made it in time','Джессика успела'):busy?tr('Happening right now','Происходит прямо сейчас'):tr('Will John get his way?','Получится ли у Джона?')
  $('datesRun').disabled=busy
  $('datesRun').textContent=busy?tr('Running on Stellar…','Идёт в сети Stellar…'):done?tr('Run it again','Запустить ещё раз'):tr('Try it live on Stellar','Проверить вживую в Stellar')
  $('datesNote').innerHTML=done&&when.shift?tr('Done in '+when.seconds+' seconds. Without her permission the contract refuses the same request: choose “No”, run it and compare.','Готово за '+when.seconds+' с. Без её разрешения контракт отклоняет такой же запрос: выберите «Нет», запустите и сравните.'):done?tr('Done in '+when.seconds+' seconds. The second receipt says <b>Refused</b>.','Готово за '+when.seconds+' с. На втором чеке написано <b>Отказано</b>.'):tr('Free. No wallet. About 25 seconds. Test money.','Бесплатно. Без кошелька. Около 25 секунд. Деньги тестовые.')
  $('datesChoose').innerHTML=choice(tr('Does Jessica agree to net today’s debt with the one due in summer?','Согласна ли Джессика зачесть сегодняшний долг с летним?'),'shift',[[0,tr('No','Нет')],[200,tr('Yes, up to 200 days later','Да, до 200 дней позже')]],when.shift,busy)
  $('datesSteps').innerHTML=stepList(dateSteps(),dateText,when)
  $('datesProblem').hidden=when.state!=='failed'
  $('datesProblem').innerHTML=when.state==='failed'?tr(...silent)+receipt(proof.early,tr('Our recorded refusal','Наш записанный отказ')):''
}
/** The $500 travel first, the numbers change when they arrive. */
function dateFlight(name){
  const path={paid:'M176 208Q320 176 460 206',rent:'M530 250Q500 330 530 398'}[name]
  if(!path||still())return drawDates()
  when.shown={paid:'refused',rent:'paid'}[name]
  drawDates()
  travel($('datesFlying'),path,500,1700)
  clearTimeout(when.timer)
  when.timer=setTimeout(()=>{when.shown=undefined;drawDates()},1800)
}
$('datesChoose').onclick=e=>{
  const picked=e.target.closest('[data-key]')
  if(!picked||when.state==='running')return
  clearTimeout(when.timer)
  Object.assign(when,{state:'idle',steps:{},shown:undefined,shift:Number(picked.dataset.value)})
  drawDates()
}
$('datesRun').onclick=async()=>{
  clearTimeout(when.timer)
  Object.assign(when,{state:'running',steps:{},shown:undefined})
  drawDates()
  inView($('datesPicture'))
  try{
    await loadLive()
    await IBITILive.rent((name,data)=>{
      if(name==='refused'&&data.code!==14)throw Error('Unexpected rejection code '+data.code)
      const open={paid:'0,500',netted:'0,0'}[name],cash=name==='opened'?'':(datePurses[name]??[500,0]).join()
      if(open&&data.open.join()!==open||cash&&data.cash.join()!==cash)throw Error('Unexpected balances '+data.open)
      when.steps[name]=data
      when.seconds=Math.round(data.seconds)
      dateFlight(name)
    },{shift:when.shift})
    if(when.shown)await pause(1900) // the last banknote is still on its way
    when.state='done'
  }catch(e){console.warn(e);clearTimeout(when.timer);when.shown=undefined;when.state='failed'}
  drawDates()
}
render()
