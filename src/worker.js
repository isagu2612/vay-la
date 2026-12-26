import {coMon, sachMon, tien} from '../public/menu.js';

/* ---------- Bảng dữ liệu: tự tạo ở lần chạy đầu ---------- */
const BANG = [
 // l: đã làm, pd: tiền đã thu, h: đã huỷ, lm: số món đã làm trước khi sửa, tr: số món trước khi thêm
 // v tăng mỗi lần đổi, để hai người bấm cùng lúc không đè lên nhau; dau là dấu của lần đổi gần nhất
 `CREATE TABLE IF NOT EXISTS don (id INTEGER PRIMARY KEY AUTOINCREMENT, ngay TEXT NOT NULL, so INTEGER NOT NULL, ma TEXT NOT NULL UNIQUE, tao INTEGER NOT NULL,
  ten TEXT NOT NULL, loai TEXT NOT NULL, tt TEXT NOT NULL, mon TEXT NOT NULL, g TEXT NOT NULL DEFAULT '', s INTEGER NOT NULL, pd INTEGER NOT NULL DEFAULT 0,
  nhan INTEGER NOT NULL DEFAULT 0, l INTEGER NOT NULL DEFAULT 0, h INTEGER NOT NULL DEFAULT 0, lm TEXT, tr TEXT, nguon TEXT NOT NULL, ip TEXT, lan TEXT NOT NULL DEFAULT '[]',
  v INTEGER NOT NULL DEFAULT 1, dau TEXT, UNIQUE(ngay, so))`,
 `CREATE INDEX IF NOT EXISTS don_ip ON don(ip, tao)`,
 `CREATE INDEX IF NOT EXISTS don_tao ON don(tao)`,
 `CREATE TABLE IF NOT EXISTS thu (id INTEGER PRIMARY KEY AUTOINCREMENT, don INTEGER NOT NULL, ngay TEXT NOT NULL, luc INTEGER NOT NULL, nguoi TEXT NOT NULL, loai TEXT NOT NULL, tien INTEGER NOT NULL)`,
 `CREATE INDEX IF NOT EXISTS thu_ngay ON thu(ngay)`,
 `CREATE TABLE IF NOT EXISTS nhatky (id INTEGER PRIMARY KEY AUTOINCREMENT, ngay TEXT NOT NULL, luc INTEGER NOT NULL, nguoi TEXT NOT NULL, don INTEGER, so INTEGER, viec TEXT NOT NULL, ct TEXT NOT NULL DEFAULT '', canh INTEGER NOT NULL DEFAULT 0)`,
 `CREATE INDEX IF NOT EXISTS nhatky_ngay ON nhatky(ngay)`,
 `CREATE TABLE IF NOT EXISTS nguoi (id INTEGER PRIMARY KEY AUTOINCREMENT, ten TEXT NOT NULL UNIQUE, vai TEXT NOT NULL, muoi TEXT NOT NULL, bam TEXT NOT NULL, khoa INTEGER NOT NULL DEFAULT 0)`,
 `CREATE TABLE IF NOT EXISTS phien (bam TEXT PRIMARY KEY, nguoi INTEGER NOT NULL, het INTEGER NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS saipass (k TEXT PRIMARY KEY, dem INTEGER NOT NULL, den INTEGER NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS cai (k TEXT PRIMARY KEY, gt TEXT NOT NULL)`,
 `INSERT OR IGNORE INTO cai VALUES ('bien','0'), ('mo','1'), ('nganhang','{}')`,
];
let san;
const taoBang = db => san ??= db.batch(BANG.map(s => db.prepare(s))).catch(e => { san = null; throw e; });

