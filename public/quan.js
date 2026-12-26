// Trang quán: nhân viên xem và xử lý đơn, chủ quán xem doanh thu và cài đặt.
import {tien} from './menu.js';
import {$, esc, gio, ngay, goi, conNo, monBill, LoiMang} from './chung.js';
import {veQR, vietQR, noiDung} from './qr.js';

let toi = null, don = [], ban = '', dangMo = true, nganHang = {}, tab = 'don', daBiet = null, homNay = '';

/* ---- Hộp hỏi và thông báo ---- */
let henLoi; const baoLoi = s => { $('loinhan').textContent = s; $('loinhan').hidden = false; clearTimeout(henLoi); henLoi = setTimeout(() => $('loinhan').hidden = true, 6000); };
// nut: [[chữ, giá trị, lớp]]; nhap: nhãn ô nhập; trả về {chon, nhap} hoặc null
const hoi = ({ten, chu = '', qr = '', nhap, kieu = 'text', it = 3, nut}) => new Promise(xong => {
 const d = $('hoi'); $('hoiten').textContent = ten; $('hoichu').textContent = chu; $('hoiqr').innerHTML = qr; $('hoio').hidden = !nhap; $('hoinhan').textContent = nhap || ''; $('hoinhap').value = ''; $('hoinhap').type = kieu; $('hoinhap').autocomplete = kieu === 'password' ? 'new-password' : 'off'; $('hoibao').textContent = '';
 $('hoinut').innerHTML = [...nut, ['Thôi', '', 'nhat']].map(([c, v, l = '']) => `<button class="nut ${l}" value="${v}">${esc(c)}</button>`).join('');
 const chon = v => { if (v && nhap && $('hoinhap').value.trim().length < it) { $('hoibao').textContent = `Cần ít nhất ${it} ký tự.`; $('hoinhap').focus(); return; } const kq = v ? {chon: v, nhap: $('hoinhap').value} : null; $('hoinhap').value = ''; d.close(); xong(kq); };
 $('hoinut').onclick = e => { const b = e.target.closest('button'); if (b) chon(b.value); };
 d.querySelector('form').onsubmit = e => { e.preventDefault(); if (nut.length === 1) chon(nut[0][1]); };
 d.oncancel = e => { e.preventDefault(); chon(''); }; d.showModal(); if (nhap) $('hoinhap').focus();
});

/* ---- Đăng nhập ---- */
// Nghiền mật khẩu ngay trên máy này, mật khẩu thật không bao giờ được gửi đi
const tenGon = s => s.normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 30).toLowerCase();
const khoa = async (ten, mk) => { const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(mk.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
 return [...new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('vay-la|' + tenGon(ten)), iterations: 400000}, k, 256))].map(x => x.toString(16).padStart(2, '0')).join(''); };
const manVao = moi => { toi = null; ban = ''; $('tab').hidden = true; for (const t of ['don', 'so', 'cai']) $('t-' + t).hidden = true; $('bang').innerHTML = $('so').innerHTML = '';
 $('vao').hidden = false; $('vao').dataset.moi = moi ? 1 : ''; $('oma').hidden = !moi; $('tenvao').textContent = moi ? 'Cài đặt lần đầu' : 'Đăng nhập'; $('huongdan').textContent = moi ? 'Tạo tài khoản chủ quán. Mã cài đặt là mã MA_CAI_DAT bạn đặt trong Cloudflare. Mật khẩu cần ít nhất 8 ký tự.' : '';
 $('vao').querySelector('.nut').textContent = moi ? 'Tạo tài khoản chủ quán' : 'Đăng nhập'; };
const guiForm = (f, viec) => f.addEventListener('submit', async e => { e.preventDefault(); const b = f.querySelector('.nut'), p = f.querySelector('.bao'); b.disabled = true; p.textContent = ''; try { p.textContent = await viec() || ''; } catch (e) { p.textContent = e.message; if (e.ma === 401) manVao(); } b.disabled = false; });
guiForm($('vao'), async () => { const ten = $('tenvaoo').value, mk = $('mk').value, moi = $('vao').dataset.moi;
 if (moi && mk.length < 8) throw new Error('Mật khẩu cần ít nhất 8 ký tự.');
 const n = await goi(moi ? '/api/caidat' : '/api/vao', {ten, khoa: await khoa(ten, mk), ma: $('macai').value}); $('mk').value = $('macai').value = ''; batDau(n); });
