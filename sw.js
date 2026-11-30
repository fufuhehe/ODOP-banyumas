// Service worker sederhana: cache shell aplikasi, API selalu dari jaringan
const CACHE = "odop-v21";
const SHELL = ["./", "./manifest.json", "./icon-192.png", "./icon-512.png", "./badge-96.png"];
self.addEventListener("install", e => {
  // Dipasang satu per satu: kalau ada satu berkas belum terunggah,
  // pemasangan tetap berhasil (addAll gagal total bila satu saja meleset)
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.allSettled(SHELL.map(u => c.add(u))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (url.hostname.endsWith("supabase.co")) return; // data selalu dari jaringan
  e.respondWith(
    fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request))
  );
});

// ---------- Notifikasi ----------
const SB_URL = "https://wwgqgsjyaodxfuhjwksj.supabase.co";
const SB_KEY = "sb_publishable_wDYr46FfxvTH9IzGE-7w5Q_wkiYxXbu";

self.addEventListener("push", (e) => {
  e.waitUntil((async () => {
    const sub = await self.registration.pushManager.getSubscription();
    if (!sub) return;
    let d = null;
    try {
      const r = await fetch(`${SB_URL}/rest/v1/rpc/odop_pesan_notif`, {
        method: "POST",
        headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ p_endpoint: sub.endpoint }),
      });
      d = await r.json();
    } catch { /* jaringan bermasalah */ }
    if (!d || !d.title) {
      // Tidak ada yang perlu disampaikan; tampilkan seadanya agar tidak melanggar aturan browser
      return self.registration.showNotification("ODOP Sedulur", {
        body: "Buka aplikasi untuk melihat jatah tilawah hari ini.",
        tag: "odop", icon: "./icon-192.png", badge: "./badge-96.png", lang: "id" });
    }
    return self.registration.showNotification(d.title, {
      body: d.body, tag: d.tag || "odop", renotify: true, lang: "id",
      icon: "./icon-192.png", badge: "./badge-96.png" });
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const tuju = e.notification.tag === "odop-admin" ? "jamaah" : "hari";
  e.waitUntil((async () => {
    const daftar = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of daftar) {
      if ("focus" in c) {
        c.postMessage({ odop: "buka", tab: tuju });
        return c.focus();
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow("./?odop=" + tuju);
  })());
});
