// Đồ dùng chung cho trang khách và trang quán
import {MENU, coMon, dongGhi, tien} from './menu.js';
export const $ = i => document.getElementById(i);
export const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const gioVN = new Intl.DateTimeFormat('vi-VN', {timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
export const gio = ms => gioVN.format(ms);
export const ngay = s => s.split('-').reverse().join('/');
export const LOAI = {'tai-quan': 'Ngồi tại quán', 'mang-di': 'Mang đi'}, TT = {tm: 'Tiền mặt', ck: 'Chuyển khoản'};
export const conNo = d => (d.h ? 0 : d.s) - d.pd;

export class LoiMang extends Error {}
export async function goi(duong, b) {
 let r, x;
 try { r = await fetch(duong, {method: b ? 'POST' : 'GET', headers: b ? {'content-type': 'application/json'} : {}, body: b && JSON.stringify(b), signal: AbortSignal.timeout(15000)}); x = await r.json(); }
 catch { throw new LoiMang('Mạng đang yếu, chưa gửi được. Bấm lại lần nữa nhé.'); }
 if (!r.ok) throw Object.assign(new Error(x.loi || 'Có lỗi, thử lại nhé.'), {ma: r.status});
 return x;
}

// Danh sách món trên bill. d.lm: món đã làm, d.tr: món có trước khi gọi thêm
const nhan = (d, x) => {
 if (d.l || !d.tr) return '';
 const lam = Math.min(x.n, d.lm?.[x.k] || 0), moi = x.n - (d.tr[x.k] || 0);
 return (moi > 0 ? `<mark class="moi">Mới thêm ${moi}</mark>` : '') + (lam ? `<mark>✓ Đã làm ${lam}</mark>` : '');
};
export const monBill = d => [...MENU.map(g => [g.ten, d.mon.filter(x => g.mon.some(m => [].concat(m)[0] === x.k))]), ['Món khác', d.mon.filter(x => !coMon(x.k))]]
 .filter(([, m]) => m.length).map(([ten, m]) => `<h3>${esc(ten)}</h3><ul>${m.map(x => `<li${!d.l && d.lm && x.n <= (d.lm[x.k] || 0) ? ' class="cu"' : ''}><b>${+x.n}x</b><div>${esc(x.k)}${nhan(d, x)}${dongGhi(x).map(y => `<mark>${esc(y)}</mark>`).join('')}</div></li>`).join('')}</ul>`).join('')
 + (d.g ? `<h3>Ghi chú cả đơn</h3><mark>${esc(d.g)}</mark>` : '')
 + `<div class="tong"><span>${d.mon.reduce((a, x) => a + x.n, 0)} món</span><output>${tien(d.s)}</output></div>`;
