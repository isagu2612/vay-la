// Chạy: npx wrangler dev --port 8799 --var MA_CAI_DAT:ma-thu --persist-to <thư mục trống>, rồi: node test/api.mjs http://127.0.0.1:8799
import assert from 'node:assert/strict';
const G = process.argv[2] || 'http://127.0.0.1:8799';
let dem = 0; const ok = (x, y, t) => { assert.deepEqual(x, y, t); dem++; };
const goi = async (d, b, c = '', h = {}) => {
 const r = await fetch(G + d, {method: b ? 'POST' : 'GET', headers: {...(b ? {'content-type': 'application/json'} : {}), cookie: c, ...h}, body: b && JSON.stringify(b)});
 return {ma: r.status, x: await r.json(), c: r.headers.get('set-cookie')?.split(';')[0], ck: r.headers.get('set-cookie')};
};
const K = s => s.repeat(64).slice(0, 64), id = () => crypto.randomUUID();
const don = (mon, h = {}) => ({ma: id(), ten: 'Lan', loai: 'mang-di', tt: 'tm', g: '', mon, ...h});

// Cài đặt và đăng nhập
ok((await goi('/api/toi')).x, {toi: null, moi: true});
ok((await goi('/api/caidat', {ma: 'sai', ten: 'chu', khoa: K('a')})).ma, 403);
const cai = await goi('/api/caidat', {ma: 'ma-thu', ten: 'Chu', khoa: K('a')}), chu = cai.c;
ok(cai.x, {ten: 'chu', vai: 'chu'}); assert.match(cai.ck, /HttpOnly; SameSite=Strict/);
ok((await goi('/api/caidat', {ma: 'ma-thu', ten: 'ke-gian', khoa: K('b')})).ma, 403, 'cài lần hai phải bị chặn');
ok((await goi('/api/chu/nguoi', {ten: 'Tí', khoa: K('c')}, chu)).ma, 200);
ok((await goi('/api/chu/nguoi', {ten: 'tí', khoa: K('c')}, chu)).ma, 400);
const nv = (await goi('/api/vao', {ten: 'tí', khoa: K('c')})).c; assert.ok(nv);

// Chưa đăng nhập, hoặc là nhân viên, thì không xem được
for (const d of ['/api/quan/don', '/api/chu/ngay', '/api/chu/nguoi']) ok((await goi(d)).ma, 401, d);
for (const d of ['/api/chu/ngay', '/api/chu/nguoi', '/api/chu/nganhang']) ok((await goi(d, null, nv)).ma, 403, d);
ok((await goi('/api/chu/nganhang', {stk: '123456', bin: '970436', nh: 'x', chu: 'x'}, nv)).ma, 403, 'nhân viên không đổi được tài khoản nhận tiền');
ok((await goi('/api/quan/mo', {mo: false}, nv, {origin: 'https://ke-gian.example'})).ma, 403, 'web lạ không gọi được');

// Khách đặt: máy chủ tự tính tiền, gửi lại không tạo đơn trùng
const d1 = don([{k: 'Trà dâu', n: 2, c: [['Ít đá']], g: '<b>x', t: 1}, {k: 'Cá viên phần 30k', n: 1, c: [['Sốt mắm']]}]);
const a = await goi('/api/don', d1); ok(a.ma, 200); ok(a.x.s, 93); ok(a.x.so, 1); ok(a.x.nhan, 0);
ok((await goi('/api/don', d1)).x.id, a.x.id);
const song = await Promise.all([1, 2, 3, 4].map(() => goi('/api/don', don([{k: 'Xúc xích', n: 1}]))));
ok(song.map(x => x.x.so).sort(), [2, 3, 4, 5], 'đặt cùng lúc không trùng số');
for (const m of [[], [{k: 'Món lạ', n: 1}], [{k: 'Trà dâu', n: 0}], [{k: 'Trà dâu', n: 1.5}], [{k: 'Trà dâu', n: -3}], [{k: 'toString', n: 1}], [{k: 'Trà dâu', n: 1}, {k: 'Trà dâu', n: 1}]]) ok((await goi('/api/don', don(m))).ma, 400, JSON.stringify(m));
ok((await goi('/api/don', don([{k: 'Trà dâu', n: 1}], {ten: ' '}))).ma, 400);
ok((await goi('/api/don', don([{k: 'Trà dâu', n: 1}], {loai: 'toString'}))).ma, 400);
ok((await goi('/api/don/' + id())).ma, 404);
for (const k of ['ip', 'lan', 'dau', 'v']) assert.ok(!(k in a.x), k);

// Nhân viên làm việc
const xem = async i => (await goi('/api/quan/don/' + i, null, nv)).x, I = a.x.id;
const bam = async (viec, h = {}, c = nv) => goi(`/api/quan/don/${I}/${viec}`, {v: (await xem(I)).v, ...h}, c);
const ds = (await goi('/api/quan/don', null, nv)).x; ok(ds.don.length, 5); ok((await goi('/api/quan/don?v=' + ds.v, null, nv)).x, {v: ds.v}, 'không có gì mới thì trả gọn');
ok((await bam('nhan')).x.nhan, 1); ok((await bam('lam')).x.l, 1); ok((await bam('thu', {loai: 'tm'})).x.pd, 93); ok((await bam('thu', {loai: 'tm'})).ma, 400, 'không thu hai lần');

