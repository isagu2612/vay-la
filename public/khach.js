// Trang khách đặt món. Nhân viên cũng dùng trang này để nhập hộ (/?ho=1) hoặc sửa đơn (/?sua=số).
import {QUAN, MENU, MON, coMon, chonCua, tienMon, dongGhi, phuThu, hoa, tien} from './menu.js';
import {$, esc, gio, goi, LOAI, conNo, monBill, LoiMang} from './chung.js';
import {veQR, vietQR, noiDung} from './qr.js';

const q = new URLSearchParams(location.search), suaId = /^\d+$/.test(q.get('sua') || '') ? q.get('sua') : '', quan = !!suaId || q.has('ho');
const nho = (k, v) => { if (quan) return null; try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch {} return null; };

/* ---- Vẽ menu ---- */
const dong = m => { const t = esc(m.ten);
 return `<li><span>${t}${m.phu ? m.phu === 'Best seller' ? '<small class="best">Best seller</small>' : `<small>${esc(hoa(m.phu))}</small>` : ''}</span><div class="dem khong" data-m="${t}"><button data-d="-1" aria-label="Bớt ${t}"><span>−</span></button><output>0</output><button data-d="1" aria-label="Thêm ${t}"><span>+</span></button></div>${m.chon.length ? `<div class="chon" data-c="${t}" role="group" aria-label="Tuỳ chọn cho ${t}" hidden></div>` : ''}<input class="gc" data-g="${t}" maxlength="120" autocomplete="off" aria-label="Ghi chú cho ${t}" placeholder="Ghi chú: ${esc(m.goiy)}" hidden></li>`; };
$('nhom').innerHTML = MENU.map(g => `<section class="nhom"${g.id ? ` id="${g.id}"` : ''}><div><h3>${esc(g.ten)}</h3>${g.gia ? `<b>${g.gia}k${g.xien ? '/xiên' : ''}</b>` : ''}</div>${g.mota ? `<p>${esc(g.mota)}</p>` : ''}<ul>${g.mon.map(m => dong(MON[[].concat(m)[0]])).join('')}</ul></section>`).join('');
const coTT = Object.entries(QUAN).filter(([, v]) => v);
$('ghe').hidden = $('navghe').hidden = !coTT.length;
$('tt').innerHTML = coTT.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');

/* ---- Giỏ ---- */
const trong = () => ({q: {}, g: {}, c: {}, n: ''});
let st = trong(), dangGui = false, sua = null, cuaToi = null, donMoi = false;
// ma: dấu riêng của lần gửi này, để mạng chập chờn gửi lại cũng không thành hai đơn
const nap = d => { st = trong(); if (!d || typeof d !== 'object') return; st.n = String(d.n || '').slice(0, 500); if (d.ma) st.ma = d.ma;
 for (const k in d.q || {}) if (coMon(k) && d.q[k] > 0) { st.q[k] = Math.min(99, d.q[k] | 0); if (d.g?.[k]) st.g[k] = String(d.g[k]).slice(0, 300); if (Array.isArray(d.c?.[k])) st.c[k] = d.c[k].slice(0, st.q[k]); } };
const mon = () => Object.entries(st.q).map(([k, n]) => { const x = {k, n, c: Array.from({length: n}, (_, i) => chonCua(k, st.c[k]?.[i])), g: (st.g[k] || '').trim()}; x.t = tienMon(x); return x; });
const them = () => !quan && cuaToi?.themDuoc && !donMoi; // khách đã có đơn thì món mới gộp vào đơn đó