const batDau = n => { toi = n; daBiet = null; $('vao').hidden = true; $('tab').hidden = false; document.querySelectorAll('.chuquan').forEach(x => x.hidden = n.vai !== 'chu'); $('toi').textContent = `Đang dùng: ${n.ten}${n.vai === 'chu' ? ' (chủ quán)' : ''}.`; moTab('don'); lay(); giuSang(); };
$('ra').addEventListener('click', async () => { try { await goi('/api/ra', {}); manVao(); } catch (e) { baoLoi(e.message); } });
const moTab = t => { tab = t; for (const x of ['don', 'so', 'cai']) $('t-' + x).hidden = x !== t; document.querySelectorAll('[data-tab]').forEach(b => b.toggleAttribute('aria-current', b.dataset.tab === t)); if (t === 'so') { $('ngay').value ||= homNay; laySo(); } if (t === 'cai') layCai(); };
$('tab').addEventListener('click', e => { const b = e.target.closest('button'); if (b) moTab(b.dataset.tab); });

/* ---- Đơn ---- */
const nutThu = d => { const no = conNo(d); return no > 0 ? `<button class="nut chua" data-v="thu">${d.pd ? 'Thu thêm' : 'Thu'} ${tien(no)}</button>` : no < 0 ? `<button class="nut chua" data-v="thu">Trả lại ${tien(-no)}</button>` : `<button class="nut roi" data-v="bothu">✓ Đã thu tiền</button>`; };
const phieu = d => `<article class="phieu giay${d.nhan ? '' : ' moi'}" data-id="${d.id}"><h4>Đơn ${d.so} <small>${d.ngay === homNay ? '' : ngay(d.ngay).slice(0, 5) + ' '}${gio(d.tao)}</small></h4>${d.h ? '<p class="loi">Đơn đã huỷ, còn phải trả lại tiền.</p>' : ''}${monBill(d)}
<div class="hai">${d.h ? '' : d.nhan ? `<button class="nut ${d.l ? 'roi' : 'chua'}" data-v="lam">${d.l ? '✓ Đã làm' : d.lm ? 'Chưa làm món thêm' : 'Chưa làm'}</button>` : `<button class="nut" data-v="nhan">${d.tr ? 'Nhận món thêm' : 'Nhận đơn'}</button>`}${nutThu(d)}</div>
${d.h ? '' : `<div class="phu"><button class="lienket" data-v="sua">Sửa, thêm món</button><button class="lienket" data-v="huy">${d.nhan ? 'Huỷ đơn' : 'Từ chối'}</button></div>`}</article>`;
const gonMon = d => d.mon.map(x => `${x.n} x ${x.k}`).join(', ');
const veBang = () => { const nhom = [['Chờ xác nhận', don.filter(d => !d.h && !d.nhan), 'gap'], ['Đang làm', don.filter(d => !d.h && d.nhan && !d.l)], ['Chờ thu tiền', don.filter(d => (d.h || d.nhan && d.l) && conNo(d))]], xong = don.filter(d => !conNo(d) && (d.h || d.nhan && d.l)).reverse();
 $('bang').innerHTML = (nhom.some(n => n[1].length) ? '' : '<p>Không có đơn nào đang chờ. Đơn mới sẽ tự hiện ở đây.</p>') + nhom.filter(n => n[1].length).map(([t, ds, l = '']) => `<h3 class="${l}">${t} <b>${ds.length}</b></h3><div class="luoi">${ds.map(phieu).join('')}</div>`).join('')
  + (xong.length ? `<h3>Đã xong <b>${xong.length}</b></h3><ul class="gon">${xong.map(d => `<li data-id="${d.id}"${d.h ? ' class="huy"' : ''}><div><b>Đơn ${d.so} · ${gio(d.tao)} · ${tien(d.s)}</b><small>${esc(gonMon(d))}</small></div>${d.h ? toi.vai === 'chu' ? '<button class="lienket" data-v="khoiphuc">Khôi phục</button>' : 'Đã huỷ' : '<button class="lienket" data-v="lam">Bỏ đã làm</button><button class="lienket" data-v="bothu">Bỏ đã thu</button><button class="lienket" data-v="sua">Sửa, thêm món</button><button class="lienket" data-v="huy">Huỷ</button>'}</li>`).join('')}</ul>` : '');
 const cho = nhom[0][1].length; document.title = (cho ? `(${cho}) ` : '') + 'Quản lý đơn - Vậy Là...'; $('mo').textContent = dangMo ? 'Đang nhận đơn' : 'Đang ngưng nhận đơn'; $('mo').classList.toggle('tat', !dangMo); };

