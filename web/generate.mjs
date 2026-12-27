import fs from 'node:fs'
import vm from 'node:vm'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const solve=vm.runInNewContext(fs.readFileSync('solver.js','utf8')+';solveNetwork')
const seed=20261226
let state=seed
const pick=n=>Math.floor((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296*n)
const before=[],seen=new Set()
function add(u,v){
  if(u===v||seen.has(u*30+v))return
  seen.add(u*30+v)
  const amount=60+pick(1800)+pick(600)+(pick(7)===0?pick(4500):0)
  before.push({id:'N'+before.length,debtor:'F'+u,creditor:'F'+v,remaining:String(amount),
    due:String(1798272000-pick(45)*86400),asset:'DEMO_USD',eligible:true})
}
// Sparse overlapping trade groups. F26, F27 only pay. F28, F29 only receive.
for(let i=0;i<26;i++){
  add(i,(i+1+pick(4))%26)
  add((i+1+pick(6))%26,i)
}
for(const i of [26,27,28,29])for(let j=0;j<3;j++){
  const peer=(i*3+j*5)%26
  if(i<28)add(i,peer);else add(peer,i)
}
while(before.length<96)add(pick(26),pick(26))
const r=solve(before)
const fixture={synthetic:true,seed,now:'1798272000',description:'Synthetic 30-firm example, USD units. All invoices due, consent active.',before,
  loops:r.loops,cuts:r.cuts,plan:r.plan,after:r.after,principalTransfers:[],maximumCirculation:String(r.upper),certificate:r.certificate}
fs.writeFileSync('network30.json',JSON.stringify(fixture,null,2)+'\n')
console.log('Synthetic',before.length,r.loops.length,r.total,r.netted,r.left,r.upper)
