// "How will businesses use the system?": from joining a group to the monthly netting.
// Says openly which parts work today and which are the next steps.
const shop=color=>'<path d="M-24 -4V24H24V-4" fill="#fff" stroke="'+color+'" stroke-width="3.500"/><path d="M-30 -4L-23 -24H23L30 -4Z" fill="'+color+'"/><path d="M-10 -24L-12 -4M10 -24L12 -4" stroke="#fff" stroke-width="3"/><rect x="-15" y="6" width="12" height="18" fill="'+color+'"/><rect x="4" y="6" width="13" height="9" fill="'+color+'" opacity=".35"/>'
const paper='<rect x="-22" y="-29" width="44" height="58" rx="5" fill="#fff" stroke="#b9c3d4" stroke-width="3"/><path d="M-12 -15H12M-12 -4H6" stroke="#9fb4e8" stroke-width="4" stroke-linecap="round"/><text y="21" class="ticks">✓✓</text>'
const wallet=color=>'<rect x="-33" y="-22" width="66" height="46" rx="9" fill="'+color+'"/><path d="M-33 -8H33" stroke="#fff" stroke-width="3" opacity=".55"/><rect x="12" y="-2" width="24" height="15" rx="7" fill="#fff" stroke="'+color+'" stroke-width="3"/>'
const line=([x1,y1],[x2,y2],color,width)=>'<path d="M'+x1+' '+y1+'L'+x2+' '+y2+'" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round"/>'
const ring=(cx,links,color,width)=>{
  const dots=Array.from({length:8},(_,i)=>[cx+58*Math.cos(i*Math.PI/4),100+58*Math.sin(i*Math.PI/4)].map(Math.round))
  return links.map(([a,b])=>line(dots[a],dots[b],color,width)).join('')+dots.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="10" fill="#2456de"/>').join('')
}
const phases=[
{when:['Once','Один раз'],picture:()=>{
  const spots=[[56,52],[56,148],[180,170],[304,148],[304,52]]
  return spots.map(p=>line([180,82],p,'#b9c8ee',3)).join('')+
    at(56,52,.5,portrait('anna'))+at(304,52,.5,portrait('john'))+at(180,166,.5,portrait('jessica'))+at(56,148,1,shop('#7a3fd0'))+at(304,148,1,shop('#d9820b'))+
    '<circle cx="180" cy="66" r="33" fill="#2456de"/><circle cx="180" cy="55" r="11" fill="#fff"/><path d="M160 85c0-13 9-18 20-18s20 5 20 18z" fill="#fff"/><text x="180" y="20" class="role">'+tr('Organiser','Организатор')+'</text>'},
 steps:[
 [['Join a settlement group','Вступают в расчётную группу'],['An organiser invites businesses. Participation is voluntary.','Организатор приглашает предприятия. Участие добровольное.']],
 [['Configure settlement terms','Настраивают условия расчёта'],['Each business approves the clearing date, consent validity and permitted shifts in payment dates. Consent can be revoked. Automatic payments require a separate authorisation with a limit.','Предприятие подтверждает день взаимозачёта, срок действия согласия и допустимое изменение сроков оплаты. Разрешение можно отозвать. Для автоматических платежей требуется отдельное согласие с лимитом.']]]},
{when:['Every day','Каждый день'],picture:()=>line([90,72],[270,72],'#b9c8ee',4)+line([90,150],[270,150],'#b9c8ee',4)+
  at(62,72,1.15,shop('#7a3fd0'))+at(298,72,1.15,shop('#159574'))+at(62,154,1.15,shop('#d9820b'))+at(298,154,1.15,shop('#2456de'))+at(180,66,1.1,paper)+at(180,146,1.1,paper),
 steps:[
 [['Regular business operations','Обычная хозяйственная деятельность'],['Businesses buy from each other and issue invoices.','Предприятия покупают друг у друга и выставляют счета.']],
 [['Register invoices','Регистрируют счета'],['The creditor specifies the debtor, amount, currency and due date. The debtor confirms the terms.','Кредитор указывает должника, сумму, валюту и срок оплаты. Должник подтверждает условия.']]]},
{when:['Once a month','Раз в месяц'],picture:()=>ring(80,[[0,3],[3,6],[6,1],[1,4],[4,7],[7,2],[2,5],[5,0],[0,2],[4,6]],'#f0a020',3.5)+arrowTo('M158 100H196')+ring(280,[[0,2],[4,6],[5,7]],'#159574',4),
 steps:[
 [['Automatic netting','Автоматический взаимозачёт'],['On the agreed date, the scheduler finds eligible cycles of obligations. Soroban verifies the conditions and nets confirmed invoices.','В согласованный день планировщик находит допустимые циклы обязательств. Soroban проверяет условия и проводит взаимозачёт подтверждённых счетов.']],
 [['Payment of remaining balances','Погашение остатка'],['After the clearing day, the system can pay the balance from the debtor’s wallet directly to the creditor, given valid authorisation, sufficient funds and the approved limit. Otherwise it remains due. Voluntary payment can be made earlier.','После дня зачёта система может оплатить остаток из кошелька должника напрямую кредитору при действующем разрешении, достаточном балансе и соблюдении лимита. Иначе сумма остаётся к оплате. Добровольная оплата возможна заранее.']]]}
]
const answers=[
{picture:()=>at(66,60,1.15,wallet('#7a3fd0'))+at(180,60,1.15,wallet('#159574'))+at(294,60,1.15,wallet('#d9820b')),
 line:['Where are the funds held?','Где хранятся средства?'],
 more:['Each business holds and funds its own wallet. There is no common fund. Netting reduces obligations without transferring funds between participants. Funds are needed for remaining payments and network fees.','Каждое предприятие хранит и пополняет средства в собственном кошельке. Общего фонда нет. Взаимозачёт уменьшает обязательства без перевода средств между участниками. Деньги нужны для оплаты остатка и сетевых комиссий.']},
{picture:()=>'<rect x="20" y="16" width="320" height="38" rx="9" fill="#ffdc9b"/><text x="180" y="43" class="bar">'+money(139528)+'</text><rect x="20" y="66" width="148" height="38" rx="9" fill="#18936f"/><text x="94" y="93" class="bar white">'+money(64691)+'</text>',
 line:['Reduced liquidity requirements','Снижение потребности в ликвидности'],
 more:['In our Testnet example, 30 simulated businesses had 96 invoices totalling $139,528. Netting cleared $74,837 in four transactions. The remaining obligations total $64,691.','В тестовой сети 30 модельных предприятий имели 96 счетов на $139 528. Взаимозачёт погасил $74 837 в четырёх транзакциях. Остаток к оплате: $64 691.']},
{picture:()=>at(180,60,1.35,'<circle r="34" fill="#2456de"/><circle cy="-11" r="11" fill="#fff"/><path d="M-20 19c0-13 9-18 20-18s20 5 20 18z" fill="#fff"/>')+at(60,64,1.1,shop('#7a3fd0'))+at(300,64,1.1,shop('#d9820b')),
 line:['Target users','Целевые пользователи'],
 more:['Trade associations, cooperatives and supplier networks that arrange recurring settlements between businesses.','Торговые ассоциации, кооперативы и сети поставщиков, организующие регулярные взаиморасчёты между предприятиями.']}
]
const ready=[
['Invoices confirmed by both parties','Счета, подтверждённые обеими сторонами'],
['Revocable authorisation','Отзыв разрешения'],
['Multilateral netting','Многосторонний взаимозачёт'],
['Enforcement of due dates and permitted date shifts','Проверка сроков оплаты и допустимого сдвига'],
['Automatic payment within approved limits','Автоматическая оплата в пределах разрешения и лимита'],
['Settlement scheduler that runs independently of the browser','Планировщик расчётов, независимый от браузера']
]
const ahead=[
['Registration of real businesses, invitations and group management: the group model above describes intended use','Регистрация реальных предприятий, приглашения и управление группой: модель группы выше описывает предполагаемое использование'],
['Always-on scheduler hosting (currently runs locally)','Круглосуточное размещение планировщика (сейчас запускается локально)'],
['Funding wallets with real money','Пополнение кошельков реальными средствами'],
['Integration with accounting software','Интеграция с бухгалтерскими программами']
]
const secret=[
[['Integrity of confirmed invoices','Целостность подтверждённых счетов'],['Both parties approve the terms. The contract rejects unilateral alterations to the confirmed amount or date.','Условия утверждают обе стороны. Односторонняя подмена подтверждённой суммы или даты отклоняется контрактом.']],
[['Protection of obligations','Защита обязательств'],['A debtor cannot unilaterally reduce an outstanding debt. Adjustments outside settlement require creditor authorisation.','Должник не может произвольно уменьшить долг. Уменьшение остатка вне расчёта требует подтверждения кредитора.']],
[['Protection against duplicate netting','Защита от повторного зачёта'],['The contract uses the current outstanding balance and rejects further netting of fully settled invoices.','Контракт учитывает текущий непогашенный остаток и отклоняет повторный зачёт полностью закрытых счетов.']]
]
function drawGroup(){
  $('secret').innerHTML=secret.map(([head,body])=>card(tr(...head),tr(...body))).join('')
  let n=0
  $('phases').innerHTML=phases.map(({when,picture,steps})=>'<article><b class="when">'+tr(...when)+'</b><svg viewBox="0 0 360 204" aria-hidden="true">'+picture()+'</svg><ol>'+
    steps.map(([head,body])=>'<li><i>'+ ++n+'</i><div><h3>'+tr(...head)+'</h3><p>'+tr(...body)+'</p></div></li>').join('')+'</ol></article>').join('')
  $('answers').innerHTML=answers.map(({picture,line,more})=>'<article><svg viewBox="0 0 360 120" aria-hidden="true">'+picture()+'</svg><h3>'+tr(...line)+'</h3><p>'+tr(...more)+'</p></article>').join('')
  const list=(items,mark)=>'<ul>'+items.map(item=>'<li><i>'+mark+'</i>'+tr(...item)+'</li>').join('')+'</ul>'
  $('today').innerHTML='<article class="works"><h3>'+tr('Works today on Stellar Testnet','Уже работает в Stellar Testnet')+'</h3>'+list(ready,'✓')+'</article><article><h3>'+tr('Planned, not there yet','В планах, этого пока нет')+'</h3>'+list(ahead,'→')+'</article>'
}
