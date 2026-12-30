// Hiệu ứng năm mới. Trang khách: chữ Happy New Year, pháo hoa sau logo, cánh mai, cánh đào và bao lì xì rơi.
// Trang quán: Doanh thu có pháo hoa nhạt và lì xì ở phần đầu, Đơn có cánh hoa và lì xì rơi sau các phiếu.
// Tự tắt sau ngày HET. Muốn bỏ hẳn: xoá file này và dòng gọi tet.js trong index.html và quan.html.
const HET = '2027-02-20'; // Rằm tháng Giêng Đinh Mùi
const q = new URLSearchParams(location.search), homNay = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'}).format();
const tet = homNay <= HET && !q.has('ho') && !q.has('sua');
const khach = document.getElementById('dau'), dau = khach || document.querySelector('.dinhso');
// Trang khách: chữ nằm ở chỗ trống góc trái đầu trang, cuộn xuống thì nhường chỗ cho logo
const ghiChu = (xuongDong, sao) => { const p = document.createElement('p'); p.className = 'tet'; p.lang = 'en'; p.append('Happy ', xuongDong ? document.createElement('br') : '', 'New Year');
 // Ánh sáng quét qua chữ, ba ngôi sao lấp lánh thay phiên nhau
 for (const [x, y, c, tre] of sao) { const i = document.createElement('i'); i.textContent = '✦'; i.setAttribute('aria-hidden', 'true'); i.style.cssText = `left:${x}px;top:${y}px;font-size:${c}px;animation-delay:${tre}s`; p.append(i); }
 return p; };
