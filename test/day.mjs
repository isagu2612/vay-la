// Kiểm tra mã hoá thông báo đẩy với ví dụ mẫu trong RFC 8291, phụ lục A. Chạy: node test/day.mjs
import assert from 'node:assert/strict';
import {maHoa, tuB64, b64, taoKhoa, chuKy, mayDung} from '../src/day.js';
const cong = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', r = tuB64(cong), DH = {name: 'ECDH', namedCurve: 'P-256'};
const jwk = {kty: 'EC', crv: 'P-256', x: b64(r.slice(1, 33)), y: b64(r.slice(33))};
const cap = {publicKey: await crypto.subtle.importKey('raw', r, DH, true, []), privateKey: await crypto.subtle.importKey('jwk', {...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'}, DH, false, ['deriveBits'])};
assert.equal(b64(await maHoa('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', cap, tuB64('DGv6ra1nlYgDCS1FRnbzlw'))),
 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
const k = await taoKhoa(), v = await chuKy(k, 'https://web.push.apple.com/abc', 'https://example.com'), [, dau, than, ky, chung] = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(v);
assert.equal(JSON.parse(Buffer.from(than, 'base64url')).aud, 'https://web.push.apple.com');
const kc = await crypto.subtle.importKey('raw', tuB64(chung), {name: 'ECDSA', namedCurve: 'P-256'}, false, ['verify']);
assert.ok(await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, kc, tuB64(ky), new TextEncoder().encode(dau + '.' + than)));
for (const [u, y] of [['https://web.push.apple.com/x', true], ['https://fcm.googleapis.com/fcm/send/x', true], ['https://wns2-sg2p.notify.windows.com/w/?token=x', true], ['http://web.push.apple.com/x', false], ['https://evil.com/web.push.apple.com', false], ['https://web.push.apple.com.evil.com/', false], ['https://127.0.0.1/', false], ['x', false]]) assert.equal(mayDung(u), y, u);
console.log('Mã hoá thông báo đúng chuẩn.');
