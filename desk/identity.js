'use strict';
const identityNFT = '0xEe33088e041C3A7a7e38F6B8be3a454Ba9227CAB';
const avatarGlyphs = ['🤷‍♂️','🤷‍♀️','🐈','🐕','🐂','🐎','🐟','🐑','🐢','🦅','🐖','🐘','🐝','🦞','🦌','🦋','🦄','🐉','🐳'];
const input = $('identity-id');
const result = $('identity-result');
let request = 0;
async function loadIdentity(raw) {
  const current = ++request;
  $('portrait').textContent = '◎';
  if (!/^(?:[0-9]{1,78}|0x[0-9a-f]{1,64})$/i.test(raw) || BigInt(raw) >= 2n ** 256n) {
    result.textContent = say('请输入有效的身份 NFT 编号。','Enter a valid identity NFT ID.');
    return;
  }
  result.textContent = say('正在查询 BSC…','Reading BSC…');
  const encoded = BigInt(raw).toString(16).padStart(64,'0');
  for (const url of endpoints) {
    try {
      if (BigInt(await rpc(url,'eth_chainId',[])) !== 56n) continue;
      const block = await rpc(url,'eth_blockNumber',[]);
      const read = selector => rpc(url,'eth_call',[{to:identityNFT,data:selector+encoded},block]);
      const [avatar,owner] = await Promise.all([read('0xbdc996a7'),read('0x6352211e')]);
      const glyph = avatarGlyphs[Number(BigInt(avatar))];
      if (!glyph || !/^0x0{24}[0-9a-f]{40}$/i.test(owner) || BigInt(owner) === 0n) continue;
      if (current !== request) return;
      $('portrait').textContent = glyph;
      result.textContent = say('登记钱包 ','Registered wallet ') + '0x' + owner.slice(-40);
      return;
    } catch { /* Read again from the next provider. */ }
  }
  if (current === request) result.textContent = say('未读到身份。请核对 NFT 编号，或稍后重试。','Identity unavailable. Check the NFT ID or retry later.');
}
$('lookup').addEventListener('submit',event => {
  event.preventDefault();
  loadIdentity(input.value.trim());
});
input.addEventListener('input',() => {
  request++;
  $('portrait').textContent = '◎';
  result.textContent = say('等待查询','Awaiting lookup');
});
const linkedIdentity = new URLSearchParams(location.search).get('identity');
if (linkedIdentity) {
  input.value = linkedIdentity;
  loadIdentity(linkedIdentity);
}
