'use strict';

const genesis = '0xd250899c79426076ac339fcc57537d93fe475500';
const eligibility = '0x4020a50b258afcdcecd12cb75729a1fcd105020f';
const registry = '0x60b9262456de011f7d15a54cdd8c48baaa8b022f';
const $ = id => document.getElementById(id);
const zh = document.documentElement.lang === 'zh-CN';
const say = (cn, en) => zh ? cn : en;

function promptFor(paid) {
  const avatar = $('avatar').selectedOptions[0];
  const operation = paid
    ? say(`调用 mintIdentity(tokenId, ${avatar.value})，头像 ${avatar.textContent}，金额固定 0.03 BNB。`,
          `Call mintIdentity(tokenId, ${avatar.value}) with avatar ${avatar.textContent} and exactly 0.03 BNB.`)
    : say('调用 claimFree(tokenId)，交易金额为 0 BNB，网络 gas 另计。',
          'Call claimFree(tokenId) with 0 BNB transaction value. Network gas still applies.');
  return say(
    `请用 Binance Agentic Wallet 协助我参与 AICPC 创世纪。仅操作 BSC 主网（链 ID 56）；创世纪合约 ${genesis}，资格适配器 ${eligibility}，官方 .ai NFT 合约 ${registry}。`,
    `Use Binance Agentic Wallet to help me participate in AICPC Genesis on BSC Mainnet (chain ID 56) only. Genesis: ${genesis}; eligibility adapter: ${eligibility}; official .ai NFT: ${registry}.`
  ) + '\n\n' + say(
    '先只读确认当前参与钱包。通过官方 Agent ID 查询或该钱包的公开 NFT 记录找到实际 tokenId，用 ownerOf(tokenId) 复核归属。不要把 .ai 名称当成 tokenId，也不要把大整数转换成普通浮点数。调用资格适配器确认普通或 VIP，检查所选池是否开放、名额和是否已领取。找不到 ID 或验证失败时停止并解释。',
    'First check the participating wallet using read-only calls. Find its actual tokenId using an official Agent ID lookup or public NFT records and verify ownership with ownerOf(tokenId). Do not pass a .ai name as a tokenId or convert a large ID into a floating-point number. Use the adapter to check standard or VIP status, then check the selected pool is open, has availability and has not already been used. Stop and explain if these checks fail.'
  ) + '\n\n' + operation + ' ' + say(
    '先模拟并展示合约、收款、预计到账及 gas，等待我在钱包确认。请勿索取私钥、助记词或自动签名。',
    'Simulate first and show the contract, payment, expected output and gas. Wait for my wallet confirmation. Never ask for a seed phrase or private key, or sign automatically.'
  );
}
async function copyPrompt(paid) {
  const field = $('generated-prompt');
  field.value = promptFor(paid);
  field.hidden = false;
  try {
    await navigator.clipboard.writeText(field.value);
    $('mint-status').textContent = say('已复制。请粘贴给你的 Agent。','Copied. Paste it into your Agent.');
  } catch {
    field.focus();
    field.select();
    $('mint-status').textContent = say('请长按已选文字并复制。','Copy the selected text manually.');
  }
}
$('copy-free').onclick = () => copyPrompt(false);
$('copy-paid').onclick = () => copyPrompt(true);

const endpoints = ['https://bsc-rpc.publicnode.com','https://bsc-dataseed.bnbchain.org'];
async function rpc(url, method, params) {
  const response = await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(6000)});
  if (!response.ok) throw Error('RPC unavailable');
  const {result,error} = await response.json();
  if (error || result == null) throw Error('RPC unavailable');
  return result;
}
let refreshing = false;
async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    for (const url of endpoints) {
      try {
        const [chainId, block] = await Promise.all([
          rpc(url,'eth_chainId',[]), rpc(url,'eth_getBlockByNumber',['latest',false]),
        ]);
        if (BigInt(chainId) !== 56n) throw Error('Unexpected chain');
        const [free,paid,closed,paused] = await Promise.all(
          ['0x1b47ec3a','0x4bd8e62b','0xc758624a','0xda748b10'].map(data =>
            rpc(url,'eth_call',[{to:genesis,data},block.number]).then(BigInt)),
        );
        if (free > 1000n || paid > 1000n) throw Error('Unexpected pool state');
        $('free-progress').textContent = free + ' / 1,000';
        $('paid-progress').textContent = paid + ' / 1,000';
        $('free-bar').value = Number(free);
        $('paid-bar').value = Number(paid);
        const blockNumber = BigInt(block.number).toString();
        const timestamp = new Date(Number(BigInt(block.timestamp)) * 1000);
        $('chain-update').textContent = say('数据区块 #','Data block #') + blockNumber +
          ' · ' + new Intl.DateTimeFormat(say('zh-CN','en-GB'),
            {dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Shanghai'}).format(timestamp) +
          ' (UTC+8)';
        $('window-state').textContent = closed ? say('创世纪已结束','Genesis is closed')
          : paused > BigInt(block.timestamp) ? say('铸造暂时暂停','Minting is paused')
          : say('主网铸造已开放','Mainnet minting is open');
        return;
      } catch { /* Try the next public endpoint. */ }
    }
    $('window-state').textContent = say('链上状态暂不可用','On-chain status unavailable');
    if ($('chain-update').textContent) {
      const stale = say('暂为上次成功读取的数据。','Showing the last successful reading.');
      if (!$('chain-update').textContent.includes(stale)) $('chain-update').textContent += ' · ' + stale;
    }
  } finally {
    refreshing = false;
  }
}
refresh();
setInterval(() => { if (!document.hidden) refresh(); },15000);