/* ---------- Đồ nghề ---------- */
class Loi extends Error { constructor(ma, chu) { super(chu); this.ma = ma; } }
const tra = (x, ma = 200, h = {}) => new Response(JSON.stringify(x), {status: ma, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h}});
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const bam = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const ngauNhien = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const ngayVN = ms => new Date(ms + 7 * 36e5).toISOString().slice(0, 10); // giờ Việt Nam
const chu = (x, dai) => String(x ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, dai);
const soMon = ds => Object.fromEntries(ds.map(x => [x.k, x.n]));
const LOAI = {'tai-quan': 'ngồi tại quán', 'mang-di': 'mang đi'}, TT = {tm: 'tiền mặt', ck: 'chuyển khoản'};
const tangBien = db => db.prepare(`UPDATE cai SET gt = gt + 1 WHERE k = 'bien'`);
const docCai = async db => Object.fromEntries((await db.prepare(`SELECT k, gt FROM cai`).all()).results.map(x => [x.k, x.gt]));
const mo = d => ({...d, mon: JSON.parse(d.mon), lm: d.lm && JSON.parse(d.lm), tr: d.tr && JSON.parse(d.tr)});
const conNo = d => (d.h ? 0 : d.s) - d.pd;
const layDon = async (db, cot, gt) => { const d = await db.prepare(`SELECT * FROM don WHERE ${cot} = ?`).bind(gt).first(); if (!d) throw new Loi(404, 'Không tìm thấy đơn này.'); return mo(d); };
const ghiSo = (db, nguoi, viec, ct = '', canh = 0) => { const t = Date.now(); return db.prepare(`INSERT INTO nhatky (ngay, luc, nguoi, viec, ct, canh) VALUES (?,?,?,?,?,?)`).bind(ngayVN(t), t, nguoi, viec, ct, canh); };

// Đổi một đơn. Đơn, tiền và nhật ký cùng ghi hoặc cùng không.
const COT = new Set(['mon', 'g', 's', 'pd', 'nhan', 'l', 'h', 'lm', 'tr', 'lan', 'tt']);
async function doiDon(db, d, doi, nguoi, viec, ct = '', {canh = 0, thu} = {}) {
 const t = Date.now(), dau = crypto.randomUUID(), k = Object.keys(doi).filter(x => COT.has(x));
 const gt = k.map(x => doi[x] !== null && typeof doi[x] === 'object' ? JSON.stringify(doi[x]) : doi[x]);
 const dung = `WHERE EXISTS (SELECT 1 FROM don WHERE id = ? AND dau = ?)`;
 const viecs = [
  db.prepare(`UPDATE don SET ${k.map(x => x + ' = ?, ').join('')}v = v + 1, dau = ? WHERE id = ? AND v = ?`).bind(...gt, dau, d.id, d.v),
  db.prepare(`INSERT INTO nhatky (ngay, luc, nguoi, don, so, viec, ct, canh) SELECT ?,?,?,?,?,?,?,? ${dung}`).bind(ngayVN(t), t, nguoi, d.id, d.so, viec, ct, canh, d.id, dau),
  tangBien(db),
 ];
 if (thu) viecs.push(db.prepare(`INSERT INTO thu (don, ngay, luc, nguoi, loai, tien) SELECT ?,?,?,?,?,? ${dung}`).bind(d.id, ngayVN(t), t, nguoi, thu.loai, thu.tien, d.id, dau));
 const [kq] = await db.batch(viecs);
 if (!kq.meta.changes) throw new Loi(409, 'Đơn vừa có người khác thay đổi. Xem lại rồi bấm lần nữa.');
}
// Món thay đổi thì tính lại món nào đã làm, món nào mới thêm
const sauSua = (d, mon) => {
 const cu = soMon(d.mon), lm = d.l ? cu : d.lm;
 return {mon, s: mon.reduce((a, x) => a + x.t, 0), lm: lm || null, tr: d.l ? cu : d.tr || cu, l: lm && mon.every(x => x.n <= (lm[x.k] || 0)) ? 1 : 0};
};
const soSanh = (cu, moi) => {
 const a = soMon(cu), b = soMon(moi), kq = [];
 for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if ((a[k] || 0) !== (b[k] || 0)) kq.push(`${k}: ${a[k] || 0} thành ${b[k] || 0}`);
 return {chu: kq.join('; ') || 'đổi ghi chú, tuỳ chọn', bot: Object.keys(a).some(k => (b[k] || 0) < a[k])};
};