const dangLam = new Set();
$('bang').addEventListener('click', async e => { const b = e.target.closest('button[data-v]'); if (!b) return; const id = +b.closest('[data-id]').dataset.id, d = don.find(x => x.id === id), v = b.dataset.v; if (!d || dangLam.has(id)) return;
 if (v === 'sua') { location.href = '/?sua=' + id; return; }
 let duong = v, x = {};
 if (v === 'thu') { const no = conNo(d), k = await hoi({ten: `Đơn ${d.so}`, chu: no > 0 ? `Thu ${tien(no)} bằng gì?` : `Trả lại khách ${tien(-no)} bằng gì?`, nut: [['Tiền mặt', 'tm'], ['Chuyển khoản', 'ck']]}); if (!k) return; x.loai = k.chon;
  if (no > 0 && k.chon === 'ck') { const n = nganHang; if (!await hoi({ten: `Đơn ${d.so}: ${tien(no)}`, chu: n.stk ? 'Đưa khách quét mã này. Thấy tiền vào tài khoản rồi mới bấm.' : 'Chưa điền tài khoản ngân hàng trong Cài đặt nên không có mã QR. Thấy tiền vào tài khoản rồi mới bấm.', qr: n.stk ? `${veQR(vietQR(n, no * 1000, noiDung(d)))}<div>${esc(n.nh)}: <b>${esc(n.stk)}</b><br>${esc(n.chu)}<br>Nội dung: <b>${noiDung(d)}</b></div>` : '', nut: [['Đã nhận tiền', 'ok']]})) return; } }
 if (v === 'bothu') { const k = await hoi({ten: `Đơn ${d.so}`, chu: 'Bỏ dấu đã thu tiền? Chủ quán sẽ thấy việc này.', nhap: 'Lý do', nut: [['Bỏ dấu', 'ok']]}); if (!k) return; duong = 'thu'; x = {bo: 1, ly: k.nhap}; }
 if (v === 'huy') { const k = await hoi({ten: `Huỷ Đơn ${d.so}`, chu: 'Đơn huỷ vẫn được lưu lại và chủ quán sẽ thấy.', nhap: 'Lý do', nut: [['Huỷ đơn', 'ok', 'tat']]}); if (!k) return; x.ly = k.nhap; }
 dangLam.add(id); b.disabled = true;
 try { const m = await goi(`/api/quan/don/${id}/${duong}`, {v: d.v, ...x}); don = don.map(y => y.id === id ? m : y); }
 catch (e) { if (e.ma === 401) return manVao(); baoLoi(e.message); if (e.ma === 409) ban = ''; }
 finally { dangLam.delete(id); if (toi) veBang(); }
 lay(); });
$('mo').addEventListener('click', async () => { if (dangMo && !await hoi({ten: 'Ngưng nhận đơn?', chu: 'Khách quét mã sẽ thấy báo quán tạm ngưng. Quán vẫn tự nhập đơn được.', nut: [['Ngưng nhận', 'ok', 'tat']]})) return; try { await goi('/api/quan/mo', {mo: !dangMo}); lay(); } catch (e) { baoLoi(e.message); } });

