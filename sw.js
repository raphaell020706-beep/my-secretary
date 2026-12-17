// 나의 비서실 — 오프라인에서도 열리도록 앱 파일을 보관하는 서비스 워커
const APP = 'secretary-app-v3';
const FONTS = 'secretary-fonts';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-48.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(APP).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== APP && k !== FONTS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 앱 화면: 새 버전을 먼저 받고, 인터넷이 없으면 보관본으로 열기
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html')) {
      // 브라우저에 남은 옛 화면 말고 항상 서버에 새 버전이 있는지 확인
      event.respondWith(
        fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }))
          .then((res) => {
            // 로그인에서 돌아온 주소(?code=...)는 보관하지 않음
            if (!url.search && res.ok) {
              const copy = res.clone();
              caches.open(APP).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html')))
      );
      return;
    }
    // 아이콘·매니페스트: 보관본 먼저
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(APP).then((c) => c.put(req, copy));
        return res;
      }))
    );
    return;
  }

  // 글꼴: 한 번 받으면 보관해서 오프라인에서도 같은 글꼴로
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONTS).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
        c.put(req, res.clone());
        return res;
      })))
    );
  }
  // 날씨 API는 항상 인터넷으로 (마지막 날씨는 앱이 따로 기억해 둠)
});
