// Trang khách đặt món. Nhân viên cũng dùng trang này để nhập hộ (/?ho=1) hoặc sửa đơn (/?sua=số).
import {CHO, tenCho, tenDon, QUAN, MENU, MON, coMon, chonCua, tienMon, dongGhi, phuThu, hoa, tien} from './menu.js';
import {$, esc, gio, goi, monBill} from './chung.js';

const q = new URLSearchParams(location.search), suaId = /^\d+$/.test(q.get('sua') || '') ? q.get('sua') : '', quan = !!suaId || q.has('ho');
const nho = (k, v) => { if (quan) return null; try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch {} return null; };
// Mã QR ở mỗi bàn mở /?ban=số bàn, mã ở xe nước mở thẳng trang chủ (mang đi). Nhân viên nhập hộ thì tự chọn bàn.
const banQR = +q.get('ban');
let ban = quan ? null : CHO.includes(banQR) ? banQR : 0;

/* ---- Vẽ menu ---- */
const dong = m => { const t = esc(m.ten);
 return `<li><span>${t}${m.phu ? m.phu === 'Best seller' ? '<small class="best">Best seller</small>' : `<small>${esc(hoa(m.phu))}</small>` : ''}</span><div class="dem khong" data-m="${t}"><button data-d="-1" aria-label="Bớt ${t}"><span>−</span></button><output>0</output><button data-d="1" aria-label="Thêm ${t}"><span>+</span></button></div>${m.chon.length ? `<div class="chon" data-c="${t}" role="group" aria-label="Tuỳ chọn cho ${t}" hidden></div>` : ''}<input class="gc" data-g="${t}" maxlength="120" autocomplete="off" aria-label="Ghi chú cho ${t}" placeholder="Ghi chú: ${esc(m.goiy)}" hidden></li>`; };
$('nhom').innerHTML = MENU.map(g => `<section class="nhom"${g.id ? ` id="${g.id}"` : ''}><div><h3>${esc(g.ten)}</h3>${g.gia ? `<b>${g.gia}k${g.xien ? '/xiên' : ''}</b>` : ''}</div>${g.mota ? `<p>${esc(g.mota)}</p>` : ''}<ul>${g.mon.map(m => dong(MON[[].concat(m)[0]])).join('')}</ul></section>`).join('');
const coTT = Object.entries(QUAN).filter(([, v]) => v);
$('ghe').hidden = $('navghe').hidden = !coTT.length;
$('tt').innerHTML = coTT.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');

/* ---- Giỏ ---- */
const trong = () => ({q: {}, g: {}, c: {}, n: ''});
let st = trong(), dangGui = false, sua = null, cuaToi = null;
// ma: dấu riêng của lần gửi này, để mạng chập chờn gửi lại cũng không thành hai đơn
const nap = d => { st = trong(); if (!d || typeof d !== 'object') return; st.n = String(d.n || '').slice(0, 500); if (d.ma) st.ma = d.ma;
 for (const k in d.q || {}) if (coMon(k) && d.q[k] > 0) { st.q[k] = Math.min(99, d.q[k] | 0); if (d.g?.[k]) st.g[k] = String(d.g[k]).slice(0, 300); if (Array.isArray(d.c?.[k])) st.c[k] = d.c[k].slice(0, st.q[k]); } };
const mon = () => Object.entries(st.q).map(([k, n]) => { const x = {k, n, c: Array.from({length: n}, (_, i) => chonCua(k, st.c[k]?.[i])), g: (st.g[k] || '').trim()}; x.t = tienMon(x); return x; });

