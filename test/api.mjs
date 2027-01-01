// Chạy: npx wrangler dev --port 8799 --var MA_CAI_DAT:ma-thu --persist-to <thư mục trống>, rồi: node test/api.mjs http://127.0.0.1:8799
import assert from 'node:assert/strict';
const G = process.argv[2] || 'http://127.0.0.1:8799';
let dem = 0; const ok = (x, y, t) => { assert.deepEqual(x, y, t); dem++; };
const goi = async (d, b, c = '', h = {}) => {
 const r = await fetch(G + d, {method: b ? 'POST' : 'GET', headers: {...(b ? {'content-type': 'application/json'} : {}), cookie: c, ...h}, body: b && JSON.stringify(b)});
 return {ma: r.status, x: await r.json(), c: r.headers.get('set-cookie')?.split(';')[0], ck: r.headers.get('set-cookie')};
};
const K = s => s.repeat(64).slice(0, 64), id = () => crypto.randomUUID();
const don = (mon, h = {}) => ({ma: id(), ban: 1, g: '', mon, ...h});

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
for (const d of ['/api/chu/ngay', '/api/chu/nguoi']) ok((await goi(d, null, nv)).ma, 403, d);
ok((await goi('/api/quan/mo', {mo: false}, nv, {origin: 'https://ke-gian.example'})).ma, 403, 'web lạ không gọi được');

// Khách đặt: máy chủ tự tính tiền, gửi lại không tạo đơn trùng
const d1 = don([{k: 'Trà dâu', n: 2, c: [['Ít đá']], g: '<b>x', t: 1}, {k: 'Cá viên phần 30k', n: 1, c: [['Sốt mắm']]}]);
const a = await goi('/api/don', d1); ok(a.ma, 200); ok(a.x.s, 93); ok(a.x.so, 1); ok('nhan' in a.x, false);
ok((await goi('/api/don', d1)).x.id, a.x.id);
const song = await Promise.all([1, 2, 3, 4].map(() => goi('/api/don', don([{k: 'Xúc xích', n: 1}]))));
ok(song.map(x => x.x.so).sort(), [2, 3, 4, 5], 'đặt cùng lúc không trùng số');
for (const m of [[], [{k: 'Món lạ', n: 1}], [{k: 'Trà dâu', n: 0}], [{k: 'Trà dâu', n: 1.5}], [{k: 'Trà dâu', n: -3}], [{k: 'toString', n: 1}], [{k: 'Trà dâu', n: 1}, {k: 'Trà dâu', n: 1}]]) ok((await goi('/api/don', don(m))).ma, 400, JSON.stringify(m));
ok((await goi('/api/don/' + id())).ma, 404); ok(a.x.ban, 1);
for (const ban of [undefined, null, '1', -1, 11, 1.5]) ok((await goi('/api/don', don([{k: 'Trà dâu', n: 1}], {ban}))).ma, 400, 'bàn ' + ban);
for (const k of ['ip', 'dau', 'v']) assert.ok(!(k in a.x), k);

// Nhân viên làm việc
const xem = async i => (await goi('/api/quan/don/' + i, null, nv)).x, I = a.x.id;
const bam = async (viec, h = {}, c = viec === 'sua' ? chu : nv) => goi(`/api/quan/don/${I}/${viec}`, {v: (await xem(I)).v, ...h}, c);
const ds = (await goi('/api/quan/don', null, nv)).x; ok(ds.don.length, 5); ok((await goi('/api/quan/don?v=' + ds.v, null, nv)).x, {v: ds.v}, 'không có gì mới thì trả gọn');
ok((await bam('nhan')).ma, 404, 'không còn bước nhận đơn'); ok((await bam('lam')).x.l, 1);

