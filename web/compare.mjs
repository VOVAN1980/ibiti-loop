import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import vm from 'node:vm'
const local=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const {simulate,snapshot}=vm.runInNewContext(local('engine.js')+';({simulate,snapshot})')
const source=process.argv[2]||'../target/loop-check'
for(const name of ['cafe.json','ring30.json','batch30.json']){
  const {loops,...expected}=JSON.parse(local(name))
  const model=simulate({...expected,loops},expected.before)
  const actual=JSON.parse(readFileSync(join(source,name),'utf8'))
  assert.deepEqual(actual,expected)
  assert.deepEqual(actual,JSON.parse(JSON.stringify(snapshot(model))))
  console.log(name,'matches contract export and reference fixture',String(model.total),'->',String(model.left))
}