/* ---- Nhập hộ: bàn nào đang có bill chưa tính tiền thì hiện ra, để khỏi nhập trùng ---- */
let dangCo = null, phienBan = '', loiBan = false, laChu = false, daHoi = '';
const cuaBan = b => (dangCo || []).filter(d => !d.h && !d.tt && (d.ban || 0) === b && String(d.id) !== suaId), congBan = ds => ds.reduce((a, d) => a + d.s, 0);
const gomMon = ds => ds.map(x => x.n + ' ' + x.k).sort().join('|');
const trung = () => suaId ? null : cuaBan(ban).find(d => gomMon(d.mon) === gomMon(mon()) && (ban || Date.now() - d.tao < 10 * 6e4)); // mang đi là nhiều khách khác nhau nên chỉ xét 10 phút gần đây
const veBan = () => { if (!quan) return;
 for (const b of $('oban').children) { const i = +b.dataset.b, ds = cuaBan(i), chu = !ds.length ? '' : i ? tien(congBan(ds)) : ds.length + ' đơn'; b.classList.toggle('co', !!ds.length); b.setAttribute('aria-pressed', i === ban); if (b.lastChild.textContent !== chu) b.lastChild.textContent = chu; }
 const ds = ban === null ? [] : cuaBan(ban), con = Object.keys(st.q).length;
 const h = loiBan ? '<p><b>Chưa xem được bàn nào đang có đơn.</b> Mạng đang yếu, trang đang tự thử lại.</p>' : ban === null ? cuaBanCo() ? '<p>Ô vàng là bàn đang có đơn <b>chưa tính tiền</b>.</p>' : '' : !ds.length ? '' :
  `<b>${tenCho(ban)} đang có ${ds.length} đơn chưa tính tiền${ban ? ', ' + tien(congBan(ds)) : ''}</b><ul>${ds.map(d => `<li><div><b>Đơn ${d.so} · ${gio(d.tao)} · ${tien(d.s)}</b><small>${esc(d.mon.map(x => `${x.n} x ${x.k}`).join(', '))}</small></div>${laChu && !suaId && !con ? `<a class="lienket" href="/?sua=${d.id}">Sửa đơn này</a>` : ''}</li>`).join('')}</ul><p>${suaId ? 'Đơn đang sửa sẽ tính chung tiền với các đơn này.' : ban ? 'Món đã có ở trên thì đừng nhập lại. Nhập tiếp sẽ thành đơn mới, lúc tính tiền bàn tự cộng chung.' : 'Mang đi thì mỗi đơn tính tiền riêng.'}</p>`;
 if ($('banco').dataset.h !== h) { $('banco').dataset.h = h; $('banco').innerHTML = h; } };
const cuaBanCo = () => CHO.some(b => cuaBan(b).length);
const layBan = async () => { try { const x = await goi('/api/quan/don?v=' + encodeURIComponent(phienBan)); if (x.don) { dangCo = x.don; phienBan = x.v; } loiBan = false; } catch (e) { loiBan = e.ma !== 401; if (e.ma === 401) $('bao').textContent = 'Hết phiên đăng nhập. Mở trang quán đăng nhập lại nhé.'; } veBan(); };

const goiTen = d => d.ban ? tenCho(d.ban) : tenDon(d); // khách ngồi bàn chỉ thấy số bàn, mang đi thì cần số đơn để quán gọi

const ve = () => { const ds = mon(), so = ds.reduce((a, x) => a + x.n, 0), tong = ds.reduce((a, x) => a + x.t, 0);
 document.querySelectorAll('.dem').forEach(e => { const n = st.q[e.dataset.m] || 0; e.classList.toggle('khong', !n); e.querySelector('output').textContent = n; });
 document.querySelectorAll('.chon').forEach(e => { const k = e.dataset.c, n = st.q[k] || 0, m = MON[k]; e.hidden = !n;
  if (+e.dataset.n !== n) { e.dataset.n = n;
   e.innerHTML = Array.from({length: n}, (_, i) => `<div>${n > 1 ? `<span>${hoa(m.dv)} ${i + 1}</span>` : ''}${m.chon.map(o => `<button data-i="${i}" data-o="${esc(o)}"${n > 1 ? ` aria-label="${esc(o)}, ${m.dv} ${i + 1}"` : ''}>${esc(o.replace('Sốt truyền', 'Truyền'))}${phuThu(o) ? ` +${phuThu(o)}k` : ''}</button>`).join('')}</div>`).join(''); }
  for (const b of e.querySelectorAll('button')) b.setAttribute('aria-pressed', chonCua(k, st.c[k]?.[+b.dataset.i]).includes(b.dataset.o)); });
 document.querySelectorAll('.gc').forEach(e => { const k = e.dataset.g, v = st.g[k] || ''; e.hidden = !st.q[k]; if (e.value !== v) e.value = v; });
 $('ds').innerHTML = so ? ds.map(x => `<li><span>${x.n} x ${esc(x.k)}${dongGhi(x).map(y => `<small>${esc(y)}</small>`).join('')}</span><b>${tien(x.t)}</b></li>`).join('') : '<li>Chưa có món nào.</li>';
 if ($('ghi').value !== st.n) $('ghi').value = st.n;
 $('tong').textContent = tien(tong); $('tt2').textContent = `${sua ? `Sửa Đơn ${sua.so} · ` : ''}${so} món · ${tien(tong)}`;
 $('tendon').textContent = sua ? `Đang sửa ${tenDon({...sua, ban})}` : quan ? tenCho(ban) || 'Nhập đơn hộ khách' : ban ? tenCho(ban) : 'Đơn của bạn';
 $('chonban').hidden = !quan; veBan();
 $('guichu').textContent = dangGui ? 'Đang gửi...' : sua ? `Lưu Đơn ${sua.so}` : 'Order';
 $('oly').hidden = !suaId; $('gui').disabled = !so || dangGui || (!!suaId && !sua);
 $('xoa').textContent = quan ? 'Thôi, về trang quán' : 'Xoá đơn'; $('xoa').hidden = !so && !quan; };
