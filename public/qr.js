// Mã QR: địa chỉ web, và chuyển khoản theo chuẩn VietQR
import qrcode from './qrcode.mjs';
export const veQR = s => { const q = qrcode(0, 'M'); q.addData(s); q.make(); return q.createSvgTag({cellSize: 4, margin: 16, scalable: true}); };
const o = (ma, s) => ma + String(s.length).padStart(2, '0') + s;
export const crc = s => { let c = 0xffff; for (const x of s) { c ^= x.charCodeAt(0) << 8; for (let i = 0; i < 8; i++) c = (c & 0x8000 ? c << 1 ^ 0x1021 : c << 1) & 0xffff; } return c.toString(16).toUpperCase().padStart(4, '0'); };
// dong: số tiền tính bằng đồng, nd: nội dung chuyển khoản không dấu
export const vietQR = (nh, dong, nd) => {
 const s = o('00', '01') + o('01', '12') + o('38', o('00', 'A000000727') + o('01', o('00', nh.bin) + o('01', nh.stk)) + o('02', 'QRIBFTTA')) + o('53', '704') + o('54', String(dong)) + o('58', 'VN') + o('62', o('08', nd)) + '6304';
 return s + crc(s);
};
export const noiDung = d => `VL${d.id}`;