const ve = () => { const ds = mon(), so = ds.reduce((a, x) => a + x.n, 0), tong = ds.reduce((a, x) => a + x.t, 0), g = them();
 document.querySelectorAll('.dem').forEach(e => { const n = st.q[e.dataset.m] || 0; e.classList.toggle('khong', !n); e.querySelector('output').textContent = n; });
 document.querySelectorAll('.chon').forEach(e => { const k = e.dataset.c, n = st.q[k] || 0, m = MON[k]; e.hidden = !n;
  if (+e.dataset.n !== n) { e.dataset.n = n;
   e.innerHTML = Array.from({length: n}, (_, i) => `<div>${n > 1 ? `<span>${hoa(m.dv)} ${i + 1}</span>` : ''}${m.chon.map(o => `<button data-i="${i}" data-o="${esc(o)}"${n > 1 ? ` aria-label="${esc(o)}, ${m.dv} ${i + 1}"` : ''}>${esc(o.replace('Sốt truyền', 'Truyền'))}${phuThu(o) ? ` +${phuThu(o)}k` : ''}</button>`).join('')}</div>`).join(''); }
  for (const b of e.querySelectorAll('button')) b.setAttribute('aria-pressed', chonCua(k, st.c[k]?.[+b.dataset.i]).includes(b.dataset.o)); });
 document.querySelectorAll('.gc').forEach(e => { const k = e.dataset.g, v = st.g[k] || ''; e.hidden = !st.q[k]; if (e.value !== v) e.value = v; });
 $('ds').innerHTML = so ? ds.map(x => `<li><span>${x.n} x ${esc(x.k)}${dongGhi(x).map(y => `<small>${esc(y)}</small>`).join('')}</span><b>${tien(x.t)}</b></li>`).join('') : '<li>Chưa có món nào.</li>';
 if ($('ghi').value !== st.n) $('ghi').value = st.n;
 $('tong').textContent = tien(tong); $('tt2').textContent = `${sua ? `Sửa Đơn ${sua.so} · ` : ''}${so} món · ${tien(tong)}`;
 $('tendon').textContent = sua ? `Đang sửa Đơn ${sua.so}` : quan ? 'Nhập đơn hộ khách' : g ? `Gọi thêm cho Đơn ${cuaToi.so}` : 'Đơn của bạn';
 $('guichu').textContent = dangGui ? 'Đang gửi...' : sua ? `Lưu Đơn ${sua.so}` : g ? `Gọi thêm vào Đơn ${cuaToi.so}` : 'Order';
 $('ai').hidden = !!suaId || g; $('oly').hidden = !suaId; $('gui').disabled = !so || dangGui || (!!suaId && !sua);
 $('xoa').textContent = quan ? 'Thôi, về trang quán' : g ? 'Đặt thành đơn mới' : 'Xoá đơn'; $('xoa').hidden = !so && !quan && !g; };
const doi = () => { delete st.ma; $('bao').textContent = ''; ve(); nho('vayla-don', st); };

document.addEventListener('click', e => { const b = e.target.closest('.dem button'); if (!b || dangGui) return; const k = b.parentNode.dataset.m, n = Math.min(99, (st.q[k] || 0) + +b.dataset.d);
 if (n > 0) { st.q[k] = n; if (st.c[k]) st.c[k].length = Math.min(st.c[k].length, n); } else { delete st.q[k]; delete st.g[k]; delete st.c[k]; } doi(); });
$('nhom').addEventListener('click', e => { const b = e.target.closest('.chon button'); if (!b || dangGui) return; const k = b.closest('.chon').dataset.c, o = b.dataset.o, i = +b.dataset.i;
 st.c[k] = Array.from({length: st.q[k]}, (_, j) => { const c = chonCua(k, st.c[k]?.[j]); return j !== i ? c : MON[k].sot ? [o] : c.includes(o) ? c.filter(x => x !== o) : [...c, o]; }); doi(); });
$('nhom').addEventListener('input', e => { const k = e.target.dataset.g; if (k) { st.g[k] = e.target.value; doi(); } });
$('ghi').addEventListener('input', e => { st.n = e.target.value; doi(); });
$('xoa').addEventListener('click', () => { if (quan) location.href = '/quan'; else if (them()) { donMoi = true; ve(); } else { st = trong(); doi(); } });

/* ---- Gửi đơn ---- */
const chon = n => document.querySelector(`input[name=${n}]:checked`)?.value;
const nhacLoi = (chu, o) => { $('bao').textContent = chu; o?.focus(); };
$('gui').addEventListener('click', async () => {
 if (dangGui) return;
 const g = them(), ten = $('ten').value.trim(), loai = chon('loai'), tt = chon('tt');
 if (!suaId && !g) {
  if (!ten) return nhacLoi('Bạn điền tên để quán gọi nhé.', $('ten'));
  if (!loai) return nhacLoi('Bạn chọn ngồi tại quán hay mang đi nhé.', document.querySelector('[name=loai]'));
  if (!tt) return nhacLoi('Bạn chọn tiền mặt hay chuyển khoản nhé.', document.querySelector('[name=tt]'));
 }
 st.ma ??= crypto.randomUUID(); nho('vayla-don', st); dangGui = true; $('bao').textContent = ''; ve();
 try {
  if (suaId) { await goi(`/api/quan/don/${suaId}/sua`, {v: sua.v, mon: mon(), g: st.n, ly: $('ly').value}); location.href = '/quan'; return; }
  const don = {ma: st.ma, ten, loai, tt, mon: mon(), g: st.n};
  if (quan) { await goi('/api/quan/don', don); location.href = '/quan'; return; }
  const kq = g ? await goi(`/api/don/${cuaToi.ma}/them`, {lan: st.ma, mon: don.mon, g: st.n}) : await goi('/api/don', don);
  if (!g) nho('vayla-khach', {ten, loai, tt});
  st = trong(); donMoi = false; nho('vayla-don', st); nhanDon(kq); moDon();
 } catch (e) { $('bao').textContent = e.ma === 401 ? 'Hết phiên đăng nhập. Mở trang quán đăng nhập lại nhé.' : e.message; if (!(e instanceof LoiMang)) delete st.ma; }
 finally { dangGui = false; ve(); }
});

