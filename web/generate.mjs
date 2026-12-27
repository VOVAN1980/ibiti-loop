import fs from 'node:fs'
import vm from 'node:vm'
import {fileURLToPath} from 'node:url'
import {synthetic} from './synthetic.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const solve=vm.runInNewContext(fs.readFileSync('solver.js','utf8')+';solveNetwork')
const seed=20261226
const before=synthetic(seed)
const r=solve(before)
const fixture={synthetic:true,seed,now:'1798272000',description:'Synthetic 30-firm example, USD units. All invoices due, consent active.',before,
  loops:r.loops,cuts:r.cuts,plan:r.plan,after:r.after,principalTransfers:[],maximumCirculation:String(r.upper),certificate:r.certificate}
fs.writeFileSync('network30.json',JSON.stringify(fixture,null,2)+'\n')
console.log('Synthetic',before.length,r.loops.length,r.total,r.netted,r.left,r.upper)