/* ---- Tự cập nhật và chuông ---- */
let am, coChuong = false, nhip = 0;
const keu = () => { if (!coChuong || !am) return; [0, .22, .44].forEach((t, i) => { const o = am.createOscillator(), g = am.createGain(); o.frequency.value = [880, 1175, 1568][i]; g.gain.setValueAtTime(.0001, am.currentTime + t); g.gain.exponentialRampToValueAtTime(.5, am.currentTime + t + .02); g.gain.exponentialRampToValueAtTime(.0001, am.currentTime + t + .35); o.connect(g).connect(am.destination); o.start(am.currentTime + t); o.stop(am.currentTime + t + .4); }); };
const veChuong = () => { $('chuong').textContent = coChuong ? 'Chuông: bật' : 'Bấm để bật chuông'; $('chuong').classList.toggle('tat', !coChuong); };
$('chuong').addEventListener('click', async () => { coChuong = !coChuong; if (coChuong) { am ??= new AudioContext(); await am.resume(); keu(); } veChuong(); });
let khoaMan; const giuSang = async () => { try { if (toi && !document.hidden) khoaMan = await navigator.wakeLock?.request('screen'); } catch {} };
let dangLay = false;
const lay = async () => { if (!toi || dangLay) return; dangLay = true;
 try { const x = await goi('/api/quan/don?v=' + encodeURIComponent(ban)); $('matmang').hidden = true;
  if (x.don && toi) { don = x.don; dangMo = x.mo; nganHang = x.nganhang; ban = x.v; homNay = x.v.split('.')[0]; veBang(); }
  const cho = new Set(don.filter(d => !d.h && !d.nhan).map(d => d.id + '.' + d.v)); if (daBiet && [...cho].some(i => !daBiet.has(i))) { keu(); nhip = 0; } else if (cho.size && ++nhip % 4 === 0) keu(); daBiet = cho; }
 catch (e) { if (e.ma === 401) manVao(); else if (e instanceof LoiMang) $('matmang').hidden = false; }
 dangLay = false; };
setInterval(lay, 4000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lay(); giuSang(); } });

/* ---- Doanh thu ---- */
let soNay;
const laySo = async () => { const d = $('ngay').value; if (!d) return; let x; try { x = await goi('/api/chu/ngay?d=' + d); } catch (e) { return e.ma === 401 ? manVao() : baoLoi(e.message); }
 if (d !== $('ngay').value) return;
 const ban = x.don.filter(y => !y.h), m = new Map(); for (const y of ban) for (const z of y.mon) { const c = m.get(z.k) || [0, 0]; m.set(z.k, [c[0] + z.n, c[1] + z.t]); }
 const mon = [...m].sort((a, b) => b[1][0] - a[1][0]), tong = ban.reduce((a, y) => a + y.s, 0), no = x.don.reduce((a, y) => a + Math.max(0, conNo(y)), 0), canh = x.nhatky.filter(y => y.canh);
 soNay = {x, mon, tong, no, ban}; const am = k => (k < 0 ? '-' : '') + tien(Math.abs(k)), dongNK = y => `<li${y.canh ? ' class="canh"' : ''}><div><b>${esc(y.viec)}${y.so ? `, Đơn ${y.so}` : ''}</b><small>${gio(y.luc)} · ${esc(y.nguoi)}${y.ct ? ' · ' + esc(y.ct) : ''}</small></div></li>`;
 $('so').innerHTML = `<div class="soto"><div>Tiền mặt đã thu<b>${am(x.thu.tm)}</b></div><div>Chuyển khoản đã thu<b>${am(x.thu.ck)}</b></div><div>Chưa thu<b>${tien(no)}</b></div><div>Tổng bán, ${ban.length} đơn<b>${tien(tong)}</b></div></div>
<div class="socot"><div><h3>Cần để ý (${canh.length})</h3><ul class="gon">${canh.map(dongNK).join('') || '<li>Không có đơn bị huỷ, bớt món hay trả lại tiền.</li>'}</ul></div>
<div><h3>Đã bán</h3><ul class="gon">${mon.map(([k, [n, t]]) => `<li><span>${n} x ${esc(k)}</span><b>${tien(t)}</b></li>`).join('') || '<li>Chưa bán món nào.</li>'}</ul><button class="nut" id="chep">Sao chép tổng kết</button></div>
<div><h3>Từng đơn</h3><ul class="gon">${[...x.don].reverse().map(d => `<li${d.h ? ' class="huy"' : ''}><div><b>Đơn ${d.so} · ${gio(d.tao)} · ${tien(d.s)}</b><small>${esc(gonMon(d))}</small></div>${d.h ? 'Đã huỷ' : conNo(d) > 0 ? 'Chưa thu ' + tien(conNo(d)) : ''}</li>`).join('') || '<li>Chưa có đơn nào.</li>'}</ul></div>
<div><h3>Toàn bộ lịch sử</h3><ul class="gon">${x.nhatky.map(dongNK).join('') || '<li>Chưa có gì.</li>'}</ul></div></div>`; };
$('ngay').addEventListener('change', laySo);
$('so').addEventListener('click', async e => { if (e.target.id !== 'chep') return; const {x, mon, tong, no, ban} = soNay;
 try { await navigator.clipboard.writeText(['CHỐT SỔ VẬY LÀ...', 'Ngày ' + ngay(x.ngay), ...mon.map(([k, [n, t]]) => `${n} x ${k}: ${tien(t)}`), 'Số đơn: ' + ban.length, 'Tổng bán: ' + tien(tong), 'Tiền mặt đã thu: ' + tien(x.thu.tm), 'Chuyển khoản đã thu: ' + tien(x.thu.ck), 'Chưa thu: ' + tien(no)].join('\n')); e.target.textContent = 'Đã sao chép'; } catch { baoLoi('Máy không cho sao chép.'); } });

