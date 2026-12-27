// The visitor's own Varial wallet, called Freighter until October 2026, on the test network only. The page asks
// for the address and for signatures. It never sees a secret key.
import { getNetworkDetails, isConnected, requestAccess, signTransaction } from '@stellar/varial-sdk'

/** Why the round cannot go on. The page has words for every reason. */
const stop = (reason, detail = '') => Object.assign(Error('Wallet: ' + reason + ' ' + detail), { wallet: reason, detail })
const answered = result => {
  if (!result.error) return result
  if (result.error.code === -4 || /declin|reject|denied/i.test(result.error.message)) throw stop('declined')
  throw stop('failed', String(result.error.message ?? '').slice(0, 120))
}

async function testNetwork(passphrase) {
  const network = answered(await getNetworkDetails().catch(error => ({ error })))
  if (network.networkPassphrase !== passphrase) throw stop('network', network.network)
}

/**
 * Connects the wallet. `onAsk(n)` is called when it needs an answer, `onAsk(0)`
 * when it got one. After `signal` is aborted no answer is used any more.
 */
export async function connect(passphrase, onAsk, signal) {
  const stopped = new Promise((_, fail) => signal.addEventListener('abort', () => fail(stop('stopped'))))
  stopped.catch(() => {})
  if (!(await isConnected()).isConnected) throw stop('missing')
  let count = 0
  const asking = async question => {
    onAsk(++count)
    try {
      return answered(await Promise.race([question(), stopped]))
    } finally {
      onAsk(0)
    }
  }
  const { address } = await asking(requestAccess)
  if (!address) throw stop('failed')
  await testNetwork(passphrase)
  return {
    publicKey: () => address,
    async approve(xdr) {
      if (signal.aborted) throw stop('stopped')
      await Promise.race([testNetwork(passphrase), stopped]) // it may have been switched meanwhile
      const { signedTxXdr, signerAddress } = await asking(() => signTransaction(xdr, { networkPassphrase: passphrase, address }))
      if (!signedTxXdr) throw stop('failed')
      if (signerAddress && signerAddress !== address) throw stop('account')
      return signedTxXdr
    },
  }
}
