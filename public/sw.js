/* Service Worker — الطيب كافيه
 * - precache: الحد الأدنى لتشغيل صفحة /sell.
 * - _next/static/*: cache-first (ثابت هاش، آمن).
 * - navigation: network-first، fallback لـ /sell للـ shell.
 * - /api/*: يمر مباشرة بلا تدخّل (المزامنة تتعامل مع الفشل).
 * - غير هيك: network-first مع cache fallback.
 */

// رفع الرقم بيمسح كل الكاشات القديمة عند التفعيل (شوف activate تحت).
// ارفعه كل ما تتغيّر استراتيجية التخزين أو تعلق نسخة قديمة عند المستخدمين.
const VERSION = "v2";
const SHELL_CACHE = `altayeb-shell-${VERSION}`;
const STATIC_CACHE = `altayeb-static-${VERSION}`;
const RUNTIME_CACHE = `altayeb-runtime-${VERSION}`;

const SHELL_URLS = ["/sell", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.all(
          SHELL_URLS.map((url) =>
            cache.add(url).catch(() => {
              /* لو ملف مفقود ما نكسر التثبيت */
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) => ![SHELL_CACHE, STATIC_CACHE, RUNTIME_CACHE].includes(k)
            )
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // /api/*: بدون تدخّل مطلقاً — المزامنة والـ store مسؤولة عن الأوفلاين
  if (url.pathname.startsWith("/api/")) return;

  // أصول Next الثابتة: cache-first (الهاش يضمن الصحة)
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(req, STATIC_CACHE));
    return;
  }

  // navigation (فتح صفحة): network-first مع fallback لـ /sell shell
  if (req.mode === "navigate") {
    event.respondWith(navigationHandler(req));
    return;
  }

  // باقي (صور، manifest، إلخ): network-first مع cache fallback
  event.respondWith(networkFirst(req, RUNTIME_CACHE));
});

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req);
  if (cached) return cached;
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    return cached || Response.error();
  }
}

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const cached = await cache.match(req);
    return cached || Response.error();
  }
}

async function navigationHandler(req) {
  try {
    const res = await fetch(req);
    return res;
  } catch (err) {
    const shell = await caches.match("/sell");
    if (shell) return shell;
    return Response.error();
  }
}
