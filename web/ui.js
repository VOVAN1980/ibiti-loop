const $=id=>document.getElementById(id)
const labels={
ring:['One cycle of 30 businesses','Один цикл из 30 предприятий'],
batch:['10 independent cycles','10 независимых циклов'],
network:['Network of 30 businesses','Сеть из 30 предприятий'],
maximum:['Maximum netting amount','Максимальная сумма взаимозачёта'],
guide:['How it works','Как это работает'],
title:['30 businesses, 96 invoices','30 предприятий, 96 счетов'],
ringTitle:['30 businesses, 30 invoices','30 предприятий, 30 счетов'],
map:['Obligations between businesses','Обязательства между предприятиями'],
gross:['Initial obligations','Исходные обязательства'],
left:['Remaining balance','Остаток к оплате'],
moved:['Transfers between participants','Переводы между участниками'],
invoices:['Invoices','Счета'],
positions:['Net position (receivables − payables)','Чистая позиция (к получению − к оплате)'],
dismiss:['Close','Закрыть'],
run:['Replay netting','Воспроизвести взаимозачёт'],
reset:['Start again','Начать заново'],
before:['Before','До'],
after:['After','После'],
complete:['Netted','Зачтено'],
unchanged:['Change','Изменение'],
cut:['Netted','Зачтено'],
forecast:['Eligible for netting','К зачёту'],
download:['Download data','Скачать данные'],
start:['Debtor → creditor','Должник → кредитор'],
firm:['Business','Предприятие'],
prev:['Previous cycle','Предыдущий цикл'],
next:['Next cycle','Следующий цикл'],
close:['Close','Закрыть'],
loop:['Cycle','Цикл']
}
const icons={
nodes:'<circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="M10 7L6 15M14 7l4 8M8 18h8"/>',
globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 2.8q-1 .4-1 1.7M12 16.8v.1"/>',
download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
run:'<path d="M3 10a9 9 0 0 1 16-4l2 3m0-6v6h-6m6 5a9 9 0 0 1-16 4l-2-3m0 6v-6h6"/>',
reset:'<path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/>'
}
function icon(name){return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(n=>n.innerHTML=icon(n.dataset.icon))
let ru=location.hash?location.hash==='#ru':/^ru/i.test(navigator.languages.find(l=>/^(ru|en)/i.test(l))??'en'),choice=3,done=false,tab=0,part=0,model
const tr=(a,b)=>ru?b:a
const t=k=>labels[k]?tr(...labels[k]):k
const money=n=>(BigInt(n)<0n?'−':'')+'$'+(BigInt(n)<0n?-BigInt(n):BigInt(n)).toLocaleString(ru?'ru-RU':'en-US')
function pressed(id,yes){$(id).setAttribute('aria-pressed',String(yes))}
function graph(){
  const m=model.parts[part],rows=done?m.after:m.before
  $('stage').textContent=t(done?'complete':'before')
  $('stepper').hidden=choice!==1&&choice!==3
  pressed('ring',choice===2);pressed('batch',choice===1);pressed('network',choice===3)
  $('part').textContent=t('loop')+' '+(part+1)+' / '+model.parts.length
  $('back').setAttribute('aria-label',t('prev'))
  $('next').setAttribute('aria-label',t('next'))
  $('desc').textContent=rows.map(r=>t(r.debtor)+' → '+t(r.creditor)+' '+money(r.remaining)).join(', ')
  $('triangle').style.display=choice>=2?'none':''
  $('fullRing').innerHTML=''
  if(choice===3)return drawNetwork(m,rows)
  if(choice===2){
    const color=done?'#159574':'#3560e5'
    $('fullRing').innerHTML='<path id="route" d="M320 30H484A111 111 0 0 1 595 141V201A111 111 0 0 1 484 312H156A111 111 0 0 1 45 201V141A111 111 0 0 1 156 30Z" fill="#f7faff" stroke="'+color+'" stroke-width="2"/>'
    const route=$('route'), interval=route.getTotalLength()/rows.length
    const nodes=rows.map((r,i)=>{
      const {x,y}=route.getPointAtLength(i*interval)
      const p=route.getPointAtLength((i+.5)*interval)
      const angle=Math.atan2(p.y-y,p.x-x)*180/Math.PI
      return '<path transform="translate('+p.x+' '+p.y+') rotate('+angle+')" d="M-3 -5L3 0L-3 5" fill="none" stroke="'+color+'" stroke-width="2.5"/><g transform="translate('+x+' '+y+')"><title>'+t(r.debtor)+' → '+t(r.creditor)+' '+money(r.remaining)+'</title><circle r="20" fill="white" stroke="'+color+'" stroke-width="1.7"/><text y="6">'+r.debtor+'</text></g>'
    }).join('')
    $('fullRing').insertAdjacentHTML('beforeend',nodes+'<text class="ringLabel" x="320" y="126">'+t(done?'left':'gross')+'</text><text class="ringTotal" x="320" y="177">'+money(done?model.left:model.total)+'</text><text class="ringLabel" x="320" y="220">F0 → F1 → … → F29 → F0</text>')
    $('explain').textContent=done?tr('Each invoice was reduced by $1,000: 30 × $1,000 = $30,000. The invoice F0 → F1 is fully settled.','Каждый счёт уменьшен на $1 000: 30 × $1 000 = $30 000. Счёт F0 → F1 погашен полностью.'):tr('The smallest invoice is $1,000. Netting can reduce each of the 30 invoices by this amount.','Наименьший счёт: $1 000. На эту сумму взаимозачёт может уменьшить каждый из 30 счетов.')
    return
  }
  $('illustrations').innerHTML=rows.map((r,i)=>{
    const x=[320,530,110][i], y=i===0?0:189
    const pic='<circle cx="0" cy="50" r="42" fill="#ecf1ff" stroke="#bcccf1" stroke-width="2"/><text x="0" y="58">'+r.debtor+'</text>'
    return '<g transform="translate('+x+' '+y+')">'+pic+'</g>'
  }).join('')
  $('values').innerHTML=rows.map((r,i)=>{
    const closed=r.remaining==='0'
    $('line'+i).classList.toggle('closed',closed)
    return '<g class="'+(closed?'settled':'')+'" transform="translate('+[495,320,145][i]+' '+[111,251,111][i]+')"><rect x="-48" y="-20" width="96" height="40" rx="13"/><text y="7">'+(closed?'✓ ':'')+money(r.remaining)+'</text></g>'
  }).join('')
  const cut='<strong>'+money(m.least)+'</strong>'
  $('explain').innerHTML=done?tr('Each invoice was reduced by '+cut+'. Net positions are unchanged.','Каждый счёт уменьшен на '+cut+'. Чистые позиции не изменились.'):tr('The smallest invoice is '+cut+'. Netting can reduce each of the three by this amount.','Наименьший счёт: '+cut+'. На эту сумму взаимозачёт может уменьшить каждый из трёх.')
}
function table(){
  pressed('invoices',tab===0);pressed('positions',tab===1)
  const heads=tab?['firm','before','after','unchanged']:['start','before',done?'cut':'forecast','after']
  $('head').innerHTML='<tr>'+heads.map(h=>'<th scope="col">'+t(h)+'</th>').join('')+'</tr>'
  const entries=tab?[...model.initial.keys()].map(debtor=>({debtor})):model.before
  $('body').innerHTML=entries.map((r,i)=>{
    const a=tab?0n:BigInt(r.remaining),b=tab?0n:BigInt(model.after[i].remaining)
    const x=model.initial.get(r.debtor),y=model.final.get(r.debtor)
    const signed=v=>(v>0n?'+':'')+money(v)
    const cells=tab?[t(r.debtor),signed(x),signed(y),money(y-x)]:[t(r.debtor)+'<span>→</span>'+t(r.creditor),money(a),money(a-b),money(b)]
    return '<tr>'+cells.map((v,j)=>'<td class="'+(j===(tab?3:2)?'cut':'')+'">'+v+'</td>').join('')+'</tr>'
  }).join('')
}
function render(){
  document.documentElement.lang=ru?'ru':'en'
  document.title='IBITI Loop · '+t('title')
  document.body.classList.toggle('done',done)
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t))
  $('langname').textContent=tr('RU','EN')
  $('locale').setAttribute('aria-label',tr('Переключить на русский','Switch to English'))
  $('how').setAttribute('aria-label',t('guide'))
  $('close').setAttribute('aria-label',t('close'))
  $('exportText').textContent=t('download')
  $('export').setAttribute('aria-label',t('download'))
  $('export').title=t('download')
  $('home').textContent=tr('← Anna’s story','← История Анны')
  $('home').href='./'+(ru?'#ru':'#en')
  $('subtitle').textContent={
    3:tr('A simulated network of 30 businesses and 96 invoices. Netting is confirmed by four Stellar Testnet transactions. The calculation found 42 cycles of obligations. One business can take part in several.','Модельная сеть из 30 предприятий и 96 счетов. Взаимозачёт подтверждён четырьмя транзакциями Stellar Testnet. Расчёт нашёл 42 цикла обязательств. Одно предприятие может участвовать в нескольких.'),
    2:tr('Each business owes the next one, and the last owes the first. One transaction nets the whole cycle.','Каждое предприятие должно следующему, а последнее первому. Одна транзакция проводит взаимозачёт всего цикла.'),
    1:tr('Ten cycles of three businesses, like Anna, Jessica and John. One transaction nets all ten.','Десять циклов по три предприятия, как Анна, Джессика и Джон. Одна транзакция проводит взаимозачёт всех десяти.')
  }[choice]
  if(choice!==3)document.querySelector('h1').textContent=t('ringTitle') // both have 30 invoices
  $('ceiling').hidden=choice!==3
  if(choice===3)$('upper').textContent=money(model.upper)
  graph()
  showSource()
  // The big number is the debt itself, so that pressing the button visibly shrinks it.
  $('actionTitle').textContent=done?tr('Entire network result · remaining balance','Итог по всей сети · остаток к оплате'):tr('Entire network · initial obligations','Вся сеть · исходные обязательства')
  $('amount').textContent=money(done?model.left:model.total)
  const ratio=Number((model.netted*10000n+model.total/2n)/model.total)/100
  $('ratio').textContent=money(model.netted)+' ('+ratio.toLocaleString(ru?'ru-RU':'en-US')+'%)'
  $('qualifier').textContent=done?tr('cleared through netting. The remaining balance is still payable.','погашено взаимозачётом. Остаток ещё нужно оплатить.'):tr('eligible for netting','к взаимозачёту')
  $('bar').firstElementChild.style.width=(done?ratio:0)+'%'
  $('total').textContent=money(model.total)
  $('left').textContent=done?money(model.left):'?'
  $('run').innerHTML=icon(done?'reset':'run')+t(done?'reset':'run')
  $('result').textContent=$('actionTitle').textContent+' '+$('amount').textContent+'. '+$('ratio').textContent+' '+$('qualifier').textContent
  table()
}
function choose(index){
  choice=index;part=0;done=false;tab=0
  model=computeDemo()
  render()
}
function dialog(title,paragraphs){
  $('modalTitle').textContent=title
  $('copy').innerHTML=paragraphs.map(p=>'<p>'+p+'</p>').join('')
  $('modal').showModal()
}
$('how').onclick=()=>dialog(t('guide'),[
  tr('<strong>1. Follow the arrows.</strong> Each one goes from the debtor to the creditor.','<strong>1. Следуйте по стрелкам.</strong> Каждая ведёт от должника к кредитору.'),
  tr('<strong>2. Find a cycle.</strong> When the arrows return to the start, the obligations form a closed chain.','<strong>2. Найдите цикл.</strong> Если стрелки вернулись к началу, обязательства образуют замкнутую цепочку.'),
  tr('<strong>3. Net the smallest amount.</strong> Every invoice in the cycle is reduced by the smallest of them. Each participant’s net position is preserved. The remainder is still payable.','<strong>3. Зачтите наименьшую сумму.</strong> Каждый счёт цикла уменьшается на сумму наименьшего из них. Чистая позиция каждого участника сохраняется. Остаток подлежит оплате.'),
  tr('<strong>What you see here</strong> is a replay of a recorded run. The netting was executed on Stellar Testnet, the links lead to those transactions. The page repeats the calculation and checks that its figures match.','<strong>Здесь показано воспроизведение записанного запуска.</strong> Взаимозачёт выполнен в Stellar Testnet, ссылки ведут на эти транзакции. Страница повторяет расчёт и сверяет свои цифры.')
])
$('run').onclick=()=>{
  if(done)return choose(choice)
  model=computeDemo()
  done=true;render()
}
$('export').onclick=()=>{
  const run=activeProof()
  const data={...snapshot(model),synthetic:true,mode:(run?'testnet-replay':'local')+(done?'-result':'-preview'),loops:model.loops||examples[choice]?.loops||[model.before.map(r=>r.id)]}
  if(run)data.testnet={contract:ledger.contract,...run}
  if(choice===3)Object.assign(data,{seed:networkData.seed,now:networkData.now,certificate:model.certificate,maximumCirculation:String(model.upper),cuts:model.cuts})
  saveFile(data,'ibiti-loop-'+['cafe','batch30','ring30','network30'][choice]+'-'+data.mode+'.json')
}
function saveFile(data,filename){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  link.download=filename
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
$('locale').onclick=()=>{ru=!ru;render()}
$('network').onclick=()=>{if(choice!==3)choose(3)}
$('ring').onclick=()=>{if(choice!==2)choose(2)}
$('batch').onclick=()=>{if(choice!==1)choose(1)}
$('back').onclick=()=>{part=(part+model.parts.length-1)%model.parts.length;graph();showSource()}
$('next').onclick=()=>{part=(part+1)%model.parts.length;graph();showSource()}
$('invoices').onclick=()=>{tab=0;table()}
$('positions').onclick=()=>{tab=1;table()}
$('close').onclick=$('dismiss').onclick=()=>$('modal').close()
choose(3)