/* ---------- Đăng nhập ---------- */
const docCookie = r => /(?:^|;\s*)phien=([0-9a-f]{64})/.exec(r.headers.get('cookie') || '')?.[1];
const cookie = (url, v, tuoi) => `phien=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${tuoi}${url.protocol === 'https:' ? '; Secure' : ''}`;
async function nguoiDung(r, db) {
 const c = docCookie(r); if (!c) return null;
 return db.prepare(`SELECT n.id, n.ten, n.vai FROM phien p JOIN nguoi n ON n.id = p.nguoi WHERE p.bam = ? AND p.het > ? AND n.khoa = 0`).bind(await bam(c), Date.now()).first();
}
async function moPhien(db, url, n) {
 const c = ngauNhien(), het = 30 * 864e5;
 await db.batch([db.prepare(`DELETE FROM phien WHERE het < ?`).bind(Date.now()), db.prepare(`INSERT INTO phien VALUES (?,?,?)`).bind(await bam(c), n.id, Date.now() + het), ghiSo(db, n.ten, 'Đăng nhập')]);
 return tra({ten: n.ten, vai: n.vai}, 200, {'set-cookie': cookie(url, c, het / 1000)});
}
// Trang web đã nghiền mật khẩu (PBKDF2) trước khi gửi, ở đây bọc thêm một lớp muối riêng
const khoaHopLe = k => typeof k === 'string' && /^[0-9a-f]{64}$/.test(k);
const tenDN = x => { const t = chu(x, 30).toLowerCase(); if (t.length < 2) throw new Loi(400, 'Tên đăng nhập cần ít nhất 2 chữ.'); return t; };
const taoNguoi = async (db, ten, vai, khoa) => { const muoi = ngauNhien(); return db.prepare(`INSERT INTO nguoi (ten, vai, muoi, bam) VALUES (?,?,?,?)`).bind(ten, vai, muoi, await bam(muoi + khoa)); };
async function chanDo(db, k) { const x = await db.prepare(`SELECT dem, den FROM saipass WHERE k = ?`).bind(k).first(); if (x && x.dem >= 5 && x.den > Date.now()) throw new Loi(429, 'Sai quá nhiều lần. Chờ 10 phút rồi thử lại.'); }
const ghiSai = (db, k) => { const t = Date.now(); return db.prepare(`INSERT INTO saipass VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET dem = CASE WHEN den < ?3 THEN 1 ELSE dem + 1 END, den = ?2`).bind(k, t + 6e5, t).run(); };

/* ---------- Khách ---------- */
const choKhach = (d, cai) => ({ma: d.ma, so: d.so, id: d.id, ngay: d.ngay, tao: d.tao, ten: d.ten, loai: d.loai, tt: d.tt, mon: d.mon, g: d.g, s: d.s, pd: d.pd, nhan: d.nhan, l: d.l, h: d.h,
 themDuoc: conThem(d), nganhang: d.tt === 'ck' && conNo(d) > 0 ? JSON.parse(cai.nganhang) : null});
const conThem = d => !d.h && Date.now() - d.tao < 5 * 36e5;
const LA_MA = /^[0-9a-f-]{36}$/;

async function taoDon(db, b, {nguon, ip, nguoi}) {
 if (!LA_MA.test(b.ma || '')) throw new Loi(400, 'Đơn không hợp lệ.');
 const cu = await db.prepare(`SELECT * FROM don WHERE ma = ?`).bind(b.ma).first();
 if (cu) return mo(cu); // mạng chập chờn, gửi lại cùng một đơn thì không tạo thêm
 const mon = sachMon(b.mon), ten = chu(b.ten, 30);
 if (!mon) throw new Loi(400, 'Có món không còn trong menu. Tải lại trang rồi chọn lại.');
 if (!ten) throw new Loi(400, 'Chưa có tên để quán gọi.');
 if (!Object.hasOwn(LOAI, b.loai) || !Object.hasOwn(TT, b.tt)) throw new Loi(400, 'Chọn chỗ dùng và cách trả tiền.');
 const t = Date.now(), ngay = ngayVN(t), s = mon.reduce((a, x) => a + x.t, 0), nhan = nguon === 'quan' ? 1 : 0;
 await db.batch([
  db.prepare(`INSERT INTO don (ngay, so, ma, tao, ten, loai, tt, mon, g, s, nhan, nguon, ip) SELECT ?1, COALESCE(MAX(so), 0) + 1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12 FROM don WHERE ngay = ?1`)
   .bind(ngay, b.ma, t, ten, b.loai, b.tt, JSON.stringify(mon), chu(b.g, 200), s, nhan, nguon, ip || null),
  db.prepare(`INSERT INTO nhatky (ngay, luc, nguoi, don, so, viec, ct) SELECT ngay, tao, ?, id, so, 'Đặt đơn', ? FROM don WHERE ma = ?`).bind(nguoi, `${tien(s)}, ${LOAI[b.loai]}, ${TT[b.tt]}`, b.ma),
  tangBien(db),
 ]);
 return layDon(db, 'ma', b.ma);
}

