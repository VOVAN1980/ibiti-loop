// The front page: Anna's story, live on Stellar Testnet. The network code is in
// live.js and is loaded only when the button is pressed.
const $=id=>document.getElementById(id)
// #ru or #en in the address decides, otherwise the language of the browser.
let ru=location.hash?location.hash==='#ru':/^ru/i.test(navigator.language)
const tr=(a,b)=>ru?b:a
const money=n=>'$'+Number(n).toLocaleString(ru?'ru-RU':'en-US')
const text={
code:['Code','Код'],
title:['Everyone owes someone. Nobody can pay first.','Все друг другу должны. Первым заплатить не может никто.'],
intro:['Anna owes Jessica. Jessica owes John. John owes Anna. <strong>Anna has only $30, the others have nothing.</strong> <strong>IBITI Loop</strong> takes the same $970 off all three bills at once. <strong>$2,910 of debt is gone, and no money had to move.</strong>','Анна должна Джессике. Джессика должна Джону. Джон должен Анне. <strong>У Анны есть только $30, у остальных ничего.</strong> <strong>IBITI Loop</strong> снимает одни и те же $970 со всех трёх счетов сразу. <strong>$2 910 долга исчезло, и ни один доллар не пришлось двигать.</strong>'],
film:['Watch the story, 3 minutes','Посмотреть историю, 3 минуты'],
howTitle:['How can a debt just disappear?','Как долг может просто исчезнуть?'],
how1:['The same $970 is hiding in every bill. Each of the three waits for it, and each of the three owes it.','В каждом счёте прячутся одни и те же $970. Каждый из троих их ждёт, и каждый из троих их должен.'],
how2:['So we take it off all three bills. Everybody gets $970 less and pays $970 less. <strong>Nobody wins, nobody loses, and only $30 and $10 are left to pay.</strong><br><br>Anna’s $30 are enough for both. She gives them to Jessica. Jessica takes $10 out of them for John and keeps $20.','Поэтому мы снимаем их со всех трёх счетов. Каждый получит на $970 меньше и заплатит на $970 меньше. <strong>Никто не выиграл и не потерял, а заплатить осталось только $30 и $10.</strong><br><br>На всё хватает тех $30, что есть у Анны. Она отдаёт их Джессике. Джессика берёт из них $10 для Джона, а $20 оставляет себе.'],
whoTitle:['Who needs this, and what do they get?','Кому это нужно и что они получат?'],
fact:['<strong>The idea works in real life.</strong> In Slovenia a state office clears such circles every month. In 2025 about 1,000 firms a month sent in their bills, and about €58 million of debt was cleared (<a href="https://www.ajpes.si/Doc/Bonitete/Pobot/Pobot-obvezni-Porocila_2025.pdf">official reports</a>). We bring it to groups that have no such office.<br>And it is not only Anna: in 2025, 52% of companies in the EU had problems because of late payments (<a href="https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf">EU Payment Observatory</a>).','<strong>В жизни эта идея уже работает.</strong> В Словении такие круги каждый месяц гасит государственная служба. В 2025 году около 1 000 фирм в месяц подавали свои счета, и погашено около 58 млн евро долга (<a href="https://www.ajpes.si/Doc/Bonitete/Pobot/Pobot-obvezni-Porocila_2025.pdf">официальные отчёты</a>). Мы даём это группам, у которых такой службы нет.<br>И Анна не одна: в 2025 году у 52% компаний ЕС были проблемы из-за поздних платежей (<a href="https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf">EU Payment Observatory</a>).'],
whyTitle:['Why Stellar?','Зачем здесь Stellar?'],
why:['Three friends can sort this out on a napkin. Thirty strangers can’t. They need one shared notebook that nobody can change in secret. That is Stellar.','Три друга разберутся на салфетке. Тридцать незнакомцев нет. Им нужна одна общая тетрадь, в которой никто ничего не изменит тайком. Это и есть Stellar.'],
thirty:['<strong>We tried it with 30 invented companies and 96 bills.</strong> They owed $139,528. After 4 transactions on the test network they owed $64,691. More than half was gone, and no money moved. Real life is less tidy: in a <a href="https://www.mdpi.com/1911-8074/13/12/295">study with real bills from Sardinia</a> the same idea cut the net debt between firms by about 25%.','<strong>Мы проверили это на 30 выдуманных компаниях и 96 счетах.</strong> Они были должны $139 528. После 4 операций в тестовой сети осталось $64 691. Больше половины исчезло, и деньги не двигались. В жизни скромнее: в <a href="https://www.mdpi.com/1911-8074/13/12/295">исследовании на настоящих счетах с Сардинии</a> та же идея уменьшила чистый долг между фирмами примерно на 25%.'],
cheatTitle:['We tried to cheat. Stellar has the receipts.','Мы пробовали обмануть. Вот чеки в Stellar.'],
honestTitle:['What it is not, yet','Чего здесь пока нет'],
foot:['IBITI Labs · Built for Stellar Hacks: Full Orbit','IBITI Labs · Сделано для Stellar Hacks: Full Orbit']
}
const people=[
{key:'anna',name:['Anna','Анна'],job:['café','кафе'],x:320,y:72,cash:30},
{key:'jessica',name:['Jessica','Джессика'],job:['print shop','типография'],x:535,y:292,cash:0},
{key:'john',name:['John','Джон'],job:['courier','курьер'],x:105,y:292,cash:0}
]
const billAt=[[506,126],[320,330],[134,126]]
// Amounts on the three bills, and money in the three pockets, after each step.
const names=['accounts','opened','netted','paid','even','refused']
const start={open:[1000,980,970],cash:[30,0,0]}
const after={
accounts:start,opened:start,
netted:{open:[30,10,0],cash:[30,0,0]},
paid:{open:[0,10,0],cash:[0,30,0]},
even:{open:[0,0,0],cash:[0,20,10]},
refused:{open:[0,0,0],cash:[0,20,10]}
}
const stepText={
accounts:[['Anna, Jessica and John get accounts','Анна, Джессика и Джон получают счета в сети'],['Brand new, only for you. Free test money.','Совсем новые, только для вас. Бесплатные тестовые деньги.']],
opened:[['They put in their bills. Each signs once','Они вносят свои счета. Каждый подписывает один раз'],['$1,000, $980 and $970.','$1 000, $980 и $970.']],
netted:[['$970 comes off every bill, all at once','$970 снимаются со всех счетов сразу'],['Nobody had to pay first. No money moved.','Никому не пришлось платить первым. Деньги не двигались.']],
paid:[['Anna pays Jessica $30','Анна платит Джессике $30'],['It is all she has, and now it is enough.','Это всё, что у неё есть, и теперь этого хватает.']],
even:[['Jessica pays John $10','Джессика платит Джону $10'],['She takes them out of Anna’s $30. Everybody is even.','Она берёт их из тех $30, что дала Анна. Все в расчёте.']],
refused:[['A cheat sends the same bills again','Обманщик отправляет те же счета ещё раз'],['Refused! These bills are already closed.','Отказано! Эти счета уже закрыты.']]
}
const captions={
idle:['Anna has only $30. She can’t pay Jessica until John pays her. John waits for Jessica. And Jessica waits for Anna.','У Анны только $30. Она не может заплатить Джессике, пока ей не заплатит Джон. Джон ждёт Джессику. А Джессика ждёт Анну.'],
accounts:['Three new accounts are ready on the Stellar test network.','Три новых счёта готовы в тестовой сети Stellar.'],
opened:['All three bills are confirmed by both sides. Now look at the numbers…','Все три счёта подтвердили обе стороны. Теперь следите за цифрами…'],
netted:['Gone! Anna owed $1,000. Now she owes $30, and she has $30.','Исчезло! Анна была должна $1 000. Теперь она должна $30, и $30 у неё есть.'],
paid:['Anna paid. Now Jessica can pay John.','Анна заплатила. Теперь Джессика может заплатить Джону.'],
even:['Everybody is even. $2,950 of debt was closed with only $30 of cash.','Все в расчёте. $2 950 долга закрыли, имея всего $30 наличными.'],
refused:['Everybody is even, and the cheat got nothing.','Все в расчёте, а обманщик не получил ничего.']
}
const who=[
['anna-happy',['Anna, who owes','Анна, которая должна'],['Her debt shrinks from $1,000 to $30, without a loan.','Её долг уменьшился с $1 000 до $30, без кредита.']],
['john-happy',['John, who waits','Джон, который ждёт'],['He stops waiting for somebody else to pay first.','Он больше не ждёт, пока кто-то заплатит первым.']],
['group',['Who presses the button?','Кто нажимает кнопку?'],['The organiser of a cooperative or a supplier network, once a month. The organiser cannot change a single number.','Организатор кооператива или сети поставщиков, раз в месяц. Изменить хотя бы одну цифру он не может.']],
['stellar',['Stellar','Сеть Stellar'],['Everyday firms whose bills and payments happen on its network.','Обычные фирмы, чьи счета и платежи проходят в её сети.']]
]
const why=[
[['One yes is enough','Одного «да» хватает'],['Each firm allows clearing once and picks an end date. New bills are covered too, as soon as both sides confirm them. So nobody holds up the others.','Фирма один раз разрешает погашать круги и выбирает дату окончания. Новые счета тоже подходят, как только их подтвердят обе стороны. Поэтому никто не задерживает остальных.']],
[['No boss','Нет хозяина'],['The rules are a program on Stellar that nobody owns and nobody can change. It never holds anyone’s money.','Правила записаны в программе внутри Stellar. У неё нет владельца, изменить её нельзя, и чужих денег она не держит.']],
[['Almost free','Почти бесплатно'],['Clearing Anna’s circle cost 0.0014 XLM. Writing down the three bills cost about 0.76 XLM.','Погасить круг Анны стоило 0,0014 XLM. Записать три счёта стоило около 0,76 XLM.']]
]
const honest=[
['It runs on the test network with test money. There is no security audit and there are no real customers yet.','Работает в тестовой сети с тестовыми деньгами. Аудита безопасности и настоящих клиентов пока нет.'],
['The story and the companies are invented. The transactions are real.','История и компании выдуманы. Операции настоящие.'],
['Amounts and accounts are public on Stellar. The contract knows that both sides confirmed a bill, not that the goods arrived.','Суммы и счета в Stellar видны всем. Контракт знает, что счёт подтвердили обе стороны, но не знает, пришёл ли товар.']
]
const glyph={
group:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect width="56" height="56" rx="28" fill="#d9f7ec"/><g fill="#159574"><circle cx="28" cy="19" r="7"/><circle cx="16" cy="25" r="5.5"/><circle cx="40" cy="25" r="5.5"/><path d="M16 43c0-9 5-14 12-14s12 5 12 14zM7 40c0-7 3-9.500 8-9.500-1.500 3-2 6-2 9.500zM49 40c0-7-3-9.500-8-9.500 1.500 3 2 6 2 9.500z"/></g></svg>',
stellar:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect width="56" height="56" rx="28" fill="#e2e9ff"/><g fill="none" stroke="#2659ee" stroke-width="3.400" stroke-linecap="round"><path d="M17 15h19l5 5v23H17z"/><path d="M23 24h12M23 31h12M23 38h7"/></g></svg>'
}
const run={state:'idle',mode:'live',steps:{},seconds:0}
let timer=0
const last=()=>names.filter(n=>run.steps[n]).at(-1)
function receipt(url,label){
  if(!/^https:\/\/stellar\.expert\/explorer\/testnet\/(tx\/[a-f0-9]{64}|account\/G[A-Z2-7]{55})$/.test(url))throw Error('Unexpected explorer URL')
  return '<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>'
}
function drawScene(){
  const step=last(),{open,cash}=after[step]??start,happy=names.indexOf(step)>=2,even=names.indexOf(step)>=4
  $('people').innerHTML=people.map((p,i)=>'<g transform="translate('+p.x+' '+p.y+')"><circle r="62" fill="'+(happy?'#159574':'#f0a020')+'"/><image href="'+faces[p.key+(happy?'-happy':'-worry')]+'" x="-58" y="-58" width="116" height="116" clip-path="url(#round)"/><text y="88" class="name">'+tr(...p.name)+'</text><text y="111" class="purse">'+tr(...p.job)+' · '+tr('has ','есть ')+money(cash[i])+'</text></g>').join('')
  $('bills').innerHTML=open.map((sum,i)=>{
    const done=!sum
    $('way'+i).setAttribute('class','way'+(done?' done':happy?' less':''))
    return '<g transform="translate('+billAt[i]+')" class="'+(done?'done':happy?'less':'')+'"><rect x="-56" y="-23" width="112" height="46" rx="14"/><text y="9">'+(done?'✓ ':'')+money(sum)+'</text></g>'
  }).join('')
  $('big').textContent=even?'$0':happy?'$2,910'.replace(',',ru?' ':','):money(2950)
  $('small').textContent=even?tr('left to pay','осталось заплатить'):happy?tr('of debt gone','долга исчезло'):tr('of debt, all stuck','долга, и всё стоит')
  $('big').setAttribute('class',happy?'good':'')
  $('caption').textContent=tr(...captions[step??'idle'])
  $('picture').textContent=people.map((p,i)=>tr(...p.name)+' → '+tr(...people[(i+1)%3].name)+' '+money(open[i])).join(', ')
}
function drawSteps(){
  const busy=run.state==='running',ended=run.state==='done',next=names.find(n=>!run.steps[n])
  $('playTitle').textContent=ended?tr('Everybody is even!','Все в расчёте!'):busy?(run.mode==='live'?tr('Happening right now','Происходит прямо сейчас'):tr('Our recorded run','Наш записанный запуск')):tr('Help Anna. Press the button.','Помогите Анне. Нажмите кнопку.')
  $('live').disabled=busy
  $('live').textContent=busy?(run.mode==='live'?tr('Running on Stellar…','Идёт в сети Stellar…'):tr('Playing…','Показываем…')):run.steps.netted&&run.mode==='live'?tr('Run it again','Запустить ещё раз'):tr('Run it live on Stellar','Запустить вживую в Stellar')
  $('note').innerHTML=ended?(run.mode==='live'?tr('Done in '+run.seconds+' seconds. ','Готово за '+run.seconds+' с. '):tr('This was a recording. ','Это была запись. '))+tr('Open any receipt: Stellar shows <b>Successful</b>. The last one says <b>Failed</b>, because the cheat was refused. Stellar writes money with seven extra zeros: 9700000000 is $970.','Откройте любой чек: Stellar пишет <b>Successful</b> (успешно). На последнем <b>Failed</b> (отклонено), потому что обман не прошёл. Суммы там с семью лишними нулями: 9700000000 это $970.'):tr('Free. No wallet. About 30 seconds. Test money, real transactions.','Бесплатно. Без кошелька. Около 30 секунд. Деньги тестовые, операции настоящие.')
  $('steps').innerHTML=names.map((name,i)=>{
    const data=run.steps[name],[title,detail]=stepText[name]
    return '<li class="'+(data?'ready':busy&&name===next?'busy':'')+(name==='refused'?' cheat':'')+'"><b aria-hidden="true">'+(data?(name==='refused'?'✕':'✓'):i+1)+'</b><div><strong>'+tr(...title)+'</strong><p>'+tr(...detail)+(data?.tx?' '+receipt(data.tx,tr('Receipt','Чек')):data?.account?' '+receipt(data.account,tr('Anna’s account','Счёт Анны')):'')+'</p></div></li>'
  }).join('')
  $('problem').hidden=run.state!=='failed'
  $('problem').textContent=tr('The test network did not answer. Please press again, or watch our recorded run below: its receipts are real too. ','Тестовая сеть не ответила. Нажмите ещё раз или посмотрите нашу запись ниже: её чеки тоже настоящие. ')+(run.error??'')
  $('recorded').hidden=busy
  $('recorded').textContent=tr('No time? Watch our recorded run','Нет времени? Посмотрите нашу запись')
}
const card=(head,body,extra='')=>'<article>'+extra+'<h3>'+head+'</h3><p>'+body+'</p></article>'
function render(){
  document.documentElement.lang=ru?'ru':'en'
  document.querySelectorAll('[data-t]').forEach(n=>n.innerHTML=tr(...text[n.dataset.t]))
  $('locale').textContent=ru?'English':'Русский'
  $('bars').innerHTML=[1000,980,970].map((sum,i)=>'<div class="bar3"><span>'+tr(people[i].name[0]+' owes '+people[(i+1)%3].name[0],['Анна должна Джессике','Джессика должна Джону','Джон должен Анне'][i])+' <b>'+money(sum)+'</b></span><div><i>$970</i>'+(sum>970?'<em>'+money(sum-970)+'</em>':'')+'</div></div>').join('')
  $('who').innerHTML=who.map(([pic,head,body])=>card(tr(...head),tr(...body),faces[pic]?'<img src="'+faces[pic]+'" alt="" width="56" height="56">':glyph[pic])).join('')
  $('why').innerHTML=why.map(([head,body])=>card(tr(...head),tr(...body))).join('')
  $('thirtyLink').textContent=tr('See the 30 companies','Посмотреть 30 компаний')
  $('thirtyLink').href='network.html'+(ru?'#ru':'#en')
  $('cheats').innerHTML=[
    [['The same bills twice','Те же счета дважды'],['A closed bill cannot be cleared again.','Закрытый счёт нельзя погасить ещё раз.'],proof.repeat],
    [['$1,100 instead of $1,000','$1 100 вместо $1 000'],['Both sides must confirm exactly the same amount.','Обе стороны должны подтвердить одну и ту же сумму.'],proof.altered],
    [['My money today for a debt in half a year','Мои деньги сегодня за долг через полгода'],['Our own rule: each firm decides how much time it is ready to give away. Without its yes, the answer is no.','Наше собственное правило: фирма сама решает, сколько времени готова уступить. Без её «да» ответ «нет».'],proof.early]
  ].map(([head,body,url])=>card(tr(...head),tr(...body)+' '+receipt(url,tr('See the refusal','Посмотреть отказ')),'<span class="stamp">'+tr('REFUSED','ОТКАЗАНО')+'</span>')).join('')
  $('honest').innerHTML=honest.map(line=>'<li>'+tr(...line)+'</li>').join('')
  $('links').innerHTML='<a href="https://github.com/VOVAN1980/ibiti-loop">'+tr('Code and tests','Код и тесты')+'</a> · <a href="https://stellar.expert/explorer/testnet/contract/'+proof.contract+'">'+tr('Contract on Stellar','Контракт в Stellar')+'</a>'
  drawScene();drawSteps()
}
function loadLive(){
  if(window.IBITILive)return Promise.resolve()
  return new Promise((ready,fail)=>{
    const script=document.createElement('script')
    script.src='live.js?'+liveVersion // a new version is never taken from the browser's cache
    script.onload=ready
    script.onerror=()=>{script.remove();fail(Error('live.js'))}
    document.head.append(script)
  })
}
/** Never shows a number that the ledger did not confirm. */
function arrive(name,data){
  if(data.open&&data.open.join()!==after[name].open.join())throw Error('Unexpected balances '+data.open)
  if(name==='refused'&&data.code!==5)throw Error('Unexpected rejection code '+data.code)
  run.steps[name]=data
  run.seconds=Math.round(data.seconds??0)
  drawScene();drawSteps()
}
function begin(mode){
  clearTimeout(timer)
  Object.assign(run,{state:'running',mode,steps:{},error:''})
  drawScene();drawSteps()
  if(innerWidth<900)document.querySelector('.scene').scrollIntoView({block:'start',behavior:'smooth'})
}
function end(state,error=''){
  Object.assign(run,{state,error})
  drawScene();drawSteps()
}
$('live').onclick=async()=>{
  begin('live')
  try{
    await loadLive()
    await IBITILive.run(arrive)
    end('done')
  }catch(e){end('failed',String(e?.message??e).slice(0,160))}
}
$('recorded').onclick=()=>{
  begin('recorded')
  const show=i=>{
    if(i===names.length)return end('done')
    arrive(names[i],recorded[names[i]])
    timer=setTimeout(()=>show(i+1),2600)
  }
  timer=setTimeout(()=>show(0),900)
}
$('locale').onclick=()=>{ru=!ru;history.replaceState(null,'',ru?'#ru':'#en');render()}
render()
