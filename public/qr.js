// Vẽ mã QR
import qrcode from './qrcode.mjs';
export const veQR = s => { const q = qrcode(0, 'M'); q.addData(s); q.make(); return q.createSvgTag({cellSize: 4, margin: 16, scalable: true}); };