// Cùng bàn đặt lần nữa là đơn khác; nhân viên thêm món vào đơn đã làm thì đơn mở lại
ok((await goi(`/api/don/${d1.ma}/them`, {lan: id(), mon: [{k: 'Trà dâu', n: 1}]})).ma, 404, 'khách không sửa được đơn cũ');
let t = await bam('sua', {mon: [{k: 'Trà dâu', n: 3}, {k: 'Cá viên phần 30k', n: 1, c: [['Sốt mắm']]}, {k: 'Trà kiwi nho xanh', n: 1}]}); ok([t.x.s, t.x.l], [151, 0]);
let q = await xem(I); ok(q.lm, {'Trà dâu': 2, 'Cá viên phần 30k': 1}); ok(q.tr, q.lm);

ok((await bam('sua', {mon: [{k: 'Trà dâu', n: 9}]}, nv)).ma, 403, 'nhân viên không sửa được đơn');

// Hai người bấm cùng lúc: chỉ một người được
const v = (await xem(I)).v, hai = await Promise.all([1, 2].map(() => goi(`/api/quan/don/${I}/lam`, {v}, nv))); ok(hai.map(x => x.ma).sort(), [200, 409]);

// Bớt món, huỷ đều phải có lý do
const it = [{k: 'Trà dâu', n: 1}];
ok((await bam('sua', {mon: it})).ma, 400); t = await bam('sua', {mon: it, ly: 'khách đổi ý'}); ok(t.x.s, 29);
ok((await bam('sua', {mon: [{k: 'Trà dâu', n: 2}]})).x.s, 58, 'thêm món không cần lý do');
ok((await xem(I)).ban, 1, 'sửa món thì giữ bàn cũ'); ok((await bam('sua', {mon: [{k: 'Trà dâu', n: 2}], ban: 0})).x.ban, 0, 'đổi bàn được'); ok((await bam('sua', {mon: [{k: 'Trà dâu', n: 2}], ban: 99})).ma, 400);
ok((await bam('huy')).ma, 400); ok((await bam('huy', {ly: 'khách bỏ đi'})).x.h, 1); ok((await bam('lam')).ma, 400);
ok((await bam('khoiphuc')).ma, 403, 'nhân viên không khôi phục được'); ok((await bam('khoiphuc', {}, chu)).x.h, 0);
ok((await goi(`/api/don/${d1.ma}`)).x.s, 58); ok((await bam('thu', {loai: 'tm'})).ma, 404, 'không còn nút thu tiền');

// Chủ quán xem ngày: có nhật ký cảnh báo
const n = (await goi('/api/chu/ngay', null, chu)).x; ok(n.don.reduce((a, x) => a + x.s, 0), 58 + 40); ok(n.don.length, 5);
ok(n.nhatky.filter(x => x.canh).map(x => x.viec).sort(), ['Bớt món', 'Huỷ đơn']); ok(n.nhatky.find(x => x.viec === 'Huỷ đơn').nguoi, 'tí');
ok((await goi("/api/chu/ngay?d=2020-01-01'--", null, chu)).ma, 400);

// Dung lượng kho dữ liệu: chỉ chủ quán thấy
ok(Number.isInteger((await goi('/api/quan/don', null, chu)).x.day), true); ok('day' in (await goi('/api/quan/don', null, nv)).x, false);

