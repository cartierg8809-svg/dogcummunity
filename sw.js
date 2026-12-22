/* 포근한 발자국 Service Worker
 * - 정적 에셋은 캐시해서 앱처럼 빠르게 열 수 있게 합니다.
 * - /api/* 요청은 절대 캐시하지 않고 항상 네트워크로 전달합니다.
 */
const CACHE_NAME = 'pogeun-static-v5';

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/app.js',
  '/manifest.webmanifest',
  '/favicon-32.png',
  '/apple-touch-icon.png',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/mascot-logo.png',
  '/char-happy.jpg',
  '/char-heart.jpg',
  '/char-peeking.jpg',
  '/char-sleepy.jpg',
  '/char-wink.jpg',
  '/hero-mascot.png',
  '/banner-walk.jpg',
  '/admin.html',
  '/rules.html',
  '/privacy.html',
  '/terms.html',
  '/post-nap.jpg',
  '/post-room.jpg',
  '/post-sit.jpg',
  '/post-sofa.jpg'
];

const ASSET_PATTERN = /\.(?:png|jpe?g|webp|gif|svg|ico|woff2?)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.allSettled(
        CORE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
        )
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // GET 요청만 다룹니다. 글쓰기·댓글·좋아요 같은 쓰기 요청은 그대로 네트워크로 보냅니다.
  if (request.method !== 'GET') return;

  // 다른 출처(Tailwind CDN, Google Fonts 등)는 브라우저 기본 동작에 맡깁니다.
  if (url.origin !== self.location.origin) return;

  // API 응답은 절대 캐시하지 않고 항상 네트워크로 전달합니다.
  if (url.pathname.startsWith('/api/')) return;

  // 페이지 이동 요청: 네트워크 우선, 실패 시 캐시된 첫 화면으로 대체합니다.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response && response.ok && (url.pathname === '/' || url.pathname === '/index.html')) {
            const cache = await caches.open(CACHE_NAME);
            cache.put('/index.html', response.clone());
          }
          return response;
        } catch (error) {
          const cached = await caches.match('/index.html');
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  // 이미지·아이콘·폰트: 캐시 우선, 백그라운드에서 최신본으로 갱신합니다.
  if (ASSET_PATTERN.test(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        const network = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => null);
        if (cached) return cached;
        const fresh = await network;
        return fresh || Response.error();
      })()
    );
    return;
  }

  // 그 밖의 정적 파일(JS, manifest 등): 네트워크 우선, 실패 시 캐시 사용.
  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok && response.type === 'basic') {
          const cache = await caches.open(CACHE_NAME);
          cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        const cached = await caches.match(request);
        return cached || Response.error();
      }
    })()
  );
});
