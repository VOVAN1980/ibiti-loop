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
open:[['The bills were written down. Both sides of every bill signed.','Счета записаны. Каждый счёт подписали обе стороны.']],
settle:[['The same amount came off every bill of the circle, all at once.','Со всех счетов круга сразу сняли одну и ту же сумму.'],['Somebody tried to make these debts disappear in a circle, without paying, and was refused.','Кто-то пробовал убрать эти долги по кругу, не платя, но ему отказали.']],
settle_batch:[['The debts in several circles were cancelled, all at once.','Долги сразу по нескольким кругам убраны.']],
finish:[['The debts in the circles were cancelled and the rest was paid, all at once.','Долги по кругу убраны, и остаток заплачен, всё сразу.']],
pay:[['A bill was paid.','Счёт оплачен.']],
collect:[['The rest was paid from the debtor’s own wallet, as allowed beforehand. Nobody had to press anything.','Остаток заплачен из кошелька того, кто должен, с его заранее данного разрешения. Нажимать ничего не пришлось.'],['Somebody tried to collect a debt too early or without permission, and was refused.','Кто-то пробовал списать долг раньше времени или без разрешения, но ему отказали.']],
approve:[['A firm allowed its debts to be paid from its wallet, up to a limit.','Фирма разрешила платить её долги из её кошелька, но не больше предела.']],
revoke:[['A firm took its permission back.','Фирма забрала своё разрешение.']],
allow:[['A firm gave its permission.','Фирма дала своё согласие.']],
write_off:[['A debt was forgiven by the one who waited for the money.','Долг простил тот, кому были должны.'],['Somebody tried to wipe out their own debt, and was refused.','Кто-то хотел стереть свой собственный долг, но ему отказали.']],
accept:[['A bill was confirmed by the one who owes.','Тот, кто должен, подтвердил счёт.'],['Somebody tried to confirm a bill with another amount, and was refused.','Кто-то пробовал подтвердить счёт с другой суммой, но ему отказали.']]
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
1:['There is no such bill.','Такого счёта нет.'],
4:['The amount or the date is not the one on the bill.','Сумма или дата не та, что в счёте.'],
5:['A bill in it is not open: it is already closed, disputed or not confirmed.','Один из счетов не открыт: он уже закрыт, оспорен или не подтверждён.'],
13:['A firm gave no permission, or took it back.','Одна из фирм не дала разрешения или забрала его.'],
14:['Money that is due earlier must not be swapped for a debt that is due later.','Деньги, которые нужно отдать раньше, нельзя обменять на долг, который отдают позже.'],
18:['It was not the day the firms had agreed on for this. Paying a bill with money is possible on any day.','Для этого фирмы договорились о другом дне. А заплатить по счёту деньгами можно в любой день.'],
20:['The day for paying the rest had not come.','День для оплаты остатка ещё не настал.'],
plan:['A bill had changed after the plan was made.','Счёт изменился уже после того, как был готов расчёт.'],
signature:['The signature of the one who waits for the money is missing.','Нет подписи того, кому должны.']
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
  list.push(link('https://testnet.steexp.com/'+kind+'/'+id,'Stellar Explorer'),link('https://stellar.expert/explorer/testnet/'+kind+'/'+id,'StellarExpert'),link(horizon+(kind==='tx'?'transactions/':'accounts/')+id,tr('raw data','сырые данные')))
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
    row(tr('Address','Адрес'),'<code>'+esc(account.account_id)+'</code>')+row(tr('Money on it','Деньги на нём'),account.balances.map(b=>amount(b.balance,b.asset_code)).join('<br>'))+'</dl>'+elsewhere()
  else{
    const call=operations.find(o=>o.type==='invoke_host_function'),name=call?.parameters?.[1]?.type==='Sym'?atob(call.parameters[1].value).slice(8).replace(/\0/g,''):''
    const ours=contractOf(call?.parameters?.[0]),moved=tx.successful?operations.flatMap(o=>o.asset_balance_changes??[]).filter(c=>c.type==='transfer'):[]
    // The program of the clearing day uses the same function as a group, but without payments.
    const said=ours&&words[name==='finish'&&!moved.length?'settle':name]?.[tx.successful?0:1]
    const reason=!tx.successful&&detail?.refused&&call&&ours?why[detail.refused]:null,off=tx.successful?detail?.off??[]:[]
    const copy=detail?.copy?' <small>'+tr('(from our saved copy of Stellar’s answer; the network itself keeps it for a week)','(наша сохранённая копия ответа Stellar: сама сеть хранит его неделю)')+'</small>':''
    $('slip').innerHTML='<p class="stampBig '+(tx.successful?'yes':'no')+'">'+(tx.successful?'✓ '+tr('SUCCESSFUL','УСПЕШНО'):'✕ '+tr('REFUSED','ОТКАЗАНО'))+'</p><h1>'+(said?tr(...said):tx.successful?tr('This transaction went through.','Эта операция прошла.'):tr('This transaction was refused.','В этой операции отказано.'))+'</h1><dl>'+
      (reason?row(tr('Why','Почему'),tr(...reason)+(typeof detail.refused==='number'?' <small>'+tr('reason no. ','причина № ')+detail.refused+'</small>':'')+copy):'')+
      (off.length?row(tr('Debt cancelled','Убрано долга'),off.map(o=>'<b>$'+number(o.amount)+'</b> '+tr('off each of '+o.bills+' bills','с каждого из '+o.bills+' счетов')).join('<br>')+copy):'')+
      row(tr('Money moved','Переведено денег'),moved.length?moved.map(c=>amount(c.amount,c.asset_code)+' <small>'+small(esc(c.from))+' → '+small(esc(c.to))+'</small>').join('<br>'):'<b>$0</b>'+(tx.successful?'':' '+tr('Nothing changed on any bill.','Ни один счёт не изменился.')))+
      row(tr('When','Когда'),new Date(tx.created_at).toLocaleString(ru?'ru-RU':'en-GB',{dateStyle:'long',timeStyle:'medium'}))+
      row(tr('Network fee','Плата сети'),number(tx.fee_charged/1e7)+' XLM')+
      (call?row(tr('Program','Программа'),(ours?esc(ours[0])+' <small>'+small(ours[1])+'</small>':tr('not ours','не наш'))+(name?' · <code>'+esc(name)+'</code>':'')):'')+
      row(tr('Number of the transaction','Номер операции'),'<code>'+id+'</code>')+'</dl>'+elsewhere()
  }
  if($('again'))$('again').onclick=load
}
$('locale').onclick=()=>{ru=!ru;history.replaceState(null,'','#'+(ru?'ru':'en')+'/'+id);draw()}
addEventListener('hashchange',()=>location.reload())
load()
