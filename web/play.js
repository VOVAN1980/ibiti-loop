// Two things the visitor can try: their own bills, and the rule about due dates.
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches

// ---- Your own bills --------------------------------------------------------
const example=()=>[
[['Baker','Пекарь'],['Farmer','Фермер'],300],
[['Farmer','Фермер'],['Mechanic','Механик'],380],
[['Mechanic','Механик'],['Baker','Пекарь'],400],
[['Mechanic','Механик'],['Tailor','Швея'],100],
[['Tailor','Швея'],['Farmer','Фермер'],80]
].map(([from,to,sum])=>({from:tr(...from),to:tr(...to),sum:String(sum)}))
const colors=['#2659ee','#0b7a5c','#b4460b','#7a3fd0','#b0246a','#35607f']
// `paid`: undefined until Stellar has confirmed the end, then how many of the last payments are already shown.
const own={state:'idle',steps:{},touched:false,rows:[]}
const ownSteps=['accounts','opened','even']
const ownText={
accounts:[['Everybody gets a new test account','Каждый получает новый тестовый счёт в сети'],['Names stay on this page. Stellar sees test accounts, amounts and dates.','Имена остаются на этой странице. Stellar видит тестовые счета, суммы и даты.']],
opened:[['All bills are written down','Все счета записаны'],['The one who owes and the one who waits both sign.','Подписывают оба: и кто должен, и кто ждёт.']],
even:[['Circles cleared, the rest paid','Круги погашены, остаток заплачен'],['One transaction: everything happens, or nothing at all.','Одна операция: или всё сразу, или совсем ничего.']]
}
const mistakes={
self:['Nobody can owe themselves. Change one name.','Нельзя быть должным самому себе. Измените одно имя.'],
sum:['Whole dollars, from 1 to 999,999.','Целые доллары, от 1 до 999 999.']
}
let plan
function drawForm(){
  $('ownRows').innerHTML=own.rows.map((r,i)=>'<div class="bill" data-row="'+i+'"><input data-k="from" list="ownNames" maxlength="16" autocomplete="off" aria-label="'+tr('Who owes','Кто должен')+'" value="'+esc(r.from)+'"><i aria-hidden="true">→</i><input data-k="to" list="ownNames" maxlength="16" autocomplete="off" aria-label="'+tr('To whom','Кому')+'" value="'+esc(r.to)+'"><span class="money"><input data-k="sum" inputmode="numeric" maxlength="9" autocomplete="off" aria-label="'+tr('How much','Сколько')+'" value="'+esc(r.sum)+'"></span><button type="button" data-drop="'+i+'" aria-label="'+tr('Remove this bill','Убрать этот счёт')+'">✕</button></div><p class="why" id="why'+i+'" hidden></p>').join('')
}
const route=loop=>[...loop.map(i=>plan.names[plan.bills[i].debtor]),plan.names[plan.bills[loop[0]].debtor]].map(esc).join(' → ')
/** What is still open on each bill, at this moment of the ending. */
function ownLeft(){
  const paid=new Set(plan.payments.slice(0,own.paid).map(p=>p.bill))
  return plan.after.map((sum,i)=>paid.has(i)?0:sum)
}
/** The picture: people on a ring, an arrow for every bill. Curved, so that two bills between the same two people stay apart. */
function drawOwnPicture(){
  const done=own.paid!==undefined,rest=ownLeft(),n=plan.names.length,inLoop=new Set(plan.loops.flat())
  const at=plan.names.map((_,i)=>{const a=-Math.PI/2+2*Math.PI*i/n;return [320+(n<3?190:232)*Math.cos(a+(n===2?Math.PI/2:0)),212+(n>4?166:148)*Math.sin(a+(n===2?Math.PI/2:0))]})
  const r=n>4?29:35,above=i=>at[i][1]<200
  const pairs={},taken=at.map(([x,y],i)=>[x,y+(above(i)?-12:12),r+6,r+16]),lines=plan.bills.map((b,i)=>{
    const [x1,y1]=at[b.debtor],[x2,y2]=at[b.creditor],d=Math.hypot(x2-x1,y2-y1),ux=(x2-x1)/d,uy=(y2-y1)/d
    const same=pairs[b.debtor+'>'+b.creditor]=(pairs[b.debtor+'>'+b.creditor]??0)+1
    const both=plan.bills.some(o=>o.debtor===b.creditor&&o.creditor===b.debtor)
    const bend=(both?42:0)+(same-1)*74 // to the right of the way it goes
    const cx=(x1+x2)/2-uy*bend,cy=(y1+y2)/2+ux*bend
    const cut=(px,py,r)=>{const l=Math.hypot(cx-px,cy-py);return [px+(cx-px)/l*r,py+(cy-py)/l*r]}
    const [ax,ay]=cut(x1,y1,r+7),[bx,by]=cut(x2,y2,r+14),sum=done?rest[i]:b.amount
    const mid=(t,a,c,b)=>(1-t)*(1-t)*a+2*t*(1-t)*c+t*t*b
    // The amount slides along its arrow until it covers nobody and no other amount.
    const half=money(b.amount).length*7+24,spot=t=>[mid(t,ax,cx,bx),mid(t,ay,cy,by)]
    const clash=([x,y])=>taken.reduce((s,[a,c,w,h])=>s+Math.max(0,half+w-Math.abs(x-a))*Math.max(0,20+h-Math.abs(y-c)),0)
    const [x,y]=[.45,.36,.54,.28,.62,.7,.2].map(spot).reduce((best,p)=>clash(p)<clash(best)?p:best)
    taken.push([x,y,half,20])
    return {path:'M'+[ax,ay].map(Math.round)+'Q'+[cx,cy,bx,by].map(Math.round),x:Math.round(x),y:Math.round(y),sum,cls:done?(rest[i]?'less':'done'):inLoop.has(i)?'':'idle'}
  })
  const pill=l=>{const s=(l.cls==='done'?'✓ ':'')+money(l.sum),w=s.length*7+16;return '<g transform="translate('+l.x+' '+l.y+')" class="'+l.cls+'"><rect x="'+-w+'" y="-20" width="'+2*w+'" height="40" rx="12"/><text y="8">'+s+'</text></g>'}
  $('ownPicture').innerHTML='<title id="ownAlt">'+plan.bills.map((b,i)=>esc(plan.names[b.debtor])+' → '+esc(plan.names[b.creditor])+' '+money(lines[i].sum)).join(', ')+'</title><defs><marker id="gray" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto"><path fill="#9aa7bf" d="M0 0L6 3.5L0 7l1.5-3.5Z"/></marker></defs>'+
    lines.map(l=>'<path class="way '+l.cls+'" d="'+l.path+'"/>').join('')+
    plan.names.map((name,i)=>'<g transform="translate('+at[i].map(Math.round)+')"><circle r="'+r+'" fill="'+colors[i%6]+'"/><text class="letter" y="11">'+esc([...name][0].toUpperCase())+'</text><text class="who" y="'+(above(i)?-r-9:r+26)+'">'+esc(name)+'</text></g>').join('')+
    '<g class="bills">'+lines.map(pill).join('')+'</g><g id="ownFlying"></g>'
  return lines
}
/** Says what is missing, with a button that adds the bill. */
function noCircle(){
  const {debtor,creditor,amount}=plan.missing
  return tr('No circle yet. The debts must come back to where they began.','Круга пока нет. Долги должны вернуться туда, откуда начались.')+'</p>'+
    (own.rows.length<OWN.bills||own.rows.some(empty)?'<button type="button" data-close>'+tr('Close the circle: ','Замкнуть круг: ')+esc(plan.names[debtor])+' → '+esc(plan.names[creditor])+' '+money(amount)+'</button>':'')
}
const empty=r=>!r.from.trim()&&!r.to.trim()&&!r.sum.trim()
function drawOwnResult(){
  const gone=plan.total-plan.left,cash=plan.cash?.reduce((s,x)=>s+x,0),shown=own.paid!==undefined,done=shown&&own.paid===plan.payments.length
  let html
  if(plan.tooMany)html='<p>'+tr('Six people at most, please. Remove one.','Не больше шести человек. Уберите одного.')+'</p>'
  else if(!plan.bills.length)html='<p>'+tr('Type in the first bill: who owes, to whom, how much.','Впишите первый счёт: кто должен, кому и сколько.')+'</p>'
  else if(!plan.loops.length){
    html='<p>'+noCircle()
  }else html='<p class="sums"><s>'+money(plan.total)+'</s> → '+money(shown?ownLeft().reduce((s,x)=>s+x,0):plan.left)+'</p><p>'+(
      done?(cash?tr('Everybody is even! It took only '+money(cash)+' of cash.','Все в расчёте! Понадобилось только '+money(cash)+'.'):tr('Everybody is even! Nobody paid anything.','Все в расчёте! Никто ничего не платил.')):
      shown?tr(money(gone)+' is gone. Now the rest is paid…',money(gone)+' исчезло. Теперь платят остаток…'):
      (plan.loops.length===1?tr('One circle found. ','Найден круг. '):tr(plan.loops.length+' circles found. ','Найдено кругов: '+plan.loops.length+'. '))+
        tr(money(gone)+' of debt can just go.',money(gone)+' долга можно просто убрать.')+
        (cash?tr(' Then '+money(cash)+' of cash closes all the rest.',' Потом '+money(cash)+' закроют весь остаток.'):''))+'</p><ul>'+
    plan.loops.map((loop,i)=>'<li>'+route(loop)+' <b>'+tr('−'+money(plan.cuts[i])+' on each bill','−'+money(plan.cuts[i])+' с каждого счёта')+'</b></li>').join('')+
    (plan.payments.length?'<li>'+tr('Then paid: ','Потом платят: ')+plan.payments.map(({bill,amount})=>esc(plan.names[plan.bills[bill].debtor])+' → '+esc(plan.names[plan.bills[bill].creditor])+' <b>'+money(amount)+'</b>').join(', ')+'</li>':'')+
    '<li class="most">'+(gone===plan.most?tr('Without cash, more is not possible. The program proves it.','Без денег больше убрать нельзя. Программа это доказывает.'):tr('The most possible without cash is '+money(plan.most)+'.','Самое большее без денег: '+money(plan.most)+'.'))+'</li></ul>'
  $('ownResult').innerHTML=html
}
/** `form`: also draw the rows again. Not while somebody types in them. */
function drawOwn(form){
  if(!own.touched&&own.state==='idle')own.rows=example()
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
  $('ownAdd').textContent=tr('+ One more bill','+ Ещё один счёт')
  $('ownAdd').disabled=own.rows.length>=OWN.bills
  $('ownReset').textContent=own.touched?tr('Back to the example','Вернуть пример'):tr('Start from zero','Начать с нуля')
  $('ownRun').disabled=busy||!ready
  $('ownRun').textContent=busy?tr('Running on Stellar…','Идёт в сети Stellar…'):done?tr('Run it again','Запустить ещё раз'):tr('Clear it live on Stellar','Погасить вживую в Stellar')
  $('ownNote').innerHTML='<p>'+(done?tr('Done in '+own.seconds+' seconds. Stellar confirmed: nothing is left on any bill.','Готово за '+own.seconds+' с. Stellar подтвердил: ни на одном счёте ничего не осталось.')+'</p>':
    plan.tooMany?tr('Six people at most, please. Remove one.','Не больше шести человек. Уберите одного.')+'</p>':
    Object.keys(plan.bad).length?(Object.values(plan.bad).includes('empty')?tr('Finish the line: both names and the amount.','Допишите строку: оба имени и сумму.'):tr('Correct the red line first.','Сначала исправьте красную строку.'))+'</p>':
    plan.missing?noCircle():
    !plan.bills.length?tr('Type in the first bill: who owes, to whom, how much.','Впишите первый счёт: кто должен, кому и сколько.')+'</p>':
    tr('Free. No wallet. About 20 seconds.','Бесплатно. Без кошелька. Около 20 секунд.')+'</p>')
  $('ownSteps').innerHTML=stepList(ownSteps,ownText,own)
  $('ownProblem').hidden=own.state!=='failed'
  $('ownProblem').textContent=tr(...silent)+(own.error??'')
  drawOwnResult()
  return drawOwnPicture()
}
function edited(form){
  Object.assign(own,{state:'idle',steps:{},paid:undefined,touched:true})
  drawOwn(form)
}
$('ownRows').oninput=e=>{
  own.rows[e.target.closest('.bill').dataset.row][e.target.dataset.k]=e.target.value
  edited(false)
}
$('ownRows').onpaste=e=>{
  const {rows,more}=ownPaste(e.clipboardData.getData('text'))
  if(!rows.length)return
  e.preventDefault()
  own.rows=rows
  edited(true)
  if(more)$('ownNote').insertAdjacentHTML('afterbegin','<p>'+tr('This page takes the first 8 bills. Not taken: ','Страница берёт первые 8 счетов. Не взято: ')+more+'.</p>')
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
  Object.assign(own,{state:'idle',steps:{},paid:undefined,touched:zero,rows:[1,2,3].map(()=>({from:'',to:'',sum:''}))})
  drawOwn(true)
  if(zero)$('ownRows').querySelector('input').focus()
}
$('ownResult').onclick=$('ownNote').onclick=e=>{
  if(!e.target.closest('[data-close]'))return
  const {debtor,creditor,amount}=plan.missing,row={from:plan.names[debtor],to:plan.names[creditor],sum:String(amount)}
  const free=own.rows.findIndex(empty)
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
  if(innerWidth<900)$('ownPicture').scrollIntoView({block:'start',behavior:'smooth'})
  $('ownFlying').innerHTML=lines.map((l,i)=>bills[i].amount>after[i]?'<g transform="translate('+l.x+' '+l.y+')"><text class="minus">−'+money(bills[i].amount-after[i])+'</text></g>':'').join('')
  await pause(2300)
  const each=Math.max(700,Math.min(1500,6000/payments.length))
  for(const {bill,amount} of payments){
    travel($('ownFlying'),lines[bill].path,amount,each)
    await pause(each+80)
    own.paid++
    drawOwn(false)
  }
}
$('ownRun').onclick=async()=>{
  Object.assign(own,{state:'running',steps:{},paid:undefined,error:''})
  drawOwn(false)
  const {bills,loops,payments,cash,cuts}=plan
  try{
    await loadLive()
    await IBITILive.own({bills:bills.map(({debtor,creditor,amount})=>({debtor,creditor,amount})),loops,payments,cash},(name,data)=>{
      if(name==='even'&&(data.open.some(x=>x)||data.cuts.join()!==cuts.join()))throw Error('Unexpected balances '+data.open)
      own.steps[name]=data
      own.seconds=Math.round(data.seconds)
      drawOwn(false)
    })
    await showEnding()
    own.state='done'
  }catch(e){Object.assign(own,{state:'failed',paid:undefined,error:String(e?.message??e).slice(0,160)})}
  drawOwn(false)
}

