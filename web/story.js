// The front page: Anna's story, live on Stellar Testnet. The network code is in
// live.js and is loaded only when the button is pressed.
const $=id=>document.getElementById(id)
// #ru or #en in the address decides, otherwise what the browser's list names first.
let ru=location.hash?location.hash==='#ru':/^ru/i.test(navigator.languages.find(l=>/^(ru|en)/i.test(l))??'en')
const tr=(a,b)=>ru?b:a
const money=n=>'$'+Number(n).toLocaleString(ru?'ru-RU':'en-US',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2})
const text={
code:['Code','Код'],
title:['Everyone owes someone. Nobody can pay first.','Все друг другу должны. Первым заплатить не может никто.'],
intro:['Anna owes Jessica. Jessica owes John. John owes Anna. <strong>Anna has only $30, the others have nothing.</strong> <strong>IBITI Loop</strong> takes the same amount off all three bills at once. Almost all the debt is gone, and no money had to move. Press the button and watch.','Анна должна Джессике. Джессика должна Джону. Джон должен Анне. <strong>У Анны есть только $30, у остальных ничего.</strong> <strong>IBITI Loop</strong> снимает одну и ту же сумму со всех трёх счетов сразу. Почти весь долг исчезает, и никому не пришлось переводить деньги. Нажмите кнопку и смотрите.'],
film:['Watch the story, 3 minutes','Посмотреть историю, 3 минуты'],
howTitle:['How can a debt just disappear?','Как долг может просто исчезнуть?'],
how1:['1. The same $970 is in every bill. Out it goes!','1. В каждом счёте одни и те же $970. Убираем!'],
how2:['2. Anna’s $30 pay for all that is left','2. Весь остаток закрывают $30 Анны'],
how3:['Everybody is even. Nobody wins, nobody loses.','Все в расчёте. Никто не выиграл и не потерял.'],
ownTitle:['Now you: type in your own bills','Теперь вы: впишите свои счета'],
ownLead:['Change any name or amount, or start again from zero. Invented names are fine. The program finds the circles by itself. Bills in Excel? Copy three columns (who, to whom, how much) and paste them into the first box.','Меняйте любые имена и суммы или начните с нуля. Имена можно выдумать. Круги программа найдёт сама. Счета в Excel? Скопируйте три столбца (кто, кому, сколько) и вставьте в первое окошко.'],
ownFrom:['Who owes','Кто должен'],
ownTo:['To whom','Кому'],
ownSum:['How much','Сколько'],
datesTitle:['“We are even!” Not so fast.','«Мы в расчёте!» Не так быстро.'],
datesLead:['John owes Jessica $500 <strong>today</strong>. She owes him $500 too, but only <strong>in half a year</strong>. Cancel both, and Jessica is left without the money she needs today. <strong>Our contract says no, unless she agrees herself.</strong> We read five similar projects. None has this rule in its contract.','Джон должен Джессике $500 <strong>сегодня</strong>. Она тоже должна ему $500, но только <strong>через полгода</strong>. Если всё зачеркнуть, Джессика останется без денег, которые нужны ей сегодня. <strong>Наш контракт говорит «нет», пока она сама не согласится.</strong> Мы изучили пять похожих проектов. Ни у одного такого правила в контракте нет.'],
whoTitle:['Who needs this, and what do they get?','Кому это нужно и что это даёт?'],
fact:['<strong>The idea works in real life.</strong> In Slovenia a state office clears such circles every month. In 2025 about 1,000 firms a month sent in their bills, and about €58 million of debt was cleared (<a href="https://www.ajpes.si/Doc/Bonitete/Pobot/Pobot-obvezni-Porocila_2025.pdf">official reports</a>). We bring it to groups that have no such office.<br>And it is not only Anna: in 2025, 52% of companies in the EU had problems because of late payments (<a href="https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf">EU Payment Observatory</a>).','<strong>В жизни эта идея уже работает.</strong> В Словении такие круги каждый месяц гасит государственная служба. В 2025 году около 1 000 фирм в месяц подавали свои счета, и погашено около 58 млн евро долга (<a href="https://www.ajpes.si/Doc/Bonitete/Pobot/Pobot-obvezni-Porocila_2025.pdf">официальные отчёты</a>). Мы даём это группам, у которых такой службы нет.<br>И Анна не одна: в 2025 году у 52% компаний ЕС были проблемы из-за поздних платежей (<a href="https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf">EU Payment Observatory</a>).'],
whyTitle:['Why Stellar?','Зачем здесь Stellar?'],
why:['Three friends can sort this out on a napkin. Thirty strangers can’t. They need one shared notebook that nobody can change in secret. That is Stellar.','Три друга разберутся на салфетке. Тридцать незнакомцев нет. Им нужна одна общая тетрадь, в которой никто ничего не изменит тайком. Это и есть Stellar.'],
thirty:['<strong>We tried it with 30 invented companies and 96 bills.</strong> They owed $139,528. After 4 transactions on the test network they owed $64,691. More than half was gone, and no money moved. Real life is less tidy: in a <a href="https://www.mdpi.com/1911-8074/13/12/295">study with real bills from Sardinia</a> the same idea cut the net debt between firms by about 25%.','<strong>Мы проверили это на 30 выдуманных компаниях и 96 счетах.</strong> Они были должны $139 528. После 4 операций в тестовой сети осталось $64 691. Больше половины исчезло, и денег никто не переводил. В жизни скромнее: в <a href="https://www.mdpi.com/1911-8074/13/12/295">исследовании на настоящих счетах с Сардинии</a> та же идея уменьшила чистый долг между фирмами примерно на 25%.'],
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
accounts:[['Anna, Jessica and John get accounts','Анна, Джессика и Джон получают адреса в сети Stellar'],['Brand new, only for you. Free test money.','Совсем новые, только для вас. Деньги тестовые, бесплатные.']],
opened:[['They put in their bills. Each signs once','Они вносят свои счета. Каждый подписывает один раз'],['$1,000, $980 and $970.','$1 000, $980 и $970.']],
netted:[['$970 comes off every bill, all at once','$970 снимаются со всех счетов сразу'],['Nobody had to pay first. No money moved.','Никому не пришлось платить первым. Денег никто не переводил.']],
paid:[['Anna pays Jessica $30','Анна платит Джессике $30'],['It is all she has, and now it is enough.','Это всё, что у неё есть, и теперь этого хватает.']],
even:[['Jessica pays John $10','Джессика платит Джону $10'],['The $10 come out of Anna’s $30. Everybody is even.','Она берёт их из тех $30, что дала Анна. Все в расчёте.']],
refused:[['A cheat sends the same bills again','Обманщик отправляет те же счета ещё раз'],['Refused! These bills are already closed.','Отказано! Эти счета уже закрыты.'],['Will it work a second time?','Получится ли у него второй раз?']]
}
const captions={
idle:['Anna has only $30. She can’t pay Jessica until John pays her. John waits for Jessica. And Jessica waits for Anna.','У Анны только $30. Она не может заплатить Джессике, пока ей не заплатит Джон. Джон ждёт Джессику. А Джессика ждёт Анну.'],
accounts:['Three new accounts are ready on the Stellar test network.','Три новых адреса готовы в тестовой сети Stellar.'],
opened:['All three bills are confirmed by both sides. Now look at the numbers…','Все три счёта подтвердили обе стороны. Теперь следите за цифрами…'],
netted:['Gone! Anna owed $1,000. Now she owes $30, and she has $30.','Исчезло! Анна была должна $1 000. Теперь она должна $30, и $30 у неё есть.'],
paid:['Anna paid. Now Jessica can pay John.','Анна заплатила. Теперь Джессика может заплатить Джону.'],
even:['Everybody is even. $2,950 of debt was closed with only $30 of cash.','Все в расчёте. $2 950 долга закрыли, имея всего $30 наличными.'],
refused:['A cheat sent the same bills again. Stellar refused: they are already closed.','Обманщик отправил те же счета ещё раз. Stellar отказал: они уже закрыты.']
}
const who=[
['anna-happy',['Anna, who owes','Анна, которая должна'],['Her debt shrinks from $1,000 to $30, without a loan.','Её долг уменьшился с $1 000 до $30, без кредита.']],
['john-happy',['John, who waits','Джон, который ждёт'],['He stops waiting for somebody else to pay first.','Он больше не ждёт, пока кто-то заплатит первым.']],
['group',['Who presses the button?','Кто нажимает кнопку?'],['The organiser of a cooperative or a supplier network, once a month. The organiser cannot change a single number.','Организатор кооператива или сети поставщиков, раз в месяц. Изменить хотя бы одну цифру он не может.']],
['stellar',['Stellar','Сеть Stellar'],['New everyday users: shops and workshops that settle their bills on its network.','Новых обычных пользователей: магазины и мастерские, которые закрывают счета в её сети.']]
]
const why=[
[['One yes is enough','Одного «да» хватает'],['Each firm allows clearing once and picks an end date. New bills are covered too, as soon as both sides confirm them. So nobody holds up the others.','Фирма один раз разрешает погашать круги и выбирает дату окончания. Это касается и новых счетов, как только их подтвердят обе стороны. Поэтому никто не задерживает остальных.']],
[['No boss','Нет хозяина'],['The rules are a program on Stellar that nobody owns and nobody can change. It never holds anyone’s money.','Правила записаны в программе внутри Stellar. У неё нет владельца, изменить её нельзя, и чужих денег она не держит.']],
[['Almost free','Почти бесплатно'],['Writing down Anna’s three bills cost 0.76 XLM, about 9 cents. Clearing the circle cost far less than one cent.','Записать три счёта стоило 0,76 XLM, около 9 центов. Погасить круг Анны стоило намного меньше одного цента.']]
]
const honest=[
['It runs on the test network with test money. There is no security audit and there are no real customers yet.','Работает в тестовой сети с тестовыми деньгами. Аудита безопасности и настоящих клиентов пока нет.'],
['The story and the companies are invented. The transactions are real.','История и компании выдуманы. Операции настоящие.'],
['Amounts and accounts are public on Stellar. The contract knows that both sides confirmed a bill, not that the goods arrived.','Суммы и адреса в Stellar видны всем. Контракт знает, что счёт подтвердили обе стороны, но не знает, пришёл ли товар.']
]
const glyph={
group:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect width="56" height="56" rx="28" fill="#d9f7ec"/><g fill="#159574"><circle cx="28" cy="19" r="7"/><circle cx="16" cy="25" r="5.5"/><circle cx="40" cy="25" r="5.5"/><path d="M16 43c0-9 5-14 12-14s12 5 12 14zM7 40c0-7 3-9.500 8-9.500-1.500 3-2 6-2 9.500zM49 40c0-7-3-9.500-8-9.500 1.500 3 2 6 2 9.500z"/></g></svg>',
stellar:'<svg viewBox="0 0 56 56" aria-hidden="true"><rect width="56" height="56" rx="28" fill="#e2e9ff"/><g fill="none" stroke="#2659ee" stroke-width="3.400" stroke-linecap="round"><path d="M17 15h19l5 5v23H17z"/><path d="M23 24h12M23 31h12M23 38h7"/></g></svg>'
}
// The wallet button is shown only at the address ?wallet until it has been tried with a real wallet.
const walletReady=/[?&]wallet\b/.test(location.search)
// The visitor's own wallet: what it asks, in order, and why a round may stop.
const walletRules=[
['It needs the free extension for a computer browser <a href="https://varialwallet.com/" target="_blank" rel="noopener noreferrer">Varial</a>, called Freighter until autumn 2026. Switch it to the <b>test network</b>: Settings, Network. If you can, use a new empty account.','Нужно бесплатное расширение для браузера на компьютере <a href="https://varialwallet.com/" target="_blank" rel="noopener noreferrer">Varial</a>, до осени 2026 года Freighter. Переключите его на <b>тестовую сеть</b>: Settings, Network. Лучше взять новый пустой счёт.'],
['You are Anna: you sign three times. We play Jessica, John and the cheat.','Вы будете Анной и подпишете три раза. За Джессику, Джона и обманщика играем мы.'],
['Test money only. We never ask for your secret words. Never tell them to anybody.','Только тестовые деньги. Секретные слова мы никогда не спрашиваем. Не говорите их никому.'],
['Everybody can see your address on the test network. It pays about 1 test XLM in fees and keeps an empty line “DEMOUSD”, which you can remove in the wallet.','Ваш адрес в тестовой сети видят все. С него уйдёт около 1 тестового XLM на плату сети, и в кошельке останется пустая строка «DEMOUSD». Её можно удалить.']
]
const asks=[
['Look at your wallet','Посмотрите в кошелёк','May this page see your address? Say yes there.','Можно ли странице видеть ваш адрес? Подтвердите там.'],
['Signature 1 of 3','Подпись 1 из 3','You agree to hold our test dollar.','Вы соглашаетесь хранить наш тестовый доллар.'],
['Signature 2 of 3','Подпись 2 из 3','You confirm Anna’s bills and allow the circle to be cleared. This holds only for our test dollar and ends by itself in one hour.','Вы подтверждаете счета Анны и разрешаете погасить круг. Это только для нашего тестового доллара и само закончится через час.'],
['Signature 3 of 3','Подпись 3 из 3','You pay Jessica the last $30, in test money.','Вы платите Джессике последние $30, тестовыми деньгами.']
]
const walletStops={
missing:['We cannot find the Varial wallet (once Freighter) in this browser. Install it, reload the page and try again. The green button works without it.','В этом браузере нет кошелька Varial (раньше Freighter). Установите его, обновите страницу и попробуйте снова. Зелёная кнопка работает и без него.'],
declined:['You said no in the wallet, so we stopped and ask for nothing more. What you signed before stays on the test network, in test money only.','Вы ответили «нет» в кошельке, мы остановились и больше ничего не просим. Подписанное раньше остаётся в тестовой сети, только с тестовыми деньгами.'],
stopped:['Stopped. If the wallet still shows a question, close it: we do not use the answer any more.','Остановлено. Если кошелёк ещё о чём-то спрашивает, закройте окно: ответ нам уже не нужен.'],
poor:['Your address has too little test XLM for the network fee. A new empty account gets it from us for free.','На вашем адресе мало тестовых XLM для платы сети. Новый пустой счёт получит их от нас бесплатно.'],
fee:['The network asked for an unusually high fee, so we did not ask you to sign.','Сеть запросила слишком большую плату, поэтому мы не стали просить вашу подпись.'],
signers:['This account needs more than one signature. Please take a simple new account.','Этому счёту нужно больше одной подписи. Возьмите простой новый счёт.'],
busy:['Your account sent something else in the meantime. Please start again.','Ваш счёт за это время отправил что-то другое. Начните ещё раз.'],
late:['The signature came after more than half an hour. Please start again.','Подпись пришла позже чем через полчаса. Начните ещё раз.'],
network:['Your wallet is not on the test network. Choose the test network in Varial (Settings, Network) and try again. Nothing was signed there.','Кошелёк включён не в тестовой сети. Выберите в Varial тестовую сеть (Settings, Network) и попробуйте снова. Там ничего не подписано.'],
account:['Another account of the wallet signed. Choose the first one again and start anew.','Подписал другой счёт кошелька. Выберите прежний и начните заново.'],
other:['The wallet returned something else than we asked for, so we did not use it.','Кошелёк вернул не то, о чём мы просили, поэтому мы это не использовали.'],
failed:['The wallet did not work as expected. Open it, unlock it, reload this page and try again.','Кошелёк сработал не так, как нужно. Откройте его, введите там пароль, обновите страницу и попробуйте снова.']
}
const herself={title:['Anna is your address, Jessica and John get new ones','Анна это ваш адрес, Джессика и Джон получают новые'],detail:['Free test money.','Деньги тестовые, бесплатные.'],caption:['Your address is Anna. Jessica and John have new ones.','Ваш адрес теперь Анна. У Джессики и Джона новые адреса.']}
const run={state:'idle',mode:'live',steps:{},seconds:0,ask:0,walletOpen:false}
let timer=0
const last=()=>names.filter(n=>run.steps[n]).at(-1)
function receipt(url,label){
  const id=/^https:\/\/stellar\.expert\/explorer\/testnet\/(?:tx\/([a-f0-9]{64})|account\/(G[A-Z2-7]{55}))$/.exec(url)
  if(!id)throw Error('Unexpected explorer URL')
  return '<a href="receipt.html#'+tr('en','ru')+'/'+(id[1]??id[2])+'" target="_blank" rel="noopener">'+label+' ↗</a>'
}
function drawScene(){
  const step=run.shown??last(),{open,cash}=after[step]??start,happy=names.indexOf(step)>=2,even=names.indexOf(step)>=4
  $('people').innerHTML=people.map((p,i)=>'<g transform="translate('+p.x+' '+p.y+')"><circle r="62" fill="'+(happy?'#159574':'#f0a020')+'"/><image href="'+faces[p.key+(happy?'-happy':'-worry')]+'" x="-58" y="-58" width="116" height="116" clip-path="url(#round)"/><text y="88" class="name">'+tr(...p.name)+(i===0&&run.mode==='wallet'?tr(' = you',' = вы'):'')+'</text><text y="110" class="purse">'+tr(...p.job)+'</text><text y="134" class="purse has">'+tr('has ','есть ')+money(cash[i])+'</text></g>').join('')
  $('bills').innerHTML=open.map((sum,i)=>{
    const done=!sum
    $('way'+i).setAttribute('class','way'+(done?' done':happy?' less':''))
    return '<g transform="translate('+billAt[i]+')" class="'+(done?'done':happy?'less':'')+'"><rect x="-56" y="-23" width="112" height="46" rx="14"/><text y="9">'+(done?'✓ ':'')+money(sum)+'</text></g>'
  }).join('')
  $('big').textContent=even?'$0':happy?'$2,910'.replace(',',ru?' ':','):money(2950)
  $('small').textContent=even?tr('left to pay','осталось заплатить'):happy?tr('of debt gone','долга исчезло'):tr('of debt, all stuck','долга, и все ждут')
  $('big').setAttribute('class',happy?'good':'')
  $('caption').textContent=tr(...(run.mode==='wallet'&&step==='accounts'?herself.caption:captions[step??'idle']))
  $('picture').textContent=people.map((p,i)=>tr(...p.name)+' → '+tr(...people[(i+1)%3].name)+' '+money(open[i])).join(', ')
}
/** The list of steps, each with its receipt once Stellar has confirmed it. */
function stepList(names,texts,run){
  const next=names.find(n=>!run.steps[n])
  return names.map((name,i)=>{
    const data=run.steps[name],[title,detail,pending]=texts[name],no=name==='refused'
    return '<li class="'+(data?'ready':run.state==='running'&&name===next?'busy':'')+(no?' cheat':'')+'"><b aria-hidden="true">'+(data?(no?'✕':'✓'):i+1)+'</b><div><strong>'+tr(...title)+'</strong><p>'+tr(...(data||!pending?detail:pending))+(data?.tx?' '+receipt(data.tx,tr('Receipt','Чек')):data?.account?' '+receipt(data.account,tr('The address','Адрес в сети')):'')+'</p></div></li>'
  }).join('')
}
const silent=['The test network did not answer. Please press again. ','Тестовая сеть не ответила. Нажмите ещё раз. ']
function drawSteps(){
  const busy=run.state==='running',ended=run.state==='done'
  $('playTitle').textContent=ended?tr('Everybody is even!','Все в расчёте!'):busy?(run.mode!=='recorded'?tr('Happening right now','Происходит прямо сейчас'):tr('Our recorded run','Наш записанный запуск')):tr('Help Anna. Press the button.','Помогите Анне. Нажмите кнопку.')
  $('live').disabled=busy
  $('live').textContent=busy?(run.mode!=='recorded'?tr('Running on Stellar…','Идёт в сети Stellar…'):tr('Playing…','Показываем…')):ended&&run.mode==='wallet'?tr('Run it without a wallet','Запустить без кошелька'):run.steps.netted&&run.mode==='live'?tr('Run it again','Запустить ещё раз'):tr('Run it live on Stellar','Запустить вживую в Stellar')
  $('note').innerHTML=ended?(run.mode==='wallet'?tr('You were Anna, and your own wallet signed for her. ','Вы были Анной, и подписывал за неё ваш собственный кошелёк. '):run.mode==='live'?tr('Done in '+run.seconds+' seconds. ','Готово за '+run.seconds+' с. '):tr('This was a recording. ','Это была запись. '))+tr('Open any receipt: it asks Stellar itself. The last one says <b>Refused</b>, because the cheat did not get through.','Откройте любой чек: он спрашивает саму сеть Stellar. На последнем написано <b>Отказано</b>, потому что обман не прошёл.'):busy&&run.mode==='wallet'?tr('Test money only. The page waits while you read in the wallet.','Только тестовые деньги. Страница подождёт, пока вы читаете в кошельке.'):busy&&run.mode==='recorded'?tr('A recording, about 15 seconds. Its receipts are real.','Это запись, около 15 секунд. Чеки в ней настоящие.'):tr('Free. No wallet. About 30 seconds. Test money, real transactions.','Бесплатно. Без кошелька. Около 30 секунд. Деньги тестовые, операции настоящие.')
  $('steps').innerHTML=stepList(names,run.mode==='wallet'?{...stepText,accounts:[herself.title,herself.detail]}:stepText,run)
  $('problem').hidden=run.state!=='failed'
  $('problem').textContent=walletStops[run.reason]?tr(...walletStops[run.reason]):tr('The test network did not answer. Please press again, or watch our recorded run below: its receipts are real too. ','Тестовая сеть не ответила. Нажмите ещё раз или посмотрите нашу запись ниже: её чеки тоже настоящие. ')+(run.error??'')
  const ask=busy&&asks[run.ask-1]
  $('ask').hidden=!ask
  $('ask').innerHTML=ask?'<b>'+tr(ask[0],ask[1])+'</b>'+tr(ask[2],ask[3])+' '+tr('No wallet window? Open Varial yourself.','Окно кошелька не открылось? Откройте Varial сами.'):''
  $('stop').hidden=!ask
  $('stop').textContent=tr('Stop','Остановить')
  $('wallet').hidden=busy||!walletReady
  $('wallet').textContent=tr('Have a Stellar wallet? Be Anna yourself','Есть кошелёк Stellar? Станьте Анной сами')
  $('wallet').setAttribute('aria-expanded',String(run.walletOpen))
  $('walletInfo').hidden=busy||!run.walletOpen
  $('walletRules').innerHTML=walletRules.map(rule=>'<li>'+tr(...rule)+'</li>').join('')
  $('connect').textContent=tr('Connect Varial','Подключить Varial')
  $('recorded').hidden=busy
  $('toOwn').hidden=!ended
  $('toOwn').textContent=tr('Now try your own bills ↓','Теперь попробуйте свои счета ↓')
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
function fly(sum,way){
  if(still())return
  travel($('flying'),$('way'+way).getAttribute('d'),sum,1800)
  clearTimeout(fly.timer)
  fly.timer=setTimeout(()=>{$('flying').innerHTML=''},2100)
}
/** $970 leaves each of the three bills. */
function cut(){
  if(still())return
  $('flying').innerHTML=billAt.map(([x,y],i)=>'<g transform="translate('+x+' '+(i===1?y+96:y)+')"><text class="minus">−$970</text></g>').join('')
  clearTimeout(fly.timer)
  fly.timer=setTimeout(()=>{$('flying').innerHTML=''},2100)
}
const card=(head,body,extra='')=>'<article>'+extra+'<h3>'+head+'</h3><p>'+body+'</p></article>'
function render(){
  document.documentElement.lang=ru?'ru':'en'
  document.title='IBITI Loop · '+tr(...text.title)
  document.querySelectorAll('[data-t]').forEach(n=>n.innerHTML=tr(...text[n.dataset.t]))
  $('locale').textContent=ru?'English':'Русский'
  $('bars').innerHTML=[1000,980,970].map((sum,i)=>'<div class="bar3"><span>'+[tr('Anna owes Jessica','Анна должна Джессике'),tr('Jessica owes John','Джессика должна Джону'),tr('John owes Anna','Джон должен Анне')][i]+' <b>'+money(sum)+'</b></span><div><i><s>$970</s></i><em'+(sum>970?'':' class="zero"')+'>'+(sum>970?money(sum-970):'✓ $0')+'</em></div></div>').join('')
  drawChain()
  $('who').innerHTML=who.map(([pic,head,body])=>card(tr(...head),tr(...body),faces[pic]?'<img src="'+faces[pic]+'" alt="" width="56" height="56">':glyph[pic])).join('')
  $('why').innerHTML=why.map(([head,body])=>card(tr(...head),tr(...body))).join('')
  $('thirtyLink').textContent=tr('See the 30 companies','Посмотреть 30 компаний')
  $('thirtyLink').href='network.html'+(ru?'#ru':'#en')
  $('cheats').innerHTML=[
    [['The same bills twice','Те же счета дважды'],['A closed bill cannot be cleared again.','Закрытый счёт нельзя погасить ещё раз.'],proof.repeat],
    [['$1,100 instead of $1,000','$1 100 вместо $1 000'],['Both sides must confirm exactly the same amount.','Обе стороны должны подтвердить одну и ту же сумму.'],proof.altered],
    [['My money today for a debt in half a year','Мои деньги сегодня за долг через полгода'],['Nobody may use my money early, unless I said yes. You can try it above.','Никто не возьмёт мои деньги раньше срока, пока я не сказал «да». Это можно попробовать выше.'],proof.early]
  ].map(([head,body,url])=>card(tr(...head),tr(...body)+' '+receipt(url,tr('See the refusal','Посмотреть отказ')),'<span class="stamp">'+tr('REFUSED','ОТКАЗАНО')+'</span>')).join('')
  $('honest').innerHTML=honest.map(line=>'<li>'+tr(...line)+'</li>').join('')
  $('links').innerHTML='<a href="https://github.com/VOVAN1980/ibiti-loop">'+tr('Code and tests','Код и тесты')+'</a> · <a href="https://testnet.steexp.com/contract/'+proof.contract+'">'+tr('Contract on Stellar','Контракт в Stellar')+'</a>'
  drawScene();drawSteps();drawOwn(true);drawDates()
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
  clearTimeout(arrive.timer)
  run.shown=undefined
  const flight={paid:[30,0,'netted'],even:[10,1,'paid']}[name]
  if(flight&&!still()){
    // The picture changes when the banknote arrives, not before.
    run.shown=flight[2]
    arrive.timer=setTimeout(()=>{run.shown=undefined;drawScene()},1850)
  }
  drawScene();drawSteps()
  if(name==='netted')cut()
  if(flight)fly(flight[0],flight[1])
}
function begin(mode){
  clearTimeout(timer)
  clearTimeout(arrive.timer)
  Object.assign(run,{state:'running',mode,steps:{},shown:undefined,error:'',reason:'',ask:0})
  drawScene();drawSteps()
  inView(document.querySelector('.scene'))
}
/** Scrolls only if the picture is not completely on the screen. */
function inView(scene){
  const {top,bottom}=scene.getBoundingClientRect()
  if(top<0||bottom>innerHeight)scene.scrollIntoView({block:'start',behavior:'smooth'})
}
function end(state,error='',reason=''){
  Object.assign(run,{state,error,reason,ask:0})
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
$('wallet').onclick=()=>{run.walletOpen=!run.walletOpen;drawSteps()}
$('connect').onclick=async()=>{
  begin('wallet')
  // After "Stop" nothing of this round may reach the page or the network.
  const round=run.abort=new AbortController(),mine=act=>(...args)=>{if(!round.signal.aborted)act(...args)}
  try{
    await loadLive()
    await IBITILive.anna(mine(arrive),mine(n=>{run.ask=n;drawSteps()}),round.signal)
    mine(()=>{run.walletOpen=false;end('done')})()
  }catch(e){mine(()=>end('failed',String(e?.message??e).slice(0,160),e?.wallet))()}
}
$('stop').onclick=()=>{
  run.abort.abort()
  end('failed','','stopped')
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
$('toOwn').onclick=()=>$('own').scrollIntoView({behavior:'smooth'})
$('locale').onclick=()=>{ru=!ru;history.replaceState(null,'',ru?'#ru':'#en');render()}
// The small picture plays when it comes into view, a few times, and then stands still.
new IntersectionObserver(([entry])=>$('how').classList.toggle('playing',entry.isIntersecting),{threshold:.35}).observe($('how'))
