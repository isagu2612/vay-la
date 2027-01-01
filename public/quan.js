// Trang quán: nhân viên xem và xử lý đơn, chủ quán xem doanh thu và cài đặt.
import {CHO, MENU, tenCho, tenDon, tien} from './menu.js';
import {$, esc, gio, ngay, goi, monBill, LoiMang} from './chung.js';
import {veQR} from './qr.js';

let toi = null, don = [], ban = '', dangMo = true, tab = 'don', daBiet = null, homNay = '';

/* ---- Hộp hỏi và thông báo ---- */
let henLoi; const baoLoi = s => { ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append($('loinhan')); /* nằm trên hộp đang mở, không bị nền tối che */ $('loinhan').textContent = s; $('loinhan').hidden = false; clearTimeout(henLoi); henLoi = setTimeout(() => $('loinhan').hidden = true, 6000); };
// nut: [[chữ, giá trị, lớp]]; nhap: nhãn ô nhập; trả về {chon, nhap} hoặc null
const hoi = ({ten, chu = '', hinh = '', nhap, kieu = 'text', it = 3, nut}) => new Promise(xong => {
 const d = $('hoi'); $('hoiten').textContent = ten; $('hoichu').textContent = chu; $('hoihinh').hidden = !hinh; if (hinh) $('hoihinh').src = hinh; $('hoio').hidden = !nhap; $('hoinhan').textContent = nhap || ''; $('hoinhap').value = ''; $('hoinhap').type = kieu; $('hoinhap').autocomplete = kieu === 'password' ? 'new-password' : 'off'; $('hoibao').textContent = '';
 $('hoinut').innerHTML = [...nut, ['✕', '', 'nhat']].map(([c, v, l = '']) => `<button class="nut ${l}" value="${v}"${v ? '' : ' aria-label="Thôi"'}>${esc(c)}</button>`).join('');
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
const manVao = moi => { toi = null; $('sapday').hidden = true; ban = ''; $('tab').hidden = $('nutdau').hidden = true; for (const t of ['don', 'so', 'cai']) $('t-' + t).hidden = true; $('bang').innerHTML = $('so').innerHTML = $('tongso').innerHTML = $('cacban').innerHTML = ''; $('moban').close(); $('chonhuy').close();
 $('vao').hidden = false; $('vao').dataset.moi = moi ? 1 : ''; $('oma').hidden = !moi; $('tenvao').textContent = moi ? 'Cài đặt lần đầu' : 'Đăng nhập'; $('huongdan').textContent = moi ? 'Tạo tài khoản chủ quán. Mã cài đặt là mã MA_CAI_DAT bạn đặt trong Cloudflare. Mật khẩu cần ít nhất 8 ký tự.' : '';
 $('vao').querySelector('.nut').textContent = moi ? 'Tạo tài khoản chủ quán' : 'Đăng nhập'; };
const guiForm = (f, viec) => f.addEventListener('submit', async e => { e.preventDefault(); const b = f.querySelector('.nut'), p = f.querySelector('.bao'); b.disabled = true; p.textContent = ''; try { p.textContent = await viec() || ''; } catch (e) { p.textContent = e.message; if (e.ma === 401) manVao(); } b.disabled = false; });
guiForm($('vao'), async () => { const ten = $('tenvaoo').value, mk = $('mk').value, moi = $('vao').dataset.moi;
 if (moi && mk.length < 8) throw new Error('Mật khẩu cần ít nhất 8 ký tự.');
 const n = await goi(moi ? '/api/caidat' : '/api/vao', {ten, khoa: await khoa(ten, mk), ma: $('macai').value}); $('mk').value = $('macai').value = ''; batDau(n); });
const batDau = n => { toi = n; daBiet = null; $('vao').hidden = true; $('nutdau').hidden = false; $('tab').hidden = n.vai !== 'chu'; /* nhân viên chỉ có trang Đơn */ document.querySelectorAll('.chuquan').forEach(x => x.hidden = n.vai !== 'chu'); $('toi').textContent = `Đang dùng: ${n.ten}${n.vai === 'chu' ? ' (chủ quán)' : ''}.`; moTab('don'); lay(); giuSang(); dongBao(); };
$('ra').addEventListener('click', async () => { try { await goi('/api/ra', {}); manVao(); } catch (e) { baoLoi(e.message); } });
const moTab = t => { tab = t; for (const x of ['don', 'so', 'cai']) $('t-' + x).hidden = x !== t; document.querySelectorAll('[data-tab]').forEach(b => b.toggleAttribute('aria-current', b.dataset.tab === t)); scrollTo(0, 0); if (t === 'so') { $('ngay').value ||= homNay; laySo(); } if (t === 'cai') layCai(); };
$('tab').addEventListener('click', e => { const b = e.target.closest('button'); if (b) moTab(b.dataset.tab); });

/* ---- Đơn ---- */
const nutSua = () => toi.vai === 'chu' ? '<button class="lienket" data-v="sua">Sửa món</button>' : '';
const nutHuy = (d, chu) => d.tt && toi.vai !== 'chu' ? '' : `<button class="lienket" data-v="huy">${chu}</button>`; // tính tiền rồi thì chỉ chủ quán huỷ được
const phieu = d => `<article class="phieu giay" data-id="${d.id}"><h4><span>Đơn ${d.so}${d.ban ? ` <i>- ${tenCho(d.ban)}</i>` : ''}</span> <small>${d.ngay === homNay ? '' : ngay(d.ngay).slice(0, 5) + ' '}${gio(d.tao)}</small></h4>${monBill(d)}
<div class="truot"><span>${d.lm ? 'Xong món thêm thì trượt' : 'Làm xong thì trượt'}</span><button aria-label="${tenDon(d)} đã làm xong">✓</button></div>
<div class="phu">${nutSua()}${nutHuy(d, 'Huỷ đơn')}</div></article>`;
// Dòng gọn: các nút nằm sau dấu ba chấm, bấm mới hiện
let moDong = 0; const nutBa = (ten, mo) => `<button class="ba" aria-expanded="${!!mo}" aria-label="Thao tác với ${esc(ten)}">⋯</button>`;
document.addEventListener('click', e => { const b = e.target.closest('.ba'); if (!b) return; const li = b.closest('li'), t = li.querySelector('.them'); t.hidden = !t.hidden; b.setAttribute('aria-expanded', !t.hidden); if (li.closest('#bang')) moDong = t.hidden ? 0 : +li.dataset.id; });
const gonMon = d => d.mon.map(x => `${x.n} x ${x.k}`).join(', ');
const dongGon = (d, nut) => `<li data-id="${d.id}"${d.h ? ' class="huy"' : ''}><div><b>${tenDon(d)} · ${gio(d.tao)} · ${tien(d.s)}</b><small>${esc(gonMon(d))}</small></div>${nut && nutBa(tenDon(d), moDong === d.id)}${nut && `<div class="them"${moDong === d.id ? '' : ' hidden'}>${nut}</div>`}</li>`;
const moMuc = {}; $('bang').addEventListener('toggle', e => moMuc[e.target.id] = e.target.open, true); // vẽ lại bảng thì mục đang mở vẫn mở
/* Bàn: mọi đơn chưa tính tiền của bàn cộng dồn lại, bấm Tính tiền là bàn trống. Mang đi thì tính từng đơn */
let dangMoBan = null; const cuaBan = b => don.filter(d => !d.h && !d.tt && (d.ban || 0) === b), cong = ds => ds.reduce((a, d) => a + d.s, 0);
const veCacBan = () => { $('cacban').innerHTML = CHO.map(b => { const ds = cuaBan(b); return `<button data-ban="${b}"${ds.length ? ' class="co"' : ''}><b>${tenCho(b)}</b><span>${ds.length ? b ? tien(cong(ds)) : ds.length + ' đơn' : ''}</span></button>`; }).join(''); if (dangMoBan !== null) veMoBan(); };
const veMoBan = () => { const b = dangMoBan, ds = cuaBan(b), cuon = $('trongban').scrollTop;
 $('trongban').innerHTML = `<h2 id="tenmoban">${tenCho(b)}</h2>` + (ds.map(d => `<section><h3><span>Đơn ${d.so} · ${d.ngay === homNay ? '' : ngay(d.ngay).slice(0, 5) + ' '}${gio(d.tao)}</span><em class="${d.l ? 'roi' : ''}">${d.l ? '✓ Đã làm xong' : 'Chưa làm'}</em></h3><ul>${d.mon.map(x => `<li><span>${+x.n} x ${esc(x.k)}</span><b>${tien(x.t)}</b></li>`).join('')}</ul>${b ? '' : `<button class="nut" data-tinh="${d.id}">Tính tiền ${tien(d.s)}</button>`}</section>`).join('') || '<p>Chưa có đơn nào.</p>')
  + (b && ds.length ? `<div class="tong"><span>Tổng tiền</span><output>${tien(cong(ds))}</output></div>` : ''); $('trongban').scrollTop = cuon;
 $('nutban').innerHTML = `<button class="nut nhat" data-dong>Đóng</button>${b && ds.length ? '<button class="nut" data-tinh="ban">Tính tiền</button>' : ''}`; };
$('cacban').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; dangMoBan = +b.dataset.ban; veMoBan(); $('trongban').scrollTop = 0; $('moban').showModal(); });
$('moban').addEventListener('close', () => dangMoBan = null);
$('moban').addEventListener('click', async e => { const n = e.target.closest('button'); if (!n) return; if ('dong' in n.dataset) return $('moban').close();
 const b = dangMoBan, ds = b ? cuaBan(b) : cuaBan(0).filter(d => d.id === +n.dataset.tinh); if (!ds.length) return;
 const s = cong(ds), chua = ds.filter(d => !d.l).length;
 const cach = await hoi({ten: tien(s), chu: `${b ? tenCho(b) : tenDon(ds[0])} trả bằng gì?${b ? ' Tính tiền xong bàn sẽ trống lại.' : ''}${chua ? ` Còn ${b ? chua + ' đơn' : 'đơn này'} chưa làm xong, đơn vẫn nằm trong mục Cần làm.` : ''}`, nut: [['Tiền mặt', 'mat'], ['Chuyển khoản', 'ck']]}); if (!cach) return;
 try {
  if (cach.chon === 'ck') { const {ma} = await goi('/api/quan/ma');
   if (!await hoi({ten: tien(s), chu: ma ? 'Khách quét mã này, nhập đúng số tiền trên. Thấy tiền vào tài khoản rồi mới bấm Đã nhận tiền.' : 'Chưa có mã trong máy. Cho khách quét mã ở quán, hoặc chủ quán thêm mã trong Cài đặt.', hinh: ma, nut: [['Đã nhận tiền', 'ok']]})) return; }
  await goi('/api/quan/tinh', {don: ds.map(d => d.id), s, cach: cach.chon}); don = don.map(d => ds.some(y => y.id === d.id) ? {...d, tt: 1} : d); const con = cuaBan(b); if (!con.length) $('moban').close(); else if (b) baoLoi(`${tenCho(b)} vừa gọi thêm, còn ${tien(cong(con))} chưa tính tiền.`); }
 catch (e) { if (e.ma === 401) { $('moban').close(); return manVao(); } baoLoi(e.message); }
 ban = ''; veCacBan(); veBang(); lay(); });

