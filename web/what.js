// "What is it?" as six frames of the film: one picture, one thought. The words are
// the ones that made the owner of the project say "now I understand".
const at=(x,y,k,inside)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+inside+'</g>'
const portrait=(who,mood='happy')=>'<circle r="62" fill="'+(mood==='happy'?'#159574':'#f0a020')+'"/><image href="'+faces[who+'-'+mood]+'" x="-58" y="-58" width="116" height="116" style="clip-path:circle(50%)"/>'
const arrowTo=(d,color='#159574')=>'<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="4" marker-end="url(#ok)"/>'
const loopSign='<path fill="none" stroke="#7ea2ff" stroke-width="5.600" stroke-linecap="round" d="M17 14C3 -4 -3 32 12 27C18 25 24 11 30 9C45 5 39 40 25 22"/><path fill="none" stroke="#68ebbe" stroke-width="5.600" stroke-linecap="round" d="M11 27C18 26 24 10 31 9"/>'
const frames=[
{picture:()=>[[62,48],[298,48],[62,164],[298,164]].map(([x,y])=>'<path d="M180 106L'+x+' '+y+'" stroke="#b9c8ee" stroke-width="4"/>').join('')+
  at(62,48,.62,portrait('anna'))+at(298,48,.62,portrait('john'))+at(62,164,.62,portrait('jessica'))+at(298,164,1.2,shop('#7a3fd0'))+
  '<rect x="112" y="58" width="136" height="96" rx="16" fill="#121f3a"/>'+at(146,66,1.65,loopSign)+'<text x="180" y="143" class="ibiti">IBITI Loop</text>',
 line:['An automated system in which companies settle what they owe each other, on the Stellar blockchain','Автоматизированная система взаиморасчётов между предприятиями на блокчейне Stellar'],
 more:['On the agreed date, the system finds cycles of obligations and automatically executes netting. Soroban verifies the conditions of each operation.','В согласованный день система находит замкнутые цепочки обязательств и автоматически проводит взаимозачёт. Soroban проверяет условия каждой операции.']},
{picture:()=>at(66,100,.8,portrait('jessica'))+at(294,100,.8,portrait('anna'))+
  '<rect x="128" y="36" width="104" height="134" rx="9" fill="#fff" stroke="#b9c3d4" stroke-width="3"/><text x="180" y="82" class="sum">'+money(1000)+'</text><path d="M144 106h72" stroke="#dbe1ed" stroke-width="4"/><text x="180" y="146" class="sign">✓ ✓</text>',
 line:['Both parties confirm the invoice','Обе стороны подтверждают счёт'],
 more:['Jessica: “Anna owes me $1,000.” Anna: “Yes, that’s right.”','Джессика: «Анна должна мне $1\u00a0000». Анна: «Да, верно».']},
{picture:()=>arrowTo('M210 58Q262 74 276 112')+arrowTo('M246 172Q180 190 116 172')+arrowTo('M84 112Q98 74 148 58')+
  at(180,48,.62,portrait('anna'))+at(290,156,.62,portrait('jessica'))+at(70,156,.62,portrait('john'))+'<text x="180" y="138" class="off">−$970</text>',
 line:['$2,910 cleared through netting','$2 910 погашено взаимозачётом'],
 more:['Each of the three invoices is reduced by $970. No funds are transferred between participants.','Каждый из трёх счетов уменьшился на $970. Между участниками средства не переводились.']},
{picture:()=>arrowTo('M118 100H232')+at(66,100,.8,portrait('anna'))+at(294,100,.8,portrait('jessica'))+at(174,100,1,note(30)),
 line:['Direct payment of remaining balances','Оплата остатка напрямую'],
 more:['Anna transfers her $30 to Jessica, who sends $10 of that amount to John. Funds move between participants’ wallets.','Анна перечисляет Джессике свои $30. Из этой суммы Джессика перечисляет $10 Джону. Средства идут между кошельками участников.']},
{picture:()=>{
  const spots=[[52,48],[180,24],[308,48],[52,162],[180,184],[308,162]]
  return spots.map(([x,y])=>'<path d="M180 108L'+x+' '+y+'" stroke="#b9c8ee" stroke-width="3"/>').join('')+
    spots.map(([x,y])=>at(x,y,1,'<rect x="-25" y="-18" width="50" height="33" rx="5" fill="#2456de"/><rect x="-20" y="-13" width="40" height="23" rx="2" fill="#e2e9ff"/><path d="M-13 21h26" stroke="#2456de" stroke-width="5" stroke-linecap="round"/>')).join('')+
    // Blocks that hang together, each with a confirmed record.
    '<path d="M124 105H236" stroke="#2456de" stroke-width="7"/>'+[124,180,236].map(x=>'<rect x="'+(x-21)+'" y="84" width="42" height="42" rx="9" fill="#121f3a" stroke="#fff" stroke-width="3"/><path d="M'+(x-9)+' 105l6 7 12-14" fill="none" stroke="#68ebbe" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>').join('')},
 line:['Why Stellar?','Почему Stellar?'],
 more:['Stellar maintains a shared, verifiable record of confirmed invoices. Soroban smart contracts enforce signatures, amounts, due dates and permissions, execute netting, and make every settlement independently verifiable.','Stellar хранит подтверждённые предприятиями обязательства. Смарт-контракты Soroban проверяют подписи, суммы, сроки и разрешения, выполняют взаимозачёт и фиксируют результат в блокчейне. Каждую операцию можно независимо проверить.']},
{dark:true,picture:()=>'<text x="180" y="92" class="owed">'+money(2950)+'</text><path d="M74 78L286 62" stroke="#ff8f82" stroke-width="7" stroke-linecap="round"/>'+at(180,152,1.25,note(30)),
 line:['$2,950 in obligations settled using Anna’s $30','$2 950 обязательств погашено с $30 Анны'],
 more:['Netting clears $2,910. The remaining $40 is paid in two transfers of $30 and $10 using Anna’s original $30. No loan needed.','Взаимозачёт погасил $2 910. Остальные $40 это два платежа, $30 и $10, из исходных $30 Анны. Без кредита.']}
]
function drawWhat(){
  $('what').innerHTML=frames.map(({picture,line,more,dark})=>'<article'+(dark?' class="night"':'')+'><svg viewBox="0 0 360 214" aria-hidden="true">'+picture()+'</svg><h3>'+tr(...line)+'</h3><p>'+tr(...more)+'</p></article>').join('')
}
