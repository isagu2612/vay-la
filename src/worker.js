import {gui, mayDung, taoKhoa} from './day.js';
import {CHO, coMon, sachMon, tenCho, tenDon, tien} from '../public/menu.js';

/* ---------- Bảng dữ liệu: tự tạo ở lần chạy đầu ---------- */
const BANG = [
 // ban: số bàn, 0 là mang đi. l: đã làm, h: đã huỷ, lm: số món đã làm trước khi sửa, tr: số món trước khi thêm
 // tt: đã tính tiền, bàn trống lại. Chỉ để dọn bàn, doanh thu vẫn tính từ lúc đặt
 // cach: khách trả bằng gì, 'mat' tiền mặt hoặc 'ck' chuyển khoản
 // an: chủ quán đã xoá khỏi doanh thu. Chỉ ẩn đi, vẫn lấy lại được
 // v tăng mỗi lần đổi, để hai người bấm cùng lúc không đè lên nhau; dau là dấu của lần đổi gần nhất
 `CREATE TABLE IF NOT EXISTS don (id INTEGER PRIMARY KEY AUTOINCREMENT, ngay TEXT NOT NULL, so INTEGER NOT NULL, ma TEXT NOT NULL UNIQUE, tao INTEGER NOT NULL, ban INTEGER,
  mon TEXT NOT NULL, g TEXT NOT NULL DEFAULT '', s INTEGER NOT NULL,
  l INTEGER NOT NULL DEFAULT 0, h INTEGER NOT NULL DEFAULT 0, lm TEXT, tr TEXT, nguon TEXT NOT NULL, ip TEXT,
  v INTEGER NOT NULL DEFAULT 1, dau TEXT, tt INTEGER NOT NULL DEFAULT 0, an INTEGER NOT NULL DEFAULT 0, cach TEXT, UNIQUE(ngay, so))`,
 `CREATE INDEX IF NOT EXISTS don_ip ON don(ip, tao)`,
 `CREATE INDEX IF NOT EXISTS don_tao ON don(tao)`,
 `CREATE TABLE IF NOT EXISTS nhatky (id INTEGER PRIMARY KEY AUTOINCREMENT, ngay TEXT NOT NULL, luc INTEGER NOT NULL, nguoi TEXT NOT NULL, don INTEGER, so INTEGER, viec TEXT NOT NULL, ct TEXT NOT NULL DEFAULT '', canh INTEGER NOT NULL DEFAULT 0)`,
 `CREATE INDEX IF NOT EXISTS nhatky_ngay ON nhatky(ngay)`,
 // Sổ món huỷ chủ quán tự ghi, không dính tới đơn hay tiền. ma: dấu của lần lưu, mạng chập chờn gửi lại cũng không ghi hai lần
 `CREATE TABLE IF NOT EXISTS monhuy (id INTEGER PRIMARY KEY AUTOINCREMENT, ngay TEXT NOT NULL, luc INTEGER NOT NULL, ma TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL, UNIQUE(ma, k))`,
 `CREATE INDEX IF NOT EXISTS monhuy_ngay ON monhuy(ngay)`,
 `CREATE TABLE IF NOT EXISTS nguoi (id INTEGER PRIMARY KEY AUTOINCREMENT, ten TEXT NOT NULL UNIQUE, vai TEXT NOT NULL, muoi TEXT NOT NULL, bam TEXT NOT NULL, khoa INTEGER NOT NULL DEFAULT 0)`,
 `CREATE TABLE IF NOT EXISTS phien (bam TEXT PRIMARY KEY, nguoi INTEGER NOT NULL, het INTEGER NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS bao (dich TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, phien TEXT NOT NULL)`, // máy nhận thông báo đẩy, đi theo phiên đăng nhập
 `CREATE TABLE IF NOT EXISTS saipass (k TEXT PRIMARY KEY, dem INTEGER NOT NULL, den INTEGER NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS cai (k TEXT PRIMARY KEY, gt TEXT NOT NULL)`,
 `INSERT OR IGNORE INTO cai VALUES ('bien','0'), ('mo','1')`,
];
// Kho cũ chỉ ghi cách trả trong nhật ký: thêm cột, đơn nào khớp chắc chắn cả ngày, bàn, giờ và tổng tiền thì điền lại
async function themCach(db) {
 const nk = (await db.prepare(`SELECT ngay, luc, ct FROM nhatky WHERE viec = 'Tính tiền'`).all()).results, theo = new Map(), kq = {mat: [], ck: []};
 for (const d of (await db.prepare(`SELECT id, ngay, so, ban, tao, s FROM don WHERE tt = 1`).all()).results) theo.set(d.ngay + '|' + d.so, d);
 for (const x of nk) {
  const m = /^(Mang đi|Bàn (\d+)), Đơn ([\d, ]+)\. ([\d.]+)đ\. (Tiền mặt|Chuyển khoản)$/.exec(x.ct); if (!m) continue;
  const ds = m[3].split(', ').map(so => theo.get(x.ngay + '|' + so)); if (ds.some(d => !d || (d.ban || 0) !== +(m[2] || 0) || d.tao > x.luc) || ds.reduce((a, d) => a + d.s, 0) * 1000 !== +m[4].replaceAll('.', '')) continue;
  kq[m[5] === 'Tiền mặt' ? 'mat' : 'ck'].push(...ds.map(d => d.id));
 }
 await db.batch([db.prepare(`ALTER TABLE don ADD COLUMN cach TEXT`), ...Object.entries(kq).map(([c, ids]) => db.prepare(`UPDATE don SET cach = ? WHERE id IN (SELECT value FROM json_each(?))`).bind(c, JSON.stringify(ids)))]);
}
let san;
const taoBang = db => san ??= (async () => {
 await db.batch(BANG.map(s => db.prepare(s)));
 // Kho tạo từ bản cũ chưa có cột tt: thêm vào, đơn của những ngày trước coi như đã tính tiền
 const co = c => db.prepare(`SELECT 1 x FROM pragma_table_info('don') WHERE name = ?`).bind(c).first(), coTt = () => co('tt');
 if (!await coTt()) try { await db.batch([db.prepare(`ALTER TABLE don ADD COLUMN tt INTEGER NOT NULL DEFAULT 0`), db.prepare(`UPDATE don SET tt = 1 WHERE ngay < ?`).bind(ngayVN(Date.now()))]); }
 catch (e) { if (!await coTt()) throw e; } // máy chủ khác vừa thêm xong
 if (!await co('an')) try { await db.prepare(`ALTER TABLE don ADD COLUMN an INTEGER NOT NULL DEFAULT 0`).run(); } catch (e) { if (!await co('an')) throw e; }
 if (!await co('cach')) try { await themCach(db); } catch (e) { if (!await co('cach')) throw e; }
})().catch(e => { san = null; throw e; });

