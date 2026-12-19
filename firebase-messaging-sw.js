// Service worker du QG ESM : reçoit les notifications (Firebase Cloud Messaging).
// Il ne met rien en cache : le site se charge toujours en version à jour.
self.window = self;
importScripts('vendor/firebase-app-compat.js', 'vendor/firebase-messaging-compat.js', 'config.js');
firebase.initializeApp(self.QG_FIREBASE);
firebase.messaging();

// Clic sur une notification affichée par le site lui-même (appli ouverte).
self.addEventListener('notificationclick', e => {
  const lien = e.notification.data && e.notification.data.lien;
  if (lien === undefined) return; // les notifications de Firebase gèrent leur clic elles-mêmes
  e.notification.close();
  const url = new URL(lien || './', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope)) { c.navigate(url); return c.focus(); }
    return clients.openWindow(url);
  }));
});
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
