// Entry point of web/live.js, the only network code of the page.
import deployment from '../deployments/testnet.json'
import { dates as datesRound, liveRound, ownBills } from './live.mjs'

export const run = onStep => liveRound(deployment, onStep)
export const own = (bills, onStep) => ownBills(deployment, bills, onStep)
export const dates = onStep => datesRound(deployment, onStep)
