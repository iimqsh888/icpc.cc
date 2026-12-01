import fs from 'node:fs';import assert from 'node:assert/strict';
import solc from 'solc';import ganache from 'ganache';import {BrowserProvider,Contract,ContractFactory,ZeroAddress,ZeroHash,parseEther as E} from 'ethers';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const directory=path.dirname(fileURLToPath(import.meta.url));
process.chdir(path.resolve(directory, '../../..'));
const fixture='contracts/v5/test/LocalFixtures.sol';
const compiled=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:{[fixture]:{content:fs.readFileSync(fixture,'utf8')}},settings:{evmVersion:'shanghai',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object']}}}}),{import:p=>{for(const path of [p,'contracts/v5/node_modules/'+p,'contracts/v4/node_modules/'+p,'node_modules/'+p])if(fs.existsSync(path))return {contents:fs.readFileSync(path,'utf8')};return {error:p}}}));
const errors=(compiled.errors??[]).filter(e=>e.severity==='error');assert.deepEqual(errors.map(e=>e.formattedMessage),[]);
console.log('PASS compilation',solc.version());
const artifacts=Object.assign({},...Object.values(compiled.contracts));
const chain=ganache.provider({logging:{quiet:true},chain:{hardfork:'shanghai'},miner:{blockGasLimit:30_000_000}});
const provider=new BrowserProvider(chain);provider.pollingInterval=15;
const [owner,other,late]=await Promise.all([0,1,2].map(i=>provider.getSigner(i)));const addr=owner.address;
const attach=(name,address)=>new Contract(address,artifacts[name].abi,owner);
const deploy=async(name,...args)=>{const c=await new ContractFactory(artifacts[name].abi,artifacts[name].evm.bytecode.object,owner).deploy(...args);return c.waitForDeployment()};
const tx=async t=>(await t).wait();const bal=async a=>BigInt(await chain.request({method:'eth_getBalance',params:[a,'latest']}));
const jump=async s=>{await chain.request({method:'evm_increaseTime',params:[s]});await chain.request({method:'evm_mine',params:[]})};
try{
const ids=await deploy('Fixture'),factory=await deploy('Factory'),wrap=await deploy('Wrapper'),batch=await deploy('Batch');
const dao=await deploy('AICPCAssembly',ids.target,factory.target,wrap.target);
const g=attach('AICPCGenesis',await dao.genesis()),token=attach('AICPCToken',await dao.token()),nft=attach('AICPCIdentity',await g.identity()),treasury=attach('AICPCTreasuryTimelock',await dao.treasury());const ops=await g.OPERATIONS();
assert.equal(await token.totalSupply(),E('13370000'));assert.equal(await token.balanceOf(treasury.target),E('5000000'));const reserve=attach('AICPCExpansionReserve',await g.expansionReserve());assert.equal(await token.balanceOf(g.target),E('3370000'));assert.equal(await token.balanceOf(reserve.target),E('5000000'));await assert.rejects(reserve.pay.staticCall(addr,1n));
await assert.rejects(g.claimFree.staticCall());await tx(ids.qualify(addr));await tx(g.claimFree());await assert.rejects(g.claimFree.staticCall());
await tx(g.mintIdentity(1,5,ZeroAddress,{value:E('0.03')}));assert.equal(await token.balanceOf(addr),E('1100'));assert.equal(await nft.ownerOf(1),addr);await assert.rejects(nft.transferFrom.staticCall(addr,other.address,1));
await assert.rejects(treasury.execute.staticCall(addr,1,'0x'));console.log('PASS deployment, allocation, eligibility, NFT and treasury permissions');
async function batchMint(n,p,ref){const price=E(p===1?'0.03':'0.1');while(n>0){let k=Math.min(30,n);await tx(batch.join(k,ids.target,g.target,p,ref,{value:BigInt(k)*price,gasLimit:28_000_000}));n-=k}}
await batchMint(11,1,addr);assert.equal(await g.referrals(1,addr),10n);assert.equal(await g.tokenCredit(addr),E('1000'));assert.equal(await g.bnbCredit(addr),E('0.03'));assert.equal(await g.bnbCredit(ops),E('0.036'));assert.equal(await g.tokenCredit(ops),E('1200'));const old=await bal(other.address);await tx(g.withdrawCredit(other.address));assert.equal(await bal(other.address)-old,E('0.03'));assert.equal(await token.balanceOf(other.address),E('1000'));await assert.rejects(g.withdrawCredit.staticCall(addr));console.log('PASS referral cap, operations accrual, withdrawals');
await batchMint(1546,1,ZeroAddress);assert.equal(await g.phase(),2n);assert.equal(await g.identitiesMinted(),1558n);assert.equal(await token.balanceOf(reserve.target),E('5000000'));console.log('PASS actual 1558 genesis mints; expansion reserve untouched');
const data=g.interface.encodeFunctionData('fundExpansion',[addr,(await provider.getBlock('latest')).timestamp+30*86400]);await tx(token.approve(dao.target,E('2200')));
const prop=()=>dao.propose(g.target,E('11.1'),data,ZeroHash);
await tx(prop());await tx(dao.cancel(1));await tx(dao.refund(1));await tx(prop());assert.equal(await dao.bootstrapProposer(),ZeroAddress);await tx(dao.vote(2,true));await assert.rejects(dao.vote.staticCall(2,true));await tx(batch.vote(dao.target,2,0,155,{gasLimit:12_000_000}));
await assert.rejects(dao.execute.staticCall(2));await jump(3*86400+1);await tx(dao.refund(2));await assert.rejects(dao.execute.staticCall(2));await jump(2*86400);await tx(dao.execute(2));assert.equal(await g.poolBNB(),E('11.1'));await assert.rejects(dao.execute.staticCall(2));console.log('PASS governance deposit, cancellation, handover, 156 votes, timelock, treasury funding');
await batchMint(100,2,addr);assert.equal(await g.poolBNB(),E('20.09'));assert.equal(await g.tokenCredit(addr),E('500'));assert.equal(await g.bnbCredit(addr),E('0.01'));await assert.rejects(g.connect(other).initializePool.staticCall(1));await assert.rejects(g.initializePool.staticCall(124));const pre=await bal(treasury.target);await tx(g.initializePool(1));const pair=attach('Pair',await factory.pair());assert.equal(await token.balanceOf(pair.target),E('100000'));assert.equal(await wrap.balanceOf(pair.target),E('20'));assert.equal(await pair.balanceOf(treasury.target),123n);assert.equal(await bal(treasury.target)-pre,E('0.09'));await assert.rejects(g.initializePool.staticCall(1));console.log('PASS expansion rewards and mock DEX settlement, pair balances and treasury LP');
await batchMint(3900,2,ZeroAddress);assert.equal(await g.phase(),3n);assert.equal(await g.expansionMints(),4000n);await tx(g.releaseSurplus());assert.equal(await token.balanceOf(reserve.target),0n);assert.equal(await token.balanceOf(g.target),14999n*E('100')+await g.totalTokenCredit());await assert.rejects(g.releaseSurplus.staticCall());console.log('PASS actual 4000 expansion mints, reserve closeout and outstanding liabilities');
const h=await deploy('PhaseHarness',ids.target,addr);await tx(h.seedBoundary(5558,4000));await tx(ids.qualify(late.address));await tx(h.connect(late).mintIdentity(3,2,ZeroAddress,{value:E('0.001')}));assert.equal(await h.totalTokenCredit(),0n);assert.equal(await h.bnbCredit(ops),E('0.0001'));await assert.rejects(h.connect(late).mintIdentity.staticCall(3,2,ZeroAddress,{value:E('0.001')}));console.log('PASS phase 3 using seeded boundary');
}finally{await chain.disconnect()}
