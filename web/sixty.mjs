// How close does the solver come to the mathematical maximum on other networks?
// Sixty networks from the same generator, seeds 20261227 to 20261286.
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {synthetic} from './synthetic.mjs'
const solve=vm.runInNewContext(readFileSync(new URL('solver.js',import.meta.url),'utf8')+';solveNetwork')
const shares=Array.from({length:60},(_,i)=>{
  const r=solve(synthetic(20261227+i))
  return Number(r.netted*1000000n/r.upper)/10000
})
const average=shares.reduce((a,b)=>a+b)/shares.length
console.log('60 networks, share of the maximum cleared: '+average.toFixed(1)+'% on average, '+Math.min(...shares).toFixed(1)+'% at worst')
if(average<99||Math.min(...shares)<95)process.exit(1)
