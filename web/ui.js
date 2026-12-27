const $=id=>document.getElementById(id)
const labels={
ring:['One big circle','Один большой круг'],batch:['10 small circles','10 маленьких кругов'],network:['Big tangle','Большой клубок'],
maximum:['The most debt that can be cancelled','Можно убрать, не больше'],
guide:['How it works','Как это работает'],title:['30 companies, one tangle of bills','30 компаний, один клубок счетов'],
map:['Who owes whom','Кто кому должен'],
gross:['Owed before','Было долгов'],left:['Still owed after','Осталось долгов'],moved:['Money moved','Переведено денег'],
invoices:['Bills','Счета'],positions:['Is owed minus owes','Сколько ждёт минус сколько должна'],
dismiss:['Got it','Понятно'],
run:['Show how the debts go','Показать, как уходят долги'],reset:['Start again','Начать заново'],
before:['Before','До'],after:['After','После'],complete:['Cancelled','Убрано'],
unchanged:['Change','Изменение'],cut:['Cancelled','Убрано'],forecast:['Can be cancelled','Можно убрать'],
download:['Download data','Скачать данные'],start:['Who owes whom','Кто кому должен'],
firm:['Company','Компания'],prev:['Previous circle','Предыдущий круг'],next:['Next circle','Следующий круг'],
close:['Close','Закрыть'],loop:['Circle','Круг']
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
    $('explain').textContent=done?tr('Every bill became $1,000 smaller. F0 owes F1 nothing now.','Каждый счёт стал меньше на $1 000. F0 больше ничего не должна F1.'):tr('The smallest bill is $1,000. So $1,000 is hiding in all 30 bills.','Самый маленький счёт: $1 000. Значит, $1 000 прячутся во всех 30 счетах.')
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
  $('explain').innerHTML=done?tr('Every bill became '+cut+' smaller. Nobody won, nobody lost.','Каждый счёт стал меньше на '+cut+'. Никто не выиграл и не потерял.'):tr('The smallest bill is '+cut+'. So '+cut+' is hiding in all three.','Самый маленький счёт: '+cut+'. Значит, '+cut+' прячутся во всех трёх.')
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
    3:tr('30 invented companies, 96 bills, everybody waits for somebody. The program found 42 circles in this tangle. Four transactions on the Stellar test network cancelled those debts.','30 выдуманных компаний, 96 счетов, и каждый кого-то ждёт. Программа нашла в клубке 42 круга. Четыре операции в тестовой сети Stellar убрали эти долги.'),
    2:tr('Each company owes the next one, and the last owes the first. One transaction cancels the debts of the whole circle.','Каждая компания должна следующей, а последняя первой. Одна операция убирает долги по всему кругу.'),
    1:tr('Ten circles of three companies, like Anna, Jessica and John. One transaction cancels the debts in all ten.','Десять кругов по три компании, как Анна, Джессика и Джон. Одна операция убирает долги во всех десяти.')
  }[choice]
  $('ceiling').hidden=choice!==3
  if(choice===3)$('upper').textContent=money(model.upper)
  graph()
  showSource()
  // The big number is the debt itself, so that pressing the button visibly shrinks it.
  $('actionTitle').textContent=done?tr('Debt now','Долг теперь'):tr('All the debt together','Весь долг вместе')
  $('amount').textContent=money(done?model.left:model.total)
  const ratio=Number((model.netted*10000n+model.total/2n)/model.total)/100
  $('ratio').textContent=money(model.netted)+' ('+ratio.toLocaleString(ru?'ru-RU':'en-US')+'%)'
  $('qualifier').textContent=done?tr('is gone. What is left each company pays from its own money.','исчезло. Остаток каждая компания платит из своих денег.'):tr('of it can just go','из него можно просто убрать')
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
  tr('<strong>1. Follow the arrows.</strong> Each one goes from a company that owes to a company that waits.','<strong>1. Идите по стрелкам.</strong> Каждая ведёт от того, кто должен, к тому, кто ждёт.'),
  tr('<strong>2. Find a circle.</strong> When the arrows come back to the start, everybody in the circle is waiting for their own payment.','<strong>2. Найдите круг.</strong> Если стрелки вернулись к началу, каждый в круге ждёт своих же денег.'),
  tr('<strong>3. Make every debt in the circle smaller by the smallest one.</strong> Everybody gets less and pays less by the same amount. What is left still has to be paid.','<strong>3. Уменьшите каждый долг в круге на сумму самого маленького из них.</strong> Каждый получит меньше и заплатит меньше на одну и ту же сумму. Остаток всё ещё нужно заплатить.'),
  tr('<strong>What you see here</strong> is a recording. The debts were cancelled on the Stellar test network, the links lead to those transactions. The page finds the same circles again and checks that its numbers are equal.','<strong>Здесь показана запись.</strong> Долги убрали в тестовой сети Stellar, ссылки ведут на эти операции. Страница заново находит те же круги и проверяет, что её цифры совпали.')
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