/* ---------- Đồ nghề ---------- */
class Loi extends Error { constructor(ma, chu) { super(chu); this.ma = ma; } }
const tra = (x, ma = 200, h = {}) => new Response(JSON.stringify(x), {status: ma, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h}});
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const bam = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const ngauNhien = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const ngayVN = ms => new Date(ms + 7 * 36e5).toISOString().slice(0, 10); // giờ Việt Nam
const chu = (x, dai) => String(x ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, dai);
const soMon = ds => Object.fromEntries(ds.map(x => [x.k, x.n]));
const tangBien = db => db.prepare(`UPDATE cai SET gt = gt + 1 WHERE k = 'bien'`);
const docCai = async db => Object.fromEntries((await db.prepare(`SELECT k, gt FROM cai WHERE k IN ('bien', 'mo')`).all()).results.map(x => [x.k, x.gt]));
const mo = d => ({...d, mon: JSON.parse(d.mon), lm: d.lm && JSON.parse(d.lm), tr: d.tr && JSON.parse(d.tr)});
const layDon = async (db, cot, gt) => { const d = await db.prepare(`SELECT * FROM don WHERE ${cot} = ?`).bind(gt).first(); if (!d) throw new Loi(404, 'Không tìm thấy đơn này.'); return mo(d); };
const ghiSo = (db, nguoi, viec, ct = '', canh = 0) => { const t = Date.now(); return db.prepare(`INSERT INTO nhatky (ngay, luc, nguoi, viec, ct, canh) VALUES (?,?,?,?,?,?)`).bind(ngayVN(t), t, nguoi, viec, ct, canh); };

