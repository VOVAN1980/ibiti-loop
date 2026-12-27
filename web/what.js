// "What is it?" as six frames of the film: one picture, one thought. The words are
// the ones that made the owner of the project say "now I understand".
const at=(x,y,k,inside)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+inside+'</g>'
const portrait=(who,mood='happy')=>'<circle r="62" fill="'+(mood==='happy'?'#159574':'#f0a020')+'"/><image href="'+faces[who+'-'+mood]+'" x="-58" y="-58" width="116" height="116" style="clip-path:circle(50%)"/>'
const arrowTo=(d,color='#159574')=>'<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="4" marker-end="url(#ok)"/>'
const loopSign='<path fill="none" stroke="#7ea2ff" stroke-width="5.600" stroke-linecap="round" d="M17 14C3 -4 -3 32 12 27C18 25 24 11 30 9C45 5 39 40 25 22"/><path fill="none" stroke="#68ebbe" stroke-width="5.600" stroke-linecap="round" d="M11 27C18 26 24 10 31 9"/>'
const frames=[
{picture:()=>at(62,120,.62,portrait('anna'))+at(298,120,.62,portrait('john'))+
  '<rect x="118" y="14" width="124" height="186" rx="16" fill="#121f3a"/><rect x="132" y="30" width="96" height="66" rx="9" fill="#1b2b4e"/>'+at(144,34,1.7,loopSign)+
  '<text x="180" y="120" class="ibiti">IBITI Loop</text><rect x="144" y="134" width="72" height="28" rx="14" fill="#68ebbe"/><rect x="140" y="176" width="80" height="12" rx="6" fill="#060b18"/>',
 line:['It is a machine that cancels debts going round in a circle','Это автомат, который убирает долги по кругу'],
 more:['We built it and put it on Stellar. Nobody has a key to it, not even us.','Мы его собрали и поставили в сеть Stellar. Ключа от него нет ни у кого, даже у нас.']},
{picture:()=>at(66,100,.8,portrait('jessica'))+at(294,100,.8,portrait('anna'))+
  '<rect x="128" y="36" width="104" height="134" rx="9" fill="#fff" stroke="#b9c3d4" stroke-width="3"/><text x="180" y="82" class="sum">'+money(1000)+'</text><path d="M144 106h72" stroke="#dbe1ed" stroke-width="4"/><text x="180" y="146" class="sign">✓ ✓</text>',
 line:['Who owes whom: both sign it','Кто кому должен, подписывают оба'],
 more:['Jessica: “Anna owes me $1,000.” Anna: “Yes, that’s right.”','Джессика: «Анна должна мне $1\u00a0000». Анна: «Да, верно».']},
{picture:()=>arrowTo('M210 58Q262 74 276 112')+arrowTo('M246 172Q180 190 116 172')+arrowTo('M84 112Q98 74 148 58')+
  at(180,48,.62,portrait('anna'))+at(290,156,.62,portrait('jessica'))+at(70,156,.62,portrait('john'))+'<text x="180" y="138" class="off">−$970</text>',
 line:['The machine takes $970 off all three at once','Автомат убирает $970 у всех троих сразу'],
 more:['No money is needed for that: each of them owes these $970 and is waiting for the same $970.','Деньги для этого не нужны: каждый должен эти $970 и сам ждёт столько же.']},
{picture:()=>arrowTo('M118 100H232')+at(66,100,.8,portrait('anna'))+at(294,100,.8,portrait('jessica'))+at(174,100,1,note(30)),
 line:['What is left is paid with money, from one to the next','Остаток платят деньгами, от одного к другому'],
 more:['Anna’s $30 go straight to Jessica. The money never passes through us.','$30 Анны идут прямо Джессике. Через нас деньги не проходят.']},
{picture:()=>{
  const spots=[[52,48],[180,24],[308,48],[52,162],[180,184],[308,162]]
  return spots.map(([x,y])=>'<path d="M180 108L'+x+' '+y+'" stroke="#b9c8ee" stroke-width="3"/>').join('')+
    spots.map(([x,y])=>at(x,y,1,'<rect x="-25" y="-18" width="50" height="33" rx="5" fill="#2456de"/><rect x="-20" y="-13" width="40" height="23" rx="2" fill="#e2e9ff"/><path d="M-13 21h26" stroke="#2456de" stroke-width="5" stroke-linecap="round"/>')).join('')+
    '<rect x="136" y="66" width="88" height="84" rx="9" fill="#fff" stroke="#2456de" stroke-width="4"/><path d="M152 66v84" stroke="#2456de" stroke-width="3"/><path d="M164 88h46M164 106h46M164 124h30" stroke="#9fb4e8" stroke-width="5" stroke-linecap="round"/>'},
 line:['And why Stellar?','А зачем Stellar?'],
 more:['The notebook with the debts is kept there, on many computers at once. Nobody can change it in secret: not John, and not we.','Там лежит тетрадь с долгами, сразу на многих компьютерах. Тайком её не подправит никто: ни Джон, ни мы.']},
{dark:true,picture:()=>'<text x="180" y="92" class="owed">'+money(2950)+'</text><path d="M74 78L286 62" stroke="#ff8f82" stroke-width="7" stroke-linecap="round"/>'+at(180,152,1.25,note(30)),
 line:['$2,950 of debt closed, with only $30','Закрыть $2\u00a0950 долгов, имея всего $30'],
 more:['Without a bank and without a loan.','Без банка и без кредита.']}
]
function drawWhat(){
  $('what').innerHTML=frames.map(({picture,line,more,dark})=>'<article'+(dark?' class="night"':'')+'><svg viewBox="0 0 360 214" aria-hidden="true">'+picture()+'</svg><h3>'+tr(...line)+'</h3><p>'+tr(...more)+'</p></article>').join('')
}