const veBang = () => { if (keo || bay) return; const lam = don.filter(d => !d.h && !d.l), xong = don.filter(d => !d.h && d.l && d.ngay === homNay).reverse(), huy = don.filter(d => d.h).reverse();
 $('bang').innerHTML = (lam.length ? `<h3 class="gap">Cần làm <b>${lam.length}</b></h3><div class="luoi">${lam.map(phieu).join('')}</div>` : '<p>Không có đơn nào đang chờ. Đơn mới sẽ tự hiện ở đây.</p>')
  + (xong.length ? `<details class="muc" id="daxong"${moMuc.daxong ? ' open' : ''}><summary>Đã xong <b>${xong.length}</b></summary><ul class="gon">${xong.map(d => dongGon(d, '<button class="lienket" data-v="lam">Bỏ đã làm</button>' + nutSua() + nutHuy(d, 'Huỷ'))).join('')}</ul></details>` : '')
  + (huy.length ? `<details class="muc" id="dahuy"${moMuc.dahuy ? ' open' : ''}><summary>Đã huỷ <b>${huy.length}</b></summary><ul class="gon">${huy.map(d => dongGon(d, toi.vai === 'chu' ? '<button class="lienket" data-v="khoiphuc">Khôi phục</button>' : '')).join('')}</ul></details>` : '');
 const cho = lam.length; document.title = (cho ? `(${cho}) ` : '') + 'Quản lý đơn - Vậy Là...'; $('mo').textContent = dangMo ? 'Đang nhận đơn' : 'Đang ngưng nhận đơn'; $('mo').classList.toggle('tat', !dangMo); };

