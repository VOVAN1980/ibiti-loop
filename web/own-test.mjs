import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8')
const page=vm.runInNewContext(read('solver.js')+read('own.js')+';({ownPlan,ownPaste,ownSum})')
const plain=x=>JSON.parse(JSON.stringify(x))
const rowsOf=list=>list.map(([from,to,sum])=>({from,to,sum}))
const plan=list=>plain(page.ownPlan(rowsOf(list)))
const paste=(rows,at,text)=>plain(page.ownPaste(rowsOf(rows),at,text))
test('two circles through one shared bill',()=>{
  const p=plan([['Baker','Farmer','300'],['Farmer','Mechanic','380'],['Mechanic','Baker','400'],['Mechanic','Tailor','100'],['Tailor','Farmer','80']])
  assert.deepEqual([p.total,p.left,p.loops.length],[126000,12000,2])
  assert.deepEqual(p.after,[0,0,10000,2000,0])
  assert.deepEqual([p.cash,p.payments],[[0,0,12000,0],[{bill:2,amount:10000},{bill:3,amount:2000}]])
})
test('Anna, Jessica and John need $30 for the last $40, in the right order',()=>{
  const p=plan([['Jessica','John','980'],['Anna','Jessica','1000'],['John','Anna','970']])
  assert.deepEqual([p.left,p.cash,p.payments],[4000,[0,0,3000],[{bill:1,amount:3000},{bill:0,amount:1000}]])
})
test('amounts as people write them, in several countries',()=>{
  const good={'1200':120000,'1,200':120000,'1.200':120000,'1 200':120000,'1\u00a0200,50':120050,'$1,234.56':123456,'€1.000,00':100000,'12,50':1250,'12.5':1250,'0,99':99,'1 000 €':100000,'999999.99':99999999,'1\'000':100000,'500 руб.':50000,'EUR 70':7000}
  for(const [text,cents] of Object.entries(good))assert.equal(page.ownSum(text),cents,text)
  for(const text of ['','0','0.00','-500','(500)','1,2,3','1,200,50','12.345,6.7','0.999','1.5.5','1000000','12x','ten','<b>9','1e5','12,5000'])assert(Number.isNaN(page.ownSum(text)),text)
})
test('one person in two spellings, long names stay different',()=>{
  assert.equal(plan([[' anna ','Bob','$1,000'],['bob','ANNA','1 200']]).names.length,2)
  const p=plan([['Northern Logistics GmbH','Baker','500'],['Baker','Northern Logistics Ltd','500']])
  assert.deepEqual([p.names.length,p.loops.length],[3,0])
})
test('no circle: names the bill that would close it, and it does',()=>{
  const rows=[['A','B','50'],['B','C','30'],['D','C','90']],p=plan(rows)
  assert.equal(p.loops.length,0)
  assert.deepEqual(p.missing,{debtor:2,creditor:0,amount:3000})
  assert.equal(plan([...rows,['C','A','30']]).loops.length,1)
})
test('mistakes are marked and left out',()=>{
  const p=plan([['A','a','5'],['A','B','0'],['A','B','1.555'],['A','','5'],['','',''],['A','B','<b>']])
  assert.deepEqual(p.bad,{0:'self',1:'sum',3:'empty',5:'sum'})
  assert.equal(p.bills[0].amount,155500) // 1.555 is one thousand, as in Germany
})
test('an empty form and too many people still give a complete plan',()=>{
  const none=plan([['','',''],['','','']]),many=plan([['A','B','2'],['B','A','3'],['C','D','1'],['E','F','1'],['G','H','1'],['I','J','1'],['K','L','1']])
  assert.deepEqual([none.payments,none.loops,none.cash],[[],[],[]])
  assert.deepEqual([many.tooMany,many.names.length,many.cuts,many.left],[true,12,[200],600])
})
test('rows copied from a spreadsheet',()=>{
  const none=[['','',''],['','','']]
  assert.deepEqual(paste(none,0,'Who owes\tTo whom\tHow much\r\nMia\tLeo\t$1,200.00\r\nLeo\tMia\t1 000 €\r\n'),{rows:[{from:'Mia',to:'Leo',sum:'$1,200.00'},{from:'Leo',to:'Mia',sum:'1 000 €'}],more:0})
  assert.equal(paste(none,0,'just a name'),null)
  assert.deepEqual(paste(none,0,'Lena,Paul,1200\nPaul,Lena,3'),{unread:true})
  assert.deepEqual(paste(none,0,'1\tLena\tPaul\t1200'),{unread:true})
  assert.equal(paste(none,0,'A\tB\t-500').rows[0].sum,'-500') // a credit is not a debt, the form marks it
  assert.deepEqual(paste([['A','B','1'],['','','']],1,'B\tA\t2').rows.map(r=>r.sum),['1','2']) // nothing typed is lost
  assert.deepEqual([paste(none,0,'A\tB\t1\n'.repeat(11)).rows.length,paste(none,0,'A\tB\t1\n'.repeat(11)).more],[8,3])
})
test('no one gains or loses, 500 random groups',()=>{
  let s=7
  const pick=n=>(s=Math.imul(s,48271)%2147483647,Math.abs(s)%n)
  for(let k=0;k<500;k++){
    const rows=[]
    while(rows.length<2+pick(7)){const a=pick(6),b=pick(6);if(a!==b)rows.push(['P'+a,'P'+b,((1+pick(90000))/100).toFixed(2)])}
    const p=plan(rows),net=Array(6).fill(0)
    p.bills.forEach((b,i)=>{const cut=b.amount-p.after[i];assert(cut>=0&&p.after[i]>=0);net[b.debtor]-=cut;net[b.creditor]+=cut})
    assert(net.every(x=>x===0))
    // The cash is enough at every moment, closes everything, and less would not do.
    const purse=[...p.cash],open=[...p.after]
    for(const {bill,amount} of p.payments){
      const {debtor,creditor}=p.bills[bill]
      purse[debtor]-=amount;purse[creditor]+=amount;open[bill]-=amount
      assert(purse[debtor]>=0)
    }
    assert(open.every(x=>x===0))
    p.cash.forEach((c,i)=>assert(!c||purse[i]===0))
    assert(p.loops.length?p.total-p.left<=p.most:p.missing)
  }
})
