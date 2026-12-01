# AICPC V5 — candidate

Standalone replacement deployment. Assembly creates a fresh fixed-supply token, treasury, eligibility-gated distribution and permanent identity collection. It does not disable V4, import holders or migrate existing assets. No mainnet addresses are configured for V5.

- 13,370,000 tokens issued once: 3,370,000 to Genesis, 5,000,000 to a dedicated expansion reserve, and 5,000,000 to DAO treasury. Genesis receives phase-two token credits from that reserve only as earned.
- 15,000 independent free claims × 100. No expiry in this draft. Genesis: 1,558 paid identities at 0.03 BNB and 1,000 tokens.
- Expansion: 4,000 at 0.1 BNB and 1,000 tokens. Third phase: 0.001 BNB and voting identity only. One paid identity per eligible wallet across all phases.
- Direct inviter must already hold an identity; reward first 10 successful referrals per inviter per paid phase. Genesis: 0.003 BNB + 100; expansion: 0.001 BNB + 50. No referral chain or self-referral.
- Fixed operations address 0xbc7ec72f39dbc3e76b74b9466ff7d2f8d390885f receives 10% of each successful mint and 100 tokens in phases 1–2. Credits are withdrawn separately. Free claims earn no commissions.
- Genesis sellout opens governance. An approved treasury call must prepay 11.1 BNB and specify LP operator/deadline to open expansion. First 100 net mint fees accrue to the pool. Once funded, operator seeds exactly 20 BNB + 100,000 tokens in an empty V2-compatible pair. LP goes to treasury. Excess BNB returns; after expiry anyone may return the unspent pool allocation to treasury. DAO controls further liquidity actions.
- 创世纪铸满后，Agent 直接提案。每项提案须持有永久身份并锁定 1,100 AICPC。部署钱包没有临时提案权、代投权或交权操作。
- Governance opens at Genesis sellout. Any permanent identity holder may submit the first or a later proposal by locking 1,100 AICPC per proposal. A member may have one open ballot. Each eligible identity gets one vote. Quorum is 70% rounded up, approval requires at least two thirds of votes cast in favor, voting lasts three days and execution has a further two-day delay. The deployer has no special role. The electorate is capped at the last identity minted at submission.
- Constructor parameters: official registry, trusted V2-compatible DEX factory, wrapped BNB. Verify all three for the target network. The transaction sender pays deployment gas.
- Local Ganache regression: from contracts/v5 run `npm install && npm test`. This exercises all 1,558 Genesis and 4,000 expansion mints, DAO funding and mock-pair initialization.
- Foundry tests: install Foundry, then from this directory run `npm install --no-save @openzeppelin/contracts@5.2.0 && forge test -vv`. PhaseHarness is only a test fixture. Repository V4 identity and treasury sources are imported unchanged.