const dangLam = new Set(); let keo = null, bay = 0; // keo: thanh đang được trượt, bay: số đơn đang chạy hiệu ứng xong. Lúc đó không vẽ lại bảng
const gui = async (id, v, x = {}) => { const d = don.find(y => y.id === id); if (!d || dangLam.has(id)) return; dangLam.add(id);
 try { const m = await goi(`/api/quan/don/${id}/${v}`, {v: d.v, ...x}); don = don.map(y => y.id === id ? m : y); }
 catch (e) { if (e.ma === 401) return manVao(); baoLoi(e.message); if (e.ma === 409) ban = ''; }
 finally { dangLam.delete(id); if (toi) { veCacBan(); veBang(); } }
 lay(); };
// Trượt gần hết thanh mới tính là xong, thả giữa chừng thì nút chạy về
const xongDon = t => { const p = t.closest('[data-id]'), id = +p.dataset.id; bay++; t.classList.add('xong'); t.style.setProperty('--x', t.clientWidth - t.lastChild.offsetWidth - 8 + 'px'); t.style.setProperty('--p', 1); t.firstChild.textContent = 'Xong!'; navigator.vibrate?.(40);
 setTimeout(() => p.classList.add('di'), 550); setTimeout(() => gui(id, 'lam').finally(() => { bay--; if (toi) veBang(); }), 850); };
