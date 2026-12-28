// A receipt in plain words. The browser asks a public server of the Stellar
// test network for one transaction or account and shows its answer. Nothing
// about the transaction is taken from our own files, with one exception that is marked:
// Stellar forgets the reason of a refusal after a week, then our saved copy of its
// answer is shown. Address: #en/<id>.
const $=id=>document.getElementById(id)
let [lang,id]=location.hash.slice(1).split('/')
if(!id)[id,lang]=[lang,'']
let ru=lang?lang==='ru':/^ru/i.test(navigator.languages.find(l=>/^(ru|en)/i.test(l))??'en')
const tr=(a,b)=>ru?b:a
const horizon='https://horizon-testnet.stellar.org/'
const kind=/^[a-f0-9]{64}$/.test(id)?'tx':/^G[A-Z2-7]{55}$/.test(id)?'account':''
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const link=(url,label)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>'
const small=address=>address.slice(0,4)+'…'+address.slice(-4)
// What each function of our contracts does: when it went through, and when it was refused.
const words={
open:[['Invoices registered. Both parties confirmed each invoice.','Счета зарегистрированы. Каждый счёт подтвердили обе стороны.']],
settle:[['Obligations on each invoice were reduced by the same amount in one transaction.','Обязательства по каждому счёту уменьшены на одинаковую сумму в одной транзакции.'],['Netting request rejected by the contract.','Запрос взаимозачёта отклонён контрактом.']],
settle_batch:[['Batch netting completed.','Выполнен пакетный взаимозачёт.'],['Netting request rejected by the contract.','Запрос взаимозачёта отклонён контрактом.']],
finish:[['Netting and payment of remaining balances completed in one transaction.','Взаимозачёт и оплата остатков выполнены одной транзакцией.'],['Settlement request rejected by the contract.','Запрос расчёта отклонён контрактом.']],
pay:[['Invoice payment completed.','Оплата по счёту выполнена.'],['Payment request rejected by the contract.','Запрос оплаты отклонён контрактом.']],
collect:[['Remaining balances were paid from the debtors’ wallets under prior authorisation.','Остатки оплачены из кошельков должников по предварительным разрешениям.'],['Automatic payment request rejected by the contract.','Запрос автоматической оплаты отклонён контрактом.']],
approve:[['The business authorised payments from its wallet up to a limit.','Предприятие разрешило оплату из своего кошелька в пределах лимита.']],
revoke:[['The business revoked its authorisation.','Предприятие отозвало разрешение.']],
allow:[['The business authorised netting.','Предприятие разрешило взаимозачёт.']],
write_off:[['The creditor authorised a reduction of the balance with no transfer in this operation.','Кредитор подтвердил уменьшение остатка без перевода средств в этой операции.'],['Request to reduce a balance rejected by the contract.','Запрос на уменьшение остатка отклонён контрактом.']],
accept:[['The debtor confirmed the invoice.','Должник подтвердил счёт.'],['Invoice confirmation rejected by the contract.','Подтверждение счёта отклонено контрактом.']]
}
/** The address of a contract inside a call, compared with ours. */
function contractOf(parameter){
  const bytes=Uint8Array.from(atob(parameter?.value??''),c=>c.charCodeAt(0)).slice(8)
  const same=address=>{
    let bits='';for(const c of address)bits+='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5,'0')
    return bytes.length===32&&bytes.every((b,i)=>b===parseInt(bits.slice(8+8*i,16+8*i),2))
  }
  return Object.entries(contracts).find(([,address])=>same(address))
}
// Why a transaction was refused, by the contract's own error number.
const why={
1:['Invoice not found in the register.','Счёт в реестре не найден.'],
4:['The amount or due date does not match the invoice.','Сумма или срок оплаты не совпадает со счётом.'],
5:['One of the invoices is not open: it is settled, disputed or not confirmed.','Один из счетов не открыт: он погашен, оспорен или не подтверждён.'],
13:['A participant has no valid authorisation.','Отсутствует действующее разрешение участника.'],
14:['Netting violates the agreed restrictions on payment dates.','Взаимозачёт нарушает согласованные ограничения на сроки оплаты.'],
18:['It was not the agreed clearing day. Payment with funds is possible on any day.','На этот день взаимозачёт не был согласован. Оплата средствами доступна в любой день.'],
20:['The payment day for remaining balances has not come yet.','День оплаты остатка ещё не наступил.'],
funds:['The debtor’s wallet does not have enough funds. The debt remains, the debtor can pay it on any day.','В кошельке должника недостаточно средств. Долг остаётся, должник может оплатить его в любой день.'],
limit:['The debtor has not authorised an automatic payment of this size. The debt remains, the debtor can pay it on any day.','Должник не разрешал автоматически списывать такую сумму. Долг остаётся, должник может оплатить его сам в любой день.'],
plan:['An invoice changed after the settlement was calculated.','Счёт изменился после выполнения расчёта.'],
signature:['Required participant authorisation is missing.','Отсутствует необходимая авторизация участника.']
}
async function askWhy(){
  try{
    const reply=await fetch(rpc,{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),body:JSON.stringify({jsonrpc:'2.0',id:1,method:'getTransaction',params:{hash:id,xdrFormat:'json'}})})
    const said=answerOf((await reply.json()).result,{contract:contracts['IBITI Loop'],finish:contracts['IBITI Finish']})
    if(said)return said
  }catch{}
  return saved[id]?{...saved[id],copy:true}:null
}
let answer
async function ask(path){
  // A transaction of a second ago may not have reached this server yet.
  for(let i=0;;i++){
    const reply=await fetch(horizon+path,{cache:'no-store'})
    if(reply.ok)return reply.json()
    if(i===5||reply.status!==404&&reply.status<429)throw Object.assign(Error(),{status:reply.status})
    await new Promise(r=>setTimeout(r,1500))
  }
}
async function load(){
  answer={state:'wait'};draw()
  try{
    if(!kind)throw Object.assign(Error(),{status:404})
    if(kind==='account')answer={state:'ok',account:await ask('accounts/'+id)}
    else{
      const [tx,operations,detail]=await Promise.all([ask('transactions/'+id),ask('transactions/'+id+'/operations?limit=100'),askWhy()])
      answer={state:'ok',tx,operations:operations._embedded.records,detail}
    }
  }catch(e){answer={state:e.status===404?'none':'busy'}}
  draw()
}
const number=n=>Number(n).toLocaleString(ru?'ru-RU':'en-US',{maximumFractionDigits:7})
const amount=(sum,code)=>code==='DEMOUSD'?'$'+number(sum)+tr(' of test money',' тестовых денег'):number(sum)+' '+esc(code??'XLM')
const row=(head,body)=>'<div><dt>'+head+'</dt><dd>'+body+'</dd></div>'
function elsewhere(){
  const lab='https://lab.stellar.org/transaction/dashboard?$=network$id=testnet&label=Testnet&horizonUrl=https:////horizon-testnet.stellar.org&rpcUrl=https:////soroban-testnet.stellar.org&passphrase=Test%20SDF%20Network%20/;%20September%202015;&txDashboard$transactionHash='+id+';;'
  const list=kind==='tx'?[link(lab,'Stellar Lab')]:[]
  list.push(link('https://testnet.steexp.com/'+kind+'/'+id,'Stellar Explorer'),link('https://stellar.expert/explorer/testnet/'+kind+'/'+id,'StellarExpert'),link(horizon+(kind==='tx'?'transactions/':'accounts/')+id,tr('Stellar API data','Данные Stellar API')))
  return '<p class="else">'+tr('Your browser has just asked Stellar’s own server. You can also check on other sites: ','Ваш браузер только что спросил сервер самой сети Stellar. Можно проверить и на других сайтах: ')+list.join(' · ')+'</p><p class="else">'+tr('StellarExpert says “not found” when it is too busy. Then use another link.','StellarExpert пишет «not found», когда перегружен. Тогда откройте другую ссылку.')+'</p>'
}
function draw(){
  document.documentElement.lang=ru?'ru':'en'
  document.title='IBITI Loop · '+tr('Receipt','Чек')
  $('locale').textContent=ru?'English':'Русский'
  $('home').href='./'+(ru?'#ru':'#en')
  const {state,tx,account,operations,detail}=answer
  if(state==='wait')$('slip').innerHTML='<p class="stampBig wait">'+tr('Asking Stellar…','Спрашиваем Stellar…')+'</p>'
  else if(state==='none')$('slip').innerHTML='<h1>'+tr('Stellar does not know this number.','В сети Stellar нет такого номера.')+'</h1><p>'+tr('Please open the receipt from our page again.','Откройте чек с нашей страницы ещё раз.')+'</p>'
  else if(state==='busy')$('slip').innerHTML='<h1>'+tr('Stellar did not answer.','Stellar не ответил.')+'</h1><button class="primary" id="again">'+tr('Ask again','Спросить ещё раз')+'</button>'+(kind?elsewhere():'')
  else if(account)$('slip').innerHTML='<p class="stampBig yes">✓ '+tr('REAL','НАСТОЯЩИЙ')+'</p><h1>'+tr('This address exists on the Stellar test network.','Этот адрес есть в тестовой сети Stellar.')+'</h1><dl>'+
    row(tr('Address','Адрес'),'<code>'+esc(account.account_id)+'</code>')+row(tr('Balance','Баланс'),account.balances.map(b=>amount(b.balance,b.asset_code)).join('<br>'))+'</dl>'+elsewhere()
  else{
    const call=operations.find(o=>o.type==='invoke_host_function'),name=call?.parameters?.[1]?.type==='Sym'?atob(call.parameters[1].value).slice(8).replace(/\0/g,''):''
    const ours=contractOf(call?.parameters?.[0]),moved=tx.successful?operations.flatMap(o=>o.asset_balance_changes??[]).filter(c=>c.type==='transfer'):[]
    // The program of the clearing day uses the same function as a group, but without payments.
    const said=ours&&words[name==='finish'&&!moved.length?'settle':name]?.[tx.successful?0:1]
    const reason=!tx.successful&&detail?.refused&&call&&ours?why[detail.refused]:null,off=tx.successful?detail?.off??[]:[]
    const copy=detail?.copy?' <small>'+tr('(from our saved copy of Stellar’s answer; the network itself keeps it for a week)','(наша сохранённая копия ответа Stellar: сама сеть хранит его неделю)')+'</small>':''
    $('slip').innerHTML='<p class="stampBig '+(tx.successful?'yes':'no')+'">'+(tx.successful?'✓ '+tr('SUCCESSFUL','УСПЕШНО'):'✕ '+tr('REFUSED','ОТКАЗАНО'))+'</p><h1>'+(said?tr(...said):tx.successful?tr('Transaction completed.','Транзакция выполнена.'):tr('Transaction rejected.','Транзакция отклонена.'))+'</h1><dl>'+
      (reason?row(tr('Why','Почему'),tr(...reason)+(typeof detail.refused==='number'?' <small>'+tr('refusal code ','код отказа ')+detail.refused+'</small>':'')+copy):'')+
      (off.length?row(tr('Cleared through netting','Погашено взаимозачётом'),off.map(o=>'$'+number(o.amount)+' × '+o.bills+tr(' invoices = ',/(^|[^1])[2-4]$/.test(o.bills)?' счета = ':' счетов = ')+'<b>$'+number(o.amount*o.bills)+'</b>').join('<br>')+copy):'')+
      row(tr('Transfers between participants','Переводы между участниками'),moved.length?moved.map(c=>amount(c.amount,c.asset_code)+' <small>'+small(esc(c.from))+' → '+small(esc(c.to))+'</small>').join('<br>'):'<b>$0</b>'+(tx.successful?'':' '+tr('No invoice was changed.','Ни один счёт не изменился.')))+
      row(tr('When','Когда'),new Date(tx.created_at).toLocaleString(ru?'ru-RU':'en-GB',{dateStyle:'long',timeStyle:'medium'}))+
      row(tr('Network fee, paid separately','Сетевая комиссия, отдельно'),number(tx.fee_charged/1e7)+' XLM')+
      (call?row(tr('Smart contract','Смарт-контракт'),(ours?esc(ours[0])+' <small>'+link('https://stellar.expert/explorer/testnet/contract/'+ours[1],small(ours[1]))+'</small>':tr('other contract','другой контракт'))+(name?' · <code>'+esc(name)+'</code>':'')):'')+
      row(tr('Transaction hash (identifier)','Хеш транзакции (идентификатор)'),'<code>'+id+'</code>')+'</dl>'+elsewhere()
  }
  if($('again'))$('again').onclick=load
}
$('locale').onclick=()=>{ru=!ru;history.replaceState(null,'','#'+(ru?'ru':'en')+'/'+id);draw()}
addEventListener('hashchange',()=>location.reload())
load()
