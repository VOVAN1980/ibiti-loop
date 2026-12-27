import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8')
const fixture=JSON.parse(read('network30.json'))
const solve=vm.runInNewContext(read('solver.js')+';solveNetwork')
function validate(before){
 const result=solve(before), map=new Map(before.map((r,i)=>[r.id,i]))
 const remain=before.map(r=>BigInt(r.remaining))
 let gross=0n,bound=0n
 const net=new Map(),prices=result.certificate.potentials
 for(const [i,r] of before.entries()){
   const value=BigInt(result.certificate.flow[i])
   const capacity=r.eligible?remain[i]:0n
   assert(value>=0n&&value<=capacity)
   gross+=value
   net.set(r.debtor,(net.get(r.debtor)||0n)-value)
   net.set(r.creditor,(net.get(r.creditor)||0n)+value)
   bound+=capacity*BigInt(Math.max(0,1+prices[r.debtor]-prices[r.creditor]))
 }
 for(const v of net.values())assert.equal(v,0n)
 assert.equal(bound,gross)
 assert.equal(bound,result.upper)
 let cleared=0n
 for(const [k,loop] of result.loops.entries()){
   const idx=loop.map(id=>map.get(id))
   assert(idx.length>=2&&idx.length<=32)
   assert.equal(new Set(idx.map(i=>before[i].debtor)).size,idx.length)
   const cut=idx.map(i=>remain[i]).reduce((u,v)=>u<v?u:v)
   assert(cut>0n)
   assert.equal(cut.toString(),result.cuts[k])
   for(const [j,i] of idx.entries()){
     assert(before[i].eligible)
     assert.equal(before[i].creditor,before[idx[(j+1)%idx.length]].debtor)
     remain[i]-=cut
     cleared+=cut
   }
 }
 assert(cleared<=bound)
 assert.equal(cleared,result.netted)
 assert.equal(String(remain),String(result.after.map(r=>r.remaining)))
 return result
}
test('synthetic 30, reproducible witness and upper bound',()=>{
 const r=validate(fixture.before)
 assert.equal(r.initial.size,30)
 assert.equal(r.before.length,96)
 assert.equal(r.upper,74837n)
 for(const k of ['loops','plan','cuts','after','certificate'])assert.equal(JSON.stringify(r[k]),JSON.stringify(fixture[k]))
})
test('unilateral and ineligible debts cannot be cleared',()=>{
 const b=JSON.parse(read('cafe.json')).before
 assert.equal(validate(b.slice(0,2)).netted,0n)
 b[1].eligible=false
 assert.equal(validate(b).netted,0n)
})
test('exact arithmetic for large obligations',()=>{
 const b=JSON.parse(read('cafe.json')).before
 for(const r of b)r.remaining=String(BigInt(r.remaining)*10n**20n)
 assert.equal(validate(b).netted,2910n*10n**20n)
})
test('250 deterministic small networks vs exhaustive enumeration',()=>{
 let seed=127
 const rnd=n=>Math.floor((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296*n)
 for(let z=0;z<250;z++){
   const b=Array.from({length:7},(_,i)=>{
     const u=rnd(4),v=(u+1+rnd(3))%4
     return {id:String(i),debtor:'F'+u,creditor:'F'+v,remaining:String(1+rnd(2)),asset:'USD',eligible:true}
   })
   const d=[0,0,0,0]
   let best=0
   function visit(i,s){
     if(i===b.length){if(d.every(x=>x===0))best=Math.max(best,s);return}
     const r=b[i],u=+r.debtor[1],v=+r.creditor[1]
     for(let j=0;j<=Number(r.remaining);j++){
       d[u]-=j;d[v]+=j;visit(i+1,s+j);d[u]+=j;d[v]-=j
     }
   }
   visit(0,0)
   assert.equal(validate(b).upper,BigInt(best))
 }
})