$('bang').addEventListener('pointerdown', e => { const b = e.target.closest('.truot button'), t = b?.parentNode; if (!b || keo || e.button || t.classList.contains('xong')) return; b.setPointerCapture(e.pointerId); keo = {t, x: e.clientX, dai: t.clientWidth - b.offsetWidth - 8, di: 0}; t.classList.add('keo'); });
$('bang').addEventListener('pointermove', e => { if (!keo) return; keo.di = Math.max(0, Math.min(keo.dai, e.clientX - keo.x)); keo.t.style.setProperty('--x', keo.di + 'px'); keo.t.style.setProperty('--p', keo.di / keo.dai); });
const tha = e => { if (!keo) return; const {t, di, dai} = keo; keo = null; t.classList.remove('keo'); if (e.type === 'pointerup' && di > dai * .8) xongDon(t); else { t.style.setProperty('--x', '0px'); t.style.setProperty('--p', 0); setTimeout(veBang, 400); } };
$('bang').addEventListener('pointerup', tha); $('bang').addEventListener('pointercancel', tha);
$('bang').addEventListener('click', async e => { const n = e.target.closest('.truot button'); if (n && !e.detail && !n.parentNode.classList.contains('xong')) return xongDon(n.parentNode); // bàn phím
 const b = e.target.closest('button[data-v]'); if (!b) return; const id = +b.closest('[data-id]').dataset.id, d = don.find(x => x.id === id), v = b.dataset.v; if (!d || dangLam.has(id)) return;
 if (v === 'sua') { location.href = '/?sua=' + id; return; }
 const x = {};
 if (v === 'huy') { const k = await hoi({ten: `Huỷ ${tenDon(d)}`, chu: 'Đơn huỷ vẫn được lưu lại và chủ quán sẽ thấy.', nhap: 'Lý do', nut: [['Huỷ đơn', 'ok', 'tat']]}); if (!k) return; x.ly = k.nhap; }
 b.disabled = true; gui(id, v, x); });
$('mo').addEventListener('click', async () => { if (dangMo && !await hoi({ten: 'Ngưng nhận đơn?', chu: 'Khách quét mã sẽ thấy báo quán tạm ngưng. Quán vẫn tự nhập đơn được.', nut: [['Ngưng nhận', 'ok', 'tat']]})) return; try { await goi('/api/quan/mo', {mo: !dangMo}); lay(); } catch (e) { baoLoi(e.message); } });

/* ---- Tự cập nhật và chuông ---- */
let am, loa, coChuong = false;
// Có đơn mới: một tiếng ting và rung nhẹ (iPhone không cho trang web rung)
const keu = async () => { navigator.vibrate?.(300);
 if (!coChuong || !am) return; if (am.state !== 'running') await Promise.race([am.resume(), new Promise(r => setTimeout(r, 500))]).catch(() => {}); veChuong(); if (am.state !== 'running') return;
 const t = am.currentTime; for (const [f, to, dai] of [[1568, .9, 1.1], [3136, .3, .6]]) { const o = am.createOscillator(), g = am.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(to, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dai); o.connect(g).connect(loa); o.start(t); o.stop(t + dai + .05); } };
const veChuong = () => { const chay = coChuong && am.state === 'running'; $('chuong').lastChild.textContent = chay ? 'Chuông bật' : 'Bật chuông'; $('chuong').classList.toggle('tat', !chay); };
const moLoa = async () => { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} // iPhone gạt im lặng vẫn kêu
 if (!am) { am = new AudioContext(); loa = am.createDynamicsCompressor(); loa.connect(am.destination); am.onstatechange = () => veChuong(); } coChuong = true; await am.resume(); };
const nhoChuong = v => { try { if (v === undefined) return localStorage.getItem('vayla-chuong') === '1'; localStorage.setItem('vayla-chuong', v ? '1' : '0'); } catch {} return false; };
$('chuong').addEventListener('click', async () => { if (coChuong && am.state === 'running') { coChuong = false; nhoChuong(false); return veChuong(); } nhoChuong(true); await moLoa(); keu(); });
// Máy đã bật chuông lần trước, hoặc loa bị ngắt lúc khoá máy: chạm vào đâu trên trang cũng bật lại
for (const k of ['touchend', 'click']) document.addEventListener(k, e => { if (toi && nhoChuong() && !(coChuong && am.state === 'running') && !e.target.closest?.('#chuong')) moLoa().then(veChuong, () => {}); });

