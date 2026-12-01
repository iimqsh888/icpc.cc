'use strict';

const genesis = '0xfE0fbAb762723b802d7067272B2cc8014c673BCC';
const assemblyAddress = "0x0a347bdff8962556e6fd8f63f5450C9B66a9e6d5";
const registry = '0x60b9262456de011f7d15a54cdd8c48baaa8b022f';
const $ = id => document.getElementById(id);
const zh = document.documentElement.lang === 'zh-CN';
const say = (cn, en) => zh ? cn : en;

let currentPhase = 1;
const prices = ["0.03","0.1","0.001"];
function promptFor(paid) {
  const operation = paid
    ? say(`调用 mintIdentity(uint8,uint8,address)，参数为阶段 ${currentPhase}、头像 ${$('avatar').value}、邀请人零地址，支付 ${prices[currentPhase-1]} BNB。`, `Call mintIdentity(uint8,uint8,address) with phase ${currentPhase}, avatar ${$('avatar').value}, zero-address inviter, and exactly ${prices[currentPhase-1]} BNB.`)
    : say('仅调用 claimFree()，金额 0 BNB，领取 100 AICPC。','Call claimFree() only, with zero BNB, for 100 AICPC.');
  return say(`使用当前 Agent 钱包参与 AICPC V5。BSC 主网 56，创世纪合约 ${genesis}。`,`Use the current Agent wallet for AICPC V5 on BSC mainnet 56. Genesis contract ${genesis}. `) + operation +
    say('合约自行检查官方 .ai 持仓。用当前钱包先模拟，只在成功后按钱包授权流程提交，网络 gas 另计。以成功回执为准。',' The contract checks official .ai ownership. Simulate from the current wallet first, then submit through wallet authorization only on success. Gas applies. Confirm the receipt.');
}
function copyWithSelection(text) {
  const previous = document.activeElement;
  const buffer = document.createElement('textarea');
  buffer.value = text;
  buffer.readOnly = true;
  buffer.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;font-size:16px';
  document.body.appendChild(buffer);
  try {
    buffer.focus({preventScroll:true});
    buffer.select();
    buffer.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    buffer.remove();
    previous?.focus({preventScroll:true});
  }
}
async function copyPrompt(paid) {
  const text = promptFor(paid);
  let copied = false;
  try {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch { /* Try selection-based copying below. */ }
  if (!copied) copied = copyWithSelection(text);
  $('mint-status').textContent = copied
    ? say('已复制，可粘贴给 Agent。','Copied. Paste into your Agent.')
    : say('浏览器未允许复制。请允许剪贴板访问，或换浏览器重试。','Copy blocked. Allow clipboard access or try another browser.');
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
        const [free,paid,phase,expanded,deadline] = await Promise.all(
          ['0x1b47ec3a','0x4bd8e62b','0xb1c9fe6e','0xab2df758','0x0231141a'].map(data =>
            rpc(url,'eth_call',[{to:genesis,data},block.number]).then(BigInt)),
        );
        if (free > 15000n || phase < 1n || phase > 3n) throw Error('Unexpected pool state');
        currentPhase = Number(phase);
        const limit = phase === 1n ? 1558 : 4000;
        const count = phase === 1n ? paid : expanded;
        $('free-progress').textContent = free + ' / 15,000';
        $('paid-progress').textContent = phase === 3n ? say('第三阶段 · 无固定份数','Phase 3 · no fixed cap') : count + ' / ' + limit.toLocaleString('en-US');
        $('free-bar').value = Number(free);
        $('paid-bar').max = limit;
        $('paid-bar').value = Number(count);
        if ($('paid-price')) $('paid-price').firstChild.textContent = prices[currentPhase-1] + ' ';
        if ($('paid-limit')) $('paid-limit').textContent = phase === 3n ? '—' : limit.toLocaleString('en-US');
        $('copy-paid').disabled = phase === 2n && deadline === 0n;
        const blockNumber = BigInt(block.number).toString();
        const timestamp = new Date(Number(BigInt(block.timestamp)) * 1000);
        $('chain-update').textContent = say('数据区块 #','Data block #') + blockNumber +
          ' · ' + new Intl.DateTimeFormat(say('zh-CN','en-GB'),
            {dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Shanghai'}).format(timestamp) +
          ' (UTC+8)';
        $('window-state').textContent = phase === 2n && deadline === 0n ? say('第二阶段等待 DAO 拨款','Expansion awaits DAO funding')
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