async function khach(r, db, duong, b, ip) {
 if (duong === '/api/thongtin') return tra({mo: (await docCai(db)).mo === '1'});
 const cai = await docCai(db);
 if (duong === '/api/don' && r.method === 'POST') {
  if (cai.mo !== '1') throw new Loi(403, 'Quán đang tạm ngưng nhận đơn. Bạn gọi trực tiếp tại quầy nhé.');
  const maIp = (await bam(ngayVN(Date.now()) + ip)).slice(0, 20);
  const x = await db.prepare(`SELECT COUNT(*) n FROM don WHERE ip = ? AND tao > ?`).bind(maIp, Date.now() - 6e5).first();
  if (x.n >= 10) throw new Loi(429, 'Đặt hơi nhanh rồi. Chờ vài phút hoặc gọi trực tiếp tại quầy nhé.');
  return tra(choKhach(await taoDon(db, b, {nguon: 'khach', ip: maIp, nguoi: 'Khách'}), cai));
 }
 const m = /^\/api\/don\/([0-9a-f-]{36})(\/them)?$/.exec(duong);
 if (m && !m[2] && r.method === 'GET') return tra(choKhach(await layDon(db, 'ma', m[1]), cai));
 if (m && m[2] && r.method === 'POST') {
  if (cai.mo !== '1') throw new Loi(403, 'Quán đang tạm ngưng nhận đơn. Bạn gọi trực tiếp tại quầy nhé.');
  const moi = sachMon(b.mon); if (!moi || !LA_MA.test(b.lan || '')) throw new Loi(400, 'Có món không còn trong menu. Tải lại trang rồi chọn lại.');
  for (let i = 0; ; i++) {
   const d = await layDon(db, 'ma', m[1]), lan = JSON.parse(d.lan);
   if (lan.includes(b.lan)) return tra(choKhach(d, cai));
   if (!conThem(d)) throw new Loi(400, 'Đơn này đã đóng. Bạn đặt thành đơn mới nhé.');
   if (lan.length >= 20) throw new Loi(429, 'Đơn này thêm nhiều lần rồi. Bạn gọi trực tiếp tại quầy nhé.');
   const mon = d.mon.map(x => ({...x}));
   for (const x of moi) {
    const y = mon.find(y => y.k === x.k);
    if (!y) { mon.push(x); continue; }
    if (y.n + x.n > 99) throw new Loi(400, 'Số lượng nhiều quá. Bạn gọi trực tiếp tại quầy nhé.');
    y.n += x.n; y.c = [...y.c, ...x.c]; y.t += x.t; y.g = [y.g, x.g && 'Gọi thêm: ' + x.g].filter(Boolean).join('; ').slice(0, 300);
   }
   const g = [d.g, chu(b.g, 200)].filter(Boolean).join('; ').slice(0, 500);
   try { await doiDon(db, d, {...sauSua(d, mon), g, nhan: 0, lan: [...lan, b.lan]}, 'Khách', 'Gọi thêm', soSanh(d.mon, mon).chu); }
   catch (e) { if (e.ma === 409 && i < 4) continue; throw e; }
   return tra(choKhach(await layDon(db, 'id', d.id), cai));
  }
 }
 throw new Loi(404, 'Không có trang này.');
}

