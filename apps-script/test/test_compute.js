const assert = require('assert');
const G = require('./load')();
const r = (o) => Object.assign({ id:'', card:'', period:'', date:'', month:'', desc:'', amount:0, type:'Mua hàng', counts:'Có', cat2:'', cat1:'', review:'Không' }, o);
const t = (o) => Object.assign({ id:'', card:'', date:'', month:'', desc:'', amount:0, type:'Mua hàng', counts:'Có', cat2:'', cat1:'', review:'Không', stmt:'Chưa có sao kê', source:'Email MB', recordedAt:'' }, o);
const raw = {
  gd: [
    r({id:'1', card:'MB', period:'2026-11', date:'07/10/2026', month:'2026-10', amount:133700, cat1:'Siêu thị & thực phẩm', cat2:'Siêu thị & thực phẩm'}),
    r({id:'2', card:'MB', period:'2026-11', date:'02/11/2026', month:'2026-11', amount:1000000, cat1:'Mua sắm', review:'Có'}),
    r({id:'3', card:'MB', period:'2026-11', date:'10/10/2026', month:'2026-10', amount:-3880816, type:'Thanh toán thẻ', counts:'Không'}),
    r({id:'4', card:'HSBC', period:'2026-11', date:'05/11/2026', month:'2026-11', amount:500000, cat1:'Y tế'}),
    r({id:'5', card:'HSBC', period:'2026-11', date:'06/11/2026', month:'2026-11', amount:-200000, type:'Ưu đãi thẻ', counts:'Không'}),
    r({id:'6', card:'Shinhan', period:'2026-12', date:'20/11/2026', month:'2026-11', amount:300000, cat1:'Đi lại', review:'Có'}),
    r({id:'7', card:'Shinhan', period:'2026-12', date:'21/11/2026', month:'2026-11', amount:-50000, type:'Hoàn tiền', cat1:'Đi lại'}),
  ],
  tt: [
    t({id:'a', card:'MB', date:'28/11/2026 10:00', month:'2026-11', amount:120000, cat1:'Siêu thị & thực phẩm', recordedAt:'28/11/2026 10:10'}),
    t({id:'b', card:'MB', date:'01/12/2026 09:00', month:'2026-12', amount:80000, cat1:'Đi lại', recordedAt:'01/12/2026 09:15'}),
    t({id:'c', card:'HSBC', date:'29/11/2026 08:00', month:'2026-11', amount:-1000, type:'Thanh toán thẻ', counts:'Không'}),
    t({id:'d', card:'Shinhan', date:'30/11/2026 07:00', month:'2026-11', amount:999, cat1:'Khác', stmt:'Đã có sao kê'}),
  ],
  log: [
    {card:'MB', period:'2026-11', from:'09/10/2026', to:'08/11/2026', due:'23/11/2026', balance:16628098, result:'Khớp'},
    {card:'HSBC', period:'2026-11', from:'15/10/2026', to:'15/11/2026', due:'10/12/2026', balance:1235692, result:'Khớp'},
    {card:'Shinhan', period:'2026-11', from:'27/10/2026', to:'25/11/2026', due:'10/12/2026', balance:21036335, result:'Khớp'},
    {card:'MB', period:'2026-10', from:'09/09/2026', to:'08/10/2026', due:'23/10/2026', balance:3880816, result:'Khớp'},
    {card:'HSBC', period:'2026-10', from:'16/09/2026', to:'14/10/2026', due:'08/11/2026', balance:1, result:'Khớp'},
    {card:'Shinhan', period:'2026-10', from:'25/09/2026', to:'26/10/2026', due:'10/11/2026', balance:1, result:'Khớp'},
  ],
  cats1: ['Siêu thị & thực phẩm','Ăn uống ngoài','Con cái','Y tế','Đi lại','Nhà cửa','Mua sắm','Dịch vụ số & giải trí','Chi phí thẻ','Khác','Y tế']
};
const d = G.wa_compute_(raw, { today:'2026-12-11T10:00', loadedAt:'2026-12-11T10:00:00' });
const nov = d.byMonth['2026-11'], oct = d.byMonth['2026-10'], dec = d.byMonth['2026-12'];

