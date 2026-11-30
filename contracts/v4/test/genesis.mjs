import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ganache from 'ganache';
import solc from 'solc';
import { BrowserProvider, Contract, ContractFactory, JsonRpcSigner, ZeroAddress, ZeroHash, id, parseEther } from 'ethers';

const sources = Object.fromEntries(
  ['src/AICPCAssembly.sol', 'src/AICPCEligibility.sol', 'src/AICPCTreasuryTimelock.sol', 'test/GenesisFixtures.sol'].map(file => [
    file, { content: fs.readFileSync(file, 'utf8') },
  ]),
);
const output = JSON.parse(solc.compile(JSON.stringify({
  language: 'Solidity',
  sources,
  settings: {
    evmVersion: 'shanghai',
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } },
  },
}), {
  import(file) {
    for (const candidate of [file, path.join('node_modules', file)]) {
      if (fs.existsSync(candidate)) return { contents: fs.readFileSync(candidate, 'utf8') };
    }
    return { error: 'Missing import: ' + file };
  },
}));
const errors = (output.errors ?? []).filter(diagnostic => diagnostic.severity === 'error');
assert.deepEqual(errors.map(error => error.formattedMessage), []);
const artifact = (file, name) => output.contracts[file][name];

const bootstrapRecipient = '0x19a00449a5af7a51279b401dfe3bf92cb90a2751';
const chain = ganache.provider({
  logging: { quiet: true },
  chain: { chainId: 97, hardfork: 'shanghai' },
  wallet: { unlockedAccounts: [bootstrapRecipient] },
});
const provider = new BrowserProvider(chain);
provider.pollingInterval = 50;

