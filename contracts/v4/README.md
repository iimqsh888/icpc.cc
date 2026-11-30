# AICPC Genesis and Assembly V4

Deploy AICPCAssembly directly from the intended bootstrap wallet with the official .ai ERC-721 registry as the only constructor argument. It creates the treasury, eligibility adapter, Genesis, token and identity NFT in one transaction. Direct deployment matters: a factory becomes the bootstrap proposer if it sends the creation transaction.

Fixed supply: the ERC-20 constructor mints 13,370,000 AICPC once. Genesis receives 1,210,000; treasury receives 12,160,000. No external mint, owner, proxy or pause role. The treasury accepts BNB and executes only the Assembly's approved calls. No personal withdrawal allowance.

Each eligible wallet (registry.balanceOf(wallet) > 0) has one free claim for 100 and one identity mint for 0.03 BNB plus 1,000 AICPC. Each pool is limited to 1,100. The last paid mint closes both, moves remaining Genesis tokens to treasury, and enables governance. Identity NFTs use 19 avatars and cannot be transferred.

The deployment wallet has exclusive submission of the first two proposals, subject to the same identity and locked 1,100-token requirements as later proposers. Every submitted proposal counts, including defeated or cancelled proposals. The second successful submission hands over automatically. The wallet can relinquish the special role earlier. If it neither submits twice nor relinquishes, other members cannot propose. A former deployer may then participate as an ordinary member.

One active ballot per identity. Three days voting; minimum turnout 10% of minted identities rounded up; strictly more yes than no. Treasury execution can be triggered by anyone 48 hours after voting closes, once, with the exact target/value/data approved. Deposits can be returned to their author by anyone after voting closes; the author may also cancel before the first vote and reclaim immediately. No special proposer execution privileges.

Run npm install and npm test. Local tests use a mock registry and Ganache. This creates a separate asset set; it does not migrate V1 or disable existing deployments. This release has not undergone an independent audit.
