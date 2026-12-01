'use strict';

// AvatarAssigned is emitted exactly once for each permanent Genesis identity.
const avatarTopic = '0x4e91f962f1e6fe57edb2c136ada86276c55f2df0fedb28305aa759cc6717531e';
const chunk = 24;
let generation = 0;
let mode = 'live';
let example = 0;
let rows = [];
let visible = chunk;
const examples = [
  [say('试行提案讨论期','Trial proposal discussion period'),say('示例：每次投票前预留 48 小时公开讨论。','Example: allow 48 hours of public discussion before each vote.')],
  [say('发布月度国库报告','Monthly treasury reporting'),say('示例：每月发布一次可核对的国库收支报告。','Example: publish a verifiable monthly treasury report.')],
];
const voteLabel = value => ({registered:say('已登记','Registered'),for:say('赞成','For'),against:say('反对','Against'),uncast:say('未投票','Uncast')})[value];
const hexBlock = value => '0x' + value.toString(16);
async function registeredSeats(url, current) {
  const check = () => { if (generation !== current) throw Error('obsolete'); };
  const read = async (method,params) => { check(); return rpc(url,method,params); };
  if (BigInt(await read('eth_chainId',[])) !== 56n) throw Error('network');
  const head = Number(BigInt(await read('eth_blockNumber',[])));
  async function count(block) {
    const value = await read('eth_call',[{to:genesis,data:'0x4bd8e62b'},hexBlock(block)]);
    return value === '0x' ? 0 : Number(BigInt(value));
  }
  const total = await count(head);
  if (!Number.isSafeInteger(total) || total < 0) throw Error('count');
  const found = new Map();
  async function readLogs(low,high,expected) {
      const logs = await read('eth_getLogs',[{address:identityNFT,topics:[avatarTopic],fromBlock:hexBlock(low),toBlock:hexBlock(high)}]);
      if (logs.length !== expected) throw Error('incomplete');
      for (const log of logs) {
        const id = log.topics[1];
        const avatar = Number(BigInt(log.data));
        if (!/^0x[0-9a-f]{64}$/i.test(id) || !avatarGlyphs[avatar]) throw Error('identity');
        found.set(id,{id,avatar,vote:'uncast'});
      }
  }
  async function scan(low,high,before,after) {
    if (before === after) return;
    try {
      if (high-low >= 5000) throw Error('split range');
      await readLogs(low,high,after-before);
      return;
    } catch (err) {
      check();
      if (low === high) throw err;
    }
    const mid = Math.floor((low+high)/2);
    const n = await count(mid);
    if (n < before || n > after) throw Error('history');
    await scan(low,mid,before,n);
    await scan(mid+1,high,n,after);
  }
  if (total) {
    // Recent mints can be resolved without historical calls on pruned nodes.
    const start = Math.max(0,head-1023);
    try {
      await readLogs(start,head,total);
    } catch {
      check();
      found.clear();
      await scan(136726411,head,0,total);
    }
  }
  if (found.size !== total) throw Error('incomplete');
  return {head,rows:[...found.values()]};
}
function drawSeats() {
  const grid = $('seats');
  grid.replaceChildren();
  for (const row of rows.slice(0,visible)) {
    const seat = document.createElement('button');
    seat.type = 'button';
    seat.className = 'seat '+row.vote;
    const description = (mode === 'demo' ? say('示例席位 ','Example seat ') : 'NFT ') + row.id + ' · ' + voteLabel(row.vote);
    seat.setAttribute('aria-label',description);
    seat.setAttribute('aria-pressed','false');
    seat.title = description;
    const face = document.createElement('span');
    face.className = 'face';
    face.textContent = avatarGlyphs[row.avatar];
    const mark = document.createElement('em');
    mark.textContent = {registered:'·',for:'✓',against:'−',uncast:'○'}[row.vote];
    seat.append(face,mark);
    seat.onclick = () => {
      for (const other of grid.children) other.setAttribute('aria-pressed',String(other===seat));
      $('seat-detail').textContent = face.textContent + ' ' + description;
    };
    grid.append(seat);
  }
  $('more-seats').hidden = rows.length <= visible;
}
async function selectView(next) {
  const current = ++generation;
  mode = next;
  visible = chunk;
  rows = [];
  $('seat-detail').textContent = '';
  $('agenda-list').replaceChildren();
  const demo = mode === 'demo';
  $('live-view').setAttribute('aria-pressed',String(!demo));
  $('demo-view').setAttribute('aria-pressed',String(demo));
  $('reload-seats').hidden = demo;
  if (demo) {
    examples.forEach(([title],i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = title;
      b.setAttribute('aria-pressed',String(example===i));
      b.onclick = () => {example=i;selectView('demo');};
      $('agenda-list').append(b);
    });
    $('proposal-detail').textContent = examples[example][1];
    rows = avatarGlyphs.map((_,i)=>({id:String(i+1),avatar:i,vote:['for','uncast','against','for'][(i+example)%4]}));
    $('seat-status').textContent = say('演示数据 · 虚拟身份与模拟票态','Demo data · fictional seats and simulated votes');
    drawSeats();
    return;
  }
  $('agenda-list').textContent = say('读取提案数量…','Reading proposal count…');
  $('proposal-detail').textContent = say('创世纪铸满后，符合条件的身份持有人可直接提案。每个合资格身份对每项提案投一票。','Eligible identity holders can propose directly after Genesis sells out. Each eligible identity gets one vote per proposal.');
  $('seat-status').textContent = say('读取 BSC 身份登记记录…','Reading the BSC identity register…');
  drawSeats();
  for (const url of endpoints) {
    try {
      const data = await registeredSeats(url,current);
      if (generation !== current) return;
      const count = BigInt(await rpc(url,'eth_call',[{to:assemblyAddress,data:'0xda35c664'},hexBlock(data.head)]));
      if (generation !== current) return;
      $('agenda-list').textContent = say('链上提案总数：','On-chain proposals: ') + count;
      rows = data.rows;
      if (count > 0n) {
        rows = rows.map(row => ({...row,vote:'registered'}));
        const link = document.createElement('a');
        link.href = 'https://bscscan.com/address/'+assemblyAddress+'#events';
        link.textContent = say('查看实际提案与投票事件','View proposals and vote events');
        $('proposal-detail').replaceChildren(link);
      }
      $('seat-status').textContent = say('已注册 ','Registered seats: ') + rows.length + ' · BSC #' + data.head;
      drawSeats();
      return;
    } catch { if (generation !== current) return; }
  }
  $('seat-status').textContent = say('暂时无法读取完整登记记录。可点击刷新重试。','The complete register is unavailable. Select Refresh to retry.');
}
$('live-view').onclick = () => selectView('live');
$('demo-view').onclick = () => selectView('demo');
$('reload-seats').onclick = () => selectView('live');
$('more-seats').onclick = () => {visible+=chunk; drawSeats();};
selectView('live');
