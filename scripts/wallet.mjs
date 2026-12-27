// The visitor's own Varial wallet, called Freighter until October 2026, on the test network only. The page asks
// for the address and for signatures. It never sees a secret key.
import { getNetworkDetails, isConnected, requestAccess, signTransaction } from '@stellar/varial-sdk'

/** Why the round cannot go on: missing, declined, network, account, other. */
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

/** Connects the wallet. `onAsk(n)` is called when it needs an answer, `onAsk(0)` when it got one. */
export async function connect(passphrase, onAsk) {
  if (!(await isConnected()).isConnected) throw stop('missing')
  let count = 0
  const asking = async question => {
    onAsk(++count)
    try {
      return answered(await question())
    } finally {
      onAsk(0)
    }
  }
  const { address } = await asking(requestAccess)
  if (!address) throw stop('declined')
  await testNetwork(passphrase)
  return {
    publicKey: () => address,
    async approve(xdr) {
      await testNetwork(passphrase) // it may have been switched meanwhile
      const { signedTxXdr, signerAddress } = await asking(() => signTransaction(xdr, { networkPassphrase: passphrase, address }))
      if (!signedTxXdr) throw stop('declined')
      if (signerAddress && signerAddress !== address) throw stop('account')
      return signedTxXdr
    },
  }
}