// A Nov = rows period 2026-11 & counts: 133700 + 1000000 + 500000
assert.strictEqual(nov.A, 1633700);
// B Nov = month 2026-11 & counts: 1000000 + 500000 + 300000 - 50000
assert.strictEqual(nov.B, 1750000);
// pending Nov = tt month 11, pending, counts: 120000 (c is not counted, d already on a statement)
assert.strictEqual(nov.pending, 120000);
assert.strictEqual(nov.latest, 1870000);
assert.strictEqual(nov.rewardsA, 200000);
assert.strictEqual(nov.reviewCount, 1);           // only id 2 (id 6 belongs to period 12)
assert.strictEqual(nov.reviewValue, 1000000);
assert.strictEqual(nov.statementsLoaded, 3);
// Status: Nov needs coverage of 01/11–30/11; MB max to = 08/11 → Provisional
assert.strictEqual(nov.status, 'provisional');
// Oct: all 3 cards min from <= 01/10 and max to >= 31/10? MB max to 08/11 ok, HSBC 15/11, Shinhan 25/11 → Closed
assert.strictEqual(oct.status, 'closed');
assert.strictEqual(oct.B, 133700);
// Dec: no GiaoDich row with month 12 → nodata; pending 80000
assert.strictEqual(dec.status, 'nodata');
assert.strictEqual(dec.pending, 80000);
assert.strictEqual(dec.A, 250000);   // Shinhan period 12: 300000 - 50000
// Categories
const cat = Object.fromEntries(nov.categories.map(c => [c.name, c]));
assert.strictEqual(cat['Siêu thị & thực phẩm'].A, 133700);
assert.strictEqual(cat['Siêu thị & thực phẩm'].B, 0);
assert.strictEqual(cat['Siêu thị & thực phẩm'].pending, 120000);
assert.strictEqual(cat['Đi lại'].B, 250000);
assert.strictEqual(nov.categories.filter(c => c.name === 'Y tế').length, 1, 'group names must not repeat');
// Cards
const mb = nov.cards.find(c => c.card === 'MB');
assert.strictEqual(mb.spendA, 1133700); assert.strictEqual(mb.balance, 16628098); assert.strictEqual(mb.due, '2026-11-23');
// Live
const liveMB = d.live.find(l => l.card === 'MB');
assert.strictEqual(liveMB.pending, 200000); assert.strictEqual(liveMB.lastTxn, '2026-12-01T09:00'); assert.strictEqual(liveMB.lastStatementTo, '2026-11-08');
const liveSH = d.live.find(l => l.card === 'Shinhan');
assert.strictEqual(liveSH.pending, 0); assert.strictEqual(liveSH.lastTxn, '2026-11-30T07:00');
// Months, default month
assert.deepStrictEqual(Array.from(d.months), ['2026-10','2026-11','2026-12']);
assert.strictEqual(d.defaultMonth, '2026-12');
assert.strictEqual(d.lastSync, '2026-12-01T09:15');
// Txn list: 7 gd + 3 pending tt (d excluded), sorted newest first
assert.strictEqual(d.txns.length, 10); assert.strictEqual(d.txns[0].id, 'b');
// Helpers
assert.strictEqual(G.wa_num_('', '1,412,981'), 1412981);
assert.strictEqual(G.wa_num_('', '-749,352'), -749352);
assert.strictEqual(G.wa_num_('', '-'), 0);
assert.strictEqual(G.wa_isoKey_('9/12/2026 15:32'), '2026-12-09T15:32');
assert.strictEqual(G.wa_addMonth_('2026-12', 1), '2027-01');
assert.strictEqual(G.wa_lastDay_('2027-02'), '2027-02-28');
// JSON safe for HTML
assert.ok(!G.wa_safeJson_({x:'</script><b>'}).includes('</'));
console.log('All compute tests passed ✔');