/* ---- Cài đặt ---- */
const NH = [['970436', 'Vietcombank'], ['970422', 'MB Bank'], ['970407', 'Techcombank'], ['970416', 'ACB'], ['970415', 'VietinBank'], ['970418', 'BIDV'], ['970405', 'Agribank'], ['970432', 'VPBank'], ['970423', 'TPBank'], ['970403', 'Sacombank'], ['970441', 'VIB'], ['970443', 'SHB'], ['970437', 'HDBank'], ['970426', 'MSB'], ['970448', 'OCB'], ['970440', 'SeABank'], ['970431', 'Eximbank'], ['970449', 'LPBank'], ['970428', 'Nam A Bank'], ['970425', 'ABBank']];
$('nhbin').innerHTML = NH.map(([b, t]) => `<option value="${b}">${t}</option>`).join('');
const veThu = x => $('thuqr').innerHTML = x.stk ? `<b>Quét thử bằng app ngân hàng</b>${veQR(vietQR(x, 1000, 'THU'))}<div>Phải hiện đúng tên ${esc(x.chu)} và số tiền 1.000đ. Không cần chuyển thật.</div>` : '';
const layNguoi = async () => { $('nguoi').innerHTML = (await goi('/api/chu/nguoi')).map(n => `<li data-id="${n.id}" data-ten="${esc(n.ten)}"><span><b>${esc(n.ten)}</b>${n.vai === 'chu' ? ' (chủ quán)' : n.khoa ? ' (đang khoá)' : ''}</span><button class="lienket" data-n="mk">Đổi mật khẩu</button>${n.vai === 'chu' ? '' : `<button class="lienket" data-n="${n.khoa ? 'mo' : 'chan'}">${n.khoa ? 'Mở khoá' : 'Khoá'}</button>`}</li>`).join(''); };
const layCai = async () => { try { await layNguoi(); const x = await goi('/api/chu/nganhang'); if (x.stk) { $('nhbin').value = x.bin; $('nhstk').value = x.stk; $('nhchu').value = x.chu; } veThu(x); $('qrweb').innerHTML = veQR(location.origin + '/'); $('diachi').textContent = location.host; } catch (e) { e.ma === 401 ? manVao() : baoLoi(e.message); } };
guiForm($('themnv'), async () => { const ten = $('nvten').value, mk = $('nvmk').value; await goi('/api/chu/nguoi', {ten, khoa: await khoa(ten, mk)}); $('themnv').reset(); await layNguoi(); return 'Đã thêm.'; });
guiForm($('nganhang'), async () => { const s = $('nhbin'); veThu(await goi('/api/chu/nganhang', {bin: s.value, nh: s.selectedOptions[0].text, stk: $('nhstk').value, chu: $('nhchu').value})); return 'Đã lưu.'; });
$('nguoi').addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return; const {id, ten} = b.closest('li').dataset, v = b.dataset.n; let x = {chan: v === 'chan'};
 if (v === 'mk') { const k = await hoi({ten: 'Đổi mật khẩu', chu: `Cho ${ten}. Các máy đang đăng nhập tên này sẽ bị đăng xuất.`, nhap: 'Mật khẩu mới, ít nhất 8 ký tự', kieu: 'password', it: 8, nut: [['Đổi', 'ok']]}); if (!k) return; x = {khoa: await khoa(ten, k.nhap)}; }
 try { await goi('/api/chu/nguoi/' + id, x); await layNguoi(); } catch (e) { baoLoi(e.message); } });
$('in').addEventListener('click', () => print());

veChuong();
goi('/api/toi').then(x => x.toi ? batDau(x.toi) : manVao(x.moi)).catch(e => { manVao(); baoLoi(e.message); });
