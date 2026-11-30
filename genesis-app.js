'use strict';

const genesis = '0xd250899c79426076ac339fcc57537d93fe475500';
const eligibility = '0x4020a50b258afcdcecd12cb75729a1fcd105020f';
const rpcUrl = 'https://bsc-rpc.publicnode.com';
const fee = 30000000000000000n;
const $ = id => document.getElementById(id);
const zh = document.documentElement.lang === 'zh-CN';
const say = (cn, en) => zh ? cn : en;
const status = message => { $('mint-status').textContent = message; };
const provider = () => window.ethereum;
const q = (method, params = []) => provider().request({ method, params });
const word = value => BigInt(value).toString(16).padStart(64, '0');
const qty = value => '0x' + value.toString(16);
const address = /^0x[0-9a-f]{40}$/i;
let account, busy = false, snapshot, pending;
let requestId = 0;

async function rpc(method, params = []) {
  const response = await fetch(rpcUrl, {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0', id:++requestId, method, params}),
    signal:AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error('RPC');
  const result = await response.json();
  if (result.error || result.result == null) throw Error('RPC');
  return result.result;
}
const read = (to, data, block = 'latest') => rpc('eth_call', [{to,data},block]);

function render() {
  const open = snapshot?.open === true;
  const preview = $('mint-preview');
  const requestable = open && !!account && !busy && !pending;
  $('claim-preview').disabled = !requestable || snapshot?.free >= 1000;
  $('paid-preview').disabled = !requestable || snapshot?.paid >= 1000;
  $('mint-connect').disabled = busy;
  $('mint-confirm').disabled = busy || !!pending || !open;
  if (!open && preview.open) preview.close();
}
async function refresh() {
  try {
    const block = await rpc('eth_getBlockByNumber', ['latest',false]);
    const [free,paid,closed,paused] = await Promise.all(
      ['0x1b47ec3a','0x4bd8e62b','0xc758624a','0xda748b10'].map(data => read(genesis,data,block.number)),
    );
    const total = {free:Number(BigInt(free)), paid:Number(BigInt(paid))};
    const isClosed = BigInt(closed) !== 0n;
    const isPaused = BigInt(paused) > BigInt(block.timestamp);
    if (total.free > 1000 || total.paid > 1000) throw Error('Out of range');
    snapshot = {...total, open:!isClosed && !isPaused};
    $('free-progress').textContent = total.free + ' / 1,000';
    $('paid-progress').textContent = total.paid + ' / 1,000';
    $('free-bar').value = total.free;
    $('paid-bar').value = total.paid;
    $('window-state').textContent = isClosed ? say('创世纪已结束','Genesis is closed')
      : isPaused ? say('铸造暂时暂停','Minting is paused') : say('主网铸造已开放','Mainnet minting is open');
  } catch {
    snapshot = undefined;
    $('window-state').textContent = say('链上状态暂不可用','On-chain status unavailable');
  }
  render();
}

async function walletAccount(connect = false) {
  if (!provider()) throw Error(say('请在 MetaMask 或其他 EVM 钱包内打开。','Open this page in MetaMask or another EVM wallet.'));
  const [value] = await q(connect ? 'eth_requestAccounts' : 'eth_accounts');
  if (!address.test(value || '')) throw Error(say('请先连接钱包。','Connect a wallet first.'));
  if (BigInt(await q('eth_chainId')) !== 56n) {
    if (!connect) throw Error(say('请切换到 BSC 主网。','Switch to BSC Mainnet.'));
    await q('wallet_switchEthereumChain',[{chainId:'0x38'}]);
    if (BigInt(await q('eth_chainId')) !== 56n) throw Error(say('请切换到 BSC 主网。','Switch to BSC Mainnet.'));
  }
  return value;
}

function getId() {
  const value = $('official-id').value.trim();
  if (!/^(?:[0-9]{1,78}|0x[0-9a-f]{1,64})$/i.test(value) || BigInt(value) >= 2n ** 256n) {
    throw Error(say('请输入官方 Agent ID NFT 的完整 tokenId。','Enter the full official Agent ID NFT tokenId.'));
  }
  return BigInt(value);
}

async function prepare(paid) {
  if (!snapshot?.open) throw Error(say('创世纪当前无法铸造。','Genesis minting is unavailable.'));
  const from = await walletAccount();
  const tokenId = getId();
  const avatar = BigInt($('avatar').value);
  let entitlement;
  try { entitlement = await read(eligibility,'0x7183ebce'+word(from)+word(tokenId)); }
  catch { throw Error(say('无法验证该 tokenId，请核对是否存在并属于当前钱包。','Could not verify that tokenId. Check it exists and belongs to the connected wallet.')); }
  if (!/^0x[0-9a-f]{128}$/i.test(entitlement)) throw Error('Unexpected eligibility result');
  const id = entitlement.slice(2,66);
  if (BigInt('0x'+id) === 0n) throw Error(say('此 .ai ID 不属于当前钱包。','This .ai ID belongs to a different wallet.'));
  const vip = BigInt('0x'+entitlement.slice(66)) === 1n;
  const used = await read(genesis,(paid ? '0x42354c2a' : '0x870d46bf')+id);
  if (BigInt(used)) throw Error(say('此 .ai ID 已使用此池的名额。','This .ai ID has already used this pool.'));
  const data = paid ? '0x7849c845'+word(tokenId)+word(avatar) : '0x18c99c4e'+word(tokenId);
  const tx = {from, to:genesis, data, value:qty(paid ? fee : 0n)};
  const gas = await q('eth_estimateGas',[tx]);
  return {tx, paid, vip, gas:BigInt(gas), avatar, amount:paid?(vip?1500:900):(vip?500:100)};
}
let prepared;
async function run(fn) {
  if (busy) return;
  busy = true;
  render();
  try { await fn(); }
  catch(error) { status(error.code === 4001 ? say('已取消钱包请求。','Wallet request cancelled.') : (error.shortMessage || error.message || 'Error')); }
  finally { busy = false; render(); }
}
async function preview(paid) {
  prepared = await prepare(paid);
  const chosen = $('avatar').selectedOptions[0].textContent;
  $('mint-summary').textContent =
    [prepared.vip ? 'VIP' : say('普通','Standard'), prepared.amount+' AICPC',
     paid ? say('0.03 BNB + 网络费','0.03 BNB + network fee') : say('0 BNB + 网络费','0 BNB + network fee'),
     paid ? chosen : null, say('预计 gas 单位 ','Estimated gas units ')+prepared.gas.toString(),
     say('合约 ','Contract ')+genesis].filter(Boolean).join(' · ');
  $('mint-preview').showModal();
}
function linkTx(hash) {
  $('mint-tx').href = 'https://bscscan.com/tx/'+hash;
  $('mint-tx').hidden = false;
}
async function receipt() {
  if (!pending) return;
  try {
    const response = await fetch(rpcUrl,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({jsonrpc:'2.0',id:++requestId,method:'eth_getTransactionReceipt',params:[pending]}),
      signal:AbortSignal.timeout(8000)});
    const result = (await response.json()).result;
    if (!result || !pending) return;
    pending = undefined;
    status(BigInt(result.status) === 1n ? say('交易已在链上确认。','Transaction confirmed on-chain.') : say('交易已回退。','Transaction reverted.'));
    await refresh();
  } catch { /* A delayed RPC response is retried by the next poll. */ }
}
$('mint-connect').onclick = () => run(async () => {
  account = await walletAccount(true);
  status(say('已连接 ','Connected ')+account);
});
$('claim-preview').onclick = () => run(() => preview(false));
$('paid-preview').onclick = () => run(() => preview(true));
$('mint-confirm').onclick = () => run(async () => {
  if (!prepared || pending) return;
  const current = await prepare(prepared.paid);
  if (current.tx.from.toLowerCase() !== prepared.tx.from.toLowerCase() ||
      current.tx.data !== prepared.tx.data || current.amount !== prepared.amount) {
    $('mint-preview').close();
    throw Error(say('账户或资格已变化，请重新预览。','The account or eligibility changed. Preview the transaction again.'));
  }
  $('mint-preview').close();
  pending = await q('eth_sendTransaction',[current.tx]);
  linkTx(pending);
  status(say('交易已广播，等待链上确认。','Transaction submitted. Waiting for confirmation.'));
  await receipt();
});
for (const event of ['accountsChanged','chainChanged']) {
  provider()?.on?.(event,() => {
    account = undefined;
    prepared = undefined;
    $('mint-preview').close();
    status(say('钱包状态已变化，请重新连接。','Wallet state changed. Reconnect to continue.'));
    render();
  });
}
refresh();
setInterval(() => { if (!document.hidden) { refresh(); receipt(); } },15000);
