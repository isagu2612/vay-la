// Hiệu ứng năm mới cho trang khách: pháo hoa sau logo, cánh mai và cánh đào rơi sau menu.
// Tự tắt sau ngày HET. Muốn bỏ hẳn: xoá file này và dòng gọi tet.js trong index.html.
const HET = '2027-02-20'; // Rằm tháng Giêng Đinh Mùi
const q = new URLSearchParams(location.search), homNay = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'}).format();
if (homNay <= HET && !q.has('ho') && !q.has('sua') && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
 const ngau = (a, b) => a + Math.random() * (b - a), dau = document.getElementById('dau');
 const tam = (cha, css) => { const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:' + css + ';width:100%;height:100%;pointer-events:none'; cha.prepend(c); return {c, g: c.getContext('2d'), w: 0, h: 0}; };
 dau.style.position = 'relative'; dau.querySelector('.w').style.position = 'relative';
 const troi = tam(dau, 'absolute;inset:0'), nen = tam(document.body, 'fixed;inset:0;z-index:-1');
 const doCo = () => { for (const t of [troi, nen]) { const w = t.c.clientWidth, h = t.c.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (w === t.w && h === t.h) continue; t.w = w; t.h = h; t.c.width = w * k; t.c.height = h * k; t.g.setTransform(k, 0, 0, k, 0, 0); } };
 new ResizeObserver(doCo).observe(dau); addEventListener('resize', doCo); doCo();

 /* Cánh hoa */
 const MAU = ['#ffc53d', '#ffd873', '#f4a3b5', '#f9c3cf'];
 const canh = (y = ngau(0, 1) * nen.h) => ({x: ngau(0, nen.w), y, r: ngau(5, 9), v: ngau(16, 34), lac: ngau(10, 26), pha: ngau(0, 6.3), xoay: ngau(0, 6.3), quay: ngau(-.8, .8), m: MAU[Math.random() * 4 | 0]});
 const hoa = Array.from({length: nen.w < 700 ? 16 : 34}, () => canh());
 const veHoa = dt => { const {g, w, h} = nen; g.clearRect(0, 0, w, h); g.globalAlpha = .75;
  hoa.forEach((p, i) => { p.y += p.v * dt; p.pha += dt; p.xoay += p.quay * dt; if (p.y > h + 20) p = hoa[i] = canh(-20);
   g.save(); g.translate(p.x + Math.sin(p.pha) * p.lac, p.y); g.rotate(p.xoay); g.scale(1, .55 + .4 * Math.abs(Math.cos(p.pha * .9))); g.fillStyle = p.m;
   g.beginPath(); g.moveTo(0, p.r); g.bezierCurveTo(p.r * 1.3, p.r * .2, p.r * .9, -p.r, 0, -p.r * .65); g.bezierCurveTo(-p.r * .9, -p.r, -p.r * 1.3, p.r * .2, 0, p.r); g.fill(); g.restore(); }); };

 /* Pháo hoa: bay lên, nổ thành chùm tia mờ dần */
 const LUA = ['#ffc53d', '#ff8f5a', '#ff6f8b', '#fff0c9']; let phao = [], tia = [], cho = .3;
 const no = p => { const n = 44, m = LUA[Math.random() * 4 | 0], to = ngau(130, 200); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + ngau(-.06, .06), v = to * (i % 2 ? 1 : .6) * ngau(.9, 1.1); tia.push({x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, dai: ngau(1.5, 2.3), m}); } };
 const vePhao = dt => { const {g, w, h} = troi; g.clearRect(0, 0, w, h); g.lineCap = 'round';
  if ((cho -= dt) < 0) { cho = ngau(.8, 1.6); phao.push({x: ngau(.08, .92) * w, y: h * .75, dich: ngau(.1, .42) * h}); }
  g.lineWidth = 2; g.strokeStyle = '#ffe3a1'; g.globalAlpha = .6;
  phao = phao.filter(p => { p.y -= Math.max(60, (p.y - p.dich) * 2.4) * dt; if (p.y <= p.dich) { no(p); return false; } g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y + 12); g.stroke(); return true; });
  tia = tia.filter(p => { p.t += dt; if (p.t > p.dai) return false; const ham = Math.exp(-1.5 * dt); p.vx *= ham; p.vy = p.vy * ham + 26 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
   g.globalAlpha = .9 * (1 - (p.t / p.dai) ** 2); g.strokeStyle = p.m; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .2, p.y - p.vy * .2); g.stroke(); return true; }); };

 /* Vẽ khoảng 30 hình mỗi giây cho nhẹ máy; ẩn trang hoặc cuộn qua thì nghỉ */
 let thay = true, cu = 0; new IntersectionObserver(x => { thay = x.at(-1).isIntersecting; }).observe(dau);
 const chay = t => { requestAnimationFrame(chay); if (t - cu < 30) return; const dt = Math.min(.05, (t - cu) / 1000); cu = t; veHoa(dt); if (thay) vePhao(dt); };
 requestAnimationFrame(chay);
}
