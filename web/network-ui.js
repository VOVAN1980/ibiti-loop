function drawNetwork(m,rows){
 const pts=Array.from({length:30},(_,i)=>[52+(i%6)*104+(Math.floor(i/6)%2?16:0),35+Math.floor(i/6)*68])
 const marks=new Set(m.before.map(e=>e.id))
 const nodes=new Set(m.before.map(e=>e.debtor))
 const num=id=>Number(id.slice(1))
 const paths=[...model.before].sort((a,b)=>Number(marks.has(a.id))-Number(marks.has(b.id))).map(e=>{
   const [x,y]=pts[num(e.debtor)],[X,Y]=pts[num(e.creditor)]
   const len=Math.hypot(X-x,Y-y),dx=(X-x)/len,dy=(Y-y)/len
   const hot=marks.has(e.id)
   const start=(x+dx*21)+' '+(y+dy*21),end=(X-dx*25)+' '+(Y-dy*25)
   const curve=' Q '+((X+x)/2-dy*18)+' '+((Y+y)/2+dx*18)+' '
   return '<path d="M'+start+curve+end+'" fill="none" '+(hot?'stroke="'+(done?'#159574':'#3560e5')+'" stroke-width="3" marker-end="url(#'+(done?'ok':'arrow')+')"':'stroke="#b5c5df" stroke-width="1.3" opacity=".58"')+'/>'
 }).join('')
 $('fullRing').innerHTML=paths+pts.map(([x,y],i)=>{
    const hot=nodes.has('F'+i)
    const color=done?'#08785f':'#224dcf'
    return '<g transform="translate('+x+' '+y+')"><circle r="21" fill="'+(hot?color:'white')+'" stroke="'+(hot?color:'#bbcbe0')+'" stroke-width="1.6"/><text y="6" style="fill:'+(hot?'white':'#455572')+'">F'+i+'</text></g>'
 }).join('')
 const route=rows.map(e=>e.debtor).concat(rows[0].debtor).join(' → ')
 $('desc').textContent=route
 $('explain').textContent=route+' · '+tr('Cut per invoice ','Зачёт по счёту ')+money(m.least)
}
function computeDemo(){
 if(choice!==3){
   const r=simulate(examples[choice],examples[choice].before)
   const receipt=activeProof()
   if(receipt&&receipt.after.join()!==r.after.map(e=>e.remaining).join())throw Error('Testnet balance mismatch')
   if(receipt)r.after=r.after.map((e,i)=>({...e,remaining:receipt.after[i]}))
   return r
 }
 const r=solveNetwork(networkData.before)
 const evidence=native.network30
 if(activeProof()?.after.join()!==r.after.map(e=>e.remaining).join())throw Error('Network Testnet balance mismatch')
 if(r.cuts.join()!==evidence.cuts.join()||r.before.map(e=>e.remaining).join()!==evidence.before.join()||
   r.after.map(e=>e.remaining).join()!==evidence.after.join())throw Error('Network result differs from local Soroban replay')
 return r
}
function activeProof(){
 return ledger.runs[['cafe','batch30','ring30','network30'][choice]]
}
function showSource(){
 const run=activeProof()
 const proof=$('proof')
 proof.hidden=!run
 if(run){
   const i=run.batches?.findIndex(b=>part<b.end)
   proof.href=run.batches?run.batches[i].tx:run.tx
   proof.textContent=run.batches?tr('Testnet transaction ','Операция Testnet ')+(i+1)+' / '+run.batches.length+' ↗':tr('View Testnet transaction ↗','Транзакция Testnet ↗')
 }
 $('dataLabel').textContent=choice===3?
   tr('Synthetic network · 96 invoices · 42 loops on Stellar Testnet','Синтетическая сеть · 96 счетов · 42 круга в Stellar Testnet'):
   (choice?tr('Synthetic example · ','Синтетический пример · '):'')+
   (run?tr('Testnet replay · snapshot immediately after netting','Повтор расчёта Testnet · данные сразу после зачёта'):tr('Local calculation','Локальный расчёт'))
 $('localLabel').textContent=run?tr('Testnet replay','Повтор Testnet'):tr('Local demo','Локальное демо')
 if(run)$('dataLabel').textContent+=' · '+tr('Fee ','Комиссия ')+run.feeXlm+' XLM'
 if(run?.batches){
   const links=run.batches.map((b,i)=>txAnchor(b.tx,tr('Loops ','Круги ')+(b.end-b.loops+1)+'–'+b.end))
   $('dataLabel').insertAdjacentHTML('beforeend','<br>'+links.join(' · '))
 }
 if(!choice&&run?.payments?.length===2){
   const links=run.payments.map((url,i)=>txAnchor(url,i?'$10':'$30'))
   $('dataLabel').insertAdjacentHTML('beforeend','<br>'+tr('Later payments, separate from netting','Отдельные платежи после зачёта')+' · '+links.join(' + '))
 }
 $('footText').textContent=run?tr('Recorded Testnet result. Network fees excluded. No new transaction is sent.','Записанный результат Testnet без учёта сетевых комиссий. Новая транзакция не отправляется.'):t('foot')
}
function txAnchor(url,caption){
 if(!/^https:\/\/stellar\.expert\/explorer\/testnet\/tx\/[a-f0-9]{64}$/.test(url))throw Error('Unexpected explorer URL')
 return '<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+caption+' ↗</a>'
}
function showFailures(){
 const run=ledger.runs.cafe
 if(!run?.altered||!run?.repeat)return refusalDemo()
 dialog(tr('Two failed Testnet transactions','Две отклонённые транзакции Testnet'),[
   '<strong>'+tr('1. Altered amount','1. Подмена суммы')+'</strong><br>'+tr('The café tried to accept $1,100 for a $1,000 invoice.','Кафе попыталось подтвердить $1 100 вместо $1 000.')+'<br>'+txAnchor(run.altered,'accept · TermsMismatch #4'),
   '<strong>'+tr('2. Duplicate netting','2. Повторный зачёт')+'</strong><br>'+tr('The courier’s invoice was already closed. The same loop could not be settled twice.','Счёт доставки уже закрыт. Повторный зачёт того же круга отклонён.')+'<br>'+txAnchor(run.repeat,'settle · WrongStatus #5'),
   tr('These are the café example’s failed transactions. Error codes come from the corresponding simulations.','Ссылки ведут на отклонённые транзакции примера с кафе. Коды ошибок взяты из соответствующих симуляций.'),
   '<button class="linklike" id="unconfirmed">'+tr('Unconfirmed invoice · local Soroban test →','Неподтверждённый счёт · локальный тест →')+'</button>'
 ])
 $('unconfirmed').onclick=()=>{$('modal').close();refusalDemo()}
}
async function refusalDemo(){
 const live=document.body.dataset.native==='live'
 const button=$('alter')
 button.disabled=true
 try{
  let r=native.refusal
  if(live){
    const res=await fetch('/refusal',{cache:'no-store'})
    if(!res.ok)throw Error('runtime')
    r=await res.json()
  }
  if(r.code!==5||r.error!=='WrongStatus'||r.thirdStatus!=='Proposed'||r.before.join()!=='1000,980,970'||r.before.join()!==r.after.join())throw Error('response')
  const rows=[
    tr('The café and print shop confirmed their debts. The courier has not accepted the $970 invoice.','Кафе и типография подтвердили свои долги. Служба доставки не подтвердила счёт на $970.'),
    '<strong>settle → '+r.error+' #'+r.code+'</strong><br>'+tr('Before and after','До и после')+' · '+r.after.map(money).join(' / '),
    live?tr('Executed now in a local Soroban host.','Выполнено сейчас в локальной среде Soroban.'):tr('Recorded local Soroban run. The third invoice stayed Proposed.','Запись локального запуска Soroban. У третьего счёта остался статус Proposed.'),
    '<button id="nativeFile" class="linklike">'+tr('Download execution record','Скачать результат проверки')+'</button>'
  ]
  dialog(tr('Unconfirmed invoice rejected','Неподтверждённый счёт отклонён'),rows)
  $('nativeFile').onclick=()=>saveFile(live?r:{refusal:r,wasmHash:native.wasmHash,hashes:native.hashes},'ibiti-refusal.json')
 }catch{
  dialog(tr('Result unavailable','Результат недоступен'),[tr('Could not verify the local contract response.','Не удалось подтвердить ответ локального контракта.')])
 }finally{button.disabled=false}
}
