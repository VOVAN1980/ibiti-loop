// Entry point of web/live.js, the only network code of the page.
import deployment from '../deployments/testnet.json'
import { liveRound } from './live.mjs'

export const run = onStep => liveRound(deployment, onStep)