/* ---------- Thông báo đẩy ---------- */
const docKhoa = async db => {
 const doc = () => db.prepare(`SELECT gt FROM cai WHERE k = 'vapid'`).first();
 let x = await doc(); if (!x) { await db.prepare(`INSERT OR IGNORE INTO cai VALUES ('vapid', ?)`).bind(await taoKhoa()).run(); x = await doc(); }
 return x.gt;
};
const guiMay = async (db, may, tin, web) => { const ma = await gui(may, tin, await docKhoa(db), web); if (ma === 404 || ma === 410) await db.prepare(`DELETE FROM bao WHERE dich = ?`).bind(may.dich).run(); return ma; };
// Chỉ gửi cho máy còn đăng nhập và không bị khoá
const baoDonMoi = async (db, d, web) => {
 const {results} = await db.prepare(`SELECT b.dich, b.p256dh, b.auth FROM bao b JOIN phien p ON p.bam = b.phien JOIN nguoi n ON n.id = p.nguoi WHERE p.het > ? AND n.khoa = 0 LIMIT 40`).bind(Date.now()).all();
 const tin = {ten: `${tenDon(d)} · ${tien(d.s)}`, chu: d.mon.map(x => `${x.n} x ${x.k}`).join(', ').slice(0, 300), the: 'don-' + d.id};
 await Promise.all(results.map(m => guiMay(db, m, tin, web)));
};

