// Render WebApp.html with sample data (mirroring the real aggregates) for visual inspection – does not touch the real Sheet
const fs = require('fs'), path = require('path');
const G = require('./load')();
const { chromium, devices } = require('playwright');
const cats = ['Siêu thị & thực phẩm','Ăn uống ngoài','Con cái','Y tế','Đi lại','Nhà cửa','Mua sắm','Dịch vụ số & giải trí','Chi phí thẻ','Khác'];
// [A, B] per month per category (from BC_KySaoKe / BC_ThangGD)
const AB = {
 '2026-08':[[0,0],[0,0],[0,0],[3776000,3872500],[0,65000],[0,0],[0,522790],[0,0],[1100000,0],[0,0]],
 '2026-09':[[3409138,5643320],[0,0],[359800,1959800],[174500,334870],[1299800,2969593],[921672,921672],[4554918,6289430],[0,0],[0,0],[0,0]],
 '2026-10':[[8787548,7448766],[142000,246000],[1600000,612000],[1411930,6865458],[3412793,5605481],[957852,957852],[6284464,7890784],[0,0],[0,0],[0,0]],
 '2026-11':[[3893910,3076110],[179000,140000],[3242200,5567200],[7666899,2614031],[6208888,2501407],[7477545,7477545],[10834652,10065030],[1159000,0],[0,11000],[0,0]],
 '2026-12':[[77600,0],[65000,0],[2937000,0],[9066810,8409280],[220000,0],[1038293,1038293],[3094000,0],[0,0],[0,0],[0,0]],
};
const cardsArr=['MB','HSBC','Shinhan']; let id=0; const gd=[];
const merchants={'Siêu thị & thực phẩm':'CTCP KING FOOD MARKET','Ăn uống ngoài':'PAYOO-HIGHLANDS 30083','Con cái':'PK NHI DONG 315','Y tế':'PHARMACITY 1123','Đi lại':'Grab* A-67KCQLW','Nhà cửa':'EVN-HCM ELECTRIC','Mua sắm':'Shopee','Dịch vụ số & giải trí':'APPLE.COM/BILL','Chi phí thẻ':'Annual fee','Khác':'Other'};
for (const [m, arr] of Object.entries(AB)) arr.forEach(([A,B],i)=>{
  const c=cats[i], card=cardsArr[(id++)%3], day=String(5+(id%20)).padStart(2,'0'), mm=m.slice(5), yy=m.slice(0,4);
  if(B) gd.push({id:'G'+id,card,period:m,date:`${day}/${mm}/${yy}`,month:m,desc:merchants[c],amount:B,type:'Mua hàng',counts:'Có',cat1:c,cat2:c,review:c==='Mua sắm'?'Có':'Không'});
  if(A-B) gd.push({id:'H'+id,card,period:m,date:`28/${mm}/${yy}`,month:G.wa_addMonth_(m,-1),desc:merchants[c],amount:A-B,type:'Mua hàng',counts:'Có',cat1:c,cat2:c,review:'Không'});
});
gd.push({id:'P1',card:'MB',period:'2026-11',date:'10/10/2026',month:'2026-10',desc:'Payment I5N104888054',amount:-3880816,type:'Thanh toán thẻ',counts:'Không',cat1:'',cat2:'',review:'Không'});
gd.push({id:'R1',card:'HSBC',period:'2026-11',date:'12/11/2026',month:'2026-11',desc:'Cashback',amount:-1034698,type:'Ưu đãi thẻ',counts:'Không',cat1:'',cat2:'',review:'Không'});
const T=(o)=>Object.assign({type:'Mua hàng',counts:'Có',review:'Không',stmt:'Chưa có sao kê',recordedAt:'10/12/2026 21:45'},o);
const tt=[
 T({id:'t1',card:'MB',date:'09/12/2026 15:32',month:'2026-12',desc:'SANH TRET 2',amount:882540,cat1:'Khác',cat2:'Khác',review:'Có',source:'Email MB',recordedAt:'09/12/2026 15:42'}),
 T({id:'t2',card:'MB',date:'09/12/2026 14:03',month:'2026-12',desc:'VNPAY*VIGOR HEALTH',amount:171000,cat1:'Y tế',cat2:'Khám chữa bệnh',source:'Email MB'}),
 T({id:'t3',card:'Shinhan',date:'09/12/2026 06:17',month:'2026-12',desc:'Grab* A-A67KCQLWXX9KAV',amount:35000,cat1:'Đi lại',cat2:'Gọi xe (Grab, Xanh SM)',source:'App SOL (iPhone)'}),
 T({id:'t4',card:'Shinhan',date:'08/12/2026 20:29',month:'2026-12',desc:'.OP*Green SM',amount:41000,cat1:'Đi lại',cat2:'Gọi xe (Grab, Xanh SM)',source:'App SOL (iPhone)'}),
 T({id:'t5',card:'Shinhan',date:'08/12/2026 16:49',month:'2026-12',desc:'CTCP KING FOOD MARKET',amount:115248,cat1:'Siêu thị & thực phẩm',cat2:'Siêu thị & thực phẩm',source:'App SOL (iPhone)'}),
 T({id:'t6',card:'HSBC',date:'08/12/2026 13:08',month:'2026-12',desc:'Thanh toán thẻ HSBC',amount:-1236000,type:'Thanh toán thẻ',counts:'Không',cat1:'',cat2:'',source:'Email HSBC'}),
 T({id:'t7',card:'HSBC',date:'08/12/2026 08:33',month:'2026-12',desc:'PAYOO-HIGHLANDS 30083',amount:105000,cat1:'Ăn uống ngoài',cat2:'Cà phê & ăn uống ngoài',source:'Email HSBC'}),
 T({id:'t8',card:'Shinhan',date:'07/12/2026 11:05',month:'2026-12',desc:'Hoàn: Shopee <b>test</b>',amount:-1090600,type:'Hoàn tiền',cat1:'Mua sắm',cat2:'Mua sắm online – chưa phân loại',review:'Có',source:'App SOL (iPhone)'}),
 T({id:'t9',card:'HSBC',date:'20/11/2026 12:00',month:'2026-11',desc:'PHUC LONG',amount:1618272,cat1:'Ăn uống ngoài',cat2:'Cà phê & ăn uống ngoài',source:'Email HSBC'}),
 T({id:'t10',card:'MB',date:'25/11/2026 12:00',month:'2026-11',desc:'BACH HOA XANH',amount:120000,cat1:'Siêu thị & thực phẩm',cat2:'Siêu thị & thực phẩm',source:'Email MB'}),
];
const L=(card,period,from,to,due,balance)=>({card,period,from,to,due,balance,result:'Khớp'});
const log=[L('MB','2026-11','09/10/2026','08/11/2026','23/11/2026',16628098),L('HSBC','2026-11','15/10/2026','15/11/2026','10/12/2026',1235692),
 L('Shinhan','2026-11','27/10/2026','25/11/2026','10/12/2026',21036335),L('HSBC','2026-08','05/08/2026','16/08/2026','10/09/2026',9815040),
 L('Shinhan','2026-08','11/08/2026','26/08/2026','10/09/2026',1100000),L('HSBC','2026-09','18/08/2026','14/09/2026','09/10/2026',6135865),
 L('Shinhan','2026-09','27/08/2026','24/09/2026','10/10/2026',6272900),L('MB','2026-10','09/09/2026','08/10/2026','23/10/2026',3880816),
 L('HSBC','2026-10','16/09/2026','14/10/2026','08/11/2026',6010818),L('Shinhan','2026-10','25/09/2026','26/10/2026','10/11/2026',14584911),
 L('MB','2026-12','09/11/2026','08/12/2026','23/12/2026',16509703)];
