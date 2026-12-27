const $=id=>document.getElementById(id)
const labels={
ring:['One loop','Один круг'],batch:['10 loops','10 кругов'],network:['Network','Сеть'],maximum:['Maximum circulation','Максимум зачёта'],
guide:['How it works','Как это работает'],local:['Local demo','Локальное демо'],title:['$2,910 of debt gone. $0 moved.','Зачтено $2 910. Переведено $0.'],
small:['3 businesses','3 компании'],big:['30 businesses','30 компаний'],map:['Invoice loop','Круг счетов'],
gross:['Invoices before','Сумма счетов до'],left:['Still owed after','Остаток после'],moved:['Cash transferred','Переведено денег'],
alter:['Inspect rejected invoices','Проверить отказы'],invoices:['Invoices','Счета'],positions:['Net positions','Сальдо компаний'],
dismiss:['Got it','Понятно'],foot:['Simulated USD invoices. No Stellar transaction sent.','Учебные счета в USD. Транзакций в Stellar нет.'],
Cafe:['Café','Кафе'],Delivery:['Courier','Доставка'],Print:['Print shop','Типография'],
run:['Run netting','Провести зачёт'],reset:['Reset demo','Начать заново'],
before:['Before','До'],after:['After','После'],preview:['Preview','Прогноз'],complete:['Netting complete','Зачёт выполнен'],
unchanged:['Change','Изменение'],cut:['Netted','Зачтено'],forecast:['To net','К зачёту'],
download:['Export JSON','Скачать JSON'],start:['Who owes whom','Кто кому должен'],
firm:['Business','Компания'],prev:['Previous loop','Предыдущий круг'],next:['Next loop','Следующий круг'],
close:['Close','Закрыть'],loop:['Loop','Круг']
}
const icons={
nodes:'<circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="M10 7L6 15M14 7l4 8M8 18h8"/>',
globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 2.8q-1 .4-1 1.7M12 16.8v.1"/>',
shield:'<path d="M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM9 12l2 2 4-5"/>',
download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
run:'<path d="M3 10a9 9 0 0 1 16-4l2 3m0-6v6h-6m6 5a9 9 0 0 1-16 4l-2-3m0 6v-6h6"/>',
reset:'<path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/>'
}
function icon(name){return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(n=>n.innerHTML=icon(n.dataset.icon))
let ru=location.hash==='#ru',choice=0,done=false,tab=0,part=0,model
const tr=(a,b)=>ru?b:a
const t=k=>labels[k]?tr(...labels[k]):k
const money=n=>(BigInt(n)<0n?'−':'')+'$'+(BigInt(n)<0n?-BigInt(n):BigInt(n)).toLocaleString(ru?'ru-RU':'en-US')
function pressed(id,yes){$(id).setAttribute('aria-pressed',String(yes))}
function graph(){
  const m=model.parts[part],rows=done?m.after:m.before
  $('stage').textContent=t(done?'complete':'before')
  $('stepper').hidden=choice!==1&&choice!==3
  $('shape').hidden=!choice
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
    $('explain').textContent=done?tr('Each invoice fell by $1,000. F0 now owes F1 nothing.','Каждый счёт уменьшился на $1 000. F0 больше не должна F1.'):tr('The smallest invoice is $1,000. It sets the reduction for all 30 invoices.','Самый маленький счёт — $1 000. На эту сумму можно уменьшить все 30 счетов.')
    return
  }
  $('illustrations').innerHTML=rows.map((r,i)=>{
    const x=[320,530,110][i], y=i===0?0:189
    const pic=choice?'<circle cx="0" cy="50" r="42" fill="#ecf1ff" stroke="#bcccf1" stroke-width="2"/><text x="0" y="58">'+r.debtor+'</text>':'<use href="#'+['cafe','print','van'][i]+'" width="140" height="100" x="-70"/><text y="120">'+t(r.debtor)+'</text>'
    return '<g transform="translate('+x+' '+y+')">'+pic+'</g>'
  }).join('')
  $('values').innerHTML=rows.map((r,i)=>{
    const closed=r.remaining==='0'
    $('line'+i).classList.toggle('closed',closed)
    return '<g class="'+(closed?'settled':'')+'" transform="translate('+[495,320,145][i]+' '+[111,251,111][i]+')"><rect x="-48" y="-20" width="96" height="40" rx="13"/><text y="7">'+(closed?'✓ ':'')+money(r.remaining)+'</text></g>'
  }).join('')
  const cut='<strong>'+money(m.least)+'</strong>'
  $('explain').innerHTML=done?tr('Each invoice fell by '+cut+'. All three net positions stayed the same.','Каждый счёт уменьшился на '+cut+'. Сальдо компаний сохранилось.'):tr('The smallest invoice is '+cut+'. We can subtract that much from all three.','Меньший из трёх счетов — '+cut+'. На эту сумму можно уменьшить каждый счёт.')
}
function table(){
  pressed('invoices',tab===0);pressed('positions',tab===1)
  const heads=tab?['firm','before',done?'after':'preview','unchanged']:['start','before',done?'cut':'forecast',done?'after':'preview']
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
  document.body.classList.toggle('done',done)
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t))
  $('langname').textContent=tr('RU','EN')
  $('locale').setAttribute('aria-label',tr('Переключить на русский','Switch to English'))
  $('how').setAttribute('aria-label',t('guide'))
  $('close').setAttribute('aria-label',t('close'))
  $('exportText').textContent=t('download')
  $('export').setAttribute('aria-label',t('download'))
  $('export').title=t('download')
  pressed('small',!choice);pressed('big',!!choice)
  $('subtitle').textContent=choice?tr('10 independent loops of three firms each. The totals cover all 30 invoices.','10 независимых кругов по три компании. Итоги по всем 30 счетам.'):tr('The café owes the print shop. The print shop owes the courier. The courier owes the café.','Кафе должно типографии, типография — службе доставки, а та — кафе.')
  if(choice===2)$('subtitle').textContent=tr('30 companies form one loop. Each owes the next, and the last owes the first.','30 компаний в одном круге. Каждая должна следующей, последняя — первой.')
  if(choice)document.querySelector('h1').textContent=tr('30 businesses · Synthetic data','30 компаний · Синтетические данные')
  if(choice===3)$('subtitle').textContent=tr('96 invoices. Browse the overlapping loops that the solver found.','96 счетов. Листайте найденные алгоритмом пересекающиеся круги.')
  $('ceiling').hidden=choice!==3
  if(choice===3)$('upper').textContent=money(model.upper)
  graph()
  showSource()
  $('actionTitle').textContent=done?tr('Debt cleared','Зачтено обязательств'):tr('Debt you can clear','Можно зачесть')
  $('amount').textContent=money(model.netted)
  const ratio=Number((model.netted*10000n+model.total/2n)/model.total)/100
  $('ratio').textContent=ratio.toLocaleString(ru?'ru-RU':'en-US')+'%'
  $('qualifier').textContent=tr('of the original balance','исходной суммы счетов')
  $('bar').firstElementChild.style.width=ratio+'%'
  $('total').textContent=money(model.total)
  $('left').textContent=money(model.left)
  $('run').innerHTML=icon(done?'reset':'run')+(done?t('reset'):activeProof()?tr('Replay netting','Показать зачёт'):t('run'))
  $('result').textContent=(done?t('complete'):t('preview'))+'. '+$('actionTitle').textContent+' '+money(model.netted)+'. '+t('left')+' '+money(model.left)
  table()
  if(window.liveReady)renderLive()
}
function choose(index){
  if(window.liveReady&&live.state!=='running')Object.assign(live,{state:'idle',steps:{},error:''})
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
  tr('<strong>1. Follow the arrows.</strong> Each points from the business that owes money to the business waiting to be paid.','<strong>1. Проследите за стрелками.</strong> Каждая ведёт от должника к тому, кто ждёт оплаты.'),
  tr('<strong>2. Find the smallest invoice.</strong> In each loop every business owes and is owed at least this much. Subtract that amount from every invoice in the loop.','<strong>2. Найдите наименьший счёт.</strong> В каждом круге все компании должны и ожидают получить как минимум эту сумму. Вычтите её из каждого счёта круга.'),
  tr('<strong>3. Check net positions.</strong> Receivables and payables fall equally. Their difference stays unchanged. Remaining invoices are still due.','<strong>3. Сравните сальдо.</strong> Дебиторская и кредиторская задолженности уменьшатся поровну. Их разность сохранится. Остатки всё ещё нужно оплатить.'),
  tr('<strong>4. Time counts too.</strong> If a firm is owed $10,000 today and owes $10,000 in half a year, the contract refuses to cancel the two, unless that firm allowed it.','<strong>4. Сроки тоже важны.</strong> Если фирме должны $10 000 сегодня, а она должна $10 000 через полгода, контракт откажется зачесть эти долги, пока фирма сама это не разрешит.'),
  tr('Replays use recorded Testnet balances. The browser finds 42 loops and checks the result against four recorded Testnet transactions. Each invoice is due, accepted and authorized for netting.','Повтор показывает записанные остатки Testnet. Браузер находит 42 круга и сверяет итог с результатами четырёх операций Testnet. Все счета подтверждены, сроки наступили, разрешения на зачёт действуют.'),
  tr('The maximum is a mathematical upper bound. Each actual step must reduce every invoice in its loop by the smallest open amount.','Максимум — математическая верхняя граница. В каждом круге контракт вычитает из всех счетов наименьший остаток.')
])
$('alter').onclick=showFailures
$('run').onclick=()=>{
  if(done)return choose(choice)
  model=computeDemo()
  done=true;render();animateCut()
}
$('export').onclick=()=>{
  const run=activeProof()
  const data={...snapshot(model),synthetic:true,mode:(run?'testnet-replay':'local')+(done?'-result':'-preview'),loops:model.loops||examples[choice]?.loops||[model.before.map(r=>r.id)]}
  if(!choice&&done&&live.steps.netted){
    data.mode='testnet-live-result'
    data.testnet={contract:ledger.contract,tx:live.steps.netted.tx,opened:live.steps.opened.tx,repeat:live.steps.refused?.tx,after:live.steps.netted.open}
  }else if(run)data.testnet={contract:ledger.contract,...run}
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
$('small').onclick=()=>{if(choice)choose(0)}
$('big').onclick=()=>{if(!choice)choose(3)}
$('network').onclick=()=>{if(choice!==3)choose(3)}
$('ring').onclick=()=>{if(choice!==2)choose(2)}
$('batch').onclick=()=>{if(choice!==1)choose(1)}
$('back').onclick=()=>{part=(part+model.parts.length-1)%model.parts.length;graph();showSource()}
$('next').onclick=()=>{part=(part+1)%model.parts.length;graph();showSource()}
$('invoices').onclick=()=>{tab=0;table()}
$('positions').onclick=()=>{tab=1;table()}
$('close').onclick=$('dismiss').onclick=()=>$('modal').close()
choose(0)

function animateCut(){
 if(choice||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 for(const el of document.querySelectorAll('#values g')){
   const cut=document.createElementNS('http://www.w3.org/2000/svg','text')
   cut.setAttribute('y','-24')
   cut.setAttribute('class','cutDelta')
   cut.textContent='−'+money(model.parts[0].least)
   el.append(cut)
   cut.addEventListener('animationend',()=>cut.remove(),{once:true})
 }
}