// Đổi một đơn. Đơn và nhật ký cùng ghi hoặc cùng không.
const COT = new Set(['ban', 'mon', 'g', 's', 'l', 'h', 'lm', 'tr']);
async function doiDon(db, d, doi, nguoi, viec, ct = '', canh = 0) {
 const t = Date.now(), dau = crypto.randomUUID(), k = Object.keys(doi).filter(x => COT.has(x));
 const gt = k.map(x => doi[x] !== null && typeof doi[x] === 'object' ? JSON.stringify(doi[x]) : doi[x]);
 const dung = `WHERE EXISTS (SELECT 1 FROM don WHERE id = ? AND dau = ?)`;
 const viecs = [
  db.prepare(`UPDATE don SET ${k.map(x => x + ' = ?, ').join('')}v = v + 1, dau = ? WHERE id = ? AND v = ?`).bind(...gt, dau, d.id, d.v),
  db.prepare(`INSERT INTO nhatky (ngay, luc, nguoi, don, so, viec, ct, canh) SELECT ?,?,?,?,?,?,?,? ${dung}`).bind(ngayVN(t), t, nguoi, d.id, d.so, viec, ct, canh, d.id, dau),
  tangBien(db),
 ];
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
const choKhach = d => ({ma: d.ma, so: d.so, ban: d.ban, id: d.id, ngay: d.ngay, tao: d.tao, mon: d.mon, g: d.g, s: d.s, l: d.l, h: d.h});
const LA_MA = /^[0-9a-f-]{36}$/;

async function taoDon(db, b, {nguon, ip, nguoi, bao}) {
 if (!LA_MA.test(b.ma || '')) throw new Loi(400, 'Đơn không hợp lệ.');
 const cu = await db.prepare(`SELECT * FROM don WHERE ma = ?`).bind(b.ma).first();
 if (cu) return mo(cu); // mạng chập chờn, gửi lại cùng một đơn thì không tạo thêm
 const mon = sachMon(b.mon);
 if (!mon) throw new Loi(400, 'Có món không còn trong menu. Tải lại trang rồi chọn lại.');
 if (!CHO.includes(b.ban)) throw new Loi(400, 'Số bàn không đúng. Quét lại mã QR nhé.');
 const t = Date.now(), ngay = ngayVN(t), s = mon.reduce((a, x) => a + x.t, 0);
 await db.batch([
  db.prepare(`INSERT INTO don (ngay, so, ma, tao, mon, g, s, nguon, ip, ban) SELECT ?1, COALESCE(MAX(so), 0) + 1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9 FROM don WHERE ngay = ?1`)
   .bind(ngay, b.ma, t, JSON.stringify(mon), chu(b.g, 200), s, nguon, ip || null, b.ban),
  db.prepare(`INSERT INTO nhatky (ngay, luc, nguoi, don, so, viec, ct) SELECT ngay, tao, ?, id, so, 'Đặt đơn', ? FROM don WHERE ma = ?`).bind(nguoi, (b.ban ? tenCho(b.ban) + ', ' : '') + tien(s), b.ma),
  tangBien(db),
 ]);
 const d = await layDon(db, 'ma', b.ma); bao?.(d); return d;
}

async function khach(r, db, duong, b, ip, bao) {
 if (duong === '/api/thongtin') return tra({mo: (await docCai(db)).mo === '1'});
 const cai = await docCai(db);
 if (duong === '/api/don' && r.method === 'POST') {
  if (cai.mo !== '1') throw new Loi(403, 'Quán đang tạm ngưng nhận đơn. Bạn gọi trực tiếp tại quầy nhé.');
  const maIp = (await bam(ngayVN(Date.now()) + ip)).slice(0, 20);
  const x = await db.prepare(`SELECT COUNT(*) n FROM don WHERE ip = ? AND tao > ?`).bind(maIp, Date.now() - 6e5).first();
  if (x.n >= 30) throw new Loi(429, 'Đặt hơi nhanh rồi. Chờ vài phút hoặc gọi trực tiếp tại quầy nhé.');
  return tra(choKhach(await taoDon(db, b, {nguon: 'khach', ip: maIp, nguoi: 'Khách', bao})));
 }
 const m = /^\/api\/don\/([0-9a-f-]{36})$/.exec(duong);
 if (m && r.method === 'GET') return tra(choKhach(await layDon(db, 'ma', m[1])));
 throw new Loi(404, 'Không có trang này.');
}

/* ---------- Nhân viên ---------- */
const GIU = 2 * 864e5; // đơn chưa làm hoặc chưa tính tiền được giữ trên bảng tối đa 2 ngày
const choQuan = d => { const {ip, dau, ...x} = d; return x; };
async function quan(r, db, duong, b, toi, url, gioiHan) {
 const chuQuan = toi.vai === 'chu';
 if (duong === '/api/quan/don' && r.method === 'GET') {
  const t = Date.now(), ngay = ngayVN(t), {bien, mo: dangMo} = await docCai(db), v = `${ngay}.${bien}`;
  if (url.searchParams.get('v') === v) return tra({v});
  const {results, meta} = await db.prepare(`SELECT * FROM don WHERE tao > ? AND an = 0 AND (ngay = ? OR (h = 0 AND (l = 0 OR tt = 0))) ORDER BY id`).bind(t - GIU, ngay).all();
  // day: kho dữ liệu đã đầy bao nhiêu phần trăm, chỉ chủ quán thấy
  return tra({v, mo: dangMo === '1', don: results.map(d => choQuan(mo(d))), ...(chuQuan ? {day: Math.floor(meta.size_after / (gioiHan * 1e4))} : {})});
 }
 if (duong === '/api/quan/don' && r.method === 'POST') return tra(choQuan(await taoDon(db, b, {nguon: 'quan', nguoi: toi.ten})));
 if (duong === '/api/quan/mo' && r.method === 'POST') {
  if (!chuQuan) throw new Loi(403, 'Chỉ chủ quán ngưng hoặc mở nhận đơn được.');
  await db.batch([db.prepare(`UPDATE cai SET gt = ? WHERE k = 'mo'`).bind(b.mo ? '1' : '0'), tangBien(db), ghiSo(db, toi.ten, b.mo ? 'Mở nhận đơn' : 'Ngưng nhận đơn')]);
  return tra({mo: !!b.mo});
 }
 if (duong === '/api/quan/bao' && r.method === 'GET') return tra({khoa: JSON.parse(await docKhoa(db)).chung});
 if (duong === '/api/quan/bao' && r.method === 'POST') {
  const dich = String(b.dich || ''); if (b.tat) { await db.prepare(`DELETE FROM bao WHERE dich = ?`).bind(dich).run(); return tra({ok: 1}); }
  if (!mayDung(dich) || !/^[\w-]{87}$/.test(b.p256dh) || !/^[\w-]{22}$/.test(b.auth)) throw new Loi(400, 'Máy này không nhận được thông báo.');
  await db.batch([db.prepare(`DELETE FROM bao WHERE phien NOT IN (SELECT bam FROM phien)`), db.prepare(`INSERT OR REPLACE INTO bao VALUES (?,?,?,?)`).bind(dich, b.p256dh, b.auth, await bam(docCookie(r)))]);
  if (!b.thu) return tra({ok: 1});
  const ma = await guiMay(db, {dich, p256dh: b.p256dh, auth: b.auth}, {ten: 'Đã bật thông báo', chu: 'Có đơn mới, máy này sẽ báo như vậy.', the: 'thu'}, url.origin);
  if (ma < 200 || ma >= 300) throw new Loi(502, 'Chưa gửi được thông báo thử. Chờ một chút rồi bấm lại nhé.');
  return tra({ok: 1});
 }
 if (duong === '/api/quan/ma' && r.method === 'GET') return tra({ma: (await db.prepare(`SELECT gt FROM cai WHERE k = 'ma'`).first())?.gt || ''});
 if (duong === '/api/quan/tinh' && r.method === 'POST') { // cả bàn, hoặc một đơn mang đi
  const ds = Array.isArray(b.don) ? b.don.filter(Number.isInteger).sort((x, y) => x - y) : [];
  if (!ds.length || ds.length > 90 || !Number.isInteger(b.s)) throw new Loi(400, 'Chưa có đơn nào để tính tiền.');
  const cach = {mat: 'Tiền mặt', ck: 'Chuyển khoản'}[b.cach];
  const o = ds.map(() => '?').join(), {results} = await db.prepare(`SELECT id, so, ban FROM don WHERE an = 0 AND id IN (${o}) ORDER BY id`).bind(...ds).all();
  const ban = results[0]?.ban || 0;
  if (results.length !== ds.length || results.some(d => (d.ban || 0) !== ban) || (!ban && ds.length > 1)) throw new Loi(400, 'Các đơn này không cùng một bàn.');
  // Chỉ tính khi các đơn và tổng tiền còn đúng như người bấm đang thấy. Đơn gọi thêm sau đó thì ở lại bàn, tính lần sau
  const t = Date.now(), dau = crypto.randomUUID(), con = `${ban ? 'ban' : 'id'} = ? AND tao > ? AND id <= ?`;
  const [kq] = await db.batch([
   db.prepare(`UPDATE don SET tt = 1, cach = ?, v = v + 1, dau = ? WHERE id IN (${o}) AND (SELECT group_concat(id) || '|' || SUM(s) FROM (SELECT id, s FROM don WHERE ${con} AND h = 0 AND tt = 0 AND an = 0 ORDER BY id)) = ?`).bind(cach ? b.cach : null, dau, ...ds, ban || ds[0], t - GIU, ds.at(-1), `${ds.join()}|${b.s}`),
   db.prepare(`INSERT INTO nhatky (ngay, luc, nguoi, viec, ct) SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM don WHERE id = ? AND dau = ?)`).bind(ngayVN(t), t, toi.ten, 'Tính tiền', `${ban ? tenCho(ban) : 'Mang đi'}, Đơn ${results.map(d => d.so).join(', ')}. ${tien(b.s)}${cach ? '. ' + cach : ''}`, ds[0], dau),
   tangBien(db),
  ]);
  if (!kq.meta.changes) throw new Loi(409, 'Bàn này vừa có thay đổi. Xem lại tổng tiền rồi bấm lần nữa.');
  return tra({xong: true});
 }
 const m = /^\/api\/quan\/don\/(\d+)(?:\/([a-z]+))?$/.exec(duong); if (!m) throw new Loi(404, 'Không có trang này.');
 const d = await layDon(db, 'id', +m[1]); if (d.an) throw new Loi(404, 'Chủ quán đã xoá đơn này khỏi sổ.');
 if (r.method === 'GET' && !m[2]) return tra(choQuan(d));
 if (r.method !== 'POST') throw new Loi(405, 'Không làm được.');
 if (b.v !== d.v) throw new Loi(409, 'Đơn vừa có người khác thay đổi. Xem lại rồi bấm lần nữa.');
 const ly = chu(b.ly, 200), canLy = () => { if (ly.length < 3) throw new Loi(400, 'Ghi lý do trước đã.'); };
 const viec = m[2];
 if (d.h && viec !== 'khoiphuc') throw new Loi(400, 'Đơn này đã huỷ.');
 if (viec === 'lam') await doiDon(db, d, {l: d.l ? 0 : 1}, toi.ten, d.l ? 'Bỏ dấu đã làm' : 'Đã làm xong');
 else if (viec === 'huy') { if (d.tt && !chuQuan) throw new Loi(403, 'Đơn đã tính tiền, chỉ chủ quán huỷ được.'); canLy(); await doiDon(db, d, {h: 1}, toi.ten, 'Huỷ đơn', `${tien(d.s)}. Lý do: ${ly}`, 1); }
 else if (viec === 'khoiphuc') {
  if (!chuQuan) throw new Loi(403, 'Chỉ chủ quán khôi phục được đơn đã huỷ.');
  if (!d.h) throw new Loi(400, 'Đơn này chưa huỷ.');
  await doiDon(db, d, {h: 0}, toi.ten, 'Khôi phục đơn');
 } else if (viec === 'sua') {
  if (!chuQuan) throw new Loi(403, 'Chỉ chủ quán sửa được đơn.');
  const moi = sachMon(b.mon); if (!moi) throw new Loi(400, 'Có món không còn trong menu. Tải lại trang rồi chọn lại.');
  const mon = [...moi, ...d.mon.filter(x => !coMon(x.k))], doi = sauSua(d, mon), ss = soSanh(d.mon, mon), giam = ss.bot || doi.s < d.s;
  if (giam) canLy();
  const cho = b.ban === undefined ? d.ban : b.ban; if (cho !== d.ban && !CHO.includes(cho)) throw new Loi(400, 'Số bàn không đúng.');
  if (cho !== d.ban) ss.chu = `${tenCho(d.ban) || 'Chưa có bàn'} thành ${tenCho(cho)}; ${ss.chu}`;
  await doiDon(db, d, {...doi, ban: cho, g: chu(b.g, 500)}, toi.ten, giam ? 'Bớt món' : 'Sửa đơn', `${ss.chu}. ${tien(d.s)} thành ${tien(doi.s)}${giam ? `. Lý do: ${ly}` : ''}`, giam ? 1 : 0);
 } else throw new Loi(404, 'Không có trang này.');
 return tra(choQuan(await layDon(db, 'id', d.id)));
}

/* ---------- Chủ quán ---------- */
async function chuQuan(r, db, duong, b, toi, url) {
 if (duong === '/api/chu/ngay') {
  const ngay = url.searchParams.get('d') || ngayVN(Date.now()); if (!/^\d{4}-\d\d-\d\d$/.test(ngay)) throw new Loi(400, 'Ngày không đúng.');
  const [don, nk, cuoi, mh] = await db.batch([db.prepare(`SELECT * FROM don WHERE ngay = ? ORDER BY id`).bind(ngay), db.prepare(`SELECT luc, nguoi, so, viec, ct, canh FROM nhatky WHERE ngay = ? ORDER BY id DESC LIMIT 1000`).bind(ngay), db.prepare(`SELECT MAX(id) id FROM don`), db.prepare(`SELECT id, luc, k, n FROM monhuy WHERE ngay = ? ORDER BY id DESC`).bind(ngay)]);
  return tra({ngay, don: don.results.filter(d => !d.an).map(d => choQuan(mo(d))), an: don.results.filter(d => d.an).length, cuoi: cuoi.results[0].id || 0, nhatky: nk.results, monhuy: mh.results});
 }
 if (duong === '/api/chu/monhuy' && r.method === 'POST') {
  if (b.xoa !== undefined) { if (!Number.isInteger(b.xoa)) throw new Loi(400, 'Không tìm thấy món này.'); await db.prepare(`DELETE FROM monhuy WHERE id = ?`).bind(b.xoa).run(); return tra({ok: 1}); }
  if (!/^\d{4}-\d\d-\d\d$/.test(b.ngay) || b.ngay > ngayVN(Date.now())) throw new Loi(400, 'Ngày không đúng.'); if (!/^[\w-]{8,64}$/.test(b.ma)) throw new Loi(400, 'Tải lại trang rồi làm lại nhé.');
  const mon = sachMon(b.mon); if (!mon) throw new Loi(400, 'Có món không còn trong menu. Tải lại trang rồi chọn lại.');
  await db.batch(mon.map(x => db.prepare(`INSERT OR IGNORE INTO monhuy (ngay, luc, ma, k, n) VALUES (?, ?, ?, ?, ?)`).bind(b.ngay, Date.now(), b.ma, x.k, x.n)));
  return tra({ok: 1});
 }
 // Xoá doanh thu của một ngày hoặc tất cả, hoặc lấy lại. den: đơn cuối cùng chủ quán đang thấy, đơn tới sau đó không bị xoá lây
 if (duong === '/api/chu/xoaso' && r.method === 'POST') {
  const het = b.het === true, lai = b.lai === true; if (het ? lai : !/^\d{4}-\d\d-\d\d$/.test(b.ngay)) throw new Loi(400, 'Ngày không đúng.'); if (!Number.isInteger(b.den)) throw new Loi(400, 'Tải lại trang rồi làm lại nhé.');
  const dk = `an = ${lai ? 1 : 0} AND id <= ?${het ? '' : ' AND ngay = ?'}`, gt = het ? [b.den] : [b.den, b.ngay];
  const x = await db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(CASE WHEN h = 0 THEN s END), 0) s FROM don WHERE ${dk}`).bind(...gt).first(); if (!x.n) throw new Loi(400, lai ? 'Không có đơn nào để lấy lại.' : 'Không có đơn nào để xoá.');
  await db.batch([db.prepare(`UPDATE don SET an = ${lai ? 0 : 1}, v = v + 1 WHERE ${dk}`).bind(...gt), ghiSo(db, toi.ten, lai ? 'Lấy lại doanh thu' : 'Xoá doanh thu', `${het ? 'Tất cả các ngày' : 'Ngày ' + b.ngay.split('-').reverse().join('/')}: ${x.n} đơn, ${tien(x.s)}`, 1), tangBien(db)]);
  return tra({n: x.n});
 }
 if (duong === '/api/chu/ma' && r.method === 'POST') { // hình mã QR ngân hàng, hiện lúc khách chuyển khoản
  const ma = String(b.ma ?? ''); if (ma && !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(ma)) throw new Loi(400, 'Hình này không dùng được.');
  await db.batch([ma ? db.prepare(`INSERT INTO cai VALUES ('ma', ?) ON CONFLICT(k) DO UPDATE SET gt = excluded.gt`).bind(ma) : db.prepare(`DELETE FROM cai WHERE k = 'ma'`), ghiSo(db, toi.ten, ma ? 'Đổi mã chuyển khoản' : 'Gỡ mã chuyển khoản', '', 1)]);
  return tra({ok: 1});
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
  } else if (b.xoa) { // chỉ xoá đăng nhập, đơn và nhật ký vẫn giữ tên người này
   if (n.vai === 'chu') throw new Loi(400, 'Không xoá được tài khoản chủ quán.');
   await db.batch([dangXuat, db.prepare(`DELETE FROM nguoi WHERE id = ?`).bind(n.id), ghiSo(db, toi.ten, 'Xoá nhân viên', n.ten)]);
  } else {
   if (n.vai === 'chu') throw new Loi(400, 'Không khoá được tài khoản chủ quán.');
   await db.batch([db.prepare(`UPDATE nguoi SET khoa = ? WHERE id = ?`).bind(b.chan ? 1 : 0, n.id), dangXuat, ghiSo(db, toi.ten, b.chan ? 'Khoá nhân viên' : 'Mở khoá nhân viên', n.ten)]);
  }
  return tra({ok: 1});
 }
 throw new Loi(404, 'Không có trang này.');
}

async function api(r, env, url, ctx) {
 const db = env.DB, duong = url.pathname, ip = r.headers.get('cf-connecting-ip') || 'may-nha';
 let b = {};
 if (r.method === 'POST') {
  const goc = r.headers.get('origin'); if (goc && goc !== url.origin) throw new Loi(403, 'Không cho phép.');
  if (!/^application\/json/.test(r.headers.get('content-type') || '')) throw new Loi(415, 'Sai kiểu dữ liệu.');
  const s = await r.text(); if (s.length > (duong === '/api/chu/ma' ? 600000 : 30000)) throw new Loi(413, 'Đơn quá dài.');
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
  if (duong.startsWith('/api/quan/')) return quan(r, db, duong, b, toi, url, +env.GIOI_HAN_MB || 500);
  if (toi.vai !== 'chu') throw new Loi(403, 'Chỉ chủ quán xem được.');
  return chuQuan(r, db, duong, b, toi, url);
 }
 return khach(r, db, duong, b, ip, d => ctx.waitUntil(baoDonMoi(db, d, url.origin).catch(e => console.error(e))));
}

export default {
 async fetch(r, env, ctx) {
  const url = new URL(r.url);
  if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(r);
  try { return await api(r, env, url, ctx); }
  catch (e) {
   if (e instanceof Loi) return tra({loi: e.message}, e.ma);
   console.error(e); return tra({loi: 'Máy chủ gặp lỗi. Thử lại sau ít phút.'}, 500);
  }
 },
};
