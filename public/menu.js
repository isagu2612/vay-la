// Menu và cách tính tiền, dùng chung cho trang khách, trang quán và máy chủ.
/* ====== CHỦ QUÁN SỬA Ở ĐÂY ====== */
// Điền thông tin giữa hai dấu ''. Để trống hết thì phần "Ghé quán" tự ẩn, điền mục nào hiện mục đó.
export const QUAN = {'Địa chỉ':'', 'Giờ mở cửa':'', 'Điện thoại / Zalo':'', 'Facebook':''};
// Mỗi nhóm: tên, giá (29 nghĩa là 29k), danh sách món. Món có ghi chú viết ['Tên món','ghi chú']. Món có giá riêng viết ['Tên món','',30].
export const MENU = [
 {ten:'Trà trái cây', id:'tra', donvi:'ly', trong:'bình thường', chon:['Ít đá','Ít đường'], goiy:'ví dụ Ly 3 thêm trân châu', gia:29, mon:['Trà lựu thạch dừa',['Trà dâu','Best seller'],['Trà xoài chanh dây','Best seller'],'Trà bưởi hồng','Trà quýt ngọc trai','Trà atiso mộc nhãn',['Trà hoa quả','Best seller'],'Trà kiwi nho xanh','Trà ổi dâu tây',['Trà thơm đác cam','Best seller']]},
 {ten:'Cá viên chiên', id:'an', sot:1, donvi:'phần', mota:'Bán theo phần, mỗi phần gồm sẵn các loại bên dưới. Chọn sốt riêng cho từng phần. Quán có nhận chiên dùm trứng cút.', goiy:'không lấy thanh cua',
  mon:[['Cá viên phần 30k','cá viên, bò viên, tôm viên, mực viên, thanh cua, chạo tôm, xúc xích',30],
   ['Cá viên phần 50k','cá viên, bò viên, tôm viên, mực viên, thanh cua, chạo tôm, xúc xích đỏ, xúc xích Đức, sò điệp, hải sản mayo, hoành thánh',50],
   ['Cá viên phần 100k','cá viên, bò viên, tôm viên, mực viên, thanh cua, chạo tôm, xúc xích đỏ, xúc xích Đức, sò điệp, hải sản mayo, hoành thánh',100]]},
 {ten:'Xiên chiên', gia:10, xien:1, mon:['Phô mai que','Xúc xích','Đậu hũ phô mai']},
 {ten:'Món phần', gia:20, mon:['Khoai tây phô mai','Tokboki phô mai']},
 {ten:'Bánh tráng', gia:20, mon:['Bánh tráng chấm','Bánh tráng trộn']},
];
export const SOT = [['Sốt truyền thống',0],['Sốt mắm',5]]; // phụ thu (nghìn đồng) tính cho mỗi phần cá viên
export const SO_BAN = 10; // số bàn của quán, đổi số này thì mã QR và ô chọn bàn tự đổi theo
/* ================================= */

// Chỗ của đơn: 1, 2, 3... là số bàn, 0 là mang đi (mã QR ở xe nước), đơn mang đi chỉ ghi số đơn
export const CHO = [...Array.from({length: SO_BAN}, (_, i) => i + 1), 0];
export const tenCho = b => b === 0 ? 'Mang đi' : b ? `Bàn ${b}` : '';
export const tenDon = d => `Đơn ${d.so}${d.ban ? ' - ' + tenCho(d.ban) : ''}`;

// Tra theo tên món
export const MON = {};
for (const g of MENU) for (const m of g.mon) {
 const [ten, phu, gia] = [].concat(m);
 MON[ten] = {ten, phu, gia: gia || g.gia, nhom: g.ten, dv: g.donvi || 'phần', trong: g.trong || '', sot: !!g.sot, chon: g.sot ? SOT.map(s => s[0]) : g.chon || [], goiy: g.goiy || 'ít cay, để riêng sốt'};
}
export const coMon = k => Object.hasOwn(MON, k);
export const phuThu = o => (SOT.find(s => s[0] === o) || [])[1] || 0;
export const tien = k => k ? (k * 1000).toLocaleString('vi-VN') + 'đ' : '0đ';
export const hoa = s => s[0].toUpperCase() + s.slice(1);

// Một dòng món trong đơn: {k: tên, n: số lượng, c: tuỳ chọn từng ly/phần, g: ghi chú, t: thành tiền}
export const chonCua = (k, c) => { const m = MON[k], x = m.chon.filter(o => (c || []).includes(o)); return m.sot ? [x[0] || SOT[0][0]] : x; };
export const tienMon = x => x.n * MON[x.k].gia + (MON[x.k].sot ? x.c.reduce((a, c) => a + phuThu(c[0]), 0) : 0);

// Lọc dữ liệu gửi lên, chỉ nhận món có trong menu và tự tính tiền lại. Sai thì trả null.
export const sachMon = ds => {
 if (!Array.isArray(ds) || !ds.length || ds.length > 60) return null;
 const kq = [], co = new Set();
 for (const x of ds) {
  if (!x || typeof x.k !== 'string' || !coMon(x.k) || co.has(x.k) || !Number.isInteger(x.n) || x.n < 1 || x.n > 99) return null;
  co.add(x.k);
  const c = Array.isArray(x.c) ? x.c : [];
  const y = {k: x.k, n: x.n, c: Array.from({length: x.n}, (_, i) => chonCua(x.k, Array.isArray(c[i]) ? c[i] : [])), g: String(x.g || '').trim().slice(0, 120)};
  y.t = tienMon(y); kq.push(y);
 }
 return kq;
};

// Các dòng ghi chú của một món; ly nào chọn giống nhau thì gộp lại
export const dongGhi = x => {
 const kq = [], m = coMon(x.k) ? MON[x.k] : {dv: 'phần', trong: 'bình thường'}, gom = new Map();
 (x.c || []).forEach((c, i) => { const s = c.map(o => phuThu(o) ? `${o} (+${phuThu(o)}k/${m.dv})` : o).join(', '); gom.set(s, [...(gom.get(s) || []), i + 1]); });
 if (gom.size > 1) for (const [s, i] of gom) kq.push(`${hoa(m.dv)} ${i.join(', ')}: ${s || m.trong}`);
 else { const s = [...gom.keys()][0]; if (s) kq.push(x.n > 1 ? `Cả ${x.n} ${m.dv}: ${s}` : s); }
 if (x.g) kq.push(x.g);
 return kq;
};
