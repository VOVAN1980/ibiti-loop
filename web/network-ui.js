function drawNetwork(m,rows){
 const pts=Array.from({length:30},(_,i)=>[52+(i%6)*104+(Math.floor(i/6)%2?16:0),35+Math.floor(i/6)*68])
 const marks=new Set(m.before.map(e=>e.id))
 const nodes=new Set(m.before.map(e=>e.debtor))
 const num=id=>Number(id.slice(1))
 const paths=[...model.before].sort((a,b)=>Number(marks.has(a.id))-Number(marks.has(b.id))).map(e=>{
   const [x,y]=pts[num(e.debtor)],[X,Y]=pts[num(e.creditor)]
   const len=Math.hypot(X-x,Y-y),dx=(X-x)/len,dy=(Y-y)/len
   const hot=marks.has(e.id)
   const start=(x+dx*21)+' '+(y+dy*21),end=(X-dx*25)+' '+(Y-dy*25)
   const curve=' Q '+((X+x)/2-dy*18)+' '+((Y+y)/2+dx*18)+' '
   return '<path d="M'+start+curve+end+'" fill="none" '+(hot?'stroke="'+(done?'#159574':'#3560e5')+'" stroke-width="3" marker-end="url(#'+(done?'ok':'arrow')+')"':'stroke="#b5c5df" stroke-width="1.3" opacity=".58"')+'/>'
 }).join('')
 $('fullRing').innerHTML=paths+pts.map(([x,y],i)=>{
    const hot=nodes.has('F'+i)
    const color=done?'#08785f':'#224dcf'
    return '<g transform="translate('+x+' '+y+')"><circle r="21" fill="'+(hot?color:'white')+'" stroke="'+(hot?color:'#bbcbe0')+'" stroke-width="1.6"/><text y="6" style="fill:'+(hot?'white':'#455572')+'">F'+i+'</text></g>'
 }).join('')
 const route=rows.map(e=>e.debtor).concat(rows[0].debtor).join(' → ')
 $('desc').textContent=route
 // One business stands in a cycle once, so invoices and participants are equally many.
 $('explain').innerHTML=route+'<br>'+tr('This cycle: '+rows.length+' businesses × ','Этот цикл: '+rows.length+(/(^|[^1])[2-4]$/.test(rows.length)?' предприятия × ':' предприятий × '))+money(m.least)+' = <strong>'+money(BigInt(m.least)*BigInt(rows.length))+'</strong> '+(done?tr('netted','зачтено'):tr('eligible for netting','к зачёту'))
}
function computeDemo(){
 if(choice!==3){
   const r=simulate(examples[choice],examples[choice].before)
   const receipt=activeProof()
   if(receipt&&receipt.after.join()!==r.after.map(e=>e.remaining).join())throw Error('Testnet balance mismatch')
   if(receipt)r.after=r.after.map((e,i)=>({...e,remaining:receipt.after[i]}))
   return r
 }
 const r=solveNetwork(networkData.before)
 const evidence=native.network30
 if(activeProof()?.after.join()!==r.after.map(e=>e.remaining).join())throw Error('Network Testnet balance mismatch')
 if(r.cuts.join()!==evidence.cuts.join()||r.before.map(e=>e.remaining).join()!==evidence.before.join()||
   r.after.map(e=>e.remaining).join()!==evidence.after.join())throw Error('Network result differs from local Soroban replay')
 return r
}
function activeProof(){
 return ledger.runs[['cafe','batch30','ring30','network30'][choice]]
}
function showSource(){
 const run=activeProof(),proof=$('proof')
 const i=run.batches?.findIndex(b=>part<b.end)
 proof.hidden=false
 proof.href=receiptUrl(run.batches?run.batches[i].tx:run.tx)
 proof.textContent=run.batches?tr('Transaction ','Транзакция ')+(i+1)+tr(' of ',' из ')+run.batches.length+tr(' on Stellar',' в Stellar')+' ↗':tr('Transaction on Stellar ↗','Транзакция в Stellar ↗')
 $('dataLabel').innerHTML=tr('Transactions executed on Stellar Testnet. Network fee: ','Транзакции выполнены в Stellar Testnet. Сетевая комиссия: ')+Number(run.feeXlm).toLocaleString(ru?'ru-RU':'en-US',{maximumFractionDigits:4})+' XLM'+
   (run.batches?'<br>'+run.batches.map(b=>txAnchor(b.tx,tr('Cycles ','Циклы ')+(b.end-b.loops+1)+'–'+b.end)).join(' · '):'')
 $('footText').textContent=tr('Simulated businesses and test funds. This page replays a recorded run and sends no transactions.','Модельные предприятия и тестовые средства. Страница воспроизводит записанный запуск и не отправляет транзакций.')
}
/** Our receipt page asks Stellar itself and links to other explorers. */
function receiptUrl(url){
 const id=/^https:\/\/stellar\.expert\/explorer\/testnet\/tx\/([a-f0-9]{64})$/.exec(url)
 if(!id)throw Error('Unexpected explorer URL')
 return 'receipt.html#'+tr('en','ru')+'/'+id[1]
}
function txAnchor(url,caption){
 return '<a href="'+receiptUrl(url)+'" target="_blank" rel="noopener">'+caption+' ↗</a>'
}
