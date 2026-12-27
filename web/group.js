// "How will firms use it?": a group of firms, from joining to the monthly clearing.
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
 [['They join the group','Вступают в группу'],['The organiser invites firms. Each one decides for itself.','Организатор приглашает фирмы. Каждая решает сама.']],
 [['They give permission','Дают разрешение'],['“My debts may be cancelled in a circle.” The firm decides how long this holds, and can take it back.','«Мои долги можно убирать по кругу». На какой срок, решает сама фирма. Разрешение можно забрать.']]]},
{when:['Every day','Каждый день'],picture:()=>line([90,72],[270,72],'#b9c8ee',4)+line([90,150],[270,150],'#b9c8ee',4)+
  at(62,72,1.15,shop('#7a3fd0'))+at(298,72,1.15,shop('#159574'))+at(62,154,1.15,shop('#d9820b'))+at(298,154,1.15,shop('#2456de'))+at(180,66,1.1,paper)+at(180,146,1.1,paper),
 steps:[
 [['They work as before','Работают как раньше'],['They buy from each other and send each other bills.','Покупают друг у друга и выставляют счета.']],
 [['They put the bills in','Вносят счета'],['Who owes whom, how much, and the day it must be paid. Both confirm.','Кто кому должен, сколько и к какому дню заплатить. Подтверждают оба.']]]},
{when:['Once a month','Раз в месяц'],picture:()=>ring(80,[[0,3],[3,6],[6,1],[1,4],[4,7],[7,2],[2,5],[5,0],[0,2],[4,6]],'#f0a020',3.5)+arrowTo('M158 100H196')+ring(280,[[0,2],[4,6],[5,7]],'#159574',4),
 steps:[
 [['Debts in a circle disappear','Долги по кругу исчезают'],['On the day the group agreed on, the program finds the circles and cancels these debts for everybody at once. Stellar checks signatures, permissions, amounts and dates.','В день, о котором договорилась группа, программа сама находит круги и убирает долги у всех сразу. Stellar проверяет подписи, разрешения, суммы и сроки.']],
 [['What is left is paid','Остаток платят деньгами'],['The firm pays it itself, or the program does it from the firm’s wallet, if the firm allowed that. Paying earlier is fine on any day.','Фирма платит сама. Или программа платит из её кошелька, если фирма это разрешила. Заплатить раньше можно в любой день.']]]}
]
const answers=[
{picture:()=>at(66,60,1.15,wallet('#7a3fd0'))+at(180,60,1.15,wallet('#159574'))+at(294,60,1.15,wallet('#d9820b')),
 line:['Where is the money?','Где лежат деньги?'],
 more:['Each firm has its own wallet and fills it with its own money. There is no common till. We give no loans and hold nobody’s money. Cancelling debts in a circle does not touch this money: it is needed only for what is left.','У каждой фирмы свой кошелёк, и пополняет она его сама. Общей кассы нет. Мы не даём кредитов и не держим чужих денег. Когда долги убирают по кругу, эти деньги не трогают: они нужны только на остаток.']},
{picture:()=>'<rect x="20" y="16" width="320" height="38" rx="9" fill="#ffdc9b"/><text x="180" y="43" class="bar">'+money(139528)+'</text><rect x="20" y="66" width="148" height="38" rx="9" fill="#18936f"/><text x="94" y="93" class="bar white">'+money(64691)+'</text>',
 line:['What do the firms gain?','Что получают фирмы?'],
 more:['They need less of their own money to close their debts. In our test 30 invented firms owed each other $139,528. After the circles were cancelled, $64,691 was left: each firm pays its part from its own wallet.','Чтобы закрыть долги, нужно меньше своих денег. В нашей пробе 30 выдуманных фирм были должны друг другу $139\u00a0528. Когда долги по кругу убрали, осталось $64\u00a0691: свою часть каждая фирма платит из своего кошелька.']},
{picture:()=>at(180,60,1.35,'<circle r="34" fill="#2456de"/><circle cy="-11" r="11" fill="#fff"/><path d="M-20 19c0-13 9-18 20-18s20 5 20 18z" fill="#fff"/>')+at(60,64,1.1,shop('#7a3fd0'))+at(300,64,1.1,shop('#d9820b')),
 line:['Who will be our customer?','Кто будет нашим клиентом?'],
 more:['The organiser of such a group: a trade association, a cooperative, a network of suppliers. One group can do this every month, for years, and invite new firms.','Организатор такой группы: торговая ассоциация, кооператив, сеть поставщиков. Одна группа может рассчитываться так каждый месяц, годами, и звать новые фирмы.']}
]
const ready=[
['Bills confirmed by both sides','Счета, которые подтверждают обе стороны'],
['Permission that can be taken back','Разрешение, которое можно забрать'],
['Cancelling debts in a circle','Программа убирает долги по кругу'],
['Today’s debt cannot be swapped for one of next summer','Сегодняшний долг нельзя вычеркнуть за счёт летнего'],
['The program pays what is left, if the firm allowed it','Программа платит остаток, если фирма разрешила'],
['A program that waits for the agreed day and does it all by itself','Программа, которая сама ждёт назначенного дня и всё делает']
]
const ahead=[
['Registration of real firms','Регистрация настоящих фирм'],
['A computer that never switches the program off: for now we start it ourselves','Компьютер, где программа включена всегда: пока мы запускаем её сами'],
['Managing a group: invite, accept, leave','Управление группой: пригласить, принять, выйти'],
['Filling the wallet with real money','Пополнение кошелька настоящими деньгами'],
['Connection to accounting programs','Связь с бухгалтерскими программами']
]
const secret=[
[['You cannot fake a bill','Подделать счёт нельзя'],['Both sides signed it. Change the amount, and it is refused.','Под ним подписи обоих. Поменял сумму, получил отказ.']],
[['You cannot wipe out your debt','Стереть свой долг нельзя'],['Only the one who waits for the money can forgive it.','Простить его может только тот, кто ждёт денег.']],
[['You cannot use a bill twice','Убрать один и тот же счёт дважды нельзя'],['It is closed, and everybody can see that.','Он уже закрыт, и это видно всем.']]
]
function drawGroup(){
  $('secret').innerHTML=secret.map(([head,body])=>card(tr(...head),tr(...body))).join('')
  let n=0
  $('phases').innerHTML=phases.map(({when,picture,steps})=>'<article><b class="when">'+tr(...when)+'</b><svg viewBox="0 0 360 204" aria-hidden="true">'+picture()+'</svg><ol>'+
    steps.map(([head,body])=>'<li><i>'+ ++n+'</i><div><h3>'+tr(...head)+'</h3><p>'+tr(...body)+'</p></div></li>').join('')+'</ol></article>').join('')
  $('answers').innerHTML=answers.map(({picture,line,more})=>'<article><svg viewBox="0 0 360 120" aria-hidden="true">'+picture()+'</svg><h3>'+tr(...line)+'</h3><p>'+tr(...more)+'</p></article>').join('')
  const list=(items,mark)=>'<ul>'+items.map(item=>'<li><i>'+mark+'</i>'+tr(...item)+'</li>').join('')+'</ul>'
  $('today').innerHTML='<article class="works"><h3>'+tr('Works today, with test money','Уже работает, с тестовыми деньгами')+'</h3>'+list(ready,'✓')+'</article><article><h3>'+tr('Next steps, not there yet','Следующие шаги, этого пока нет')+'</h3>'+list(ahead,'→')+'</article>'
}
