import { Wallet } from 'ethers';

export default {
  solidity: '0.8.30',
  networks: {
    aula: {
      type: 'edr-simulated', chainType: 'l1', chainId: 31337,
      hardfork: 'shanghai', initialDate: '2026-10-19T09:00:00Z',
      throwOnTransactionFailures: false,
      throwOnCallFailures: true,
      // Cuentas efímeras de desarrollo; nunca se imprimen claves ni frases.
      accounts: Array.from({ length: 6 }, () => ({
        privateKey: Wallet.createRandom().privateKey,
        balance: 1000n * 10n ** 18n,
      })),
    },
  },
};
