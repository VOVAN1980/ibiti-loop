// The front page: Anna's story, live on Stellar Testnet. The network code is in
// live.js and is loaded only when the button is pressed.
const $=id=>document.getElementById(id)
// #ru or #en in the address decides, otherwise what the browser's list names first.
// A block may follow: #ru/month.
let ru=location.hash?/^#ru\b/.test(location.hash):/^ru/i.test(navigator.languages.find(l=>/^(ru|en)/i.test(l))??'en')
const tr=(a,b)=>ru?b:a
const money=n=>'$'+Number(n).toLocaleString(ru?'ru-RU':'en-US',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2})
const text={
code:['Code','Код'],
kicker:['Automated settlement between businesses on Stellar','Автоматизированные взаиморасчёты между предприятиями на Stellar'],
compareTitle:['The same three invoices, without and with netting','Те же три счёта: без взаимозачёта и с ним'],
compareNote:['* Without netting the invoices are paid one after another, each in full, with no part payments and no loans. Whoever receives money pays their own invoice with it. Of the six possible orders we show the best one: it needs $1,000 (<a href="https://github.com/VOVAN1980/ibiti-loop/blob/main/web/cash.mjs">the calculation</a>). Part payments would change this figure. Network fees are separate. This is the example of Anna, Jessica and John, not a promise for every group.','* Без взаимозачёта счета оплачивают по очереди, каждый целиком, без дробления и кредитов. Кто получил деньги, платит ими по своему счёту. Из шести возможных порядков показан самый выгодный: для него нужна $1 000 (<a href="https://github.com/VOVAN1980/ibiti-loop/blob/main/web/cash.mjs">расчёт</a>). Оплата частями изменила бы эту цифру. Сетевые комиссии отдельно. Это пример Анны, Джессики и Джона, а не обещание для любой группы.'],
checkTitle:['Check it in five minutes','Проверить за 5 минут'],
checkMore:['For developers: <code>npm --prefix scripts ci</code>, then <code>node scripts/testnet.mjs ledger</code> reads our recorded runs back from Stellar in 10 seconds. The scheduler as a separate process, 104 firms and all tests: <a href="https://github.com/VOVAN1980/ibiti-loop#check-it-in-five-minutes">README</a>, <a href="https://github.com/VOVAN1980/ibiti-loop/actions/workflows/ci.yml">automatic checks on GitHub</a>.','Для разработчиков: <code>npm --prefix scripts ci</code>, затем <code>node scripts/testnet.mjs ledger</code> за 10 секунд читает записанные запуски из сети Stellar. Планировщик отдельным процессом, 104 предприятия и все тесты: <a href="https://github.com/VOVAN1980/ibiti-loop#check-it-in-five-minutes">README</a>, <a href="https://github.com/VOVAN1980/ibiti-loop/actions/workflows/ci.yml">автоматические проверки на GitHub</a>.'],
title:['Everyone owes someone. Nobody can pay first.','Все друг другу должны. Первым заплатить не может никто.'],
intro:['Anna owes Jessica. Jessica owes John. John owes Anna. <strong>Anna has only $30, the others have nothing.</strong> Everybody waits for everybody. Press the button and watch how <strong>IBITI Loop</strong> gets them out.','Анна должна Джессике. Джессика должна Джону. Джон должен Анне. <strong>У Анны есть только $30, у остальных пусто.</strong> Все ждут друг друга. Нажмите кнопку и смотрите, как <strong>IBITI Loop</strong> их выручает.'],
film:['Watch the story, 3 minutes','Посмотреть историю, 3 минуты'],
howTitle:['How does netting work?','Как работает взаимозачёт?'],
how1:['1. Net $970 from each invoice','1. Взаимозачёт по $970 на каждый счёт'],
how2:['2. Pay the remaining balances using Anna’s $30','2. Оплата остатка из $30 Анны'],
how3:['All obligations in this example are settled. Netting preserves each participant’s net position.','Все обязательства в примере погашены. При взаимозачёте чистая позиция каждого участника сохранилась.'],
tryTitle:['Try it yourself: Anna’s test wallet','Попробуйте сами: тестовый кошелёк Анны'],
tryLead:['You are Anna. Press Start, then confirm three steps and watch the picture.','Вы Анна. Нажмите «Начать», подтвердите три шага и смотрите на картинку.'],
tryNote:['Demo wallet interface. Signatures and transactions are executed on Stellar Testnet.','Демонстрационный интерфейс кошелька. Подписи и транзакции выполняются в Stellar Testnet.'],
ownTitle:['Try it with your own invoices','Попробуйте на своих счетах'],
ownLead:['Each line is one invoice: who owes, to whom, how much. Type them in or paste three columns from a spreadsheet. The system calculates netting and the funds each participant needs to pay the remainder.','Каждая строка это один счёт: кто должен, кому и сколько. Введите счета или вставьте три столбца из таблицы. Система рассчитает взаимозачёт и средства, необходимые каждому участнику для оплаты остатка.'],
ownFrom:['Who owes','Кто должен'],
ownTo:['To whom','Кому'],
ownSum:['How much','Сколько'],
datesTitle:['John does not want to pay','Джон не хочет платить'],
datesLead:['Jessica has to pay her rent today. John owes her $500, but he says: “In summer you have to give me $500 too. So let’s say nobody pays anybody!” He would keep his money. And her rent?','Джессике сегодня платить за аренду. Джон должен ей $500, но говорит: «Ты ведь летом тоже обязана отдать мне $500. Давай никто никому не платит!» Деньги останутся у него. А как же аренда?'],
datesRule:['<strong>Soroban rejects netting that violates payment dates and exceeds the creditor’s approved terms.</strong> We read the code of <a href="https://github.com/VOVAN1980/ibiti-loop#what-is-new-here">six similar projects</a> on 27 December 2026 and found no such rule in it.','<strong>Soroban отклоняет взаимозачёт, если он нарушает срок оплаты и выходит за пределы согласия кредитора.</strong> 27 декабря 2026 года мы прочитали код <a href="https://github.com/VOVAN1980/ibiti-loop#what-is-new-here">шести похожих проектов</a> и не нашли в нём такого правила.'],
whatTitle:['What is IBITI Loop?','Что такое IBITI Loop?'],
groupTitle:['How will businesses use the system?','Как предприятия будут пользоваться системой?'],
groupLead:['<strong>IBITI Loop is designed for groups of businesses that trade with each other regularly.</strong> Businesses in a commercial district, for example, could form a settlement group.','<strong>IBITI Loop предназначен для групп предприятий с регулярными взаимными поставками и платежами.</strong> Например, предприятия одного торгового района могут создать расчётную группу.'],
again:['↻ The settlement repeats every month','↻ Расчёт повторяется каждый месяц'],
secretTitle:['How the system protects participants','Как система защищает участников'],
secretLimit:['If authorisation or funds are unavailable, the outstanding amount remains recorded as an obligation. The system does not enforce debt collection.','При отсутствии разрешения или средств непогашенная сумма остаётся обязательством в реестре. Принудительное взыскание система не выполняет.'],
monthTitle:['Automatic settlement on an agreed schedule','Автоматический расчёт по согласованному календарю'],
monthLead:['The scheduler waits until 12 January and executes netting. <strong>After the clearing day ends, it pays remaining balances from participants’ wallets within their previously approved limits.</strong>','Планировщик ожидает 12 января и проводит взаимозачёт. <strong>После завершения дня зачёта он оплачивает остатки из кошельков участников в пределах заранее утверждённых разрешений.</strong>'],
monthProof:['On this page the scheduler runs in your browser. <strong>It also runs independently of the browser.</strong> These receipts are from an earlier, separate run, not from Anna’s story. Three other test firms had invoices of $300, $39 and $50: <span id="proofs"></span>. <a href="https://github.com/VOVAN1980/ibiti-loop#the-clearing-day-without-a-button">All eight cases and how to repeat them</a>','На этой странице планировщик работает в вашем браузере. <strong>Он работает и отдельно, без браузера.</strong> Эти чеки относятся к более раннему, отдельному запуску, а не к истории Анны. У трёх других тестовых предприятий были счета на $300, $39 и $50: <span id="proofs"></span>. <a href="https://github.com/VOVAN1980/ibiti-loop#the-clearing-day-without-a-button">Все восемь случаев и как их повторить</a>'],
pathsLead:['<strong>For groups of businesses that trade with each other regularly.</strong> In 2025, 52% of companies in the EU had problems because of late payments (<a href="https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf">EU Payment Observatory</a>).','<strong>Для групп предприятий с регулярными взаимными расчётами.</strong> В 2025 году у 52% компаний ЕС были проблемы из-за поздних платежей (<a href="https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf">EU Payment Observatory</a>).'],
whoTitle:['Who benefits?','Кому это полезно?'],
fact:['<strong>Multilateral netting is proven in practice.</strong> In Slovenia a state agency runs it every month. Some companies must take part by law, but 30 to 38% of the obligations were reported voluntarily. In 2025 about €58 million was cleared (<a href="https://www.ajpes.si/Doc/Bonitete/Pobot/Pobot-obvezni-Porocila_2025.pdf">official reports</a>). IBITI Loop is for groups that have no such agency.<br>Anna’s situation is common: in 2025, 52% of companies in the EU had problems because of late payments (<a href="https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf">EU Payment Observatory</a>).','<strong>Многосторонний взаимозачёт проверен на практике.</strong> В Словении его ежемесячно проводит государственное агентство. Часть компаний участвует по закону, но 30–38% обязательств заявлены добровольно. В 2025 году погашено около 58 млн евро (<a href="https://www.ajpes.si/Doc/Bonitete/Pobot/Pobot-obvezni-Porocila_2025.pdf">официальные отчёты</a>). IBITI Loop предназначен для групп, у которых такой службы нет.<br>Ситуация Анны типична: в 2025 году у 52% компаний ЕС были проблемы из-за поздних платежей (<a href="https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf">EU Payment Observatory</a>).'],
whyTitle:['What Stellar gives here','Что здесь даёт Stellar'],
why:['Independent businesses need a shared, verifiable record of obligations. On Stellar, the Soroban smart contract checks the conditions of netting. Participants can independently verify confirmed transactions and their outcomes.','Независимым предприятиям нужен общий, проверяемый реестр обязательств. В Stellar условия взаимозачёта проверяет смарт-контракт Soroban. Участники могут независимо проверить подтверждённые операции и их результаты.'],
thirty:['<strong>A simulated network of 30 businesses and 96 invoices.</strong> Netting cleared $74,837 of $139,528, confirmed by four Stellar Testnet transactions. The remaining balance is $64,691. In a <a href="https://www.mdpi.com/1911-8074/13/12/295">study with real invoices from Sardinia</a> netting reduced net internal debt by about 25%.','<strong>Модельная сеть из 30 предприятий и 96 счетов.</strong> Взаимозачёт погасил $74 837 из $139 528, это подтверждено четырьмя транзакциями Stellar Testnet. Остаток к оплате: $64 691. В <a href="https://www.mdpi.com/1911-8074/13/12/295">исследовании на реальных счетах с Сардинии</a> взаимозачёт сократил чистый внутренний долг примерно на 25%.'],
cheatTitle:['Requests the contract rejected','Какие запросы контракт отклонил'],
honestTitle:['Prototype limitations','Границы прототипа'],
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
accounts:[['Anna, Jessica and John join Stellar','Анна, Джессика и Джон входят в сеть Stellar'],['New accounts, created only for you. Test funds.','Новые счета в сети, созданы только для вас. Средства тестовые.']],
opened:[['Invoices confirmed by both parties','Счета подтверждены обеими сторонами'],['Anna owes Jessica $1,000, Jessica owes John $980, and John owes Anna $970.','Анна должна Джессике $1 000, Джессика Джону $980, Джон Анне $970.']],
netted:[['Netting: each invoice reduced by $970','Взаимозачёт: каждый счёт уменьшен на $970'],['No funds were transferred between participants. Network fees are separate.','Между участниками средства не переводились. Сетевая комиссия учитывается отдельно.']],
paid:[['Anna pays Jessica $30','Анна платит Джессике $30'],['It is all she has, and now it is enough.','Это всё, что у неё есть, и теперь этого хватает.']],
even:[['Jessica pays John $10','Джессика платит Джону $10'],['The $10 come out of Anna’s $30. All obligations are settled.','Из тех $30, что получила от Анны. Все обязательства погашены.']],
refused:[['Repeated netting request for closed invoices','Повторный запрос на взаимозачёт закрытых счетов'],['Contract rejected the request: the invoices are already settled.','Контракт отклонил запрос: счета уже погашены.'],['Will the contract let it through?','Пропустит ли его контракт?']]
}
const captions={
idle:['Anna has only $30. She can’t pay Jessica until John pays her. John waits for Jessica. And Jessica waits for Anna.','У Анны только $30. Она не может заплатить Джессике, пока ей не заплатит Джон. Джон ждёт Джессику. А Джессика ждёт Анну.'],
accounts:['All three are here.','Все трое на месте.'],
opened:['The invoices are confirmed. Now watch the numbers…','Счета подтверждены. Теперь следите за цифрами…'],
netted:['After netting, Anna owes Jessica $30 instead of $1,000. Anna has the $30 needed.','После взаимозачёта Анна должна Джессике $30 вместо $1 000. У Анны есть эти $30.'],
paid:['Anna paid. Now Jessica can pay John.','Анна заплатила. Теперь Джессика может заплатить Джону.'],
even:['All settled: netting cleared $2,910, and Anna’s $30 paid the remaining $40 in two payments.','Всё погашено: взаимозачёт закрыл $2 910, а $30 Анны оплатили оставшиеся $40 двумя платежами.'],
refused:['The repeated request was rejected: these invoices are already settled.','Повторный запрос отклонён: эти счета уже погашены.']
}
const who=[
['anna-happy',['Anna, who has to pay','Анне, которая должна платить'],['Her obligation fell from $1,000 to $30. No loan needed.','Её обязательство уменьшилось с $1 000 до $30. Без кредита.']],
['john-happy',['John, who is waiting to be paid','Джону, который ждёт оплаты'],['He no longer waits for somebody else to pay first.','Он больше не ждёт, пока кто-то заплатит первым.']],
['group',['Businesses that trade with each other','Предприятиям с взаимными расчётами'],['Less cash is needed to settle the same obligations.','Для погашения тех же обязательств нужно меньше оборотных средств.']],
['stellar',['Stellar','Сети Stellar'],['New users: businesses whose invoices and payments are processed on the network.','Новые пользователи: предприятия, чьи счета и платежи проходят в сети.']]
]
// The fees are those of our recorded run, its receipts are linked next to them.
const why=[
[['Authorisation for automatic settlement','Разрешение на автоматический расчёт'],['A business sets the terms and validity period. Individual netting operations within that authorisation do not require new signatures. New invoices require both parties’ approval.','Предприятие задаёт условия и срок действия. В пределах разрешения новые подписи для каждого взаимозачёта не требуются. Новые счета подтверждают обе стороны.']],
[['Independent verification','Независимая проверка'],['Amounts and terms are recorded on-chain. IBITI Loop never holds participants’ funds.','Суммы и условия записаны в блокчейне. IBITI Loop не хранит средства участников.']],
[['Low network fees','Низкие сетевые комиссии'],['Registering three invoices with authorisations: 0.89 XLM. Netting them: 0.0014 XLM.','Регистрация трёх счетов с разрешениями: 0,89 XLM. Их взаимозачёт: 0,0014 XLM.'],true]
]
const honest=[
['Stellar Testnet and test funds only. There are no real customers and no security audit yet.','Только Stellar Testnet и тестовые средства. Реальных клиентов и аудита безопасности пока нет.'],
['The system pays a remaining balance only with the business’s prior authorisation and within its limit. Without it, the business pays by itself.','Система оплачивает остаток только с предварительного разрешения предприятия и в пределах его лимита. Без разрешения предприятие платит само.'],
['The scheduler must be running on the clearing day. If it is not, there is no netting that day. Later the system may take the full invoice amount from the debtor’s wallet instead of a small remainder, but never more than the limit the debtor has set.','В день зачёта планировщик должен быть включён. Если он не работает, взаимозачёта в этот день не будет. Тогда позже система может списать с должника всю сумму счёта, а не небольшой остаток, но не больше лимита, который он сам установил.'],
['The businesses and invoices in the demonstration are simulated. Transactions execute on Stellar Testnet using test funds.','Компании и счета в демонстрации смоделированы. Транзакции выполняются в Stellar Testnet с тестовыми средствами.'],
['Amounts and addresses are visible on-chain. The contract verifies both parties’ approval of the terms. Businesses verify actual delivery outside the system.','Суммы и адреса доступны в блокчейне. Контракт проверяет подтверждение условий обеими сторонами, факт поставки проверяется предприятиями вне системы.']
]
const glyph={
group:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect width="56" height="56" rx="28" fill="#d9f7ec"/><g fill="#159574"><circle cx="28" cy="19" r="7"/><circle cx="16" cy="25" r="5.5"/><circle cx="40" cy="25" r="5.5"/><path d="M16 43c0-9 5-14 12-14s12 5 12 14zM7 40c0-7 3-9.500 8-9.500-1.500 3-2 6-2 9.500zM49 40c0-7-3-9.500-8-9.500 1.500 3 2 6 2 9.500z"/></g></svg>',
stellar:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect width="56" height="56" rx="28" fill="#e2e9ff"/><g fill="none" stroke="#2659ee" stroke-width="3.400" stroke-linecap="round"><path d="M17 15h19l5 5v23H17z"/><path d="M23 24h12M23 31h12M23 38h7"/></g></svg>'
}
const run={state:'idle',mode:'live',steps:{},seconds:0}
let timer=0
const last=(r=run)=>names.filter(n=>r.steps[n]).at(-1)
function receipt(url,label){
  const id=/^https:\/\/stellar\.expert\/explorer\/testnet\/(?:tx\/([a-f0-9]{64})|account\/(G[A-Z2-7]{55}))$/.exec(url)
  if(!id)throw Error('Unexpected explorer URL')
  return '<a href="receipt.html#'+tr('en','ru')+'/'+(id[1]??id[2])+'" target="_blank" rel="noopener">'+label+' ↗</a>'
}
/** What somebody has, under the name. Money in a pocket is a green banknote, so that nobody asks where a sum comes from. */
const pocket=(words,sum,y)=>{
  const w=(words.length+5)*(innerWidth<641?12.5:10.4)+16
  return (sum?'<rect class="pocketNote" x="'+-w/2+'" y="'+(y-19)+'" width="'+w+'" height="26" rx="6"/>':'')+'<text y="'+y+'" class="has'+(sum?' some':'')+'">'+tr('has ','есть ')+words+'</text>'
}
/** The big picture of round `r`. `at` is the start of its element ids. */
function drawScene(r=run,at=''){
  const step=r.shown??last(r),{open,cash}=after[step]??start,happy=names.indexOf(step)>=2,even=names.indexOf(step)>=4
  $(at+'people').innerHTML=people.map((p,i)=>'<g transform="translate('+p.x+' '+p.y+')"><circle r="62" fill="'+(happy?'#159574':'#f0a020')+'"/><image href="'+faces[p.key+(happy?'-happy':'-worry')]+'" x="-58" y="-58" width="116" height="116" clip-path="url(#round)"/><text y="88" class="name">'+tr(...p.name)+(i===0&&r===me?tr(' = you',' = вы'):'')+'</text><text y="110" class="purse">'+tr(...p.job)+'</text>'+pocket(money(cash[i]),cash[i],134)+'</g>').join('')
  $(at+'bills').innerHTML=open.map((sum,i)=>{
    const done=!sum
    $(at+'way'+i).setAttribute('class','way'+(done?' done':happy?' less':''))
    return '<g transform="translate('+billAt[i]+')" class="'+(done?'done':happy?'less':'')+'"><rect x="-56" y="-23" width="112" height="46" rx="14"/><text y="9">'+(done?'✓ ':'')+money(sum)+'</text></g>'
  }).join('')
  $(at+'big').textContent=even?'$0':happy?'$2,910'.replace(',',ru?' ':','):money(2950)
  $(at+'small').textContent=even?tr('left to pay','осталось заплатить'):happy?tr('cleared through netting','погашено взаимозачётом'):tr('of debt, all stuck','долга, и все ждут')
  $(at+'big').setAttribute('class','big'+(happy?' good':''))
  $(at+'caption').textContent=tr(...(r===me&&herself[step]||captions[step??'idle']))
  $(at+'picture').textContent=people.map((p,i)=>tr(...p.name)+' → '+tr(...people[(i+1)%3].name)+' '+money(open[i])).join(', ')
}
/** The list of steps, each with its receipt once Stellar has confirmed it. */
function stepList(names,texts,run){
  const next=names.find(n=>!run.steps[n])
  return names.map((name,i)=>{
    const data=run.steps[name],[title,detail,pending]=texts[name],no=name==='refused'||name==='unpaid'
    return '<li class="'+(data?'ready':run.state==='running'&&name===next?'busy':'')+(no?' cheat':'')+'"><b aria-hidden="true">'+(data?(no?'✕':'✓'):i+1)+'</b><div><strong>'+tr(...title)+'</strong><p>'+tr(...(data||!pending?detail:pending))+(data?.tx?' '+receipt(data.tx,tr('Receipt','Чек')):data?.account?' '+receipt(data.account,tr('The address','Адрес в сети')):'')+'</p></div></li>'
  }).join('')
}
const silent=['The test network did not answer. Please press again. ','Тестовая сеть не ответила. Нажмите ещё раз. ']
function drawSteps(){
  const busy=run.state==='running',ended=run.state==='done'
  $('playTitle').textContent=ended?tr('All obligations settled','Все обязательства погашены'):busy?(run.mode==='live'?tr('Happening right now','Происходит прямо сейчас'):tr('Our recorded run','Наш записанный запуск')):tr('Help Anna. Press the button.','Помогите Анне. Нажмите кнопку.')
  $('live').disabled=busy
  $('live').textContent=busy?(run.mode==='live'?tr('Running on Stellar…','Идёт в сети Stellar…'):tr('Playing…','Показываем…')):run.steps.netted&&run.mode==='live'?tr('Run it again','Запустить ещё раз'):tr('Run it live on Stellar','Запустить вживую в Stellar')
  $('note').innerHTML=ended?(run.mode==='live'?tr('Done in '+run.seconds+' seconds. ','Готово за '+run.seconds+' с. '):tr('This was a recording. ','Это была запись. '))+tr('Open any receipt: it asks Stellar itself. The last one says <b>Refused</b> and gives the reason.','Откройте любой чек: он спрашивает саму сеть Stellar. На последнем написано <b>Отказано</b> и указана причина.'):busy&&run.mode==='recorded'?tr('A recording, about 15 seconds. Its receipts are real.','Это запись, около 15 секунд. Чеки в ней настоящие.'):tr('Free. No wallet. About 30 seconds. Test money, real transactions.','Бесплатно. Без кошелька. Около 30 секунд. Деньги тестовые, операции настоящие.')
  $('steps').innerHTML=stepList(names,stepText,run)
  $('problem').hidden=run.state!=='failed'
  $('problem').textContent=tr('The test network did not answer. Please press again, or watch our recorded run below: its receipts are real too. ','Тестовая сеть не ответила. Нажмите ещё раз или посмотрите нашу запись ниже: её чеки тоже настоящие. ')+(run.error??'')
  $('recorded').hidden=busy
  $('toOwn').hidden=!ended
  $('toOwn').textContent=tr('Try your own invoices ↓','Попробуйте свои счета ↓')
  $('recorded').textContent=tr('No time? Watch our recorded run','Нет времени? Посмотрите нашу запись')
}
const note=(sum,attributes='')=>{
  const w=Math.max(82,money(sum).length*13+22)
  return '<g '+attributes+'><rect x="'+-w/2+'" y="-23" width="'+w+'" height="46" rx="8" fill="#2fae74" stroke="#fff" stroke-width="3"/><rect x="'+(7-w/2)+'" y="-16" width="'+(w-14)+'" height="32" rx="5" fill="none" stroke="#ffffff99" stroke-width="1.500"/><text y="8" class="noteSum">'+money(sum)+'</text></g>'
}
/** Where the last $30 go: Anna gives 30, Jessica keeps 20, John gets 10. True without the motion too. */
function drawChain(){
  const places=[[84,0,tr('gives $30','отдаёт $30')],[320,1,tr('keeps $20','оставляет $20')],[556,2,tr('gets $10','получает $10')]]
  $('chain').innerHTML='<title id="chainText">'+tr('Anna gives her $30 to Jessica. Jessica keeps $20 and gives $10 to John.','Анна отдаёт свои $30 Джессике. Джессика оставляет $20 и отдаёт $10 Джону.')+'</title>'+
    '<path class="way less" d="M156 88H238"/><path class="way less" d="M392 88H474"/>'+
    places.map(([x,i,does])=>'<g transform="translate('+x+' 88)"><circle r="60" fill="#159574"/><image href="'+faces[people[i].key+'-happy']+'" x="-56" y="-56" width="112" height="112" clip-path="url(#round)"/><text y="90" class="name">'+tr(...people[i].name)+'</text><g class="does does'+i+'"><rect x="-86" y="106" width="172" height="44" rx="14"/><text y="136">'+does+'</text></g></g>').join('')+
    '<g transform="translate(197 52)">'+note(30,'class="go30"')+'</g><g transform="translate(320 88)">'+note(20,'class="go20"')+'</g><g transform="translate(433 52)">'+note(10,'class="go10"')+'</g>'
}
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
/** A banknote travels along `path` inside `box`. */
function travel(box,path,sum,ms){
  box.innerHTML=note(sum)
  const motion=document.createElementNS('http://www.w3.org/2000/svg','animateMotion')
  for(const [k,v] of Object.entries({dur:ms+'ms',path,begin:'indefinite',fill:'freeze',calcMode:'spline',keyTimes:'0;1',keySplines:'.4 0 .3 1',keyPoints:'0;1'}))motion.setAttribute(k,v)
  box.firstChild.append(motion)
  motion.beginElement()
}
/** The same along an arrow of the big picture. */
function fly(sum,way,at=''){
  if(still())return
  const box=$(at+'flying')
  travel(box,$(at+'way'+way).getAttribute('d'),sum,1800)
  clearTimeout(box.timer)
  box.timer=setTimeout(()=>{box.innerHTML=''},2100)
}
/** $970 leaves each of the three bills. */
function cut(at=''){
  if(still())return
  const box=$(at+'flying')
  box.innerHTML=billAt.map(([x,y],i)=>'<g transform="translate('+x+' '+(i===1?y+96:y)+')"><text class="minus">−$970</text></g>').join('')
  clearTimeout(box.timer)
  box.timer=setTimeout(()=>{box.innerHTML=''},2100)
}
/** The visitor's choice between a few values, as a row of buttons. */
const choice=(label,key,options,value,off)=>'<div role="group" aria-label="'+label+'"><span>'+label+'</span>'+options.map(([v,words])=>'<button type="button" data-key="'+key+'" data-value="'+v+'" aria-pressed="'+(v===value)+'"'+(off?' disabled':'')+'>'+words+'</button>').join('')+'</div>'
const card=(head,body,extra='')=>'<article>'+extra+'<h3>'+head+'</h3><p>'+body+'</p></article>'
function render(){
  document.documentElement.lang=ru?'ru':'en'
  document.title='IBITI Loop · '+tr(...text.title)
  document.querySelectorAll('[data-t]').forEach(n=>n.innerHTML=tr(...text[n.dataset.t]))
  $('locale').textContent=ru?'English':'Русский'
  $('bars').innerHTML=[1000,980,970].map((sum,i)=>'<div class="bar3"><span>'+[tr('Anna owes Jessica','Анна должна Джессике'),tr('Jessica owes John','Джессика должна Джону'),tr('John owes Anna','Джон должен Анне')][i]+' <b>'+money(sum)+'</b></span><div><i><s>$970</s></i><em'+(sum>970?'':' class="zero"')+'>'+(sum>970?money(sum-970):'✓ $0')+'</em></div></div>').join('')
  drawChain()
  $('who').innerHTML=who.map(([pic,head,body])=>card(tr(...head),tr(...body),faces[pic]?'<img src="'+faces[pic]+'" alt="" width="56" height="56">':glyph[pic])).join('')
  $('why').innerHTML=why.map(([head,body,fees])=>card(tr(...head),tr(...body)+(fees?' '+receipt(recorded.opened.tx,tr('Registration','Регистрация'))+' '+receipt(recorded.netted.tx,tr('Netting','Взаимозачёт')):''))).join('')
  $('thirtyLink').textContent=tr('View the network of 30','Открыть сеть из 30 предприятий')
  $('thirtyLink').href='network.html'+(ru?'#ru':'#en')
  $('cheats').innerHTML=[
    [['John does not want to pay today','Джон не хочет платить сегодня'],['He asked to net today’s debt against Jessica’s summer debt. That violates the payment dates: the debt is still due today.','Он хотел зачесть сегодняшний долг против летнего долга Джессики. Это нарушает сроки оплаты: долг остаётся на сегодня.'],proof.early],
    [['Jessica wants to wipe out her debt for summer','Джессика хочет стереть свой летний долг'],['Only the creditor, John, can authorise that. The debt stays.','Это может разрешить только кредитор, Джон. Долг остаётся.'],proof.forgive],
    [['The same invoices twice','Те же счета дважды'],['The invoices are already settled. Repeated netting is rejected.','Счета уже погашены. Повторный взаимозачёт отклонён.'],proof.repeat],
    [['Anna’s invoice: $1,100 instead of $1,000','Счёт Анны: $1 100 вместо $1 000'],['Both parties must confirm the same amount. The amounts did not match.','Обе стороны подтверждают одну и ту же сумму. Суммы не совпали.'],proof.altered]
  ].map(([head,body,url])=>card(tr(...head),tr(...body)+' '+receipt(url,tr('See the refusal','Посмотреть отказ')),'<span class="stamp">'+tr('REFUSED','ОТКАЗАНО')+'</span>')).join('')
  $('honest').innerHTML=honest.map(line=>'<li>'+tr(...line)+'</li>').join('')
  $('links').innerHTML='<a href="https://github.com/VOVAN1980/ibiti-loop">'+tr('Code and tests','Код и тесты')+'</a> · <a href="https://testnet.steexp.com/contract/'+proof.contract+'">'+tr('Contract on Stellar','Контракт в Stellar')+'</a>'
  $('sum3').innerHTML=[['$2,950',tr('obligations','обязательств')],['$2,910',tr('cleared through netting','погашено взаимозачётом')],['$30',tr('of Anna’s funds cover the remaining $40: Jessica passes $10 of it on','Анны хватает на оставшиеся $40: $10 из них Джессика отдаёт Джону')]].map(([sum,words])=>'<li><b>'+(ru?sum.replace(',','\u00a0'):sum)+'</b> '+words+'</li>').join('')
  $('compareHead').innerHTML='<tr><th></th><th scope="col">'+tr('Paid in full, one by one*','Полная оплата по очереди*')+'</th><th scope="col">IBITI Loop</th></tr>'
  $('compareBody').innerHTML=[
    [tr('Obligations','Обязательства'),money(2950),money(2950)],
    [tr('Starting funds needed','Нужно исходных средств'),money(1000)+' <small>'+tr('nobody has that much','столько нет ни у кого')+'</small>','<b>$30</b> <small>'+tr('Anna has it','они есть у Анны')+'</small>'],
    [tr('Cleared through netting','Погашено взаимозачётом'),'$0','<b>'+money(2910)+'</b>'],
    [tr('Transfers between participants','Переводы между участниками'),money(2950),'<b>$40</b> <small>'+tr('Anna pays Jessica $30, Jessica pays John $10 of it','Анна платит Джессике $30, Джессика из них $10 Джону')+'</small>'],
    [tr('Left to pay','Остаток к оплате'),'$0','$0']
  ].map(([head,...cells])=>'<tr><th scope="row">'+head+'</th>'+cells.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')
  $('checks').innerHTML=[
    [tr('30 seconds','30 секунд'),tr('Anna’s story, live','История Анны вживую'),tr('Netting, two payments, a repeated request refused. A receipt for every step.','Взаимозачёт, два платежа, отказ на повторный запрос. У каждого шага чек.'),'<button id="toLive">'+tr('Open','Открыть')+'</button>'],
    [tr('1 minute','1 минута'),tr('Calendar on your terms','Календарь на ваших условиях'),tr('Choose how much Anna has and how much may be paid automatically. Before the agreed day the contract refuses netting, on that day it runs by itself. If Anna has $0, you see that her debt remains.','Выберите, сколько денег у Анны и сколько можно списать автоматически. До согласованного дня контракт отклоняет взаимозачёт, а в этот день он проходит сам. Если у Анны $0, вы увидите, что долг остался.'),'<button id="toMonth">'+tr('Open','Открыть')+'</button>'],
    [tr('25 seconds','25 секунд'),tr('What is new: due dates are protected','Что нового: защита сроков'),tr('John wants to net today’s debt against one due in summer. The contract refuses. If Jessica herself agrees, it accepts the same request.','Джон хочет зачесть сегодняшний долг летним. Контракт отказывает. Если Джессика сама согласна, он примет такой же запрос.'),'<button id="toDates">'+tr('Open','Открыть')+'</button>'],
    [tr('1 minute','1 минута'),tr('30 businesses, 96 invoices','30 предприятий, 96 счетов'),tr('$74,837 cleared in four transactions, each with its receipt. A recorded run.','$74\u00a0837 погашено четырьмя транзакциями, у каждой свой чек. Записанный запуск.'),'<a href="network.html'+(ru?'#ru':'#en')+'">'+tr('Open','Открыть')+'</a>']
  ].map(([time,head,body,go])=>'<li><em>'+time+'</em><div><strong>'+head+'</strong><p>'+body+'</p></div>'+go+'</li>').join('')
  for(const [button,block] of [['toMonth','month'],['toDates','dates']])$(button).onclick=()=>goTo(block)
  $('toLive').onclick=()=>inView(document.querySelector('.scene'))
  $('toGroup').textContent=tr('Use by businesses','Как этим пользуются предприятия')
  drawScene();drawSteps();drawTry();drawWhat();drawGroup();drawMonth();drawOwn(true);drawDates()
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
/** Never shows a number that the ledger did not confirm. `draw` shows what is beside the picture. */
function arrive(name,data,r=run,at='',draw=drawSteps){
  if(data.open&&data.open.join()!==after[name].open.join())throw Error('Unexpected balances '+data.open)
  if(name==='refused'&&data.code!==5)throw Error('Unexpected rejection code '+data.code)
  r.steps[name]=data
  r.seconds=Math.round(data.seconds??0)
  clearTimeout(r.timer)
  r.shown=undefined
  const flight={paid:[30,0,'netted'],even:[10,1,'paid']}[name]
  if(flight&&!still()){
    // The picture changes when the banknote arrives, not before.
    r.shown=flight[2]
    r.timer=setTimeout(()=>{r.shown=undefined;drawScene(r,at)},1850)
  }
  drawScene(r,at);draw()
  if(name==='netted')cut(at)
  if(flight)fly(flight[0],flight[1],at)
}
function begin(mode){
  clearTimeout(timer)
  clearTimeout(run.timer)
  Object.assign(run,{state:'running',mode,steps:{},shown:undefined,error:''})
  drawScene();drawSteps()
  inView(document.querySelector('.scene'))
}
/** Scrolls only if the picture is not completely on the screen. */
function inView(scene){
  const {top,bottom}=scene.getBoundingClientRect()
  if(top<0||bottom>innerHeight)scene.scrollIntoView({block:'start',behavior:'smooth'})
}
function end(state,error=''){
  Object.assign(run,{state,error})
  drawScene();drawSteps()
}
$('live').onclick=async()=>{
  begin('live')
  try{
    await loadLive()
    await IBITILive.run((name,data)=>arrive(name,data))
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
function goTo(block){$(block).scrollIntoView({behavior:still()?'auto':'smooth'})}
$('toGroup').onclick=()=>goTo('group')
/** #ru/month opens the page at that block: links for README and the contest entry. */
const wanted=/^#(?:ru|en)\/(try|own|dates|group|month|compare|check)$/.exec(location.hash)?.[1]
if(wanted)setTimeout(()=>$(wanted).scrollIntoView())
$('toOwn').onclick=()=>$('own').scrollIntoView({behavior:'smooth'})
$('locale').onclick=()=>{ru=!ru;history.replaceState(null,'',ru?'#ru':'#en');render()}
// The small picture plays when it comes into view, a few times, and then stands still.
new IntersectionObserver(([entry])=>$('how').classList.toggle('playing',entry.isIntersecting),{threshold:.35}).observe($('how'))
