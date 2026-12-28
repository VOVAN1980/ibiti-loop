// Entry point of web/live.js, the only network code of the page.
import deployment from '../deployments/testnet.json'
import { liveRound, ownBills, rent as rentRound } from './live.mjs'
import { connect } from './wallet.mjs'
import { scValToNative } from '@stellar/stellar-sdk'
import { liveDay } from './day.mjs'

export const run = onStep => liveRound(deployment, onStep)
export const own = (bills, onStep) => ownBills(deployment, bills, onStep)
export const rent = (onStep, choice) => rentRound(deployment, onStep, choice)
export const anna = async (onStep, onAsk, signal) => liveRound(deployment, onStep, await connect(deployment.passphrase, onAsk, signal))
export const tap = (onStep, phone) => liveRound(deployment, onStep, null, phone)
export const month = (onStep, solve, choice) => liveDay(deployment, onStep, solve, scValToNative, choice)