/* ---------- Nhân viên ---------- */
const choQuan = d => { const {ip, lan, dau, ...x} = d; return x; };
async function quan(r, db, duong, b, toi, url) {
 const chuQuan = toi.vai === 'chu';
 if (duong === '/api/quan/don' && r.method === 'GET') {
  const t = Date.now(), ngay = ngayVN(t), {bien, mo: dangMo} = await docCai(db), v = `${ngay}.${bien}`;
  if (url.searchParams.get('v') === v) return tra({v});
  const {results} = await db.prepare(`SELECT * FROM don WHERE tao > ? AND (ngay = ? OR (h = 0 AND (l = 0 OR pd <> s)) OR (h = 1 AND pd <> 0)) ORDER BY id`).bind(t - 2 * 864e5, ngay).all();
  return tra({v, mo: dangMo === '1', don: results.map(d => choQuan(mo(d)))});
 }
 if (duong === '/api/quan/don' && r.method === 'POST') return tra(choQuan(await taoDon(db, b, {nguon: 'quan', nguoi: toi.ten})));
 if (duong === '/api/quan/mo' && r.method === 'POST') {
  await db.batch([db.prepare(`UPDATE cai SET gt = ? WHERE k = 'mo'`).bind(b.mo ? '1' : '0'), tangBien(db), ghiSo(db, toi.ten, b.mo ? 'Mở nhận đơn' : 'Ngưng nhận đơn')]);
  return tra({mo: !!b.mo});
 }
 const m = /^\/api\/quan\/don\/(\d+)(?:\/([a-z]+))?$/.exec(duong); if (!m) throw new Loi(404, 'Không có trang này.');
 const d = await layDon(db, 'id', +m[1]);
 if (r.method === 'GET' && !m[2]) return tra(choQuan(d));
 if (r.method !== 'POST') throw new Loi(405, 'Không làm được.');
 if (b.v !== d.v) throw new Loi(409, 'Đơn vừa có người khác thay đổi. Xem lại rồi bấm lần nữa.');
 const ly = chu(b.ly, 200), canLy = () => { if (ly.length < 3) throw new Loi(400, 'Ghi lý do trước đã.'); };
 const viec = m[2];
 if (d.h && !['thu', 'khoiphuc'].includes(viec)) throw new Loi(400, 'Đơn này đã huỷ.');
 if (viec === 'nhan') await doiDon(db, d, {nhan: 1}, toi.ten, 'Nhận đơn');
 else if (viec === 'lam') await doiDon(db, d, {l: d.l ? 0 : 1, nhan: 1}, toi.ten, d.l ? 'Bỏ dấu đã làm' : 'Đã làm xong');
 else if (viec === 'thu') {
  if (!b.bo && !Object.hasOwn(TT, b.loai)) throw new Loi(400, 'Chọn tiền mặt hay chuyển khoản.');
  let so = conNo(d);
  if (b.bo) { // bấm nhầm "đã thu": ghi một dòng âm chứ không xoá dòng cũ
   canLy(); const x = await db.prepare(`SELECT loai, tien FROM thu WHERE don = ? ORDER BY id DESC LIMIT 1`).bind(d.id).first();
   if (!x || x.tien <= 0 || so !== 0) throw new Loi(400, 'Không có lần thu nào để bỏ.');
   await doiDon(db, d, {pd: d.pd - x.tien}, toi.ten, 'Bỏ dấu đã thu', `${tien(x.tien)} ${TT[x.loai]}. Lý do: ${ly}`, {canh: 1, thu: {loai: x.loai, tien: -x.tien}});
  } else {
   if (!so) throw new Loi(400, 'Đơn này đã thu đủ.');
   await doiDon(db, d, {pd: d.pd + so}, toi.ten, so > 0 ? 'Thu tiền' : 'Trả lại tiền', `${tien(Math.abs(so))} ${TT[b.loai]}`, {canh: so < 0 ? 1 : 0, thu: {loai: b.loai, tien: so}});
  }
 } else if (viec === 'huy') { canLy(); await doiDon(db, d, {h: 1}, toi.ten, 'Huỷ đơn', `${tien(d.s)}${d.pd ? `, đã thu ${tien(d.pd)}` : ''}. Lý do: ${ly}`, {canh: 1}); }
 else if (viec === 'khoiphuc') {
  if (!chuQuan) throw new Loi(403, 'Chỉ chủ quán khôi phục được đơn đã huỷ.');
  if (!d.h) throw new Loi(400, 'Đơn này chưa huỷ.');
  await doiDon(db, d, {h: 0}, toi.ten, 'Khôi phục đơn');
 } else if (viec === 'sua') {
  const moi = sachMon(b.mon); if (!moi) throw new Loi(400, 'Có món không còn trong menu. Tải lại trang rồi chọn lại.');
  const mon = [...moi, ...d.mon.filter(x => !coMon(x.k))], doi = sauSua(d, mon), ss = soSanh(d.mon, mon), giam = ss.bot || doi.s < d.s;
  if (giam) canLy();
  await doiDon(db, d, {...doi, g: chu(b.g, 500), nhan: 1}, toi.ten, giam ? 'Bớt món' : 'Sửa đơn', `${ss.chu}. ${tien(d.s)} thành ${tien(doi.s)}${giam ? `. Lý do: ${ly}` : ''}`, {canh: giam ? 1 : 0});
 } else throw new Loi(404, 'Không có trang này.');
 return tra(choQuan(await layDon(db, 'id', d.id)));
}