// Tính tiền: cộng cả bàn, đúng tổng mới cho, xong thì bàn trống mà doanh thu giữ nguyên
const tinh = (ds, s, c = nv) => goi('/api/quan/tinh', {don: ds, s}, c), moiDon = async (ban, k = 'Trà dâu') => (await goi('/api/quan/don', don([{k, n: 1}], {ban}), nv)).x;
const b1 = await moiDon(5), b2 = await moiDon(5, 'Xúc xích'), b3 = await moiDon(6), m1 = await moiDon(0), m2 = await moiDon(0), xe = async i => (await xem(i)).tt;
const thu = async () => (await goi('/api/chu/ngay', null, chu)).x.don.filter(x => !x.h).reduce((a, x) => a + x.s, 0), truoc = await thu();
ok((await tinh([b1.id], 29, '')).ma, 401); ok((await tinh([], 0)).ma, 400);
ok((await tinh([b2.id], b2.s)).ma, 409, 'sót đơn trước của bàn thì không cho'); ok((await tinh([b1.id, b2.id], 1)).ma, 409, 'sai tổng'); ok((await tinh([b1.id, b3.id], 58)).ma, 400, 'khác bàn'); ok((await tinh([m1.id, m2.id], 58)).ma, 400, 'mang đi tính từng đơn');
ok([await xe(b1.id), await xe(b2.id)], [0, 0]);
const cung = await Promise.all([1, 2].map(() => tinh([b2.id, b1.id], b1.s + b2.s))); ok(cung.map(x => x.ma).sort(), [200, 409], 'hai người cùng bấm chỉ tính một lần');
ok([await xe(b1.id), await xe(b2.id), await xe(b3.id)], [1, 1, 0]); ok((await tinh([m2.id], 29)).ma, 200); ok([await xe(m1.id), await xe(m2.id)], [0, 1]);
const b4 = await moiDon(5); ok((await tinh([b4.id], 29)).ma, 200, 'khách sau bắt đầu lại từ 0');
ok(await thu(), truoc + 29); { const g1 = await moiDon(9), g2 = await moiDon(9, 'Xúc xích'); ok((await tinh([g1.id], g1.s)).ma, 200, 'gọi thêm lúc đang trả tiền thì vẫn tính được phần đã trả'); ok([await xe(g1.id), await xe(g2.id)], [1, 0]); ok((await tinh([g2.id], g2.s)).ma, 200); } const nkt = (await goi('/api/chu/ngay', null, chu)).x.nhatky.filter(x => x.viec === 'Tính tiền'); ok(nkt.length, 5); ok(nkt[4].nguoi, 'tí'); ok(nkt[4].ct, `Bàn 5, Đơn ${b1.so}, ${b2.so}. ${(b1.s + b2.s)}.000đ`);
ok((await goi(`/api/quan/don/${b4.id}/huy`, {v: (await xem(b4.id)).v, ly: 'thử huỷ'}, nv)).ma, 403, 'tính tiền rồi nhân viên không huỷ được'); ok((await goi(`/api/quan/don/${b4.id}/huy`, {v: (await xem(b4.id)).v, ly: 'thử huỷ'}, chu)).x.h, 1);

// Tiền mặt hay chuyển khoản, và hình mã ngân hàng
const cachCuoi = async cach => { const d = await moiDon(7); ok((await goi('/api/quan/tinh', {don: [d.id], s: 29, cach}, nv)).ma, 200); return (await goi('/api/chu/ngay', null, chu)).x.nhatky.find(x => x.viec === 'Tính tiền').ct; };
ok((await cachCuoi('mat')).endsWith('. Tiền mặt'), true); ok((await cachCuoi('ck')).endsWith('. Chuyển khoản'), true); ok((await cachCuoi('bậy')).endsWith('29.000đ'), true);
const cs = (await goi('/api/chu/ngay', null, chu)).x.don.filter(d => d.ban === 7); ok(cs.map(d => d.cach), ['mat', 'ck', null], 'cách trả lưu vào đơn');
const hinh = 'data:image/jpeg;base64,' + 'A'.repeat(400000);
ok((await goi('/api/quan/ma')).ma, 401); ok((await goi('/api/quan/ma', null, nv)).x, {ma: ''}); ok((await goi('/api/chu/ma', {ma: hinh}, nv)).ma, 403, 'nhân viên không đổi mã được');
ok((await goi('/api/chu/ma', {ma: 'javascript:1'}, chu)).ma, 400); ok((await goi('/api/chu/ma', {ma: hinh}, chu)).ma, 200); ok((await goi('/api/quan/ma', null, nv)).x.ma === hinh, true);
ok((await goi('/api/chu/ma', {ma: hinh + 'A'.repeat(300000)}, chu)).ma, 413); ok((await goi('/api/chu/ma', {ma: ''}, chu)).ma, 200); ok((await goi('/api/quan/ma', null, nv)).x, {ma: ''});

