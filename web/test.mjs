import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const {simulate,snapshot}=vm.runInNewContext(read('engine.js')+';({simulate,snapshot})')
for(const filename of ['cafe.json','batch30.json','ring30.json']){
 const sample=JSON.parse(read(filename))
 const {before,after}=sample
 test(filename+' agrees with the reference output',()=>{
   const r=simulate(sample,before.slice().reverse())
   assert.equal(JSON.stringify(snapshot(r).after),JSON.stringify(after))
   assert.equal(r.netted,before.length===3?2910n:30000n)
   assert.equal(r.left,before.length===3?40n:4350n)
   assert.deepEqual(r.initial,r.final)
 })
 test(filename+' rejects altered amounts even with equal net positions',()=>{
   const copy=structuredClone(before)
   for(const r of copy.slice(filename==='ring30.json'?0:-3))r.remaining=String(BigInt(r.remaining)+100n)
   assert.throws(()=>simulate(sample,copy),/mismatch/)
 })
 test(filename+' rejects excluded invoices',()=>{
   const c=structuredClone(sample)
   c.before.at(-1).eligible=false
   assert.throws(()=>simulate(c,c.before),/eligibility/)
 })
 test(filename+' rejects mixed assets',()=>{
   const c=structuredClone(sample)
   c.before.at(-1).asset='other'
   assert.throws(()=>simulate(c,c.before),/batch/)
 })
 test(filename+' rejects a broken last cycle',()=>{
   const c=structuredClone(sample)
   c.before.at(-1).creditor='other'
   assert.throws(()=>simulate(c,c.before),/order/)
 })
 test(filename+' rejects incorrect reference amount',()=>{
   const c=structuredClone(sample)
   c.plan.at(-1).reduceBy='1'
   assert.throws(()=>simulate(c,c.before),/plan/)
 })
}
test('32-firm limit',()=>{
 for(const n of [32,33]){
   const before=Array.from({length:n},(_,i)=>({id:'R'+i,debtor:'F'+i,creditor:'F'+((i+1)%n),remaining:'1',asset:'DEMO_USD',eligible:true}))
   const run=()=>simulate({before,plan:before.map(r=>({id:r.id,reduceBy:'1'}))},before)
   if(n===32)assert.equal(run().left,0n)
   else assert.throws(run,/length/)
 }
})