/* ---- Theo dõi đơn của mình ---- */
const tinhTrang = d => d.h ? ['huy', 'Quán đã huỷ đơn này'] : !d.nhan ? ['', 'Chờ quán xác nhận'] : !d.l ? ['', 'Quán đang làm món'] : ['xong', 'Xong rồi, mời bạn nhận món'];
const phanTien = d => { const no = conNo(d);
 if (!no) return d.pd ? '<p class="tinh xong">✓ Đã thanh toán</p>' : '';
 if (no < 0) return `<p class="tinh">Quán sẽ trả lại bạn ${tien(-no)}</p>`;
 if (d.nganhang?.stk) return `<div class="qr"><b>Chuyển khoản ${tien(no)}</b>${veQR(vietQR(d.nganhang, no * 1000, noiDung(d)))}<div>${esc(d.nganhang.nh)}: <b>${esc(d.nganhang.stk)}</b><br>${esc(d.nganhang.chu)}<br>Nội dung: <b>${noiDung(d)}</b></div></div>`;
 return `<p class="tinh">Trả ${tien(no)} ${d.tt === 'ck' ? 'chuyển khoản' : 'tiền mặt'} tại quầy</p>`; };
let veTruoc = '';
const nhanDon = d => { cuaToi = d; nho('vayla-cuatoi', d.ma); $('xemdon').hidden = false; $('xemdon').textContent = `Đơn ${d.so}`;
 const [lop, chu] = tinhTrang(d), h = `<h2 id="tenbill">Đơn số ${d.so}</h2><p class="gio">${esc(d.ten)} · ${LOAI[d.loai]} · ${gio(d.tao)}</p><p class="tinh ${lop}" role="status">${chu}</p>${phanTien(d)}${monBill({...d, tr: null, lm: null})}`;
 if (h !== veTruoc) $('giay').innerHTML = veTruoc = h;
 $('goithem').hidden = !d.themDuoc; ve(); };
const moDon = () => { if (!$('theodoi').open) { $('theodoi').showModal(); $('giay').scrollTop = 0; $('giay').focus(); } };
$('xemdon').addEventListener('click', () => { moDon(); hoiDon(); });
$('dong').addEventListener('click', () => $('theodoi').close());
$('goithem').addEventListener('click', () => { donMoi = false; $('theodoi').close(); ve(); $('menu').scrollIntoView(); });
const hoiDon = async () => { const ma = cuaToi?.ma || nho('vayla-cuatoi'); if (!ma || quan) return;
 try { const d = await goi('/api/don/' + ma); if (!dangGui && (!cuaToi || cuaToi.ma === d.ma)) { if (Date.now() - d.tao > 12 * 36e5) { nho('vayla-cuatoi', null); return; } nhanDon(d); } }
 catch (e) { if (e.ma === 404) { nho('vayla-cuatoi', null); cuaToi = null; $('xemdon').hidden = true; ve(); } } };
const hoiMo = async () => { if (!quan) try { $('ngung').hidden = (await goi('/api/thongtin')).mo; } catch {} };
setInterval(() => { if (!document.hidden && cuaToi) hoiDon(); }, 10000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { hoiDon(); hoiMo(); } });

/* ---- Bắt đầu ---- */
const kh = nho('vayla-khach'); if (kh) { $('ten').value = kh.ten || ''; for (const n of ['loai', 'tt']) { const r = [...document.querySelectorAll(`[name=${n}]`)].find(x => x.value === kh[n]); if (r) r.checked = true; } }
if (!quan) nap(nho('vayla-don'));
ve(); hoiDon(); hoiMo();
if (suaId) goi('/api/quan/don/' + suaId).then(d => { sua = d; nap({q: Object.fromEntries(d.mon.map(x => [x.k, x.n])), c: Object.fromEntries(d.mon.map(x => [x.k, x.c])), g: Object.fromEntries(d.mon.map(x => [x.k, x.g])), n: d.g}); ve(); })
 .catch(e => { $('bao').textContent = e.message; if (e.ma === 401) location.href = '/quan'; });
if (quan) { document.querySelector('.dau').hidden = true; document.title = suaId ? 'Sửa đơn' : 'Nhập đơn'; }

// Logo nhỏ trên thanh menu chỉ hiện khi logo lớn đã cuộn khuất
const xemLogo = new IntersectionObserver(e => document.querySelector('header').classList.toggle('an', e[e.length - 1].isIntersecting), {rootMargin: '-72px 0px 0px 0px'});
xemLogo.observe(document.querySelector('.chu h1 img'));