// Xoá doanh thu: chỉ chủ quán, lấy lại được, đơn tới sau không bị xoá lây
const so = async () => (await goi('/api/chu/ngay', null, chu)).x, xs = (b, c = chu) => goi('/api/chu/xoaso', b, c), s0 = await so(), t0 = await thu();
ok((await xs({ngay: s0.ngay, den: s0.cuoi}, nv)).ma, 403); ok((await xs({ngay: 'bậy', den: 1})).ma, 400); ok((await xs({ngay: s0.ngay})).ma, 400); ok((await xs({het: true, lai: true, den: 1})).ma, 400); ok((await xs({ngay: '2020-01-01', den: s0.cuoi})).ma, 400);
const sau = await moiDon(8); ok((await xs({ngay: s0.ngay, den: s0.cuoi})).x.n, s0.don.length); const s1 = await so(); ok(s1.don.map(d => d.id), [sau.id], 'đơn mới tới còn nguyên'); ok(s1.an, s0.don.length); ok(await thu(), 29);
ok((await goi('/api/quan/don', null, nv)).x.don.map(d => d.id), [sau.id]); ok((await goi(`/api/quan/don/${s0.don[0].id}/lam`, {v: 1}, nv)).ma, 404); ok(s1.nhatky[0].viec, 'Xoá doanh thu'); ok(s1.nhatky[0].canh, 1); ok(sau.so > Math.max(...s0.don.map(d => d.so)), true);
ok((await xs({ngay: s0.ngay, den: s1.cuoi, lai: true})).ma, 200); ok(await thu(), t0 + 29); ok((await xs({het: true, den: s1.cuoi})).ma, 200); ok(await thu(), 0); ok((await xs({het: true, den: s1.cuoi})).ma, 400); ok((await xs({ngay: s0.ngay, den: s1.cuoi, lai: true})).ma, 200); ok(await thu(), t0 + 29);

// Sổ món huỷ: chỉ chủ quán, không đụng tới doanh thu, gửi lại không ghi hai lần
{ const mh = (b, c = chu) => goi('/api/chu/monhuy', b, c), n0 = (await so()).ngay, tien0 = await thu(), don0 = (await so()).don.length, o = {ngay: n0, ma: crypto.randomUUID(), mon: [{k: 'Trà dâu', n: 2}, {k: 'Xúc xích', n: 1}]};
ok((await mh(o, nv)).ma, 403, 'nhân viên không ghi được'); ok((await mh(o, '')).ma, 401); ok((await mh(o)).ma, 200); ok((await mh(o)).ma, 200);
let x = await so(); ok(x.monhuy.map(y => [y.k, y.n]), [['Xúc xích', 1], ['Trà dâu', 2]], 'gửi lại không ghi hai lần'); ok(await thu(), tien0, 'doanh thu không đổi'); ok(x.don.length, don0);
for (const y of [{...o, ngay: '2999-01-01'}, {...o, ngay: 'bậy'}, {...o, ma: ''}, {...o, mon: []}, {...o, mon: [{k: 'Món lạ', n: 1}]}, {...o, mon: [{k: 'Trà dâu', n: 0}]}, {xoa: 'x'}]) ok((await mh(y)).ma, 400);
ok((await mh({ngay: '2020-01-01', ma: crypto.randomUUID(), mon: o.mon})).ma, 200); ok((await so()).monhuy.length, 2, 'ngày nào ghi ngày đó'); ok((await mh({xoa: x.monhuy[0].id}, nv)).ma, 403); ok((await mh({xoa: x.monhuy[0].id})).ma, 200); ok((await so()).monhuy.map(y => y.k), ['Trà dâu']); }