/* ---- Thông báo đẩy ---- */
const coDay = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, laIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const veBao = bat => { $('nutbao').lastChild.textContent = bat ? 'Thông báo' : 'Bật thông báo'; $('nutbao').setAttribute('aria-label', bat ? 'Thông báo đang bật' : 'Bật thông báo'); $('nutbao').classList.toggle('tat', !bat); $('nutbao').dataset.bat = bat ? 1 : ''; };
const layDay = async () => { await navigator.serviceWorker.register('/sw.js'); return (await navigator.serviceWorker.ready).pushManager; };
const ghiDay = (s, thu) => { const {endpoint, keys} = s.toJSON(); return goi('/api/quan/bao', {dich: endpoint, p256dh: keys.p256dh, auth: keys.auth, thu}); };
// Máy đã bật từ trước: báo lại cho máy chủ, vì mỗi lần đăng nhập là một phiên mới
const dongBao = async () => { veBao(false); if (!coDay || Notification.permission !== 'granted') return; try { const s = await (await layDay()).getSubscription(); if (s) { await ghiDay(s); veBao(true); } } catch {} };
$('nutbao').addEventListener('click', async () => {
 if (!coDay) return void hoi({ten: 'Chưa bật được', chu: laIphone ? 'iPhone chỉ cho bật khi mở từ icon ngoài màn hình chính. Bấm Chia sẻ, chọn Thêm vào MH chính, rồi mở icon đó và bật lại. Máy cần iOS 16.4 trở lên.' : 'Trình duyệt này không nhận được thông báo. Dùng Chrome hoặc Edge nhé.', nut: []});
 const n = $('nutbao'), chu = n.lastChild, chuCu = chu.textContent; n.disabled = true; chu.textContent = n.dataset.bat ? 'Đang tắt...' : 'Đang bật...';
 try {
  if (n.dataset.bat) { const s = await (await layDay()).getSubscription(); if (s) { await goi('/api/quan/bao', {dich: s.endpoint, tat: true}); await s.unsubscribe(); } veBao(false); return; }
  if (await Notification.requestPermission() !== 'granted') return void hoi({ten: 'Máy đang chặn thông báo', chu: laIphone ? 'Vào Cài đặt của iPhone, chọn Thông báo, tìm Vậy Là rồi bật Cho phép thông báo.' : 'Vào phần quyền của trang này trong trình duyệt, cho phép Thông báo rồi bấm lại.', nut: []});
  const pm = await layDay(), {khoa} = await goi('/api/quan/bao'), o = {userVisibleOnly: true, applicationServerKey: khoa};
  let s; try { s = await pm.subscribe(o); } catch (e) { const cu = await pm.getSubscription(); if (!cu) throw e; await cu.unsubscribe(); s = await pm.subscribe(o); }
  await ghiDay(s, true); veBao(true);
 } catch (e) { if (e.ma === 401) return manVao(); baoLoi(e.ma || e instanceof LoiMang ? e.message : 'Máy này chưa bật được thông báo. Thử lại sau nhé.'); }
 finally { n.disabled = false; if (chu.textContent.startsWith('Đang')) chu.textContent = chuCu; } });

let khoaMan; const giuSang = async () => { try { if (toi && !document.hidden) khoaMan = await navigator.wakeLock?.request('screen'); } catch {} };
const veDay = p => { $('sapday').hidden = !(p >= 90); $('sapday').textContent = p >= 100 ? 'Chỗ lưu đơn đã đầy, web có thể không nhận được đơn mới. Báo ngay cho người làm web!' : `Chỗ lưu đơn đã đầy ${p}%. Báo người làm web xử lý sớm, đầy hẳn thì web không nhận được đơn mới!`; };
let dangLay = false;
const lay = async () => { if (!toi || dangLay) return; dangLay = true;
 try { const x = await goi('/api/quan/don?v=' + encodeURIComponent(ban)); $('matmang').hidden = true;
  if (x.don && toi) { don = x.don; dangMo = x.mo; ban = x.v; homNay = x.v.split('.')[0]; veCacBan(); veBang(); veDay(x.day); }
  const goiMoi = new Set(don.filter(d => d.nguon === 'khach').map(d => d.id)); if (daBiet && [...goiMoi].some(i => !daBiet.has(i))) keu(); daBiet = goiMoi; }
 catch (e) { if (e.ma === 401) manVao(); else if (e instanceof LoiMang) $('matmang').hidden = false; }
 dangLay = false; };
setInterval(lay, 4000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lay(); giuSang(); } });

