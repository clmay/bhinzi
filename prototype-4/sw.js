// An earlier version of the app lived at this address and left an offline copy that answers for everything beneath it.
// This takes its place, clears only what it kept, and bows out.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const mine = (name) => name.endsWith(self.registration.scope);
      for (const name of await caches.keys()) if (mine(name)) await caches.delete(name);
      await self.registration.unregister();
      for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url).catch(() => {});
    })(),
  );
});