// ---- Due dates -------------------------------------------------------------
const when={state:'idle',steps:{}}
const dateSteps=['opened','refused','agreed','netted']
const dateText={
opened:[['Both bills are written down','Оба счёта записаны'],['$500 today, and $500 in half a year.','$500 сегодня и $500 через полгода.']],
refused:[['John tries to cancel them','Джон пробует их зачеркнуть'],['Refused! Jessica did not agree to wait.','Отказано! Джессика не соглашалась ждать.']],
agreed:[['Jessica changes her mind and signs','Джессика передумала и подписывает'],['It is her money, so only she can say yes. Her yes lasts 30 days, and she can take it back.','Это её деньги, поэтому «да» может сказать только она. Оно действует 30 дней, и его можно забрать.']],
netted:[['John tries again','Джон пробует ещё раз'],['Now it works. Both bills are closed.','Теперь получилось. Оба счёта закрыты.']]
}
const dateCaptions={
idle:['Fair? Jessica would give up money today for a debt she does not have to pay for half a year.','Честно? Джессика отдала бы сегодняшние деньги за долг, который ей платить только через полгода.'],
opened:['Now John tries to cancel both bills…','Сейчас Джон попробует зачеркнуть оба счёта…'],
refused:['The contract said no. Jessica’s $500 for today are safe.','Контракт сказал «нет». Сегодняшние $500 Джессики в безопасности.'],
agreed:['Jessica signed: “I agree to this.” John may try again.','Джессика подписала: «Я согласна». Джон может попробовать ещё раз.'],
netted:['Same two bills, same contract. The only difference is Jessica’s yes.','Те же два счёта, тот же контракт. Разница только в «да» Джессики.']
}
function drawDates(){
  const step=dateSteps.filter(n=>when.steps[n]).at(-1)??'idle',busy=when.state==='running',done=when.state==='done',closed=step==='netted'
  const says={idle:[['We are even!','Мы в расчёте!'],['No! I need it today','Нет! Мне нужно сегодня']],refused:[['Oh…','Эх…'],['My money is safe','Мои деньги целы']],agreed:[['Really?','Правда?'],['OK, now I agree','Ладно, я согласна']],netted:[['Thank you!','Спасибо!'],['Fine with me','Меня устраивает']]}
  const [john,jessica]=says[step]??says.idle
  const face=(x,key,name,mood)=>'<g transform="translate('+x+' 238)"><circle r="62" fill="'+(mood==='happy'?'#159574':'#f0a020')+'"/><image href="'+faces[key+'-'+mood]+'" x="-58" y="-58" width="116" height="116" clip-path="url(#round)"/><text y="90" class="name">'+tr(...name)+'</text></g>'
  const say=(x,words,tip)=>'<g class="say" transform="translate('+x+' 96)"><rect x="-134" y="-28" width="268" height="56" rx="18"/><path d="M'+(tip-14)+' 26h28l-14 24Z"/><text y="7">'+tr(...words)+'</text></g>'
  const bill=(y,cls,label)=>'<g transform="translate(320 '+y+')"><g class="bills"><g class="'+(closed?'done':'')+'"><rect x="-58" y="-23" width="116" height="46" rx="14"/><text y="9">'+(closed?'✓ $0':'$500')+'</text></g></g><g class="when '+cls+'" transform="translate(0 '+(cls==='today'?-40:40)+')"><rect x="-88" y="-15" width="176" height="30" rx="8"/><text y="6">'+label+'</text></g></g>'
  $('datesPicture').innerHTML='<title id="datesAlt">'+tr('John owes Jessica $500 today. Jessica owes John $500 in half a year.','Джон должен Джессике $500 сегодня. Джессика должна Джону $500 через полгода.')+'</title>'+
    '<path class="way'+(closed?' done':'')+'" d="M176 208Q320 176 460 206"/><path class="way'+(closed?' done':'')+'" d="M464 276Q320 312 180 278"/>'+
    face(110,'john',['John','Джон'],step==='idle'||step==='opened'||closed?'happy':'worry')+face(530,'jessica',['Jessica','Джессика'],step==='idle'||step==='opened'?'worry':'happy')+
    say(146,john,-34)+say(494,jessica,34)+
    bill(192,'today',tr('TODAY','СЕГОДНЯ'))+bill(296,'later',tr('IN 6 MONTHS','ЧЕРЕЗ ПОЛГОДА'))+
    (step==='refused'?'<g class="no" transform="translate(320 244) rotate(-7)"><rect x="-124" y="-33" width="248" height="66" rx="12"/><text y="12">'+tr('REFUSED','ОТКАЗАНО')+'</text></g>':'')
  $('datesCaption').textContent=tr(...dateCaptions[step])
  $('datesHead').textContent=done?tr('Her yes made the difference','Всё решило её «да»'):busy?tr('Happening right now','Происходит прямо сейчас'):tr('Let John try it','Пусть Джон попробует')
  $('datesRun').disabled=busy
  $('datesRun').textContent=busy?tr('Running on Stellar…','Идёт в сети Stellar…'):done?tr('Run it again','Запустить ещё раз'):tr('Try it live on Stellar','Проверить вживую в Stellar')
  $('datesNote').innerHTML=done?tr('Done in '+when.seconds+' seconds. The second receipt says <b>Failed</b>: that is the contract saying no.','Готово за '+when.seconds+' с. На втором чеке написано <b>Failed</b> (отклонено): это контракт сказал «нет».'):tr('Free. No wallet. About 25 seconds.','Бесплатно. Без кошелька. Около 25 секунд.')
  $('datesSteps').innerHTML=stepList(dateSteps,dateText,when)
  $('datesProblem').hidden=when.state!=='failed'
  $('datesProblem').innerHTML=when.state==='failed'?tr(...silent)+receipt(proof.early,tr('Our recorded refusal','Наш записанный отказ')):''
}
$('datesRun').onclick=async()=>{
  Object.assign(when,{state:'running',steps:{}})
  drawDates()
  if(innerWidth<900)$('datesPicture').scrollIntoView({block:'start',behavior:'smooth'})
  try{
    await loadLive()
    await IBITILive.dates((name,data)=>{
      if(name==='refused'&&data.code!==14)throw Error('Unexpected rejection code '+data.code)
      if(name==='netted'&&data.open.join()!=='0,0')throw Error('Unexpected balances '+data.open)
      when.steps[name]=data
      when.seconds=Math.round(data.seconds)
      drawDates()
    })
    when.state='done'
  }catch(e){console.warn(e);when.state='failed'}
  drawDates()
}
render()
