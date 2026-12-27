import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8')
const plan=rows=>JSON.parse(JSON.stringify(vm.runInNewContext(read('solver.js')+read('own.js')+';ownPlan')(rows.map(([from,to,sum])=>({from,to,sum})))))
test('two circles through one shared bill',()=>{
  const p=plan([['Baker','Farmer','300'],['Farmer','Mechanic','380'],['Mechanic','Baker','400'],['Mechanic','Tailor','100'],['Tailor','Farmer','80']])
  assert.deepEqual([p.total,p.left,p.loops.length],[1260,120,2])
  assert.deepEqual(p.after,[0,0,100,20,0])
  assert.deepEqual([p.cash,p.payments],[[0,0,120,0],[{bill:2,amount:100},{bill:3,amount:20}]])
})
test('Anna, Jessica and John need $30 for the last $40, in the right order',()=>{
  const p=plan([['Jessica','John','980'],['Anna','Jessica','1000'],['John','Anna','970']])
  assert.deepEqual([p.left,p.cash,p.payments],[40,[0,0,30],[{bill:1,amount:30},{bill:0,amount:10}]])
})
test('one person in two spellings, and sums as people type them',()=>{
  const p=plan([[' anna ','Bob','$1,000'],['bob','ANNA','1 200']])
  assert.deepEqual([p.names.length,p.left],[2,200])
})
test('no circle: names the bill that would close it, and it does',()=>{
  const rows=[['A','B','50'],['B','C','30'],['D','C','90']],p=plan(rows)
  assert.equal(p.loops.length,0)
  assert.deepEqual(p.missing,{debtor:2,creditor:0,amount:30})
  assert.equal(plan([...rows,['C','A','30']]).loops.length,1)
})
test('mistakes are marked and left out',()=>{
  const p=plan([['A','a','5'],['A','B','0'],['A','B','1.5'],['A','','5'],['','',''],['A','B','<b>']])
  assert.deepEqual(p.bad,{0:'self',1:'sum',2:'sum',3:'empty',5:'sum'})
  assert.equal(p.bills.length,0)
})
test('a seventh person is too many',()=>{
  assert.equal(plan([['A','B','1'],['C','D','1'],['E','F','1'],['G','A','1']]).tooMany,true)
})
test('rows copied from a spreadsheet',()=>{
  const paste=text=>JSON.parse(JSON.stringify(vm.runInNewContext(read('solver.js')+read('own.js')+';ownPaste')(text)))
  assert.deepEqual(paste('Who owes\tTo whom\tHow much\r\nMia\tLeo\t$1,200.00\r\nLeo\tMia\t1 000 €\r\n'),{rows:[{from:'Mia',to:'Leo',sum:'1,200'},{from:'Leo',to:'Mia',sum:'1 000'}],more:0})
  assert.deepEqual(paste('just a name').rows,[])
  assert.equal(paste('A;B;12.50').rows[0].sum,'12.50') // cents are not dropped, the form asks for whole dollars
  assert.deepEqual([paste('A\tB\t1\n'.repeat(11)).rows.length,paste('A\tB\t1\n'.repeat(11)).more],[8,3])
})
test('no one gains or loses, 500 random groups',()=>{
  let s=7
  const pick=n=>(s=Math.imul(s,48271)%2147483647,Math.abs(s)%n)
  for(let k=0;k<500;k++){
    const rows=[]
    while(rows.length<2+pick(7)){const a=pick(6),b=pick(6);if(a!==b)rows.push(['P'+a,'P'+b,String(1+pick(900))])}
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