// Thông báo đẩy: phải đăng nhập, chỉ nhận địa chỉ của Apple, Google, Mozilla, Microsoft
const kb = (await goi('/api/quan/bao', null, nv)).x.khoa, p256dh = 'B'.repeat(87), auth = 'A'.repeat(22), dich = 'https://web.push.apple.com/thu'; assert.match(kb, /^[\w-]{87}$/); ok((await goi('/api/quan/bao', null, chu)).x.khoa, kb, 'khoá không đổi'); ok((await goi('/api/quan/bao')).ma, 401); ok((await goi('/api/quan/bao', {dich, p256dh, auth})).ma, 401);
for (const x of [{dich: 'https://example.com/x', p256dh, auth}, {dich: 'http://127.0.0.1/x', p256dh, auth}, {dich, p256dh: 'x', auth}, {dich, p256dh}]) ok((await goi('/api/quan/bao', x, nv)).ma, 400);
ok((await goi('/api/quan/bao', {dich, p256dh, auth}, nv)).ma, 200); ok((await goi('/api/don', don(it))).ma, 200, 'gửi thông báo hỏng thì đơn vẫn vào'); ok((await goi('/api/quan/bao', {dich, tat: true}, nv)).ma, 200);

// Tạm ngưng nhận đơn
ok((await goi('/api/quan/mo', {mo: false}, nv)).ma, 403, 'nhân viên không ngưng nhận đơn được'); await goi('/api/quan/mo', {mo: false}, chu); ok((await goi('/api/don', don(it))).ma, 403); ok((await goi('/api/quan/don', don(it), nv)).x.nguon, 'quan', 'quán vẫn nhập đơn được');
await goi('/api/quan/mo', {mo: true}, chu);
let chan = 0; for (let i = 0; i < 32; i++) chan += (await goi('/api/don', don(it))).ma === 429; assert.ok(chan > 0, 'phải chặn đặt dồn dập');

// Khoá nhân viên thì mất quyền ngay; đoán mật khẩu bị chặn
const ti = (await goi('/api/chu/nguoi', null, chu)).x.find(x => x.ten === 'tí'); await goi('/api/chu/nguoi/' + ti.id, {chan: true}, chu); ok((await goi('/api/quan/don', null, nv)).ma, 401); ok((await goi('/api/vao', {ten: 'tí', khoa: K('c')})).ma, 403);
// Xoá nhân viên: mất quyền ngay, lịch sử còn nguyên, tạo lại được cùng tên
await goi('/api/chu/nguoi/' + ti.id, {chan: false}, chu); const nv2 = (await goi('/api/vao', {ten: 'tí', khoa: K('c')})).c, ds2 = (await goi('/api/chu/nguoi', null, chu)).x, boss = ds2.find(x => x.vai === 'chu');
ok((await goi('/api/chu/nguoi/' + ti.id, {xoa: true}, nv2)).ma, 403); ok((await goi('/api/chu/nguoi/' + boss.id, {xoa: true}, chu)).ma, 400, 'không xoá được chủ quán');
ok((await goi('/api/chu/nguoi/' + ti.id, {xoa: true}, chu)).ma, 200); ok((await goi('/api/quan/don', null, nv2)).ma, 401); ok((await goi('/api/vao', {ten: 'tí', khoa: K('c')})).ma, 403); ok((await goi('/api/chu/nguoi/' + ti.id, {xoa: true}, chu)).ma, 404);
const nk2 = (await goi('/api/chu/ngay', null, chu)).x.nhatky; ok(nk2[0].viec, 'Xoá nhân viên'); ok(nk2.some(x => x.viec === 'Huỷ đơn' && x.nguoi === 'tí'), true, 'lịch sử còn nguyên');
ok((await goi('/api/chu/nguoi', {ten: 'tí', khoa: K('e')}, chu)).ma, 200); ok((await goi('/api/vao', {ten: 'tí', khoa: K('c')})).ma, 403, 'mật khẩu cũ không dùng lại được');
for (let i = 0; i < 5; i++) ok((await goi('/api/vao', {ten: 'chu', khoa: K('d')})).ma, 403); ok((await goi('/api/vao', {ten: 'chu', khoa: K('a')})).ma, 429);
ok((await goi('/api/ra', {}, chu)).ma, 200); ok((await goi('/api/chu/ngay', null, chu)).ma, 401);
console.log(`Đạt hết ${dem} kiểm tra.`);