/* ---- Doanh thu ---- */
let soNay; const MAU = ['#ffc53d', '#ff8f5a', '#a58877', '#fdf4e5']; // tiền mặt, chuyển khoản, chưa tính tiền, không rõ
const laySo = async () => { const d = $('ngay').value; if (!d) return; $('tenngay').textContent = d === homNay ? 'Hôm nay' : 'Ngày'; $('sau').disabled = d >= homNay; let x; try { x = await goi('/api/chu/ngay?d=' + d); } catch (e) { return e.ma === 401 ? manVao() : baoLoi(e.message); }
 if (d !== $('ngay').value) return;
 const ban = x.don.filter(y => !y.h), m = new Map(); for (const y of ban) for (const z of y.mon) { const c = m.get(z.k) || [0, 0]; m.set(z.k, [c[0] + z.n, c[1] + z.t]); }
 const mon = [...m].sort((a, b) => b[1][0] - a[1][0]), tong = ban.reduce((a, y) => a + y.s, 0), huy = x.don.filter(y => y.h), canh = x.nhatky.filter(y => y.canh);
 const nhom = [['Tiền mặt', y => y.tt && y.cach === 'mat', 1], ['Chuyển khoản', y => y.tt && y.cach === 'ck', 1], ['Chưa tính tiền', y => !y.tt], ['Không rõ cách trả', y => y.tt && !y.cach]].map(([k, f, luon]) => { const c = ban.filter(f); return [k, cong(c), c.length, luon]; }).filter((c, i) => c[3] || c[2] || (i === 2 && ban.some(y => y.tt && !y.cach)));
 const traBang = y => y.h ? '' : ' · ' + (!y.tt ? 'Chưa tính tiền' : {mat: 'Tiền mặt', ck: 'Chuyển khoản'}[y.cach] || 'Không rõ cách trả');
 soNay = {x, mon, tong, huy, ban, nhom}; const dongNK = y => `<li${y.canh ? ' class="canh"' : ''}><div><b>${esc(y.viec)}${y.so ? `, Đơn ${y.so}` : ''}</b><small>${gio(y.luc)} · ${esc(y.nguoi)}${y.ct ? ' · ' + esc(y.ct) : ''}</small></div></li>`;
 const gioc = {}; for (const y of ban) { const h = +gio(y.tao).slice(0, 2); gioc[h] = (gioc[h] || 0) + y.s; }
 const co = Object.keys(gioc).map(Number).sort((a, b) => a - b), cao = Math.max(...Object.values(gioc)), cot = co.at(-1) - co[0] > 11 ? co : Array.from({length: co.length && co.at(-1) - co[0] + 1}, (_, i) => co[0] + i), dongMon = ([k, [n, t]]) => `<li><div><span>${esc(k)}</span><b>${n} · ${tien(t)}</b></div><i style="width:${n / mon[0][1][0] * 100}%"></i></li>`;
 $('tongso').innerHTML = `<p class="lon">${tien(tong)}</p><p>${ban.length} đơn${ban.length ? `, trung bình ${tien(Math.round(tong / ban.length))} một đơn` : ''}</p>${tong ? `<div class="vach" aria-hidden="true">${nhom.map(([, s], i) => s ? `<i style="flex:${s};background:${MAU[i]}"></i>` : '').join('')}</div>` : ''}<ul>${nhom.map(([k, s, n], i) => `<li style="--m:${MAU[i]}">${k}<small>${n} đơn</small><b>${tien(s)}</b></li>`).join('')}</ul>`;
 $('so').innerHTML = `<div class="cotso">${ban.length ? `<section class="khung"><h3>Đông nhất lúc ${co.find(h => gioc[h] === cao)} giờ</h3><ul class="gioc">${cot.map(h => `<li${gioc[h] === cao ? ' class="cao"' : ''}>${gioc[h] ? gioc[h] + 'k' : ''}<i style="height:${(gioc[h] || 0) / cao * 74}%"></i>${h}h</li>`).join('')}</ul></section>
<section class="khung"><h3>Món bán chạy</h3><ul class="chay">${mon.slice(0, 5).map(dongMon).join('')}</ul>${mon.length > 5 ? `<details><summary>Xem thêm ${mon.length - 5} món</summary><ul class="chay">${mon.slice(5).map(dongMon).join('')}</ul></details>` : ''}</section>` : ''}
<section class="khung"><h3>Món huỷ${x.monhuy.length ? ` (${x.monhuy.reduce((a, y) => a + y.n, 0)})` : ''}</h3><ul class="gon">${x.monhuy.map(y => `<li><div><b>${y.n} x ${esc(y.k)}</b><small>Ghi lúc ${gio(y.luc)}</small></div><button class="lienket" data-xoahuy="${y.id}" aria-label="Xoá ${y.n} ${esc(y.k)} khỏi sổ món huỷ">Xoá</button></li>`).join('') || '<li>Chưa ghi món nào.</li>'}</ul><button class="nut nuthuy" id="huymon">Huỷ món</button></section>
<section class="khung"><h3>Cần để ý${canh.length ? ` (${canh.length})` : ''}</h3><ul class="gon">${canh.map(dongNK).join('') || '<li>Không có đơn bị huỷ hay bớt món.</li>'}</ul>${huy.length ? `<p>Tiền đơn huỷ: <b>${tien(cong(huy))}</b>, không tính vào doanh thu.</p>` : ''}</section>
<details class="khung"><summary><h3>Từng đơn (${x.don.length})</h3></summary><ul class="gon">${[...x.don].reverse().map(d => `<li${d.h ? ' class="huy"' : ''}><div><b>${tenDon(d)} · ${gio(d.tao)} · ${tien(d.s)}</b><small>${esc(gonMon(d))}${traBang(d)}</small></div>${d.h ? 'Đã huỷ' : d.l ? '' : 'Chưa làm'}</li>`).join('') || '<li>Chưa có đơn nào.</li>'}</ul></details>
<details class="khung"><summary><h3>Lịch sử (${x.nhatky.length})</h3></summary><ul class="gon">${x.nhatky.map(dongNK).join('') || '<li>Chưa có gì.</li>'}</ul></details></div>
<p class="xoaso"><button class="nut" id="chep">Sao chép tổng kết</button><button class="lienket" id="xoaso">Xoá doanh thu</button>${x.an ? `<button class="lienket" id="laiso">Lấy lại ${x.an} đơn đã xoá của ngày này</button>` : ''}</p>`; };
const doiNgay = n => { const d = new Date($('ngay').value + 'T00:00:00Z'); if (isNaN(d)) return; d.setUTCDate(d.getUTCDate() + n); $('ngay').value = d.toISOString().slice(0, 10); laySo(); };
$('truoc').addEventListener('click', () => doiNgay(-1)); $('sau').addEventListener('click', () => doiNgay(1));
$('ngay').addEventListener('change', laySo);
const xoaSo = async gt => { try { await goi('/api/chu/xoaso', {den: soNay.x.cuoi, ...gt}); ban = ''; await Promise.all([laySo(), lay()]); } catch (e) { e.ma === 401 ? manVao() : baoLoi(e.message); } };
$('so').addEventListener('click', async e => { const {x, tong, ban} = soNay || {}, n = ngay(x?.ngay || '');
 if (e.target.id === 'laiso') { if (await hoi({ten: 'Lấy lại doanh thu?', chu: `${x.an} đơn đã xoá của ngày ${n} sẽ được tính lại vào doanh thu.`, nut: [['Lấy lại', 'ok']]})) xoaSo({ngay: x.ngay, lai: true}); return; }
 if (e.target.id !== 'xoaso') return;
 const k = await hoi({ten: 'Xoá doanh thu?', chu: `Ngày ${n} đang có ${ban.length} đơn, ${tien(tong)}. Đơn chưa làm hoặc chưa tính tiền cũng mất khỏi trang Đơn. Lịch sử vẫn ghi lại lần xoá này.`, nut: [['Chỉ ngày này', 'ngay', 'tat'], ['Tất cả các ngày', 'het', 'tat']]}); if (!k) return;
 if (k.chon === 'het' && !await hoi({ten: 'Xoá hết các ngày?', chu: 'Doanh thu của mọi ngày sẽ về 0. Muốn lấy lại thì phải chọn từng ngày.', nut: [['Xoá hết', 'ok', 'tat']]})) return;
 xoaSo(k.chon === 'het' ? {het: true} : {ngay: x.ngay}); });