if (tet) { const st = document.createElement('style');
 if (khach) document.querySelector('header .w').prepend(ghiChu(1, [[56, -9, 15, 0], [98, 10, 12, .9], [-9, 27, 11, 1.7]]));
 else { const sao = [[-14, 6, 12, 0], [58, -7, 11, .9], [152, 1, 14, 1.7]]; dau.prepend(ghiChu(0, sao)); document.querySelector('.tenban').append(ghiChu(0, sao)); }
 st.textContent = `.tet{position:absolute;padding-right:6px;font:italic 400 19px/1.1 'Alfa Slab One',Georgia,serif;color:transparent;background:linear-gradient(100deg,#ffc53d 42%,#fff 50%,#ffc53d 58%) 100% 0/300% 100%;background-clip:text;-webkit-background-clip:text;transition:opacity .2s;animation:tet-quet 3.2s ease-in-out infinite}
main .tet{position:relative;width:max-content;margin:2px auto 4px}.tenban{display:flex;justify-content:space-between;align-items:center;gap:16px}main .tenban .tet{margin:0;font-size:17px;background-image:linear-gradient(100deg,#c8281c 42%,#ffb400 50%,#c8281c 58%)}.tenban .tet i{color:#e09a00}.dinhso{position:relative}.dinhso>div{position:relative}
.tet i{position:absolute;font:normal 400 12px/1 system-ui,sans-serif;color:#fff0c9;opacity:0;animation:tet-sao 2.6s ease-in-out infinite}
header:not(.an) .tet{opacity:0;visibility:hidden}
@keyframes tet-quet{0%,25%{background-position:100% 0}85%,to{background-position:0 0}}
@keyframes tet-sao{0%,60%,to{opacity:0;transform:scale(.2) rotate(-40deg)}30%{opacity:1;transform:scale(1.15) rotate(20deg)}}
@media(prefers-reduced-motion:reduce){.tet,.tet i{animation:none}}`; document.head.append(st); }
if (tet && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
 const ngau = (a, b) => a + Math.random() * (b - a);
 const tam = (cha, css) => { const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:' + css + ';width:100%;height:100%;pointer-events:none'; cha.prepend(c); return {c, g: c.getContext('2d'), w: 0, h: 0}; };
 dau.style.position = 'relative'; if (khach) dau.querySelector('.w').style.position = 'relative';
 const troi = tam(dau, 'absolute;inset:0;border-radius:inherit'), nen = tam(khach ? document.body : document.getElementById('t-don'), 'fixed;inset:0;z-index:-1'), ro = khach ? 1 : .55, co = khach ? 1 : .75; // ro: độ rõ, co: cỡ pháo
 const doCo = () => { for (const t of [troi, nen]) { const w = t.c.clientWidth, h = t.c.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (w === t.w && h === t.h) continue; t.w = w; t.h = h; t.c.width = w * k; t.c.height = h * k; t.g.setTransform(k, 0, 0, k, 0, 0); } };
 const canhCo = new ResizeObserver(doCo); canhCo.observe(dau); canhCo.observe(nen.c); addEventListener('resize', doCo); doCo();

 /* Cánh hoa */
 const MAU = ['#ffc53d', '#ffd873', '#f4a3b5', '#f9c3cf'];
 const canh = (y = ngau(0, 1) * nen.h) => ({x: ngau(0, nen.w), y, r: ngau(5, 9), v: ngau(16, 34), lac: ngau(10, 26), pha: ngau(0, 6.3), xoay: ngau(0, 6.3), quay: ngau(-.8, .8), m: MAU[Math.random() * 4 | 0]});
 const hep = innerWidth < 700, soHoa = hep ? 16 : 34, hoa = [];
 // Bao lì xì: thân đỏ, nắp vàng viền cong, đồng tiền ở giữa
 const xi = (t, y = ngau(0, 1) * t.h) => ({x: ngau(.06, .94) * t.w, y, k: ngau(.85, 1.2), v: ngau(26, 44), lac: ngau(8, 18), pha: ngau(0, 6.3)});
 const veXi = (t, ds, dt) => { const g = t.g; while (t.w && ds.length < ds.can) ds.push(xi(t)); ds.forEach((p, i) => { p.y += p.v * dt; p.pha += dt * 1.1; if (p.y > t.h + 30) p = ds[i] = xi(t, -30);
  g.save(); g.globalAlpha = t === nen ? (khach ? .45 : .8) : khach ? .95 : .45; /* ở menu thì mờ cho dễ đọc tên món */ g.translate(p.x + Math.sin(p.pha) * p.lac, p.y); g.rotate(Math.cos(p.pha) * .35); g.scale(p.k, p.k);
  g.fillStyle = '#d3281e'; g.beginPath(); g.rect(-9, -13, 18, 26); g.fill(); g.strokeStyle = '#ffc53d'; g.lineWidth = 1; g.stroke();
  g.fillStyle = '#a3180d'; g.beginPath(); g.moveTo(-8.5, -12.5); g.lineTo(8.5, -12.5); g.lineTo(8.5, -7); g.quadraticCurveTo(0, 1, -8.5, -7); g.fill(); g.stroke();
  g.fillStyle = '#ffc53d'; g.beginPath(); g.arc(0, 1, 4, 0, 7); g.fill(); g.fillStyle = '#d3281e'; g.fillRect(-1.3, -.3, 2.6, 2.6); g.restore(); }); };
 const xiTren = Object.assign([], {can: hep ? 3 : 6}), xiDuoi = Object.assign([], {can: hep ? 4 : 8}); // thả vào khi khung đã có cỡ, vì trang Doanh thu lúc đầu còn ẩn
 const veHoa = dt => { const {g, w, h} = nen; g.clearRect(0, 0, w, h); g.globalAlpha = .75; while (hoa.length < soHoa) hoa.push(canh());
  hoa.forEach((p, i) => { p.y += p.v * dt; p.pha += dt; p.xoay += p.quay * dt; if (p.y > h + 20) p = hoa[i] = canh(-20);
   g.save(); g.translate(p.x + Math.sin(p.pha) * p.lac, p.y); g.rotate(p.xoay); g.scale(1, .55 + .4 * Math.abs(Math.cos(p.pha * .9))); g.fillStyle = p.m;
   g.beginPath(); g.moveTo(0, p.r); g.bezierCurveTo(p.r * 1.3, p.r * .2, p.r * .9, -p.r, 0, -p.r * .65); g.bezierCurveTo(-p.r * .9, -p.r, -p.r * 1.3, p.r * .2, 0, p.r); g.fill(); g.restore(); }); veXi(nen, xiDuoi, dt); };

 /* Pháo hoa: bay lên, nổ thành chùm tia mờ dần */
 const LUA = ['#ffc53d', '#ff8f5a', '#ff6f8b', '#fff0c9']; let phao = [], tia = [], cho = .3;
 const no = p => { const n = 44, m = LUA[Math.random() * 4 | 0], to = ngau(130, 200) * co; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + ngau(-.06, .06), v = to * (i % 2 ? 1 : .6) * ngau(.9, 1.1); tia.push({x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, dai: ngau(1.5, 2.3), m}); } };
 const vePhao = dt => { const {g, w, h} = troi; g.clearRect(0, 0, w, h); g.lineCap = 'round';
  if ((cho -= dt) < 0) { cho = ngau(.8, 1.6); phao.push({x: ngau(.08, .92) * w, y: h * .75, dich: ngau(.1, .42) * h}); }
  g.lineWidth = 2; g.strokeStyle = '#ffe3a1'; g.globalAlpha = .6 * ro;
  phao = phao.filter(p => { p.y -= Math.max(60, (p.y - p.dich) * 2.4) * dt; if (p.y <= p.dich) { no(p); return false; } g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y + 12); g.stroke(); return true; });
  tia = tia.filter(p => { p.t += dt; if (p.t > p.dai) return false; const ham = Math.exp(-1.5 * dt); p.vx *= ham; p.vy = p.vy * ham + 26 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
   g.globalAlpha = .9 * ro * (1 - (p.t / p.dai) ** 2); g.strokeStyle = p.m; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .2, p.y - p.vy * .2); g.stroke(); return true; }); veXi(troi, xiTren, dt); };

 /* Vẽ khoảng 30 hình mỗi giây cho nhẹ máy; ẩn trang hoặc cuộn qua thì nghỉ */
 let thay = true, thayNen = true, cu = 0, dang = true; const xem = new IntersectionObserver(x => { for (const y of x) if (y.target === dau) thay = y.isIntersecting; else thayNen = y.isIntersecting; if ((thay || thayNen) && !dang) { dang = true; requestAnimationFrame(chay); } }); xem.observe(dau); xem.observe(nen.c);
 const nghi = khach ? 30 : 45; // trang quán mở cả ngày nên vẽ thưa hơn cho đỡ tốn pin
 const chay = t => { if (!thay && !thayNen) { dang = false; return; } requestAnimationFrame(chay); if (t - cu < nghi) return; const dt = Math.min(.05, (t - cu) / 1000); cu = t; if (thayNen && nen.w) veHoa(dt); if (thay && troi.w) vePhao(dt); };
 requestAnimationFrame(chay);
}