// Khách gọi thêm vào đơn đã làm, đã thu
const lan = id(), them = {lan, mon: [{k: 'Trà dâu', n: 1, g: 'ngọt'}, {k: 'Trà kiwi nho xanh', n: 1}]};
let t = await goi(`/api/don/${d1.ma}/them`, them); ok([t.x.s, t.x.pd, t.x.l, t.x.nhan], [151, 93, 0, 0]);
t = await goi(`/api/don/${d1.ma}/them`, them); ok(t.x.s, 151, 'gửi lại không cộng thêm');
let q = await xem(I); ok(q.lm, {'Trà dâu': 2, 'Cá viên phần 30k': 1}); ok(q.tr, q.lm); ok(q.mon[0].c.length, 3);
ok((await bam('thu', {loai: 'ck'})).x.pd, 151);

// Hai người bấm cùng lúc: chỉ một người được
const v = (await xem(I)).v, hai = await Promise.all([1, 2].map(() => goi(`/api/quan/don/${I}/lam`, {v}, nv))); ok(hai.map(x => x.ma).sort(), [200, 409]);

// Bớt món, bỏ dấu đã thu, huỷ đều phải có lý do
const it = [{k: 'Trà dâu', n: 1}];
ok((await bam('sua', {mon: it})).ma, 400); t = await bam('sua', {mon: it, ly: 'khách đổi ý'}); ok([t.x.s, t.x.pd], [29, 151]);
ok((await bam('thu', {loai: 'tm'})).x.pd, 29, 'trả lại tiền thừa');
ok((await bam('sua', {mon: [{k: 'Trà dâu', n: 2}]})).x.s, 58, 'thêm món không cần lý do'); ok((await bam('thu', {loai: 'tm'})).x.pd, 58);
ok((await bam('thu', {bo: 1})).ma, 400); ok((await bam('thu', {bo: 1, ly: 'bấm nhầm'})).x.pd, 29);
ok((await bam('huy')).ma, 400); ok((await bam('huy', {ly: 'khách bỏ đi'})).x.h, 1); ok((await bam('lam')).ma, 400);
ok((await bam('khoiphuc')).ma, 403, 'nhân viên không khôi phục được'); ok((await bam('khoiphuc', {}, chu)).x.h, 0);
ok((await goi(`/api/don/${d1.ma}`)).x.pd, 29);

// Chủ quán xem ngày: tiền theo lần thu, có nhật ký cảnh báo
const n = (await goi('/api/chu/ngay', null, chu)).x; ok(n.thu, {tm: 93 - 122 + 29 - 29, ck: 58}); ok(n.thu.tm + n.thu.ck, 29); ok(n.don.length, 5);
ok(n.nhatky.filter(x => x.canh).map(x => x.viec).sort(), ['Bớt món', 'Bỏ dấu đã thu', 'Huỷ đơn', 'Trả lại tiền'].sort()); ok(n.nhatky.find(x => x.viec === 'Huỷ đơn').nguoi, 'tí');
ok((await goi("/api/chu/ngay?d=2020-01-01'--", null, chu)).ma, 400);

// Chuyển khoản, tạm ngưng nhận đơn
const NH = {bin: '970436', nh: 'Vietcombank', stk: '0123456789', chu: 'Nguyen Van A'}; ok((await goi('/api/chu/nganhang', NH, chu)).x.chu, 'NGUYEN VAN A');
ok((await goi('/api/don', don(it, {tt: 'ck'}))).x.nganhang.stk, '0123456789'); ok((await goi('/api/don/' + d1.ma)).x.nganhang, null);
await goi('/api/quan/mo', {mo: false}, nv); ok((await goi('/api/don', don(it))).ma, 403); ok((await goi('/api/quan/don', don(it), nv)).x.nhan, 1, 'quán vẫn nhập đơn được');
await goi('/api/quan/mo', {mo: true}, nv);
let chan = 0; for (let i = 0; i < 8; i++) chan += (await goi('/api/don', don(it))).ma === 429; assert.ok(chan > 0, 'phải chặn đặt dồn dập');

// Khoá nhân viên thì mất quyền ngay; đoán mật khẩu bị chặn
const ti = (await goi('/api/chu/nguoi', null, chu)).x.find(x => x.ten === 'tí'); await goi('/api/chu/nguoi/' + ti.id, {chan: true}, chu); ok((await goi('/api/quan/don', null, nv)).ma, 401); ok((await goi('/api/vao', {ten: 'tí', khoa: K('c')})).ma, 403);
for (let i = 0; i < 5; i++) ok((await goi('/api/vao', {ten: 'chu', khoa: K('d')})).ma, 403); ok((await goi('/api/vao', {ten: 'chu', khoa: K('a')})).ma, 429);
ok((await goi('/api/ra', {}, chu)).ma, 200); ok((await goi('/api/chu/ngay', null, chu)).ma, 401);
console.log(`Đạt hết ${dem} kiểm tra.`);