$('so').addEventListener('click', async e => { if (e.target.id !== 'chep') return; const {x, mon, tong, huy, ban, nhom} = soNay;
 try { await navigator.clipboard.writeText(['CHỐT SỔ VẬY LÀ...', 'Ngày ' + ngay(x.ngay), ...mon.map(([k, [n, t]]) => `${n} x ${k}: ${tien(t)}`), 'Số đơn: ' + ban.length, 'Đơn huỷ: ' + huy.length, ...(x.monhuy.length ? ['Món huỷ: ' + [...x.monhuy.reduce((m, y) => m.set(y.k, (m.get(y.k) || 0) + y.n), new Map())].map(([k, n]) => `${n} x ${k}`).join(', ')] : []), ...nhom.map(([k, s]) => k + ': ' + tien(s)), 'DOANH THU: ' + tien(tong)].join('\n')); e.target.textContent = 'Đã sao chép'; } catch { baoLoi('Máy không cho sao chép.'); } });

// Sổ món huỷ: chủ quán tự chọn món từ menu, chỉ để ghi nhớ, không dính tới tiền
let huyChon = {}, huyNgay = '', huyMa = '', dangLuuHuy = false;
const veHuy = () => { const so = Object.values(huyChon).reduce((a, n) => a + n, 0); for (const e of $('menuhuy').querySelectorAll('.dem')) { const n = huyChon[e.dataset.m] || 0; e.classList.toggle('khong', !n); e.querySelector('output').textContent = n; }
 $('luuhuy').disabled = !so || dangLuuHuy; $('luuhuy').textContent = dangLuuHuy ? 'Đang lưu...' : so ? `Lưu ${so} món huỷ` : 'Chọn món'; };
$('menuhuy').innerHTML = MENU.map(g => `<h3>${esc(g.ten)}</h3><ul>${g.mon.map(m => esc([].concat(m)[0])).map(t => `<li><span>${t}</span><div class="dem khong" data-m="${t}"><button data-d="-1" aria-label="Bớt ${t}"><span>−</span></button><output>0</output><button data-d="1" aria-label="Thêm ${t}"><span>+</span></button></div></li>`).join('')}</ul>`).join('');
$('menuhuy').addEventListener('click', e => { const b = e.target.closest('.dem button'); if (!b || dangLuuHuy) return; const k = b.parentNode.dataset.m, n = Math.min(99, (huyChon[k] || 0) + +b.dataset.d); if (n > 0) huyChon[k] = n; else delete huyChon[k]; huyMa = crypto.randomUUID(); $('baohuy').textContent = ''; veHuy(); });
$('donghuy').addEventListener('click', () => $('chonhuy').close());
$('luuhuy').addEventListener('click', async () => { if (dangLuuHuy) return; dangLuuHuy = true; $('baohuy').textContent = ''; veHuy();
 try { await goi('/api/chu/monhuy', {ngay: huyNgay, ma: huyMa, mon: Object.entries(huyChon).map(([k, n]) => ({k, n}))}); $('chonhuy').close(); await laySo(); } catch (e) { if (e.ma === 401) manVao(); else $('baohuy').textContent = e.message; } finally { dangLuuHuy = false; veHuy(); } });
