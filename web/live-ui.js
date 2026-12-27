// "Run it live": the visitor's own round on Stellar Testnet. The network code
// is in live.js and is loaded only when the button is pressed.
const liveSteps=['accounts','opened','netted','refused']
const live={state:'idle',steps:{},error:''}
const liveText={
 accounts:()=>[tr('Create four throwaway accounts','Создаём 4 одноразовых аккаунта'),tr('Free test coins. No wallet, nothing to install.','Бесплатные тестовые монеты. Без кошелька и установки.')],
 opened:()=>[tr('Three firms sign once each','Каждая из трёх фирм подписывает один раз'),tr('Invoices of $1,000, $980 and $970 are confirmed by both sides.','Счета на $1 000, $980 и $970 подтверждены обеими сторонами.')],
 netted:()=>[tr('A stranger closes the loop','Круг закрывает посторонний'),live.steps.netted?tr('The ledger now shows ','В блокчейне теперь ')+live.steps.netted.open.map(money).join(' / ')+tr('. No money moved, and no firm had to sign again.','. Деньги не двигались, и ни одна фирма не подписывала снова.'):tr('The firms gave permission once. Nobody has to sign again.','Фирмы разрешили зачёт один раз. Подписывать снова не нужно.')],
 refused:()=>[tr('Send the same loop again','Отправляем тот же круг ещё раз'),live.steps.refused?tr('Refused by the contract, error ','Контракт отказал, ошибка ')+live.steps.refused.code+tr('. Nothing can be netted twice.','. Дважды зачесть нельзя.'):tr('The contract has to refuse it.','Контракт обязан отказать.')]
}
function renderLive(){
 const shown=choice===0
 document.body.classList.toggle('running',shown&&live.state==='running')
 $('run').disabled=shown&&live.state==='running'
 for(const k of ['big','small'])$(k).disabled=live.state==='running'
 if(shown&&live.state==='running'){
   $('localLabel').textContent=tr('Live on Testnet','Вживую в Testnet')
   $('proof').hidden=!live.steps.netted
   $('dataLabel').textContent=tr('Waiting for Stellar Testnet','Ожидаем ответ Stellar Testnet')
   $('footText').textContent=tr('A new round uses disposable Testnet accounts.','Для этого запуска используются одноразовые аккаунты Testnet.')
 }
 $('live').hidden=!shown
 $('run').className=shown?'ghost':'primary'
 $('live').disabled=live.state==='running'
 $('live').innerHTML=icon('run')+(live.state==='running'?tr('Running on Stellar…','Идёт в сети Stellar…'):live.state==='idle'?tr('Run it live on Stellar','Провести вживую в Stellar'):tr('Run a new live round','Провести ещё раз'))
 $('livePanel').hidden=!shown||live.state==='idle'
 if($('livePanel').hidden)return
 const waiting=liveSteps.find(s=>!live.steps[s])
 $('liveTitle').textContent=tr('Your own round on Stellar Testnet','Ваш собственный зачёт в Stellar Testnet')
 $('liveTime').textContent=live.state==='done'?live.steps.refused.seconds.toFixed(0)+tr(' seconds',' с'):live.state==='running'?tr('about 20 seconds','около 20 секунд'):''
 $('liveSteps').innerHTML=liveSteps.map(s=>{
  const data=live.steps[s],[title,detail]=liveText[s]()
  const state=data?'ready':s===waiting&&live.state==='running'?'busy':'wait'
  return '<li class="'+state+'"><b aria-hidden="true">'+(data?'✓':'')+'</b><div><strong>'+title+'</strong><p>'+detail+'</p></div>'+(data?.tx?txAnchor(data.tx,tr('Transaction','Операция')):'<span></span>')+'</li>'
 }).join('')
 $('liveError').hidden=live.state!=='failed'
 $('liveError').textContent=tr('The live round did not finish. Try again, or open the recorded transactions: they are real as well. ','Живой зачёт не завершился. Попробуйте ещё раз или откройте записанные операции: они тоже настоящие. ')+live.error
 if(done&&live.steps.netted){
  $('proof').href=live.steps.netted.tx
  $('proof').textContent=tr('View your transaction ↗','Ваша операция ↗')
  $('localLabel').textContent=tr('Live on Testnet','Вживую в Testnet')
  $('dataLabel').textContent=tr('Your live round · balances read from the ledger after netting','Ваш живой зачёт · остатки прочитаны из блокчейна после зачёта')
  $('footText').textContent=tr('Demo dollars on Stellar Testnet. Network fees were paid by a throwaway account.','Учебные доллары в Stellar Testnet. Комиссии оплатил одноразовый аккаунт.')
 }
}
function loadLive(){
 if(window.IBITILive)return Promise.resolve()
 return new Promise((ready,fail)=>{
  const script=document.createElement('script')
  script.src='live.js'
  script.onload=ready
  script.onerror=()=>{script.remove();fail(Error('live.js'))}
  document.head.append(script)
 })
}
$('live').onclick=async()=>{
 if(live.state==='running')return
 Object.assign(live,{state:'running',steps:{},error:''})
 choose(0)
 $('livePanel').scrollIntoView({block:'nearest',behavior:'smooth'})
 try{
  await loadLive()
  await IBITILive.run((name,data)=>{
   if(name==='refused'&&data.code!==5)throw Error('Unexpected rejection code')
   live.steps[name]=data
   if(name==='netted'&&choice===0){
    if(data.open.join()!==model.after.map(r=>r.remaining).join())throw Error('Unexpected balances '+data.open)
    done=true
   }
   render()
   if(name==='netted')animateCut()
  })
  live.state='done'
 }catch(e){
  live.state='failed'
  live.error=String(e?.message??e).slice(0,160)
 }
 render()
}
// ui.js has drawn the page once before this file ran.
window.liveReady=true
renderLive()
