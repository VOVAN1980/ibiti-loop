// "Try it yourself", in two ways. Anna's phone: a demonstration wallet drawn by this page, so
// that a visitor can be Anna without installing anything. Its key is made in the
// browser for one round. Each of the three taps is a real signature on Testnet.
// Or the visitor's own Varial wallet, for those who have one.
const walletReady=/[?&]wallet\b/.test(location.search) // the own wallet, until it has been tried with a real one
const me={state:'idle',mode:'phone',steps:{},seconds:0,balance:null,ask:'',tap:null,problem:null,open:false,abort:null}
// What the picture says here instead of the words of the story above.
const herself={
accounts:['Anna’s new address is ready. It is yours now.','Новый адрес Анны готов. Теперь он ваш.'],
opened:['Both parties confirmed all three invoices. Netting can start.','Все три счёта подтверждены обеими сторонами. Можно проводить взаимозачёт.']
}
// The visitor's own wallet: what it asks, in order, and why a round may stop.
const walletRules=[
['It needs the free extension for a computer browser <a href="https://varialwallet.com/" target="_blank" rel="noopener noreferrer">Varial</a>, called Freighter until autumn 2026. Switch it to the <b>test network</b>: Settings, Network. If you can, use a new empty account.','Нужно бесплатное расширение для браузера на компьютере <a href="https://varialwallet.com/" target="_blank" rel="noopener noreferrer">Varial</a>, до осени 2026 года Freighter. Переключите его на <b>тестовую сеть</b>: Settings, Network. Лучше взять новый пустой счёт.'],
['You are Anna: you sign three times. We sign for Jessica and John.','Вы будете Анной и подпишете три раза. За Джессику и Джона подписываем мы.'],
['Test money only. We never ask for your secret words. Never tell them to anybody.','Только тестовые деньги. Секретные слова мы никогда не спрашиваем. Не говорите их никому.'],
['Everybody can see your address on the test network. It pays about 1 test XLM in fees and keeps an empty line “DEMOUSD”, which you can remove in the wallet.','Ваш адрес в тестовой сети видят все. С него уйдёт около 1 тестового XLM на плату сети, и в кошельке останется пустая строка «DEMOUSD». Её можно удалить.']
]
const asks=[
['Look at your wallet','Посмотрите в кошелёк','May this page see your address? Say yes there.','Можно ли странице видеть ваш адрес? Подтвердите там.'],
['Signature 1 of 3','Подпись 1 из 3','You agree to hold our test dollar.','Вы соглашаетесь хранить наш тестовый доллар.'],
['Signature 2 of 3','Подпись 2 из 3','You confirm Anna’s invoices and authorise netting of them. This holds only for our test dollar and expires in one hour.','Вы подтверждаете счета Анны и разрешаете их взаимозачёт. Разрешение действует только для нашего тестового доллара и истекает через час.'],
['Signature 3 of 3','Подпись 3 из 3','You pay Jessica the last $30, in test money.','Вы платите Джессике последние $30, тестовыми деньгами.']
]
const walletStops={
missing:['We cannot find the Varial wallet (once Freighter) in this browser. Install it, reload the page and try again. The demo phone works without it.','В этом браузере нет кошелька Varial (раньше Freighter). Установите его, обновите страницу и попробуйте снова. Демо-телефон работает и без него.'],
declined:['You said no in the wallet, so we stopped and ask for nothing more. What you signed before stays on the test network, in test money only.','Вы ответили «нет» в кошельке, мы остановились и больше ничего не просим. Подписанное раньше остаётся в тестовой сети, только с тестовыми деньгами.'],
no:['You tapped “No”, so Anna signs nothing more.','Вы нажали «Нет», и Анна больше ничего не подписывает.'],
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
const order=['bills','clear','pay']
const button=(tap,words)=>'<button type="button" class="'+(tap==='no'?'no':'yes')+'" data-tap="'+tap+'">'+words+'</button>'
const sheets={
start:()=>'<h3>'+tr('You are Anna','Вы Анна')+'</h3><p>'+tr('You owe $1,000 and have only $30. Let’s get you out of this.','Вы должны $1 000, а есть только $30. Давайте это исправим.')+'</p>'+button('start',tr('Start','Начать')),
bills:()=>'<h3>'+tr('Confirm your invoices?','Подтвердить ваши счета?')+'</h3><ul>'+
  '<li><span>'+tr('You owe Jessica','Вы должны Джессике')+'</span><b>'+money(1000)+'</b></li>'+
  '<li><span>'+tr('John owes you','Джон должен вам')+'</span><b>'+money(970)+'</b></li>'+
  '<li><span>'+tr('I authorise netting of my confirmed invoices','Разрешаю взаимозачёт моих подтверждённых счетов')+'</span><b>'+tr('for 1 hour','на 1 час')+'</b></li></ul>'+button('yes',tr('Confirm','Подтвердить'))+button('no',tr('No','Нет')),
clear:()=>'<h3>'+tr('Execute netting?','Провести взаимозачёт?')+'</h3><p>'+tr('Each of the three invoices will be reduced by $970 in one transaction. All parties have agreed. No transfers between them are required.','Каждый из трёх счетов уменьшится на $970 в одной транзакции. Все участники подтвердили согласие. Переводы средств между ними не требуются.')+'</p>'+button('yes',tr('Confirm netting','Подтвердить взаимозачёт'))+button('no',tr('No','Нет')),
pay:()=>'<h3>'+tr('Pay Jessica $30?','Заплатить Джессике $30?')+'</h3><p>'+tr('Your debt fell from $1,000 to $30. And $30 is just what you have!','Ваш долг уменьшился с $1 000 до $30. И у вас есть как раз $30!')+'</p>'+button('yes',tr('Pay $30','Заплатить $30'))+button('no',tr('No','Нет'))
}
function tryWaiting(){
  const {steps,balance}=me
  return me.mode==='wallet'&&!steps.accounts?tr('Looking for your wallet…','Ищем ваш кошелёк…'):!steps.accounts?tr('Making a new test wallet…','Создаём новый тестовый кошелёк…'):
    !steps.opened?tr('Registering your invoices on Stellar…','Регистрируем ваши счета в Stellar…'):
    !steps.netted?!me.said?tr('Your invoices are registered.','Ваши счета зарегистрированы.'):tr('Look at the picture! Netting in progress…','Смотрите на картинку! Идёт взаимозачёт…'):
    !steps.paid?balance===null&&me.mode==='phone'?tr('We are sending you $30 of test money…','Присылаем вам тестовые $30…'):!me.said?tr('Netting completed: each invoice is $970 smaller.','Взаимозачёт выполнен: каждый счёт меньше на $970.'):(tr('Your $30 are going to Jessica…','Ваши $30 идут к Джессике…')):
    !steps.even?tr('Jessica is paying John…','Джессика платит Джону…'):tr('Sending the same netting request again…','Повторяем тот же запрос на взаимозачёт…')
}
function drawPhone(){
  const {steps,state,ask}=me,own=me.mode==='wallet',balance=own&&steps.paid?0:me.balance,busy=state==='running',open=(after[last(me)]??start).open
  const tile=(cls,head,sum)=>'<div class="'+cls+(sum?'':' zero')+'">'+head+'<b>'+(sum?money(sum):'✓ $0')+'</b></div>'
  const did=[['opened','✓',tr('Invoices confirmed','Счета подтверждены')],['netted','✓',tr('Netting: −$970 per invoice','Взаимозачёт: −$970 на счёт')],['paid','✓',tr('You paid Jessica $30','Вы заплатили Джессике $30')],
    ['even','✓',tr('Jessica paid John $10','Джессика заплатила Джону $10')],['refused','✕',tr('Repeated request rejected','Повторный запрос отклонён')]].filter(([name])=>steps[name])
  const clock=new Date().toLocaleTimeString(ru?'ru-RU':'en-GB',{hour:'2-digit',minute:'2-digit'})
  const coming=busy&&balance===null
  const sheet=busy?(ask&&own?'<h3>'+tr(asks[ask-1][0],asks[ask-1][1])+'</h3><p>'+tr(asks[ask-1][2],asks[ask-1][3])+' '+tr('No wallet window? Open Varial yourself.','Окно кошелька не открылось? Откройте Varial сами.')+'</p>'+button('stop',tr('Stop','Остановить')):ask?'<small class="count">'+(order.indexOf(ask)+1)+' / 3</small>'+sheets[ask]():'<p class="wait2">'+tryWaiting()+'</p>'):
    state==='done'?'<h3>'+tr('All obligations settled','Все обязательства погашены')+'</h3><p>'+(own?tr('Signed by your own wallet.','Подписал ваш кошелёк.'):tr('Your three taps, '+me.seconds+' seconds.','Три ваших нажатия, '+me.seconds+' с.'))+'</p>'+button('start',own?tr('Now with the demo phone','Теперь с демо-телефоном'):tr('Once more','Ещё раз')):
    state==='failed'?'<small class="problem2">'+tr(...me.problem)+'</small>'+button('start',own?tr('Use the demo phone','Взять демо-телефон'):tr('Start again','Начать снова')):sheets.start()
  const key=state+ask+(busy&&!ask),fresh=me.sheet!==key // the card slides in only when it is another one
  me.sheet=key
  $('phone').innerHTML='<div class="screen"><div class="bar2"><span>'+clock+'</span><em>'+(own?tr('VARIAL · TEST MONEY','VARIAL · ТЕСТОВЫЕ ДЕНЬГИ'):tr('DEMO · TEST MONEY','ДЕМО · ТЕСТОВЫЕ ДЕНЬГИ'))+'</em></div>'+
    '<div class="owner"><img src="'+faces[steps.netted?'anna-happy':'anna-worry']+'" alt=""><span>'+(own?tr('Your wallet is Anna’s','Ваш кошелёк вместо Анны'):tr('Anna’s wallet','Кошелёк Анны'))+'<small>'+(steps.accounts?receipt(steps.accounts.account,tr('Address on Stellar','Адрес в сети Stellar')):tr('café','кафе'))+'</small></span></div>'+
    '<div class="purse2'+(coming?' soft':'')+'"><b>'+money(balance===null?30:balance/100)+'</b><span>'+(coming?tr('test money, we are sending it to you','тестовые деньги, мы вам их присылаем'):tr('you have','у вас есть'))+'</span></div>'+
    '<div class="tiles">'+tile('',tr('You owe Jessica','Вы должны Джессике'),open[0])+tile('in',tr('John owes you','Джон должен вам'),open[2])+'</div>'+
    '<ul class="done2">'+did.map(([name,mark,words])=>'<li><i>'+mark+'</i><span>'+words+'</span>'+receipt(steps[name].tx,tr('Receipt','Чек'))+'</li>').join('')+'</ul>'+
    '<div class="sheet'+(fresh?' new':'')+'">'+sheet+'</div></div>'
}
function drawTry(){
  drawScene(me,'t_');drawPhone()
  const busy=me.state==='running'
  $('wallet').hidden=busy||!walletReady
  $('wallet').textContent=tr('Want to do it in a real wallet? Connect your own (test network)','Хотите в настоящем кошельке? Подключите свой (тестовая сеть)')
  $('wallet').setAttribute('aria-expanded',String(me.open))
  $('walletInfo').hidden=busy||!me.open||!walletReady
  $('walletRules').innerHTML=walletRules.map(rule=>'<li>'+tr(...rule)+'</li>').join('')
  $('connect').textContent=tr('Connect Varial','Подключить Varial')
}
const narrow=()=>innerWidth<900
const show=element=>element.scrollIntoView({block:'start',behavior:'smooth'})
$('phone').onclick=e=>{
  const pressed=e.target.closest('[data-tap]')?.dataset.tap,tap=me.tap
  if(pressed==='start')return startTry('phone')
  if(pressed==='stop'){me.abort.abort();return failTry(walletStops.stopped)}
  if(!pressed||!tap)return
  Object.assign(me,{ask:'',tap:null,said:true})
  drawPhone()
  tap(pressed==='yes')
  if(narrow())show($('t_caption').parentElement)
}
function failTry(problem){
  Object.assign(me,{state:'failed',ask:'',tap:null,problem})
  drawTry()
}
/** `mode`: 'phone', or 'wallet' for the visitor's own Varial. */
async function startTry(mode){
  if(me.state==='running')return
  clearTimeout(me.timer)
  // After "Stop" nothing of this round may reach the page or the network.
  const abort=new AbortController(),mine=act=>(...args)=>{if(!abort.signal.aborted)act(...args)}
  Object.assign(me,{state:'running',mode,steps:{},shown:undefined,balance:null,ask:'',tap:null,said:true,problem:null,abort})
  drawTry()
  const step=mine((name,data)=>{
    if(mode==='phone')me.said=me.said&&name!=='opened'&&name!=='netted'
    arrive(name,data,me,'t_',drawPhone)
  })
  try{
    await loadLive()
    if(mode==='wallet')await IBITILive.anna(step,mine(n=>{me.ask=n;drawPhone();if(n&&narrow())show($('phone'))}),abort.signal)
    else await IBITILive.tap(step,{
      balance:cents=>{me.balance=cents;drawPhone()},
      // The picture shows what has just happened, then the phone asks.
      confirm:name=>new Promise(r=>setTimeout(r,still()?0:{bills:0,clear:1100,pay:2300}[name])).then(()=>new Promise((yes,no)=>{
        me.ask=name
        me.said=false
        me.tap=ok=>ok?yes():no(Object.assign(Error('no'),{wallet:'no'}))
        drawPhone()
        if(narrow())show($('phone'))
      }))
    })
    mine(()=>{me.state='done';me.open=false;drawTry()})()
  }catch(e){
    mine(()=>{
      if(!e?.wallet)console.warn(e)
      failTry(walletStops[e?.wallet]??silent)
    })()
  }
}
$('wallet').onclick=()=>{me.open=!me.open;drawTry()}
$('connect').onclick=()=>startTry('wallet')
