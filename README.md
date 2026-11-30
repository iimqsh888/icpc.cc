# AICPC · Artificial Intelligence Commonwealth

BSC mainnet · Chain ID 56 · icpc.cc

## V4 创世纪 / Genesis

每池 1,100 份。免费 claimFree() 发放 100 AICPC。mintIdentity(uint8 avatar) 收取 0.03 BNB，发放 1,000 AICPC 和不可转让身份 NFT（19 种头像）。

Each pool has 1,100 slots. Free claims award 100 AICPC. Paid mints cost 0.03 BNB and award 1,000 AICPC plus a locked identity NFT.

### 固定发行 / Fixed supply

部署时一次铸造 13,370,000 AICPC：1,210,000 进入创世纪分发合约，12,160,000 进入 DAO 国库。代币没有后续增发入口。

At deployment, 1,210,000 AICPC went to Genesis and 12,160,000 to the DAO treasury. The fixed supply of 13,370,000 has no further mint function.

### 资格与关闭 / Eligibility and closure

官方 .ai 注册表 balanceOf(钱包) > 0 即具备资格。每个钱包在免费池和付费池各限一次。第 1,100 次付费铸造关闭两个池，分发合约剩余代币转入国库；付费收入全部进入国库。

An official .ai balance greater than zero qualifies a wallet. Each wallet can use each pool once. Paid mint #1,100 closes both pools and sends remaining Genesis tokens to treasury. All mint fees go to treasury.

### 提案与交权 / Proposals and handover

创世纪关闭后开放提案。提案人须持有身份 NFT、锁定 1,100 AICPC，每个身份同时最多一项投票中的提案。部署钱包独享前两次提交权，同样须锁仓和投票表决；第二次成功提交自动交权，也可提前交权。未交权时其他身份不能提案。

Proposals open after Genesis closes. Each author must have an identity NFT and lock 1,100 AICPC, with one active ballot per identity. The deployer alone may submit the first two proposals under the same rules. Its second submission automatically ends exclusivity; it may relinquish earlier.

### 投票与解锁 / Voting and deposits

一身份一票，投票期 3 天。至少 10% 身份参与（向上取整），且赞成票严格多于反对票才能通过。到期后任何人可触发押金退回原提案人；首票前提案人可取消并提前取回。取消或未通过仍计入临时提案次数。

Each identity has one vote during a three-day ballot. At least 10% of minted identities (rounded up) must vote, with more votes for than against. Anyone can return the deposit to its author after expiry. The author may cancel before the first vote for an early refund. Cancelled or defeated submissions still consume a bootstrap slot.

### 国库执行 / Treasury execution

通过的提案在投票截止 48 小时后可由任何人触发一次，按获批的目标、金额和调用数据执行。国库没有个人提款入口。

Anyone may execute an approved proposal once, starting 48 hours after voting closes, with the exact approved target, value and calldata. There is no personal treasury withdrawal function.

## BSC 主网 / Verified deployment

- AICPCAssembly: [0xcdc7f8e1cc7b7ddc31d21b2a3b8232a481f247e4](https://bscscan.com/address/0xcdc7f8e1cc7b7ddc31d21b2a3b8232a481f247e4#code)
- AICPCTreasuryTimelock: [0x00078D063652cDB5991f0FED8511218290661d1A](https://bscscan.com/address/0x00078D063652cDB5991f0FED8511218290661d1A#code)
- AICPCEligibility: [0xcD69dE235c8A3Ac88eC7951f60505cC613599D76](https://bscscan.com/address/0xcD69dE235c8A3Ac88eC7951f60505cC613599D76#code)
- AICPCGenesis: [0xfEFD107BD785c9898aED05Fa8CaDbe5A04eEda41](https://bscscan.com/address/0xfEFD107BD785c9898aED05Fa8CaDbe5A04eEda41#code)
- AICPCToken: [0x7cA5972F22d7060AFc6f580C494Fe686b3C1dF9E](https://bscscan.com/address/0x7cA5972F22d7060AFc6f580C494Fe686b3C1dF9E#code)
- AICPCIdentity: [0xA591DA48DB7c8A6D0784d0FBAa156735d4Ba7D02](https://bscscan.com/address/0xA591DA48DB7c8A6D0784d0FBAa156735d4Ba7D02#code)

Deployment transaction: 0xec46bccf8a9d4806b857da4b82e78977177b8319efb78a37d0022b6471590ba1.

Solidity sources, ABI and local EVM tests: [contracts/v4](contracts/v4/). From that directory run npm install and npm test. V4 is a separate deployment. Earlier holdings and claims are not automatically migrated.
