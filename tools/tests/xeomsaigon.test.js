// Xe Ôm Sài Gòn 3D: luật cuộc sống, tạo nhân vật, tài xế tự động chạy trọn ngày, phạt/va chạm, trạm dừng, lưu, điện thoại. Cổng 8301.
const R=require('path').join(__dirname,'../..'),path=require('path'),fs=require('fs'),http=require('http'),{chromium}=require('playwright');
const mt={'.html':'text/html','.js':'text/javascript','.webp':'image/webp','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(R,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.setHeader('content-type',mt[path.extname(f)]||'application/octet-stream');r.end(d)})}).listen(8301);
let ok=0,bad=0;const t=(n,c,x='')=>{c?ok++:bad++;console.log((c?'✔ ':'✘ ')+n+(x!==''?' '+x:''))};
const BOT=`window.bot=(sec,pick=()=>true)=>{const X=XOM,P=X.P;for(let i=0;i<sec*15&&X.G.mode==='play';i++){const D=X.D,k=X.keys;if(D.offer)pick(D.offer)?X.accept():X.reject();
 let stop=1e3;const j=D.job;if(j)stop=Math.min(stop,j.s-P.s);const c=Math.ceil((P.s+12)/X.L);if(X.isJ(c)&&X.light(c)!=='g'){const g=c*X.L-12.9-P.hl-P.s;if(g>-1.4&&(X.light(c)==='r'||g>P.v*P.v/12))stop=Math.min(stop,g)}
 for(const v of X.all)if(v.dir>0&&v.s>P.s&&Math.abs(v.x-P.x)<v.hw+P.hw+.25)stop=Math.min(stop,v.s-P.s-v.hl-P.hl-1.6);
 for(const v of X.cross)if(v.g.visible){const cs=v.c*X.L-v.dir*v.lz,dx=v.dir*P.x-v.x;if(cs>P.s-1&&dx>-3&&dx<14&&v.v>0)stop=Math.min(stop,cs-P.s-3)}
 for(const s in window.ST||{}){}
 if(D.stop&&((D.stop==='fuel'&&X.S.fuel<45)||(D.stop==='food'&&X.S.en<55)||(D.stop==='fix'&&X.S.bike<50)))X.useStop();
 if(!j){const m={fuel:X.S.fuel<35,food:X.S.en<45,fix:X.S.bike<35};X.scene.children.forEach(()=>{});for(const [K,[kind,z]] of Object.entries({2:['fix',10],3:['fuel',8],5:['food',-6]}))if(m[kind]){let b=Math.round((P.s+z)/X.L);while(((b%6)+6)%6!=K)b++;const s=b*X.L-z;if(s-P.s>-1)stop=Math.min(stop,s-P.s)}}
 const want=Math.min(13.5,Math.sqrt(Math.max(0,2*6*(stop-.8))));k.g=P.v<want-.3?1:0;k.b=P.v>want+.4?1:0;const tx=8.15;k.r=P.x<tx-.2?1:0;k.l=P.x>tx+.2?1:0;X.advance(1/15)}return X.G.mode}`;
(async()=>{
const L=await import('../../games/xeomsaigon/js/life.js');let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
const s=L.fresh(1,3);t('Cơm Cam chỉ ra đơn đồ ăn',Array.from({length:60},()=>L.makeOffer(s,rnd)).every(o=>o.t==='food'&&o.net<o.gross&&o.from!==o.to));
t('Lá Xanh không có đồ ăn',Array.from({length:60},()=>L.makeOffer(L.fresh(0,0),rnd)).every(o=>o.t!=='food'));
t('chấm sao: đúng giờ 5 sao, va quẹt và trễ bị trừ',L.stars({t:'food',time:10,limit:60,hits:0,reds:0,rough:0},s)===5&&L.stars({t:'ride',time:100,limit:60,hits:1,reds:1,rough:0},s)<=2);
t('nhiệm vụ: 3 việc khác nhau, chấm đúng',(()=>{const m=L.missions(s,rnd);return new Set(m.map(x=>x.k)).size===3&&L.missionOk({k:'reds',n:0,max:1},{reds:0,trips:1})&&!L.missionOk({k:'reds',n:0,max:1},{reds:1,trips:1})&&!L.missionOk({k:'trips',n:4},{trips:3})})());
t('sổ cuối ngày cộng trừ đúng',(()=>{const a=L.fresh(1,1);a.m=[{k:'trips',n:1,w:35}];const c0=a.cash,r=L.closeDay(a,{earn:100,tip:5,trips:1,fuelCost:10,foodCost:0,fine:0,fix:0});return a.cash===c0+35-85&&r.net===100+5+35-85-10})());
t('bản lưu hỏng bị từ chối',!L.validSave({v:1,who:9,brand:0})&&!L.validSave({...L.fresh(0,0),cash:'<b>'})&&!!L.validSave(L.fresh(0,0)));
t('ngày 1 trời tạnh, có ngày mưa',!L.weather(1)&&Array.from({length:30},(_,i)=>L.weather(i+1)).filter(Boolean).length>4);
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),errs=[];
const open=async o=>{const p=await (await b.newContext(o)).newPage();p.setDefaultTimeout(90000);p.on('dialog',d=>d.accept());p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});await p.goto('http://localhost:8301/games/xeomsaigon/index.html?q=low'+(o.hasTouch?'&touch':''));await p.waitForFunction(()=>window.XOM&&!document.getElementById('load'),null,{polling:200});await p.evaluate(()=>{XOM.manual=true});await p.evaluate(BOT);return p};
const full=(async()=>{const p=await open({viewport:{width:700,height:450}});await p.click('#bNew');await p.click('#bGo');await p.click('#hGo');const day=await p.evaluate(()=>{const X=XOM;X.S.fuel=100;X.S.bike=100;X.S.en=100;X.S.cash=200;for(let i=0;i<9&&X.G.mode==='play';i++)bot(60);const D=X.D;return{mode:X.G.mode,trips:D.trips,earn:D.earn,tip:D.tip,reds:D.reds,hits:D.hits,five:D.five,fuel:Math.round(D.fuelCost),food:D.foodCost,cash:X.S.cash,rate:X.S.rate}});
t('tài xế tự động chạy trọn ngày tới 22 giờ',day.mode==='sum',JSON.stringify(day));t('một ngày chạy đàng hoàng đủ sống (4–14 cuốc, dư tiền)',day.trips>=4&&day.trips<=14&&day.earn>85);
t('đi đúng luật thì không bị phạt',day.reds===0);
})();
const mobile=(async()=>{const m=await open({viewport:{width:390,height:800},hasTouch:true,isMobile:true});await m.click('#bNew');await m.click('[data-w="2"]');await m.click('[data-b="0"]');await m.click('#bGo');t('điện thoại: tạo nhân vật bằng chạm',await m.evaluate(()=>XOM.S.who===2&&XOM.S.brand===0));t('điện thoại: không tràn ngang',await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.getElementById('home').scrollWidth<=innerWidth));await m.click('#hGo');const g=await m.locator('#pG').boundingBox();await m.mouse.move(g.x+20,g.y+20);await m.mouse.down();await m.evaluate(()=>XOM.advance(3));const v=await m.evaluate(()=>XOM.P.v);await m.mouse.up();t('điện thoại: giữ nút Ga thì xe chạy',v>5,v.toFixed(1));await m.evaluate(()=>{XOM.D.next=0;XOM.D.offer=null;XOM.advance(.2)});await m.click('#bOk');t('điện thoại: nhận cuốc bằng nút',await m.evaluate(()=>!!XOM.D.job));})();
const p=await open({viewport:{width:1000,height:640}});await p.click('#bNew');await p.click('[data-w="1"]');await p.click('[data-b="1"]');await p.click('#bGo');
t('sáng ngày 1: có tiền, ước mơ, 3 việc',await p.evaluate(()=>XOM.G.mode==='home'&&XOM.S.m.length===3&&document.body.innerText.includes('Đóng học phí')));
await p.click('#hFuel');t('đổ xăng buổi sáng trừ tiền',await p.evaluate(()=>XOM.S.fuel===100&&XOM.S.cash===135),await p.evaluate(()=>XOM.S.cash));
await p.click('#hGo');await p.keyboard.down('ArrowUp');await p.evaluate(()=>XOM.advance(4));await p.keyboard.up('ArrowUp');t('phím ↑ chạy xe',await p.evaluate(()=>XOM.P.s>40));
t('chở khách: khách lên xe rồi xuống, được trả tiền',await p.evaluate(()=>{const X=XOM;X.D.offer=null;X.D.next=0;X.S.brand=0;for(let i=0;i<40&&!(X.D.offer?.t==='ride');i++){X.D.offer&&X.reject();X.D.next=0;X.advance(.1)}X.S.rate=5;const c=X.S.cash;X.accept();bot(90);window._r={ride:X.D.ride,earn:X.D.earn};return X.D.ride>=1&&X.D.earn>0}),await p.evaluate(()=>JSON.stringify(_r)));
await p.evaluate(()=>{XOM.S.brand=1});
t('vượt đèn đỏ bị phạt 30.000đ',await p.evaluate(()=>{const X=XOM,D=X.D;D.job=null;D.offer=null;D.next=99;let c=Math.ceil(X.P.s/X.L)+1;while(!X.isJ(c))c++;X.all.forEach(v=>v.s+=400);while(X.light(c)!=='r')X.T+=.5;X.P.s=c*X.L-20;X.P.v=14;X.P.x=8;const f=D.fine;X.keys.g=1;X.advance(1);X.keys.g=0;return D.fine-f===30}));
t('va quẹt làm xe hư, giảm tốc',await p.evaluate(()=>{const X=XOM,v=X.all.find(v=>v.dir>0&&v.t==='car');X.P.inv=0;X.P.s=(Math.ceil(X.P.s/720)+.5)*720+8;X.P.v=14;Object.assign(v,{s:X.P.s+6,x:X.P.x,x0:X.P.x,v:0,vm:.1});const k=X.S.bike,h=X.D.hits;X.advance(.6);v.vm=10;v.x0=5.7;return X.D.hits>h&&X.S.bike<k-8}));
t('ghé cây xăng: bấm E đổ đầy',await p.evaluate(()=>{const X=XOM;X.S.fuel=20;X.S.cash=200;X.D.job=null;X.P.s=(Math.ceil(X.P.s/720)*6+3)*X.L-8;X.P.v=0;X.P.x=8.5;X.advance(.2);const s=X.D.stop;X.useStop();return s==='fuel'&&X.S.fuel>99&&X.S.cash<200}));
t('hết xăng giữa đường phải gọi cứu hộ',await p.evaluate(()=>{const X=XOM,c=X.S.cash;X.S.fuel=.01;X.P.v=10;X.P.s+=60;X.keys.g=1;X.advance(.5);X.keys.g=0;return X.S.cash<=c-45&&X.S.fuel>20}));
t('Esc tạm dừng rồi chạy tiếp',await (async()=>{await p.keyboard.press('Escape');const a=await p.evaluate(()=>XOM.G.mode);await p.click('#bRes');return a==='pause'&&await p.evaluate(()=>XOM.G.mode==='play')})());
await p.click('#bPause');await p.click('#bHome');t('về nhà sớm: có sổ cuối ngày, sang ngày 2, đã lưu',await p.evaluate(()=>XOM.G.mode==='sum'&&XOM.S.day===2&&JSON.parse(localStorage.xeom_save).day===2));
await p.reload();await p.waitForFunction(()=>window.XOM&&!document.getElementById('load'),null,{polling:200});t('tải lại trang vẫn chạy tiếp được',await p.evaluate(()=>!document.getElementById('bCont').hidden&&XOM.S.day===2));
await p.evaluate(()=>{XOM.manual=true;XOM.S.cash=3000;XOM.home()});await p.click('#hWin');t('đủ tiền thì thực hiện được ước mơ',await p.evaluate(()=>XOM.G.mode==='end'&&XOM.S.won&&XOM.S.cash===400));
await mobile;await full;t('không có lỗi trên trang',!errs.length,errs.slice(0,3).join(' | '));
console.log(`${ok} đạt, ${bad} lỗi`);await b.close();srv.close();process.exit(bad?1:0)})().catch(e=>{console.log(e.message.slice(0,600));process.exit(1)});