/* ---------- Chủ quán ---------- */
async function chuQuan(r, db, duong, b, toi, url) {
 if (duong === '/api/chu/ngay') {
  const ngay = url.searchParams.get('d') || ngayVN(Date.now()); if (!/^\d{4}-\d\d-\d\d$/.test(ngay)) throw new Loi(400, 'Ngày không đúng.');
  const [don, thu, nk] = await db.batch([db.prepare(`SELECT * FROM don WHERE ngay = ? ORDER BY id`).bind(ngay), db.prepare(`SELECT loai, SUM(tien) tien FROM thu WHERE ngay = ? GROUP BY loai`).bind(ngay), db.prepare(`SELECT luc, nguoi, so, viec, ct, canh FROM nhatky WHERE ngay = ? ORDER BY id DESC LIMIT 1000`).bind(ngay)]);
  return tra({ngay, don: don.results.map(d => choQuan(mo(d))), thu: {tm: 0, ck: 0, ...Object.fromEntries(thu.results.map(x => [x.loai, x.tien]))}, nhatky: nk.results});
 }
 if (duong === '/api/chu/nguoi' && r.method === 'GET') return tra((await db.prepare(`SELECT id, ten, vai, khoa FROM nguoi ORDER BY id`).all()).results);
 if (duong === '/api/chu/nguoi' && r.method === 'POST') {
  const ten = tenDN(b.ten); if (!khoaHopLe(b.khoa)) throw new Loi(400, 'Mật khẩu không hợp lệ.');
  if (await db.prepare(`SELECT 1 x FROM nguoi WHERE ten = ?`).bind(ten).first()) throw new Loi(400, 'Tên này đã có người dùng.');
  await db.batch([await taoNguoi(db, ten, 'nv', b.khoa), ghiSo(db, toi.ten, 'Thêm nhân viên', ten)]);
  return tra({ok: 1});
 }
 const m = /^\/api\/chu\/nguoi\/(\d+)$/.exec(duong);
 if (m && r.method === 'POST') {
  const n = await db.prepare(`SELECT * FROM nguoi WHERE id = ?`).bind(+m[1]).first(); if (!n) throw new Loi(404, 'Không có người này.');
  const dangXuat = db.prepare(`DELETE FROM phien WHERE nguoi = ?`).bind(n.id);
  if (b.khoa !== undefined) {
   if (!khoaHopLe(b.khoa)) throw new Loi(400, 'Mật khẩu không hợp lệ.');
   const muoi = ngauNhien(); await db.batch([db.prepare(`UPDATE nguoi SET muoi = ?, bam = ? WHERE id = ?`).bind(muoi, await bam(muoi + b.khoa), n.id), dangXuat, ghiSo(db, toi.ten, 'Đổi mật khẩu', n.ten)]);
   if (n.id === toi.id) return moPhien(db, url, n);
  } else {
   if (n.vai === 'chu') throw new Loi(400, 'Không khoá được tài khoản chủ quán.');
   await db.batch([db.prepare(`UPDATE nguoi SET khoa = ? WHERE id = ?`).bind(b.chan ? 1 : 0, n.id), dangXuat, ghiSo(db, toi.ten, b.chan ? 'Khoá nhân viên' : 'Mở khoá nhân viên', n.ten)]);
  }
  return tra({ok: 1});
 }
 if (duong === '/api/chu/nganhang' && r.method === 'GET') return tra(JSON.parse((await docCai(db)).nganhang));
 if (duong === '/api/chu/nganhang' && r.method === 'POST') {
  const x = {bin: chu(b.bin, 6), nh: chu(b.nh, 40), stk: chu(b.stk, 19).replace(/\s/g, ''), chu: chu(b.chu, 50).toUpperCase()};
  if (x.stk && (!/^\d{6}$/.test(x.bin) || !/^[0-9A-Za-z]{4,19}$/.test(x.stk) || !x.chu)) throw new Loi(400, 'Điền đủ ngân hàng, số tài khoản và tên chủ tài khoản.');
  await db.batch([db.prepare(`UPDATE cai SET gt = ? WHERE k = 'nganhang'`).bind(JSON.stringify(x.stk ? x : {})), ghiSo(db, toi.ten, 'Đổi tài khoản ngân hàng', x.stk ? `${x.nh}, đuôi ${x.stk.slice(-4)}` : 'Xoá', 1)]);
  return tra(x.stk ? x : {});
 }
 throw new Loi(404, 'Không có trang này.');
}