$('oban').innerHTML = CHO.map(b => `<button type="button" data-b="${b}">${tenCho(b)}<span></span></button>`).join('');
$('oban').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || dangGui) return; ban = +b.dataset.b; $('chonban').classList.remove('thieu'); doi(); });
const doi = () => { delete st.ma; daHoi = ''; $('banco').classList.remove('hoi'); $('bao').textContent = ''; ve(); nho('vayla-don', st); };

document.addEventListener('click', e => { const b = e.target.closest('.dem button'); if (!b || dangGui) return; const k = b.parentNode.dataset.m, n = Math.min(99, (st.q[k] || 0) + +b.dataset.d);
 if (n > 0) { st.q[k] = n; if (st.c[k]) st.c[k].length = Math.min(st.c[k].length, n); } else { delete st.q[k]; delete st.g[k]; delete st.c[k]; } doi(); });
$('nhom').addEventListener('click', e => { const b = e.target.closest('.chon button'); if (!b || dangGui) return; const k = b.closest('.chon').dataset.c, o = b.dataset.o, i = +b.dataset.i;
 st.c[k] = Array.from({length: st.q[k]}, (_, j) => { const c = chonCua(k, st.c[k]?.[j]); return j !== i ? c : MON[k].sot ? [o] : c.includes(o) ? c.filter(x => x !== o) : [...c, o]; }); doi(); });
$('nhom').addEventListener('input', e => { const k = e.target.dataset.g; if (k) { st.g[k] = e.target.value; doi(); } });
$('ghi').addEventListener('input', e => { st.n = e.target.value; doi(); });
$('xoa').addEventListener('click', () => { if (quan) location.href = '/quan'; else { st = trong(); doi(); } });

/* ---- Gửi đơn ---- */
$('gui').addEventListener('click', async () => {
 if (dangGui) return;
 if (!suaId && ban === null) { $('chonban').classList.add('thieu'); $('chonban').scrollIntoView({block: 'center'}); return $('bao').textContent = 'Chọn số bàn hoặc mang đi trước nhé.'; }
 // Giống hệt một đơn chưa tính tiền thì hỏi lại một lần. Lần gửi lại do mạng yếu (đã có st.ma) thì không hỏi
 if (quan && !suaId && !st.ma && !daHoi) { dangGui = true; ve(); await layBan(); dangGui = false; ve(); const d = trung();
  if (d) { daHoi = 'roi'; $('banco').classList.add('hoi'); $('bao').textContent = `Giống hệt Đơn ${d.so} của ${ban ? tenCho(ban) : 'khách mang đi'} lúc ${gio(d.tao)}, chưa tính tiền. Khách gọi thêm thật thì bấm Order lần nữa.`; return; } }
 st.ma ??= crypto.randomUUID(); nho('vayla-don', st); dangGui = true; $('bao').textContent = ''; ve();
 try {
  if (suaId) { await goi(`/api/quan/don/${suaId}/sua`, {v: sua.v, ban: ban ?? undefined, mon: mon(), g: st.n, ly: $('ly').value}); location.href = '/quan'; return; }
  const don = {ma: st.ma, ban, mon: mon(), g: st.n};
  if (quan) { await goi('/api/quan/don', don); location.href = '/quan'; return; }
  const kq = await goi('/api/don', don);
  st = trong(); nho('vayla-don', st); nhanDon(kq); moDon();
 } catch (e) { $('bao').textContent = e.ma === 401 ? 'Hết phiên đăng nhập. Mở trang quán đăng nhập lại nhé.' : e.message; if (e.ma < 500) delete st.ma; /* lỗi mạng hay máy chủ thì giữ dấu, đơn có thể đã lưu rồi */ }
 finally { dangGui = false; ve(); }
});

