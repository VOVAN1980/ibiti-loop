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
intro:['Anna owes Jessica. Jessica owes John. John owes Anna. <strong>Anna has only $30, the others have nothing.</strong> Everybody waits for everybody. Press the button and watch how <strong>IBITI Loop</strong> gets them out.','Анна должна Джессике. Джессика должна Джону. Джон должен Анне. <strong>У Анны есть только $30, у остальных пусто.</strong> Все ждут друг друга. Нажмите кнопку и смотрите, как <strong>IBITI Loop</strong> их выручает.'],
film:['Watch the story, 3 minutes','Посмотреть историю, 3 минуты'],
howTitle:['How can a debt just disappear?','Как долг может просто исчезнуть?'],
how1:['1. The same $970 is in every bill. Out it goes!','1. В каждом счёте одни и те же $970. Убираем!'],
how2:['2. Anna’s $30 pay for all that is left','2. Весь остаток закрывают $30 Анны'],
how3:['Everybody is even. Nobody wins, nobody loses.','Все в расчёте. Никто не выиграл и не потерял.'],
tryTitle:['Try it yourself: here is Anna’s phone','Попробуйте сами: вот телефон Анны'],
tryLead:['You are Anna. Press Start, then answer three questions and watch the picture.','Вы Анна. Нажмите «Начать», ответьте на три вопроса и смотрите на картинку.'],
tryNote:['This is a demo phone with test money. The signatures and the receipts are real.','Это демонстрационный телефон, деньги тестовые. Подписи и чеки настоящие.'],
ownTitle:['Now you: type in your own bills','Теперь вы: впишите свои счета'],
ownLead:['Every line in the table is one debt: who owes, to whom, how much. Change a name or a sum, or add a line, and the picture and the result change at once. If money is missing, we add test money.','Каждая строка в таблице это один долг: кто должен, кому и сколько. Поменяйте имя или сумму, добавьте строку, и картинка с расчётом сразу изменятся. Если денег не хватит, мы добавим тестовых.'],
ownFrom:['Who owes','Кто должен'],
ownTo:['To whom','Кому'],
ownSum:['How much','Сколько'],
datesTitle:['John does not want to pay','Джон не хочет платить'],
datesLead:['Jessica has to pay her rent today. John owes her $500, but he says: “In summer you have to give me $500 too. So let’s say nobody pays anybody!” He would keep his money. And her rent?','Джессике сегодня платить за аренду. Джон должен ей $500, но говорит: «Ты ведь летом тоже обязана отдать мне $500. Давай никто никому не платит!» Деньги останутся у него. А как же аренда?'],
datesRule:['<strong>IBITI Loop does not cancel a debt against the will of the one who waits for the money.</strong> We read the code of <a href="https://github.com/VOVAN1980/ibiti-loop#what-is-new-here">six similar projects</a>: none of them stops such a trick by itself.','<strong>IBITI Loop не отменит долг, если против тот, кто ждёт денег.</strong> Мы прочитали код <a href="https://github.com/VOVAN1980/ibiti-loop#what-is-new-here">шести похожих проектов</a>: ни один сам такую хитрость не остановит.'],
whatTitle:['So what is it?','Так что же это такое?'],
groupTitle:['How will firms use it?','Как фирмы будут этим пользоваться?'],
groupLead:['<strong>IBITI Loop is for firms that buy from each other all the time.</strong> For example, 30 firms of one trading district make one group and settle up together.','<strong>IBITI Loop нужен фирмам, которые всё время покупают друг у друга.</strong> Например, 30 фирм одного торгового района создают одну группу и рассчитываются вместе.'],
again:['↻ And so again every month','↻ И так снова каждый месяц'],
secretTitle:['The main secret: in here nobody can trick the others','Главный секрет: схитрить здесь не получится'],
secretLimit:['And if somebody does not pay what is left? The program cannot force them. But the debt stays written down, and it cannot be hidden.','А если кто-то не заплатит остаток? Заставить его программа не может. Но долг останется записан, и спрятать его не выйдет.'],
monthTitle:['See it: the day comes, and nobody presses anything','Посмотрите: день наступает, и никто ничего не нажимает'],
monthLead:['Anna, Jessica and John sign their bills and agree on 12 January. <strong>Then the program waits for that day, cancels the debts in the circle and pays what is left from their own wallets.</strong>','Анна, Джессика и Джон подписывают счета и договариваются о 12 января. <strong>Дальше программа сама ждёт этого дня, убирает долги по кругу, а то, что осталось, платит из их кошельков.</strong>'],
monthProof:['On this page the program runs in your browser. <strong>It works without a browser too.</strong> We also ran it separately, on a computer: <span id="proofs"></span>. <a href="https://github.com/VOVAN1980/ibiti-loop#the-clearing-day-without-a-button">All eight cases, and how to repeat them</a>','На этой странице программа работает в вашем браузере. <strong>Без браузера она работает тоже.</strong> Мы запускали её отдельно, на компьютере: <span id="proofs"></span>. <a href="https://github.com/VOVAN1980/ibiti-loop#the-clearing-day-without-a-button">Все восемь случаев и как их повторить</a>'],
pathsLead:['<strong>For groups of firms that buy from each other.</strong> In 2025, 52% of companies in the EU had problems because of late payments (<a href="https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf">EU Payment Observatory</a>).','<strong>Это для групп фирм, которые покупают друг у друга.</strong> В 2025 году у 52% компаний ЕС были проблемы из-за поздних платежей (<a href="https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf">EU Payment Observatory</a>).'],
whoTitle:['Who needs this?','Кому это нужно?'],
fact:['<strong>The idea works in real life.</strong> In Slovenia a state office cancels such circles of debt every month. Some firms have to take part by law, but 30 to 38% of the debts were reported by choice. In 2025 about €58 million of debt was cancelled this way (<a href="https://www.ajpes.si/Doc/Bonitete/Pobot/Pobot-obvezni-Porocila_2025.pdf">official reports</a>). We bring it to people who have no such office.<br>And Anna is not alone: in 2025, 52% of companies in the EU had problems because of late payments (<a href="https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf">EU Payment Observatory</a>).','<strong>В жизни эта идея работает.</strong> В Словении такие долги по кругу каждый месяц убирает государство. Часть фирм обязана по закону, но 30–38% долгов фирмы записали туда сами, по желанию. В 2025 году так убрали около 58 млн евро долга (<a href="https://www.ajpes.si/Doc/Bonitete/Pobot/Pobot-obvezni-Porocila_2025.pdf">официальные отчёты</a>). Мы даём это тем, у кого такой службы нет.<br>И Анна не одна: в 2025 году у 52% компаний ЕС были проблемы из-за поздних платежей (<a href="https://single-market-economy.ec.europa.eu/document/download/00d8a6aa-3457-4b0c-ae90-44ca421c2b15_en?filename=Summary+of+findings.pdf">EU Payment Observatory</a>).'],
whyTitle:['What Stellar gives here','Что здесь даёт Stellar'],
why:['Three friends can sort this out by themselves. Thirty companies that do not know each other can’t. They need a shared record of what is owed that nobody can change in secret. The Stellar blockchain keeps it.','Три друга разберутся и сами. Тридцать предприятий, которые не знают друг друга, нет. Им нужна общая запись обязательств, которую никто не изменит тайком. Её и хранит блокчейн Stellar.'],
thirty:['<strong>Now 30 invented companies and 96 bills.</strong> They owed $139,528, and only $64,691 is left. That each company pays from its own money. In a <a href="https://www.mdpi.com/1911-8074/13/12/295">study with real bills from Sardinia</a> the same idea cut the sum that firms still had to pay by about 25%.','<strong>А теперь 30 выдуманных компаний и 96 счетов.</strong> Были должны $139 528, осталось только $64 691. Этот остаток каждая платит из своих денег. В <a href="https://www.mdpi.com/1911-8074/13/12/295">исследовании на настоящих счетах с Сардинии</a> та же идея уменьшила сумму, которую фирмам осталось отдать, примерно на 25%.'],
cheatTitle:['We tried to cheat','Мы пробовали обмануть'],
honestTitle:['To be honest','Скажем честно'],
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
accounts:[['Anna, Jessica and John join Stellar','Анна, Джессика и Джон входят в сеть Stellar'],['Brand new, only for you. The money is test money.','Совсем новые, только для вас. Деньги тестовые.']],
opened:[['They write down who owes whom','Они записывают, кто кому должен'],['Anna owes $1,000, Jessica $980, John $970.','Анна должна $1 000, Джессика $980, Джон $970.']],
netted:[['$970 comes off every bill, all at once','$970 исчезают из всех счетов сразу'],['Nobody had to pay anything for it.','Платить за это никому не пришлось.']],
paid:[['Anna pays Jessica $30','Анна платит Джессике $30'],['It is all she has, and now it is enough.','Это всё, что у неё есть, и теперь этого хватает.']],
even:[['Jessica pays John $10','Джессика платит Джону $10'],['The $10 come out of Anna’s $30. Everybody is even.','Она берёт их из тех $30, что дала Анна. Все в расчёте.']],
refused:[['A cheat sends the same bills again','Обманщик приносит те же счета ещё раз'],['Refused! These bills are already closed.','Отказано! Эти счета уже закрыты.'],['Will it work a second time?','Получится ли у него второй раз?']]
}
const captions={
idle:['Anna has only $30. She can’t pay Jessica until John pays her. John waits for Jessica. And Jessica waits for Anna.','У Анны только $30. Она не может заплатить Джессике, пока ей не заплатит Джон. Джон ждёт Джессику. А Джессика ждёт Анну.'],
accounts:['All three are here.','Все трое на месте.'],
opened:['The debts are written down. Now watch the numbers…','Долги записаны. Теперь следите за цифрами…'],
netted:['Gone! Anna owed $1,000. Now she owes $30, and she has $30.','Исчезло! Анна была должна $1 000. Теперь она должна $30, и $30 у неё есть.'],
paid:['Anna paid. Now Jessica can pay John.','Анна заплатила. Теперь Джессика может заплатить Джону.'],
even:['Everybody is even. Anna’s $30 were enough to close $2,950 of debt.','Все в расчёте. Чтобы закрыть $2 950 долга, хватило $30 Анны.'],
refused:['A cheat brought the same bills again. No luck: they are already closed.','Обманщик принёс те же счета ещё раз. Не вышло: они уже закрыты.']
}
const who=[
['anna-happy',['Anna, who owes','Анне, которая должна'],['She owed $1,000, now she owes only $30. Without a loan.','Была должна $1 000, теперь должна только $30. Без кредита.']],
['john-happy',['John, who waits','Джону, который ждёт'],['He no longer waits for somebody else to pay first.','Он больше не ждёт, пока кто-то заплатит первым.']],
['group',['Small firms that work together','Небольшим фирмам, которые работают вместе'],['Everyone puts in their bills, and the program finds the circle. Nobody has to pay first.','Каждый вносит свои счета, а программа находит круг. Первым платить никому не нужно.']],
['stellar',['Stellar','Сети Stellar'],['New people: shops and workshops that pay each other there.','Новые люди: магазины и мастерские, которые рассчитываются в ней.']]
]
const why=[
[['You say yes once','Сказал «да» один раз'],['You allow cancelling once, not every month. Only new bills need both signatures. One is on holiday, the others do not wait.','Убирать долги по кругу разрешают один раз, а не каждый месяц. Вдвоём подписывают только новые счета. Один уехал в отпуск, остальные не ждут.']],
[['Nobody cheats','Никто не подменит'],['Everybody sees the amounts, and nobody can change them in secret. We never hold your money.','Суммы видят все, и тайком их не изменить. А чужих денег мы не держим.']],
[['Almost free','Почти бесплатно'],['Writing down three bills: about 10 cents. Cancelling the circle: less than a cent.','Записать три счёта: около 10 центов. Убрать долги по кругу: меньше цента.']]
]
const honest=[
['It is test money. There are no real customers and no security audit yet.','Деньги тестовые. Настоящих клиентов и проверки безопасности пока нет.'],
['The program pays what is left only if the firm allowed it beforehand, and never more than the sum it named. Without that permission everybody pays by themselves. And nobody can wipe out a debt in secret: two people signed it.','Остаток программа платит, только если фирма заранее это разрешила, и не больше суммы, которую она сама назвала. Без разрешения каждый платит сам. И стереть долг тайком нельзя: под ним две подписи.'],
['The story and the companies are invented. What happens on Stellar is real.','История и компании выдуманы. А всё, что происходит в сети Stellar, настоящее.'],
['Everybody can see the amounts. And the program does not know if the goods arrived: it trusts the two signatures.','Суммы видны всем. И программа не знает, привезли ли товар: она верит двум подписям.']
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
  $(at+'small').textContent=even?tr('left to pay','осталось заплатить'):happy?tr('of debt gone','долга исчезло'):tr('of debt, all stuck','долга, и все ждут')
  $(at+'big').setAttribute('class','big'+(happy?' good':''))
  $(at+'caption').textContent=tr(...(r===me&&herself[step]||captions[step??'idle']))
  $(at+'picture').textContent=people.map((p,i)=>tr(...p.name)+' → '+tr(...people[(i+1)%3].name)+' '+money(open[i])).join(', ')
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
  $('playTitle').textContent=ended?tr('Everybody is even!','Все в расчёте!'):busy?(run.mode==='live'?tr('Happening right now','Происходит прямо сейчас'):tr('Our recorded run','Наш записанный запуск')):tr('Help Anna. Press the button.','Помогите Анне. Нажмите кнопку.')
  $('live').disabled=busy
  $('live').textContent=busy?(run.mode==='live'?tr('Running on Stellar…','Идёт в сети Stellar…'):tr('Playing…','Показываем…')):run.steps.netted&&run.mode==='live'?tr('Run it again','Запустить ещё раз'):tr('Run it live on Stellar','Запустить вживую в Stellar')
  $('note').innerHTML=ended?(run.mode==='live'?tr('Done in '+run.seconds+' seconds. ','Готово за '+run.seconds+' с. '):tr('This was a recording. ','Это была запись. '))+tr('Open any receipt: it asks Stellar itself. The last one says <b>Refused</b>, because the cheat did not get through.','Откройте любой чек: он спрашивает саму сеть Stellar. На последнем написано <b>Отказано</b>, потому что обман не прошёл.'):busy&&run.mode==='recorded'?tr('A recording, about 15 seconds. Its receipts are real.','Это запись, около 15 секунд. Чеки в ней настоящие.'):tr('Free. No wallet. About 30 seconds. Test money, real transactions.','Бесплатно. Без кошелька. Около 30 секунд. Деньги тестовые, операции настоящие.')
  $('steps').innerHTML=stepList(names,stepText,run)
  $('problem').hidden=run.state!=='failed'
  $('problem').textContent=tr('The test network did not answer. Please press again, or watch our recorded run below: its receipts are real too. ','Тестовая сеть не ответила. Нажмите ещё раз или посмотрите нашу запись ниже: её чеки тоже настоящие. ')+(run.error??'')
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
    [['John does not want to pay today','Джон не хочет платить сегодня'],['He wants to swap it for Jessica’s summer debt. Not allowed: he still owes it today.','Он хотел вычеркнуть его за счёт летнего долга Джессики. Нельзя: долг остаётся на сегодня.'],proof.early],
    [['Jessica wants to wipe out her debt for summer','Джессика хочет стереть свой летний долг'],['Only John could, she owes it to him. The debt stays.','Стереть его мог бы только Джон: это ему должны. Долг остаётся.'],proof.forgive],
    [['The same bills twice','Те же счета дважды'],['They are already closed. A second time does not work.','Они уже закрыты. Второй раз не пройдёт.'],proof.repeat],
    [['Anna’s bill: $1,100 instead of $1,000','Счёт Анны: $1 100 вместо $1 000'],['Both must sign the same amount. It was not the same.','Подписать должны оба, и одну сумму. А она не совпала.'],proof.altered]
  ].map(([head,body,url])=>card(tr(...head),tr(...body)+' '+receipt(url,tr('See the refusal','Посмотреть отказ')),'<span class="stamp">'+tr('REFUSED','ОТКАЗАНО')+'</span>')).join('')
  $('honest').innerHTML=honest.map(line=>'<li>'+tr(...line)+'</li>').join('')
  $('links').innerHTML='<a href="https://github.com/VOVAN1980/ibiti-loop">'+tr('Code and tests','Код и тесты')+'</a> · <a href="https://testnet.steexp.com/contract/'+proof.contract+'">'+tr('Contract on Stellar','Контракт в Stellar')+'</a>'
  $('toMonth').textContent=tr('See it run by itself','Посмотреть, как всё идёт само')
  $('toDates').textContent=tr('What is new: John’s trick','Что нового: Джон хитрит')
  $('toGroup').textContent=tr('How firms will use it','Как фирмы будут этим пользоваться')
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
for(const [button,block] of [['toMonth','month'],['toDates','dates'],['toGroup','group']])$(button).onclick=()=>$(block).scrollIntoView({behavior:still()?'auto':'smooth'})
$('toOwn').onclick=()=>$('own').scrollIntoView({behavior:'smooth'})
$('locale').onclick=()=>{ru=!ru;history.replaceState(null,'',ru?'#ru':'#en');render()}
// The small picture plays when it comes into view, a few times, and then stands still.
new IntersectionObserver(([entry])=>$('how').classList.toggle('playing',entry.isIntersecting),{threshold:.35}).observe($('how'))
