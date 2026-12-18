// Retire the Workbox worker previously registered at this URL.
// No fetch handler and no forced reload of a visitor's active tab.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(key => key.startsWith('eleventy-plugin-pwa-'))
        .map(key => caches.delete(key)));
    } finally {
      await self.registration.unregister();
    }
  })());
});