try {
  const [operator, standard, second, other] = await Promise.all(
    [0, 1, 2, 3].map(index => provider.getSigner(index)),
  );
  const [operatorAddress, standardAddress, secondAddress, otherAddress] = await Promise.all(
    [operator, standard, second, other].map(signer => signer.getAddress()),
  );
  async function deploy(file, name, ...args) {
    const { abi, evm } = artifact(file, name);
    const deployed = await new ContractFactory(abi, evm.bytecode.object, operator).deploy(...args);
    return deployed.waitForDeployment();
  }
  const send = async transaction => (await transaction).wait();
  const advance = async time => {
    await chain.request({ method: 'evm_increaseTime', params: [time] });
    await chain.request({ method: 'evm_mine', params: [] });
  };
  const recipient = new JsonRpcSigner(provider, bootstrapRecipient);
  const registry = await deploy('test/GenesisFixtures.sol','MockNFTCollection');
  const dao = await deploy('src/AICPCAssembly.sol','AICPCAssembly',await registry.getAddress());
  const attach = (name,address) => new Contract(address,artifact('src/'+name+'.sol',name).abi,operator);
  const genesis = attach('AICPCGenesis',await dao.genesis());
  const token = attach('AICPCToken',await dao.token());
  const treasury = attach('AICPCTreasuryTimelock',await dao.treasury());
  const treasuryAddress = await treasury.getAddress();
  const govAddress = await dao.getAddress();
  const genesisAddress = await genesis.getAddress();
  const deposit = parseEther('1100');
  const price = parseEther('0.03');
  const supply = parseEther('13370000');
  assert.equal(await token.totalSupply(),supply);
  assert.equal(await token.balanceOf(treasuryAddress),parseEther('12160000'));
  assert.equal(await token.balanceOf(genesisAddress),parseEther('1210000'));
  assert.equal(await token.balanceOf(operatorAddress),0n);
  assert.equal(token.interface.getFunction('mintGovernance'),null);
  assert.equal(treasury.interface.getFunction('withdrawBootstrapBNB'),null);
  await assert.rejects(treasury.execute.staticCall(operatorAddress,1,'0x'));
  await assert.rejects(genesis.claimFree.staticCall());
  const transfer = token.interface.encodeFunctionData('transfer',[otherAddress,123n]);
  const proposal = [await token.getAddress(),0n,transfer,ZeroHash];
  await assert.rejects(dao.propose.staticCall(...proposal));
  for(const signer of [operator,standard]){
    await send(registry.setBalance(await signer.getAddress(),1));
    await send(genesis.connect(signer).claimFree());
    await send(genesis.connect(signer).mintIdentity(5,{value:price}));
    assert.equal(await token.balanceOf(await signer.getAddress()),deposit);
    await assert.rejects(genesis.connect(signer).claimFree.staticCall());
    await assert.rejects(genesis.connect(signer).mintIdentity.staticCall(5,{value:price}));
  }
  const filler=await deploy('test/GenesisFixtures.sol','PoolFiller');
  for(let start=0;start<1098;start+=25){
    const count=Math.min(25,1098-start);
    await send(filler.fill(await registry.getAddress(),genesisAddress,start,count,true,{value:price*BigInt(count),gasLimit:25000000}));
  }
  assert.equal(await genesis.genesisClosed(),true);
  assert.equal(await token.balanceOf(genesisAddress),0n);
  assert.equal(await token.balanceOf(treasuryAddress),parseEther('12269800'));
  assert.equal(await genesis.treasuryReceived(),parseEther('33'));
  await assert.rejects(dao.propose.staticCall(...proposal));
  for(const signer of [operator,standard]) await send(token.connect(signer).approve(govAddress,deposit*4n));
  await assert.rejects(dao.connect(standard).propose.staticCall(...proposal));
  await send(dao.propose(...proposal));
  assert.equal(await token.balanceOf(operatorAddress),0n);
  await assert.rejects(dao.propose.staticCall(...proposal));
  await assert.rejects(dao.refund.staticCall(1));
  await send(dao.vote(1,true));
  await assert.rejects(dao.vote.staticCall(1,false));
  await assert.rejects(dao.cancel.staticCall(1));
  await assert.rejects(dao.connect(other).vote.staticCall(1,true));
  for(let start=0;start<109;start+=25) await send(filler.voteBatch(govAddress,1,start,Math.min(25,109-start)));
  await advance(3*86400);
  await send(dao.connect(other).refund(1));
  assert.equal(await token.balanceOf(operatorAddress),deposit);
  await assert.rejects(dao.refund.staticCall(1));
  await assert.rejects(dao.execute.staticCall(1));
  await send(dao.propose(...proposal));
  assert.equal(await dao.bootstrapUsed(),2n);
  assert.equal(await dao.bootstrapProposer(),ZeroAddress);
  await send(dao.connect(standard).propose(...proposal));
  await assert.rejects(dao.handOverEarly.staticCall());
  await send(dao.connect(standard).cancel(3));
  await send(dao.refund(3));
  assert.equal(await token.balanceOf(standardAddress),deposit);
  await advance(2*86400);
  await send(dao.connect(other).execute(1));
  assert.equal(await token.balanceOf(otherAddress),123n);
  await assert.rejects(dao.execute.staticCall(1));
  await advance(86400);
  await assert.rejects(dao.execute.staticCall(2));
  await send(dao.refund(2));
  await assert.rejects(dao.refund.staticCall(3));
  assert.equal(await token.totalSupply(),supply);
  console.log('PASS: fixed allocations, eligibility and rewards, 1100 paid closure and reserve sweep, deposit/refund, one active proposal, identity voting, treasury authorization, quorum, timelock and two-submission handover.');
  fs.mkdirSync('abi',{recursive:true});
  for(const [file,defs] of Object.entries(output.contracts)){
    if(file.startsWith('src/')) for(const [name,obj] of Object.entries(defs)){
      if(name.startsWith('AICPC'))fs.writeFileSync('abi/'+name+'.json',JSON.stringify(obj.abi,null,2)+'\n');
    }
  }
} finally { await chain.disconnect(); }