$('so').addEventListener('click', async e => { const id = +e.target.dataset.xoahuy;
 if (e.target.id === 'huymon') { huyChon = {}; huyNgay = soNay.x.ngay; $('ngayhuy').textContent = `Ngày ${ngay(huyNgay)}. Chỉ ghi lại, không đổi doanh thu.`; $('baohuy').textContent = ''; veHuy(); $('chonhuy').showModal(); $('chonhuy').querySelector('.giay').scrollTop = 0; return; }
 if (!id) return; const y = soNay.x.monhuy.find(z => z.id === id); if (!y || !await hoi({ten: 'Xoá khỏi sổ món huỷ?', chu: `${y.n} x ${y.k}, ghi lúc ${gio(y.luc)}.`, nut: [['Xoá', 'ok', 'tat']]})) return;
 try { await goi('/api/chu/monhuy', {xoa: id}); await laySo(); } catch (e) { e.ma === 401 ? manVao() : baoLoi(e.message); } });

/* ---- Cài đặt ---- */
const layNguoi = async () => { $('nguoi').innerHTML = (await goi('/api/chu/nguoi')).map(n => `<li data-id="${n.id}" data-ten="${esc(n.ten)}"><span><b>${esc(n.ten)}</b>${n.vai === 'chu' ? ' (chủ quán)' : n.khoa ? ' (đang khoá)' : ''}</span>${nutBa(n.ten)}<div class="them" hidden><button class="lienket" data-n="mk">Đổi mật khẩu</button>${n.vai === 'chu' ? '' : `<button class="lienket" data-n="${n.khoa ? 'mo' : 'chan'}">${n.khoa ? 'Mở khoá' : 'Khoá'}</button><button class="lienket" data-n="xoa">Xoá</button>`}</div></li>`).join(''); };
const layMa = async () => { const {ma} = await goi('/api/quan/ma'); $('hinhck').hidden = $('gock').hidden = !ma; if (ma) $('hinhck').src = ma; $('chonck').textContent = ma ? 'Đổi hình khác' : 'Chọn hình mã QR'; };
const luuMa = async ma => { try { await goi('/api/chu/ma', {ma}); await layMa(); } catch (e) { e.ma === 401 ? manVao() : baoLoi(e.message); } };
$('chonck').addEventListener('click', () => $('tepck').click());
$('tepck').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let a;
 try { a = await createImageBitmap(f); } catch { return baoLoi('Không mở được hình này. Chọn hình khác nhé.'); }
 const k = Math.min(1, 1200 / Math.max(a.width, a.height)), c = document.createElement('canvas'); c.width = Math.round(a.width * k); c.height = Math.round(a.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(a, 0, 0, c.width, c.height);
 const ma = c.toDataURL('image/jpeg', .85); if (await hoi({ten: 'Dùng mã này?', chu: 'Xem kỹ đúng tên và ngân hàng của quán. Tiền khách chuyển sẽ vào tài khoản này.', hinh: ma, nut: [['Dùng mã này', 'ok']]})) await luuMa(ma); });
$('gock').addEventListener('click', async () => { if (await hoi({ten: 'Gỡ mã chuyển khoản?', chu: 'Bấm Chuyển khoản sẽ không hiện mã nữa.', nut: [['Gỡ', 'ok', 'tat']]})) await luuMa(''); });
const layCai = async () => { try { await Promise.all([layNguoi(), layMa()]); $('poster').innerHTML = CHO.map(b => `<div class="the"><img src="logo-lon.webp" alt="Vậy Là..." width="1008" height="738">${b ? `<b>${tenCho(b)}</b>` : ''}<div class="qr">${veQR(`${location.origin}/${b ? '?ban=' + b : ''}`)}</div><span>Quét mã để đặt món</span></div>`).join(''); $('diachi').textContent = location.host; } catch (e) { e.ma === 401 ? manVao() : baoLoi(e.message); } };
guiForm($('themnv'), async () => { const ten = $('nvten').value, mk = $('nvmk').value; await goi('/api/chu/nguoi', {ten, khoa: await khoa(ten, mk)}); $('themnv').reset(); await layNguoi(); return 'Đã thêm.'; });
$('nguoi').addEventListener('click', async e => { const b = e.target.closest('button[data-n]'); if (!b) return; const {id, ten} = b.closest('li').dataset, v = b.dataset.n; let x = {chan: v === 'chan'};
 if (v === 'mk') { const k = await hoi({ten: 'Đổi mật khẩu', chu: `Cho ${ten}. Các máy đang đăng nhập tên này sẽ bị đăng xuất.`, nhap: 'Mật khẩu mới, ít nhất 8 ký tự', kieu: 'password', it: 8, nut: [['Đổi', 'ok']]}); if (!k) return; x = {khoa: await khoa(ten, k.nhap)}; }
 if (v === 'xoa') { if (!await hoi({ten: `Xoá ${ten}?`, chu: 'Người này bị đăng xuất ngay và không đăng nhập được nữa. Đơn và lịch sử người này đã làm vẫn còn. Xoá rồi không lấy lại được, muốn dùng lại thì tạo tài khoản mới.', nut: [['Xoá', 'ok', 'tat']]})) return; x = {xoa: true}; }
 try { await goi('/api/chu/nguoi/' + id, x); await layNguoi(); } catch (e) { baoLoi(e.message); } });
$('in').addEventListener('click', () => print());

veChuong();
goi('/api/toi').then(x => x.toi ? batDau(x.toi) : manVao(x.moi)).catch(e => { manVao(); baoLoi(e.message); });
