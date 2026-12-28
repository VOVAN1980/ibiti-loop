// How much money three firms need to begin with, if every invoice is paid in full,
// one after another, and money received is used again. No netting, no loans, no part
// payments. Tries every order. The page and README quote the result.
//
//   node web/cash.mjs
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const orders=list=>list.length?list.flatMap((x,i)=>orders(list.toSpliced(i,1)).map(rest=>[x,...rest])):[[]]
/** What all firms together must have before the first payment, for one order of `bills`. */
export function startingFunds(bills){
  const purse={},need={}
  for(const {debtor,creditor,amount} of bills){
    const short=Math.max(0,amount-(purse[debtor]??0))
    need[debtor]=(need[debtor]??0)+short
    purse[debtor]=(purse[debtor]??0)+short-amount
    purse[creditor]=(purse[creditor]??0)+amount
  }
  return Object.values(need).reduce((s,x)=>s+x,0)
}
export const everyOrder=bills=>orders(bills).map(order=>({order,funds:startingFunds(order)}))
export const cafe=JSON.parse(readFileSync(new URL('cafe.json',import.meta.url),'utf8')).before.map(b=>({debtor:b.debtor,creditor:b.creditor,amount:Number(b.remaining??b.amount)}))
if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
  const all=everyOrder(cafe)
  for(const {order,funds} of all)console.log(order.map(b=>b.debtor+' pays '+b.creditor+' $'+b.amount).join(', then ')+': $'+funds)
  console.log('The best order needs $'+Math.min(...all.map(x=>x.funds))+' to begin with. With netting first: $30.')
}
