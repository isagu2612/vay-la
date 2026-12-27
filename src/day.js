// Thông báo đẩy (Web Push): mã hoá nội dung theo RFC 8291, ký tên máy chủ theo RFC 8292 (VAPID).
const e = new TextEncoder(), ES = {name: 'ECDSA', namedCurve: 'P-256'}, DH = {name: 'ECDH', namedCurve: 'P-256'};
export const b64 = x => btoa(String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const tuB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const noi = (...ds) => { const kq = new Uint8Array(ds.reduce((a, x) => a + x.length, 0)); let i = 0; for (const x of ds) { kq.set(x, i); i += x.length; } return kq; };
const hkdf = async (muoi, goc, info, dai) => new Uint8Array(await crypto.subtle.deriveBits({name: 'HKDF', hash: 'SHA-256', salt: muoi, info}, await crypto.subtle.importKey('raw', goc, 'HKDF', false, ['deriveBits']), dai * 8));

// Chỉ gửi tới máy chủ thông báo của Apple, Google, Mozilla, Microsoft
export const mayDung = s => { try { const u = new URL(s); return u.protocol === 'https:' && !u.port && !u.username && s.length < 1500 && /^(fcm\.googleapis\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)$/.test(u.hostname); } catch { return false; } };

// cap, muoi chỉ truyền vào khi kiểm tra với ví dụ mẫu của RFC
export async function maHoa(chu, p256dh, auth, cap, muoi = crypto.getRandomValues(new Uint8Array(16))) {
 cap ??= await crypto.subtle.generateKey(DH, true, ['deriveBits']);
 const may = tuB64(p256dh), minh = new Uint8Array(await crypto.subtle.exportKey('raw', cap.publicKey));
 const chung = new Uint8Array(await crypto.subtle.deriveBits({name: 'ECDH', public: await crypto.subtle.importKey('raw', may, DH, false, [])}, cap.privateKey, 256));
 const goc = await hkdf(tuB64(auth), chung, noi(e.encode('WebPush: info\0'), may, minh), 32);
 const khoa = await crypto.subtle.importKey('raw', await hkdf(muoi, goc, e.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
 const than = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: await hkdf(muoi, goc, e.encode('Content-Encoding: nonce\0'), 12)}, khoa, noi(e.encode(chu), new Uint8Array([2]))));
 return noi(muoi, new Uint8Array([0, 0, 16, 0, 65]), minh, than);
}

export const taoKhoa = async () => { const c = await crypto.subtle.generateKey(ES, true, ['sign', 'verify']); return JSON.stringify({rieng: await crypto.subtle.exportKey('jwk', c.privateKey), chung: b64(await crypto.subtle.exportKey('raw', c.publicKey))}); };
export async function chuKy(khoa, dich, web) {
 const {rieng, chung} = JSON.parse(khoa), p = x => b64(e.encode(JSON.stringify(x)));
 const s = p({typ: 'JWT', alg: 'ES256'}) + '.' + p({aud: new URL(dich).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: web});
 const k = await crypto.subtle.importKey('jwk', rieng, ES, false, ['sign']);
 return `vapid t=${s}.${b64(await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, k, e.encode(s)))}, k=${chung}`;
}
// Trả về mã trả lời của máy chủ thông báo, 0 là không gửi được
export async function gui(may, tin, khoa, web) {
 try {
  const r = await fetch(may.dich, {method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), body: await maHoa(JSON.stringify(tin), may.p256dh, may.auth),
   headers: {authorization: await chuKy(khoa, may.dich, web), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '1800', urgency: 'high'}});
  if (r.status >= 300) console.warn('Thông báo đẩy', r.status, (await r.text()).slice(0, 200)); return r.status;
 } catch (e) { console.warn('Thông báo đẩy', e.message); return 0; }
}
