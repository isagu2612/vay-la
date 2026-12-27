// Nhận thông báo đơn mới cho trang quán, kể cả khi app đang đóng
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => { let x = {}; try { x = e.data.json(); } catch {}
 e.waitUntil(self.registration.showNotification(x.ten || 'Có đơn mới', {body: x.chu || '', icon: '/icon-180.png', tag: x.the || 'don', renotify: true, vibrate: [300, 150, 300, 150, 600]})); });
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => {
 const ds = await self.clients.matchAll({type: 'window', includeUncontrolled: true}), c = ds.find(x => new URL(x.url).pathname === '/quan'); return c ? c.focus() : self.clients.openWindow('/quan'); })()); });