async function api(r, env, url) {
 const db = env.DB, duong = url.pathname, ip = r.headers.get('cf-connecting-ip') || 'may-nha';
 let b = {};
 if (r.method === 'POST') {
  const goc = r.headers.get('origin'); if (goc && goc !== url.origin) throw new Loi(403, 'Không cho phép.');
  if (!/^application\/json/.test(r.headers.get('content-type') || '')) throw new Loi(415, 'Sai kiểu dữ liệu.');
  const s = await r.text(); if (s.length > 30000) throw new Loi(413, 'Đơn quá dài.');
  try { b = JSON.parse(s); } catch { throw new Loi(400, 'Dữ liệu hỏng.'); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Loi(400, 'Dữ liệu hỏng.');
 } else if (r.method !== 'GET') throw new Loi(405, 'Không làm được.');
 await taoBang(db);

 if (duong === '/api/toi') { const n = await nguoiDung(r, db); return tra({toi: n && {ten: n.ten, vai: n.vai}, moi: !n && !(await db.prepare(`SELECT 1 x FROM nguoi LIMIT 1`).first())}); }
 if (duong === '/api/caidat' && r.method === 'POST') { // chỉ dùng được một lần, khi chưa có ai
  if (!env.MA_CAI_DAT) throw new Loi(503, 'Chưa đặt MA_CAI_DAT trong Cloudflare.');
  await chanDo(db, 'cai|' + ip);
  if (await bam(String(b.ma)) !== await bam(env.MA_CAI_DAT)) { await ghiSai(db, 'cai|' + ip); throw new Loi(403, 'Mã cài đặt không đúng.'); }
  const ten = tenDN(b.ten); if (!khoaHopLe(b.khoa)) throw new Loi(400, 'Mật khẩu không hợp lệ.');
  const muoi = ngauNhien(), kq = await db.prepare(`INSERT INTO nguoi (ten, vai, muoi, bam) SELECT ?, 'chu', ?, ? WHERE NOT EXISTS (SELECT 1 FROM nguoi)`).bind(ten, muoi, await bam(muoi + b.khoa)).run();
  if (!kq.meta.changes) throw new Loi(403, 'Quán đã cài đặt rồi. Đăng nhập nhé.');
  return moPhien(db, url, await db.prepare(`SELECT * FROM nguoi WHERE ten = ?`).bind(ten).first());
 }
 if (duong === '/api/vao' && r.method === 'POST') {
  const ten = tenDN(b.ten), k = ten + '|' + ip; await chanDo(db, k);
  const n = await db.prepare(`SELECT * FROM nguoi WHERE ten = ?`).bind(ten).first();
  if (!n || await bam(n.muoi + String(b.khoa)) !== n.bam) { await ghiSai(db, k); throw new Loi(403, 'Sai tên hoặc mật khẩu.'); }
  if (n.khoa) throw new Loi(403, 'Tài khoản này đang bị khoá.');
  await db.prepare(`DELETE FROM saipass WHERE k = ?`).bind(k).run();
  return moPhien(db, url, n);
 }
 if (duong === '/api/ra' && r.method === 'POST') { const c = docCookie(r); if (c) await db.prepare(`DELETE FROM phien WHERE bam = ?`).bind(await bam(c)).run(); return tra({ok: 1}, 200, {'set-cookie': cookie(url, '', 0)}); }
 if (/^\/api\/(quan|chu)\//.test(duong)) {
  const toi = await nguoiDung(r, db); if (!toi) throw new Loi(401, 'Cần đăng nhập.');
  if (duong.startsWith('/api/quan/')) return quan(r, db, duong, b, toi, url);
  if (toi.vai !== 'chu') throw new Loi(403, 'Chỉ chủ quán xem được.');
  return chuQuan(r, db, duong, b, toi, url);
 }
 return khach(r, db, duong, b, ip);
}

export default {
 async fetch(r, env) {
  const url = new URL(r.url);
  if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(r);
  try { return await api(r, env, url); }
  catch (e) {
   if (e instanceof Loi) return tra({loi: e.message}, e.ma);
   console.error(e); return tra({loi: 'Máy chủ gặp lỗi. Thử lại sau ít phút.'}, 500);
  }
 },
};