/* ---- Theo dõi đơn của mình ---- */
const tinhTrang = d => d.h ? ['huy', 'Quán đã huỷ đơn này'] : !d.l ? ['', 'Đợi chút nhaaa :&gt;<br>Order của bạn đang được chuẩn bị bằng cả trái tim 💗⁠👩🏻‍🍳'] : ['xong', d.ban ? 'Món của bạn xong rồi' : 'Xong rồi, mời bạn nhận món'];
let veTruoc = '';
const nhanDon = d => { cuaToi = d; nho('vayla-cuatoi', d.ma); $('xemdon').hidden = false; $('xemdon').textContent = goiTen(d);
 const [lop, chu] = tinhTrang(d), h = `<h2 id="tenbill">${goiTen(d)}</h2><p class="gio">${gio(d.tao)}${d.ban ? '' : ' · Quán gọi theo số này'}</p><p class="tinh ${lop}" role="status">${chu}</p>${monBill({...d, tr: null, lm: null})}`;
 if (h !== veTruoc) $('giay').innerHTML = veTruoc = h;
 ve(); };
const moDon = () => { if (!$('theodoi').open) { $('theodoi').showModal(); $('giay').scrollTop = 0; $('giay').focus(); } };
$('xemdon').addEventListener('click', () => { moDon(); hoiDon(); });
$('dong').addEventListener('click', () => $('theodoi').close());
$('goithem').addEventListener('click', () => { $('theodoi').close(); $('menu').scrollIntoView(); });
const hoiDon = async () => { const ma = cuaToi?.ma || nho('vayla-cuatoi'); if (!ma || quan) return;
 try { const d = await goi('/api/don/' + ma); if (!dangGui && (!cuaToi || cuaToi.ma === d.ma)) { if (Date.now() - d.tao > 12 * 36e5) { nho('vayla-cuatoi', null); return; } nhanDon(d); } }
 catch (e) { if (e.ma === 404) { nho('vayla-cuatoi', null); cuaToi = null; $('xemdon').hidden = true; ve(); } } };
const hoiMo = async () => { if (!quan) try { $('ngung').hidden = (await goi('/api/thongtin')).mo; } catch {} };
setInterval(() => { if (!document.hidden && cuaToi) hoiDon(); }, 10000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { hoiDon(); hoiMo(); } });

/* ---- Bắt đầu ---- */
if (!quan) nap(nho('vayla-don'));
ve(); hoiDon(); hoiMo();
if (suaId) goi('/api/quan/don/' + suaId).then(d => { sua = d; ban = d.ban; nap({q: Object.fromEntries(d.mon.map(x => [x.k, x.n])), c: Object.fromEntries(d.mon.map(x => [x.k, x.c])), g: Object.fromEntries(d.mon.map(x => [x.k, x.g])), n: d.g}); ve(); })
 .catch(e => { $('bao').textContent = e.message; if (e.ma === 401) location.href = '/quan'; });
if (quan) { layBan(); setInterval(() => { if (!document.hidden && !dangGui) layBan(); }, 5000); document.addEventListener('visibilitychange', () => { if (!document.hidden) layBan(); }); goi('/api/toi').then(x => { laChu = x.toi?.vai === 'chu'; veBan(); }, () => {});
 document.querySelector('.dau').hidden = true; document.title = suaId ? 'Sửa đơn' : 'Nhập đơn'; }

// Logo nhỏ trên thanh menu chỉ hiện khi logo lớn đã cuộn khuất
const xemLogo = new IntersectionObserver(e => document.querySelector('header').classList.toggle('an', e[e.length - 1].isIntersecting), {rootMargin: '-72px 0px 0px 0px'});
xemLogo.observe(document.querySelector('.chu h1 img'));
