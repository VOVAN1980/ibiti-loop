// The page's own solver, for Node.
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

export const solve = vm.runInNewContext(readFileSync(new URL('../web/solver.js', import.meta.url), 'utf8') + ';solveNetwork')
