// Two things the visitor can try: their own bills, and the rule about due dates.
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const usd=cents=>money(cents/100)
/** A long name keeps its beginning and its end, so that "… GmbH" and "… Ltd" still differ. */
const brief=name=>{const c=[...name];return c.length>14?c.slice(0,8).join('')+'…'+c.slice(-4).join(''):name}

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
accounts:[['Everybody gets a new test account','Каждый получает новый адрес в тестовой сети'],['Names stay on this page. Stellar sees test accounts, amounts and dates.','Имена остаются на этой странице. Stellar видит тестовые адреса, суммы и даты.']],
opened:[['All bills are written down','Все счета записаны'],['The one who owes and the one who waits both sign.','Каждый счёт подписывают оба: и должник, и тот, кому должны.']],
even:[['Circles cleared, the rest paid','Круги погашены, остаток заплачен'],['One transaction: everything happens, or nothing at all.','Одна операция: или всё сразу, или совсем ничего.']]
}
const mistakes={
self:['Nobody can owe themselves. Change one name.','Нельзя быть должным самому себе. Измените одно имя.'],
sum:['Please write an amount like 1200 or 12.50, up to 999,999.99.','Напишите сумму так: 1200 или 12,50. Не больше 999 999,99.']
}
let plan
function drawForm(){
  $('ownRows').innerHTML=own.rows.map((r,i)=>'<div class="bill" data-row="'+i+'"><input data-k="from" list="ownNames" maxlength="40" autocomplete="off" aria-label="'+tr('Who owes','Кто должен')+'" value="'+esc(r.from)+'"><i aria-hidden="true">→</i><input data-k="to" list="ownNames" maxlength="40" autocomplete="off" aria-label="'+tr('To whom','Кому')+'" value="'+esc(r.to)+'"><span class="money"><input data-k="sum" inputmode="decimal" maxlength="16" autocomplete="off" aria-label="'+tr('How much','Сколько')+'" value="'+esc(r.sum)+'"></span><button type="button" data-drop="'+i+'" aria-label="'+tr('Remove this bill','Убрать этот счёт')+'">✕</button></div><p class="why" id="why'+i+'" hidden></p>').join('')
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
  const r=n>4?29:35,scale=n>4?.84:1,above=i=>at[i][1]<200,pairs={}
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
  const pill=(l,i)=>{const s=(l.cls==='done'?'✓ ':'')+usd(l.sum),w=s.length*7+16;return '<g transform="translate('+l.x+' '+l.y+') scale('+scale+')" class="'+l.cls+(done&&before[i]!==l.sum?' fresh':'')+'"><rect x="'+-w+'" y="-20" width="'+2*w+'" height="40" rx="12"/><text y="8">'+s+'</text></g>'}
  if(!n){
    // Nothing typed yet: three people nobody knows.
    own.drawn=[]
    $('ownPicture').innerHTML='<title id="ownAlt">'+firstBill()+'</title>'+[[320,90],[500,330],[140,330]].map(([x,y])=>'<g transform="translate('+x+' '+y+')"><circle r="46" fill="#f3f5fa" stroke="#b9c3d4" stroke-width="3" stroke-dasharray="7 7"/><text class="ghost" y="13">?</text></g>').join('')+'<g id="ownFlying"></g>'
    return lines
  }
  $('ownPicture').innerHTML='<title id="ownAlt">'+plan.bills.map((b,i)=>esc(plan.names[b.debtor])+' → '+esc(plan.names[b.creditor])+' '+usd(lines[i].sum)).join(', ')+'</title><defs><marker id="gray" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto"><path fill="#9aa7bf" d="M0 0L6 3.5L0 7l1.5-3.5Z"/></marker></defs>'+
    lines.map(l=>'<path class="way '+l.cls+'" d="'+l.path+'"/>').join('')+
    plan.names.map((name,i)=>'<g transform="translate('+at[i].map(Math.round)+')"><circle r="'+r+'" fill="'+colors[i%6]+'"/><text class="letter" y="11">'+esc([...name][0].toUpperCase())+'</text><text class="who" y="'+(above(i)?-r-(purse?36:9):r+25)+'">'+esc(brief(name))+'</text>'+(purse?pocket(usd(purse[i]),purse[i],above(i)?-r-10:r+49):'')+'</g>').join('')+
    '<g class="bills">'+lines.map(pill).join('')+'</g><g id="ownFlying"></g>'
  return lines
}
/** Says what is missing, with a button that adds the bill. */
function noCircle(){
  const {debtor,creditor,amount}=plan.missing
  return tr('No circle yet. The debts must come back to where they began.','Круга пока нет. Долги должны вернуться туда, откуда начались.')+'</p>'+
    (own.rows.length<OWN.bills||own.rows.some(ownEmpty)?'<button type="button" data-close>'+tr('Close the circle: ','Замкнуть круг: ')+esc(plan.names[debtor])+' → '+esc(plan.names[creditor])+' '+usd(amount)+'</button>':'')
}
const tooMany=()=>tr('Six people at most, please. You have '+plan.names.length+'.','Не больше шести человек. Сейчас их '+plan.names.length+'.')
const firstBill=()=>tr('Type in the first bill: who owes, to whom, how much.','Впишите первый счёт: кто должен, кому и сколько.')
function drawOwnResult(){
  // Whose money closes the rest, and why it is just that much.
  const owes=p=>plan.bills.reduce((s,b)=>s+(b.debtor===p?b.amount:0),0),gets=p=>plan.bills.reduce((s,b)=>s+(b.creditor===p?b.amount:0),0)
  const payers=plan.names.map((name,p)=>({name:esc(name),p,sum:plan.cash[p]})).filter(x=>x.sum),one=payers.length===1&&payers[0]
  const pockets=payers.map(x=>x.name+' '+usd(x.sum)).join(', ')
  const gone=plan.total-plan.left,cash=plan.cash.reduce((s,x)=>s+x,0),shown=own.paid!==undefined,done=shown&&own.paid===plan.payments.length
  const sums='<s>'+usd(plan.total)+'</s> → '+usd(shown?ownLeft().reduce((s,x)=>s+x,0):plan.left)
  const found=plan.loops.length===1?tr('One circle found. ','Найден круг. '):tr(plan.loops.length+' circles found. ','Найдено кругов: '+plan.loops.length+'. ')
  let html
  if(plan.tooMany)html='<p>'+tooMany()+'</p>'
  else if(!plan.bills.length)html='<p>'+firstBill()+'</p>'
  else if(!plan.loops.length)html='<p>'+noCircle()
  else html='<p class="sums">'+sums+'</p><p>'+(
      done?(cash?tr('Everybody is even! Paid from own pocket: '+pockets+'.','Все в расчёте! Из своих денег: '+pockets+'.'):tr('Everybody is even! Nobody paid anything.','Все в расчёте! Никто ничего не платил.')):
      shown?tr(usd(gone)+' is gone. Now the rest is paid…',usd(gone)+' исчезло. Теперь платят остаток…'):
      found+tr(usd(gone)+' of debt can just go.',usd(gone)+' долга можно просто убрать.')+
        (!cash?'':cash<plan.left?tr(' '+usd(plan.left)+' is left. Who pays it from own pocket: '+pockets+'. That is enough, the same money goes from hand to hand.',' Останется '+usd(plan.left)+'. Кто платит из своих: '+pockets+'. Этого хватит, одни и те же деньги пройдут через несколько рук.'):
          !own.touched?tr(' '+usd(plan.left)+' is left, and the mechanic pays it from the till.',' Останется '+usd(plan.left)+', их механик заплатит из своей кассы.'):one?tr(' '+usd(plan.left)+' is left. '+one.name+' has '+usd(one.sum)+' and pays it.',' Останется '+usd(plan.left)+'. Столько и лежит в кармане: '+one.name+' '+usd(one.sum)+'.'):tr(' '+usd(plan.left)+' is left. Who pays it from own pocket: '+pockets+'.',' Останется '+usd(plan.left)+'. Кто платит из своих: '+pockets+'.')))+'</p><ul>'+
    plan.loops.map((loop,i)=>'<li>'+route(loop)+' <b>'+tr('−'+usd(plan.cuts[i])+' on each bill','−'+usd(plan.cuts[i])+' с каждого счёта')+'</b></li>').join('')+
    payers.map(x=>'<li>'+tr(x.name+' owes '+usd(owes(x.p))+' and gets '+usd(gets(x.p))+'. The difference, ',x.name+': отдать '+usd(owes(x.p))+', получить '+usd(gets(x.p))+'. Разница ')+'<b>'+usd(x.sum)+'</b>'+tr(', is own money.',', это свои деньги.')+'</li>').join('')+
    (plan.payments.length?'<li>'+tr('Then paid: ','Потом платят: ')+plan.payments.map(({bill,amount})=>esc(plan.names[plan.bills[bill].debtor])+' → '+esc(plan.names[plan.bills[bill].creditor])+' <b>'+usd(amount)+'</b>').join(', ')+'</li>':'')+
    '<li class="most">'+(gone===plan.most?tr('Without cash, more is not possible. The program proves it.','Без денег больше убрать нельзя. Программа это доказывает.'):tr('The most possible without cash is '+usd(plan.most)+'.','Самое большее без денег: '+usd(plan.most)+'.'))+'</li></ul>'
  // Said before any other number: who has money at all, and where it comes from.
  $('ownMoney').innerHTML=!plan.loops.length||plan.tooMany?'':!payers.length?tr('Nobody here has any money. And nobody will need it!','Денег нет ни у кого. И они не понадобятся!'):
    own.touched?tr('Money: <b>'+pockets+'</b>, the others have nothing. We give this test money, just as much as is missing.','Деньги: <b>'+pockets+'</b>, у остальных пусто. Эти тестовые деньги даём мы, ровно столько, сколько не хватает.'):
    tr('Four neighbours owe each other '+usd(plan.total)+'. '+(shown?'At the start only the mechanic had money: <b>$120 in the till.</b>':'<b>Only the mechanic has money: $120 in the till.</b> The others have nothing.'),'Четыре соседа должны друг другу '+usd(plan.total)+'. '+(shown?'В начале деньги были только у механика: <b>$120 в кассе.</b>':'<b>Деньги есть только у механика: $120 в кассе.</b> У остальных пусто.'))
  $('ownShort').innerHTML=plan.loops.length&&!plan.tooMany?(shown?'':found)+'<b>'+sums+'</b>':''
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
  $('ownAdd').textContent=tr('+ One more bill','+ Ещё один счёт')
  $('ownAdd').disabled=own.rows.length>=OWN.bills
  $('ownReset').textContent=own.touched?tr('Back to the example','Вернуть пример'):tr('Start from zero','Начать с нуля')
  $('ownRun').disabled=busy||!ready
  $('ownRun').textContent=busy?tr('Running on Stellar…','Идёт в сети Stellar…'):done?tr('Run it again','Запустить ещё раз'):tr('Clear it live on Stellar','Погасить вживую в Stellar')
  $('ownNote').innerHTML=(own.message?'<p class="tell">'+tr(...own.message)+'</p>':'')+'<p>'+(
    done?tr('Done in '+own.seconds+' seconds. Stellar confirmed: in this test nobody owes anybody anything.','Готово за '+own.seconds+' с. Stellar подтвердил: в этой пробе все долги закрыты, никто никому не должен.')+'</p>':
    plan.tooMany?tooMany()+'</p>':
    Object.keys(plan.bad).length?(Object.values(plan.bad).includes('empty')?tr('Finish the line: both names and the amount.','Допишите строку: оба имени и сумму.'):tr('Correct the red line first.','Сначала исправьте красную строку.'))+'</p>':
    !plan.bills.length?firstBill()+'</p>':
    plan.missing?noCircle():
    tr('Free. No wallet. About 20 seconds. Test money: no real money moves, and real debts stay as they are.','Бесплатно. Без кошелька. Около 20 секунд. Деньги тестовые: настоящие не двигаются, и настоящие долги остаются как есть.')+'</p>')
  $('ownSteps').innerHTML=stepList(ownSteps,ownText,own)
  $('ownProblem').hidden=own.state!=='failed'
  $('ownProblem').innerHTML=own.tx?tr('The debts are cleared. Only our last question to Stellar got no answer. ','Долги погашены. Только на наш последний вопрос Stellar не ответил. ')+receipt(own.tx,tr('Receipt','Чек')):esc(tr(...silent)+(own.error??''))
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
  edited(true,pasted.more?['This page takes 8 bills. Left out: '+pasted.more+'.','Страница берёт 8 счетов. Не поместилось: '+pasted.more+'.']:undefined)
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
const when={state:'idle',steps:{}}
const dateSteps=['opened','refused','agreed','netted']
const dateText={
opened:[['Both debts are written down','Оба долга записаны'],['John pays today, Jessica pays in summer.','Джону платить сегодня, Джессике летом.']],
refused:[['John asks to cancel both debts','Джон просит отменить оба долга'],['Refused! Jessica needs her money today.','Отказано! Деньги нужны Джессике сегодня.'],['Let us see what the contract says.','Посмотрим, что ответит контракт.']],
agreed:[['Now Jessica agrees herself','Теперь Джессика согласна сама'],['Another customer paid her, and the rent is paid. Her yes lasts 30 days, and she can take it back.','Ей заплатил другой клиент, и аренда уже оплачена. Согласие действует 30 дней, его можно отозвать.'],['Only she can say yes.','Сказать «да» может только она.']],
netted:[['John asks again','Джон просит ещё раз'],['Now it works. Both debts are cancelled.','Теперь можно. Оба долга отменены.'],['And now, with her yes?','А теперь, с её согласием?']]
}
const dateCaptions={
idle:['If both debts are cancelled, Jessica cannot pay her rent today.','Если отменить оба долга, Джессике сегодня нечем платить за аренду.'],
opened:['Now John asks to cancel both debts…','Сейчас Джон попросит отменить оба долга…'],
refused:['The contract said no. John has to give Jessica her $500 today.','Контракт сказал «нет». Джон должен отдать Джессике $500 сегодня.'],
agreed:['Another customer paid Jessica, and she paid the rent. Now she can wait, and she says yes.','Джессике заплатил другой клиент, и она оплатила аренду. Теперь она может подождать и говорит «да».'],
netted:['Both debts are cancelled, and nobody is hurt: Jessica agreed herself.','Оба долга отменены, и никто не обижен: Джессика согласилась сама.']
}
function drawDates(){
  const step=dateSteps.filter(n=>when.steps[n]).at(-1)??'idle',busy=when.state==='running',done=when.state==='done',closed=step==='netted',rent=step==='agreed'||closed
  const says={idle:[['Nobody pays anybody!','Никто никому не платит!'],['And my rent today?','А чем платить аренду?']],refused:[['Oh…','Эх…'],['Pay me today!','Плати сегодня!']],agreed:[['And now?','А теперь?'],['Rent is paid. I agree','Аренда есть. Согласна']],netted:[['Thank you!','Спасибо!'],['Fine with me','Меня устраивает']]}
  const [john,jessica]=says[step]??says.idle
  const face=(x,key,name,mood,has)=> // John keeps his $500 in every case here: nothing is paid, bills are only crossed out
    '<g transform="translate('+x+' 238)"><circle r="62" fill="'+(mood==='happy'?'#159574':'#f0a020')+'"/><image href="'+faces[key+'-'+mood]+'" x="-58" y="-58" width="116" height="116" clip-path="url(#round)"/><text y="90" class="name">'+tr(...name)+'</text>'+pocket(money(has),has,115)+'</g>'
  const say=(x,words,tip)=>'<g class="say" transform="translate('+x+' 96)"><rect x="-138" y="-28" width="276" height="56" rx="18"/><path d="M'+(tip-14)+' 26h28l-14 24Z"/><text y="7">'+tr(...words)+'</text></g>'
  // The bill of today is big and red, the one of summer is pale: it is far away.
  const bill=(y,cls,label)=>'<g transform="translate(320 '+y+')" class="'+cls+(closed?' crossed':'')+'"><g class="bills"><rect x="-58" y="-23" width="116" height="46" rx="14"/><text y="9">$500</text></g>'+(closed?'<path class="cross" d="M-50 14L50 -14"/>':'')+'<g class="when" transform="translate(0 '+(cls==='today'?-40:40)+')"><rect x="-76" y="-15" width="152" height="30" rx="8"/><text y="6">'+label+'</text></g></g>'
  $('datesPicture').innerHTML='<title id="datesAlt">'+tr('Today John has to give Jessica $500, she needs them for the rent. In summer she has to give him $500.','Сегодня Джон должен отдать Джессике $500, они нужны ей на аренду. Летом она должна отдать ему $500.')+'</title>'+
    '<path class="way'+(closed?' done':'')+'" d="M176 208Q320 176 460 206"/><path class="way'+(closed?' done':' idle')+'" d="M464 276Q320 312 180 278"/>'+
    face(110,'john',['John','Джон'],step==='idle'||step==='opened'||closed?'happy':'worry',500)+face(530,'jessica',['Jessica','Джессика'],step==='idle'||step==='opened'?'worry':'happy',0)+
    say(146,john,-34)+say(494,jessica,34)+
    bill(192,'today',tr('TODAY','СЕГОДНЯ'))+bill(296,'later',tr('IN SUMMER','ЛЕТОМ'))+
    '<g class="rent'+(rent?' paid':'')+'" transform="translate(530 398)"><rect x="-100" y="-29" width="200" height="58" rx="8"/><text y="-5">'+tr('RENT $500','АРЕНДА $500')+'</text><text y="19">'+(rent?tr('✓ paid','✓ оплачена'):tr('pay today!','платить сегодня!'))+'</text></g>'+
    (step==='refused'?'<g class="no" transform="translate(320 244) rotate(-7)"><rect x="-124" y="-33" width="248" height="66" rx="12"/><text y="12">'+tr('REFUSED','ОТКАЗАНО')+'</text></g>':'')
  $('datesCaption').textContent=tr(...dateCaptions[step])
  $('datesHead').textContent=done?tr('Her yes made the difference','Всё решило её «да»'):busy?tr('Happening right now','Происходит прямо сейчас'):tr('Will John get his way?','Получится ли у Джона?')
  $('datesRun').disabled=busy
  $('datesRun').textContent=busy?tr('Running on Stellar…','Идёт в сети Stellar…'):done?tr('Run it again','Запустить ещё раз'):tr('Try it live on Stellar','Проверить вживую в Stellar')
  $('datesNote').innerHTML=done?tr('Done in '+when.seconds+' seconds. The second receipt says <b>Refused</b>: that is the contract saying no.','Готово за '+when.seconds+' с. На втором чеке написано <b>Отказано</b>: это контракт сказал «нет».'):tr('Free. No wallet. About 25 seconds. Test money.','Бесплатно. Без кошелька. Около 25 секунд. Деньги тестовые.')
  $('datesSteps').innerHTML=stepList(dateSteps,dateText,when)
  $('datesProblem').hidden=when.state!=='failed'
  $('datesProblem').innerHTML=when.state==='failed'?tr(...silent)+receipt(proof.early,tr('Our recorded refusal','Наш записанный отказ')):''
}
$('datesRun').onclick=async()=>{
  Object.assign(when,{state:'running',steps:{}})
  drawDates()
  inView($('datesPicture'))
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