const data = G.wa_compute_({gd,tt,log,cats1:cats},{today:'2026-12-11T10:00',loadedAt:'2026-12-11T10:00:00'});
let html = fs.readFileSync(path.join(__dirname,'..','WebApp.html'),'utf8')
  .replace('<?!= dataJson ?>', G.wa_safeJson_(data)).replace('<?!= wa_safeJson_(accessKey) ?>','""');
if (html.includes('<?')) throw new Error('Unreplaced scriptlet');
const out = process.argv[2] || '/tmp/claude-0/s/905025950852/scratchpad';
fs.writeFileSync(path.join(out,'preview.html'), html);
(async () => {
  const b = await chromium.launch(); const errs=[];
  const shots = [['phone', {...devices['iPhone 14']}], ['phone-dark', {...devices['iPhone 14'], colorScheme:'dark'}], ['desktop', {viewport:{width:1280,height:900}, deviceScaleFactor:1}]];
  for (const [name, opt] of shots) {
    const ctx = await b.newContext(opt); const p = await ctx.newPage();
    p.on('console', m => { if (m.type()==='error') errs.push(name+': '+m.text()); }); p.on('pageerror', e => errs.push(name+': '+e.message));
    await p.goto('file://'+path.join(out,'preview.html')); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(out, name+'.png'), fullPage: true });
    if (name==='phone') {
      await p.click('#prevM'); await p.click('#basisSeg button[data-b="A"]'); await p.click('#kindChips [data-kind="pending"]');
      await p.screenshot({ path: path.join(out, 'phone-nov.png'), fullPage: true });
      console.log('Nov hero:', (await p.textContent('#hero')).replace(/\s+/g,' ').slice(0,200));
      console.log('XSS check (bold tag must be text):', await p.locator('#txList b:text("test")').count());
    }
    await ctx.close();
  }
  await b.close();
  console.log(errs.length ? 'ERRORS:\n'+errs.join('\n') : 'No console errors');
})();
