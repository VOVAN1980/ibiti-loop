// "Nobody presses a button": one month of Anna, Jessica and John. They sign their
// bills and a day. Then the calendar runs, and the program does the rest.
const monthSteps=['opened','refused','cleared','paid']
const monthText={
opened:[['Everybody signed the bills and the day','Все подписали счета и день зачёта'],['Each bill has its own date. The clearing day is 12 January.','У каждого счёта свой срок. День зачёта: 12 января.']],
refused:[['Somebody cannot wait: “Let’s do it today!”','Кто-то торопится: «Давайте сегодня!»'],['Refused! They agreed on 12 January.','Отказано! Договорились на 12 января.'],['Will it work?','Получится ли?']],
cleared:[['12 January: the circle is gone','12 января: круг исчез'],['The program found it by itself and took $970 off all three bills.','Программа сама нашла его и убрала $970 из всех трёх счетов.'],['The program waits for its day.','Программа ждёт своего дня.']],
paid:[['13 January: the rest is paid','13 января: остаток заплачен'],['Anna’s $30 went to Jessica, $10 of them on to John. All three had allowed this beforehand, up to $100.','$30 Анны ушли Джессике, $10 из них Джону. Все трое разрешили это заранее, не больше $100.'],['From their own wallets, with their permission.','Из своих кошельков, с их разрешения.']]
}
const monthCaptions={
idle:['Three bills, three dates. On 12 January the program will look for circles by itself.','Три счёта, три срока. 12 января программа сама поищет круги.'],
opened:['Everybody signed. From now on nobody presses anything.','Все подписали. Дальше никто ничего не нажимает.'],
refused:['Before the day nobody gets through. The calendar goes on…','Раньше дня не пройдёт никто. Календарь идёт дальше…'],
cleared:['The day has come, and the circle is gone. No money moved.','День настал, и круг исчез. Деньги не двигались.'],
paid:['Everybody is even! Nobody pressed anything. And $500 Jessica will give John in summer, as agreed.','Все в расчёте! Никто ничего не нажимал. А $500 Джессика отдаст Джону летом, как договорились.']
}
const month={state:'idle',steps:{},day:0,seconds:0,timer:0}
const monthBills=[[0,1,1000,1],[1,2,980,7],[2,0,970,12]]
/** Which day the calendar shows. The ledger decides: the 12th ends only when the program is done. */
function monthDay(){
  const {opened,cleared,paid}=month.steps
  if(paid)return 13
  if(cleared)return 12
  if(!opened)return month.state==='idle'||month.state==='failed'?0:1
  return Math.max(1,Math.min(12,1+Math.floor((Date.now()/1000+month.offset-opened.start)/opened.day)))
}
function drawCalendar(){
  const day=month.day
  $('calendar').innerHTML='<text x="22" y="24" class="title">'+tr('JANUARY','ЯНВАРЬ')+'</text>'+Array.from({length:13},(_,i)=>{
    const n=i+1,x=20+i*46.4,due=monthBills.find(b=>b[3]===n),clearing=n===12
    return '<g transform="translate('+x+' 36)" class="'+(n===day?'now':n<day?'gone':'')+(clearing?' clearing':'')+'"><rect width="42" height="52" rx="9"/><text x="21" y="33">'+n+'</text>'+(due?'<circle cx="21" cy="44" r="3.500"/>':'')+'</g>'
  }).join('')+monthBills.map(([from,,sum,n])=>'<text x="'+Math.min(560,Math.max(66,20+(n-1)*46.4+21))+'" y="110" class="due">'+tr(...people[from].name)+' '+money(sum)+'</text>').join('')+
  '<text x="551" y="24" class="mark">'+tr('clearing day','день зачёта')+'</text>'
}
function drawMonth(){
  const step=monthSteps.filter(n=>month.steps[n]).at(-1)??'idle',busy=month.state==='running',done=month.state==='done'
  const cleared=step==='cleared'||step==='paid',paid=step==='paid',open=paid?[0,0,0]:cleared?[30,10,0]:[1000,980,970],cash=paid?[0,20,10]:[30,0,0]
  month.day=monthDay()
  const spots=[[90,226],[320,226],[550,226]],chip=[[205,214],[435,214],[320,352]]
  const bill=(sum,[x,y])=>'<g transform="translate('+x+' '+y+')" class="'+(!sum?'done':cleared?'less':'')+'"><rect x="-49" y="-20" width="98" height="40" rx="12"/><text y="8">'+(sum?'':'✓ ')+money(sum)+'</text></g>'
  const way=(d,sum)=>'<path class="way'+(!sum?' done':cleared?' less':'')+'" d="'+d+'"/>'
  $('monthPicture').innerHTML='<title id="monthAlt">'+tr('A calendar of January and three bills in a circle: Anna owes Jessica $1,000 by the 1st, Jessica owes John $980 by the 7th, John owes Anna $970 by the 12th, the clearing day.','Календарь января и три счёта по кругу: Анна должна Джессике $1 000 до 1-го, Джессика Джону $980 до 7-го, Джон Анне $970 до 12-го, в день зачёта.')+'</title><g id="calendar"></g>'+
    way('M150 214H262',open[0])+way('M380 214H492',open[1])+way('M530 330Q520 352 480 352H160Q108 352 98 332',open[2])+
    people.map((p,i)=>'<g transform="translate('+spots[i]+')"><circle r="50" fill="'+(cleared?'#159574':'#f0a020')+'"/><image href="'+faces[p.key+(cleared?'-happy':'-worry')]+'" x="-47" y="-47" width="94" height="94" style="clip-path:circle(50%)"/><text y="74" class="name">'+tr(...p.name)+'</text>'+pocket(money(cash[i]),cash[i],97)+'</g>').join('')+
    '<g class="bills">'+open.map((sum,i)=>bill(sum,chip[i])).join('')+'</g>'+
    '<g class="summer" transform="translate(435 268)"><rect x="-58" y="-24" width="116" height="48" rx="12"/><text y="-3">$500</text><text y="15" class="small2">'+tr('in summer','летом')+'</text></g>'+
    (step==='refused'&&month.day<9?'<g class="no" transform="translate(320 150) rotate(-4)"><rect x="-108" y="-26" width="216" height="52" rx="12"/><text y="10">'+tr('TOO EARLY','ЕЩЁ РАНО')+'</text></g>':'')
  drawCalendar()
  $('proofs').innerHTML=receipt(proof.autoEarly,tr('too early, refused','раньше дня, отказано'))+', '+receipt(proof.auto,tr('circle cleared','круг убран'))+', '+receipt(proof.autoPaid,tr('rest paid','остаток заплачен'))
  $('monthCaption').textContent=tr(...monthCaptions[step])
  const left=12-month.day
  $('monthHead').textContent=done?tr('It did everything by itself','Всё сделала сама'):busy?!month.steps.opened?tr('They are signing…','Подписывают…'):cleared?tr('Now the rest…','Теперь остаток…'):left>0?tr('Days until the clearing: ','До зачёта дней: ')+left:tr('12 January. The program is at work…','12 января. Программа работает…'):tr('Let the calendar run','Запустите календарь')
  $('monthRun').disabled=busy
  $('monthRun').textContent=busy?tr('Nothing to press now','Нажимать больше нечего'):done?tr('Once more','Ещё раз'):tr('Sign and wait for 12 January','Подписать и ждать 12 января')
  $('monthNote').innerHTML=done?tr('Done in '+month.seconds+' seconds, a day lasted two. Open the receipts: they come from Stellar.','Готово за '+month.seconds+' с, один день длился две секунды. Откройте чеки: они из сети Stellar.'):tr('About a minute. One day lasts two seconds here. Test money.','Около минуты. Один день здесь длится две секунды. Деньги тестовые.')
  $('monthSteps').innerHTML=stepList(monthSteps,monthText,month)
  $('monthProblem').hidden=month.state!=='failed'
  $('monthProblem').innerHTML=month.state==='failed'?tr(...silent)+receipt(proof.auto,tr('Our recorded clearing','Наш записанный зачёт')):''
}
$('monthRun').onclick=async()=>{
  Object.assign(month,{state:'running',steps:{},offset:0})
  drawMonth()
  inView($('monthPicture'))
  clearInterval(month.timer)
  month.timer=setInterval(()=>{if(monthDay()!==month.day)drawMonth()},250)
  try{
    await loadLive()
    await IBITILive.month((name,data)=>{
      if(name==='opened')month.offset=data.now-Date.now()/1000
      if(name==='cleared'&&data.open.join()!=='30,10,0,500'||name==='paid'&&data.open.join()!=='0,0,0,500')throw Error('Unexpected balances '+data.open)
      month.steps[name]=data
      month.seconds=Math.round(data.seconds)
      drawMonth()
    },solveNetwork)
    if(!month.steps.paid)throw Error('not finished')
    month.state='done'
  }catch(e){console.warn(e);month.state='failed'}
  clearInterval(month.timer)
  drawMonth()
}
