# Security tests - tools & manual guide

Bộ kiểm thử bảo mật cho app Cube Timer (3×3). Gồm 10 phần × 20 bài = **200 bài kiểm tra**, chạy tự động bằng headless Chromium qua DevTools Protocol, không cần thư viện ngoài.

## Chạy tự động

```bash
cd /home/kyhao/cstimer-offline
node security/run-security-tests.js
```

Kết quả: `security/report.md` (tóm tắt + từng bài) và `security/report.json` (raw).
Yêu cầu: `chromium` trong PATH, `node` ≥ 18.

## 10 phần kiểm thử

| Phần | Nội dung | Cách kiểm tra |
| --- | --- | --- |
| XSS | 5 payload × 2 chỗ (localStorage: session name, solves, palette) + 5 payload qua ô search | xem dưới |
| Code audit | 20 mẫu tĩnh: eval, Function, innerHTML, document.write, JSON.parse trong try/catch, remote URL… | grep |
| Storage | 10 solves rác + 6 settings rác + 4 features rác → reload, app vẫn khởi tạo |
| Input | 12 token scramble rác, tên session 100k, scramble 100k nước, holdDelay rác, race mode rác |
| Event spoofing | 20 sự kiện giả lập (`isTrusted=false`) phải bị bỏ qua (timer không chạy, cube không xoay) |
| Offline integrity | Không request ngoài, không cookie, không iframe/form, resource local… |
| Prototype pollution | 8 payload `__proto__`/`constructor` qua localStorage + 4 kiểm tra tĩnh |
| Robustness | Spam 200 nước, 500 press/release, scramble 100k, 10k solves, 1MB tên, burst particle |
| Headers | 10 header × 2 URL đang deploy (Cloudflare Pages + GitHub Pages) |
| Privacy | cookie, localStorage keys, quyền geolocation/camera/mic, export chỉ chứa dữ liệu solve |

## Chạy thủ công từng phần

### 1. XSS

Mở app, F12 → Console:

```js
localStorage.setItem('offline-cube-timer.settings.v1', JSON.stringify({ sessionName: '<img src=x onerror="document.title=\'XSS\'">' }));
location.reload();
```

Sau reload: title **không** đổi thành `XSS`, ô Session name hiển thị đúng chuỗi text, không có `<img>` lạ.
Test thêm với `offline-cube-timer.solves.v1` (mảng chứa payload) và `offline-cube-timer.features.v1` (`{palette: payload}`).

Payload tham khảo:

```
<img src=x onerror="document.title='XSS'">
"><svg onload="document.title='XSS'">
<script>document.title="XSS"</script>
<iframe srcdoc="<script>parent.document.title='XSS'</script>">
<details open ontoggle="document.title='XSS'">
```

### 2. Code audit (tĩnh)

```bash
cd /home/kyhao/cstimer-offline
grep -nE '\beval\s*\(|new Function|document\.write|\.innerHTML\s*=|insertAdjacentHTML|srcdoc' js/*.js
grep -nE 'https?://' js/*.js            # chỉ được có namespace www.w3.org
grep -nE 'fetch\(|XMLHttpRequest|WebSocket|sendBeacon' js/*.js
grep -nE 'JSON\.parse' js/*.js          # phải nằm trong try/catch
```

### 3. Storage tampering

Console, mỗi lần một giá trị rồi reload:

```js
localStorage.setItem('offline-cube-timer.solves.v1', 'not json');        // app vẫn chạy
localStorage.setItem('offline-cube-timer.solves.v1', '[1e400,-5,"x"]');   // lọc còn 0 solve
localStorage.setItem('offline-cube-timer.settings.v1', '{"holdDelay":999999}');
localStorage.setItem('offline-cube-timer.settings.v1', '{"holdDelay":"abc"}');
location.reload();
```

Kiểm tra: `CT.timer.holdDelay` luôn trong khoảng 0..10000, app không trắng trang.

### 4. Input validation

```js
CT.app.cube && (function () {
  ['', 'R3', "U'2", 'X', 'r', '😀', '../../etc/passwd', 'undefined'].forEach(function (t) {
    var c = Cube.clone(CT.app.cube);
    Cube.applyScramble(c, t);
    console.assert(c.cubies.length === 26 && c.cubies.every(x => x.pos.every(v => Math.abs(v) <= 1)), t);
  });
})();
```

### 5. Event spoofing

Tool tự động giải thường gửi event giả. Trong Console:

```js
window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space' }));
document.getElementById('cube-canvas').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', clientX: 700, clientY: 400 }));
```

Kỳ vọng: timer **không** bắt đầu, cube **không** xoay, `CT.renderer.drag` vẫn `null`.
(Ngược lại, event thật từ chuột/bàn phím luôn có `isTrusted = true`.)

### 6. Offline

DevTools → Network → chọn **Offline** → reload.
App phải vẫn chạy (mọi file đều local), `performance.getEntriesByType('resource')` chỉ toàn `file://`/`data:`.
Kiểm tra thêm: `document.cookie` rỗng, `document.querySelectorAll('iframe, form').length === 0`.

### 7. Prototype pollution

```js
localStorage.setItem('offline-cube-timer.settings.v1', '{"__proto__":{"polluted":true}}');
localStorage.setItem('offline-cube-timer.features.v1', '{"constructor":{"prototype":{"polluted":true}}}');
location.reload();
```

Sau reload: `({}).polluted === undefined`.

### 8. Robustness / DoS

```js
for (let i = 0; i < 200; i++) CT.renderer.animateTurn(0, 1, -1);
CT.renderer.queue.length;      // <= 64
CT.renderer.cancel();          // queue = 0
for (let i = 0; i < 100; i++) CT.renderer.burst();
CT.renderer.particles.length;  // <= 400
```

Với 10k solves: `localStorage.setItem('offline-cube-timer.solves.v1', JSON.stringify(Array.from({length:10000}, (_, i) => 1000 + i)))` rồi reload → app lưu tối đa 5000 solves, list hiển thị tối đa 100 dòng.

### 9. HTTP headers (deploy)

```bash
curl -sI https://cstimer-offline.pages.dev/ | grep -iE 'content-security|x-frame|strict-transport|permissions|access-control'
curl -sI https://kyhaotool.github.io/cstimer-offline/ | grep -iE 'content-security|x-frame|strict-transport|permissions|access-control'
```

Kết quả hiện tại (đã ghi trong report): thiếu **CSP**, **X-Frame-Options/frame-ancestors**, **HSTS**, **Permissions-Policy**; có `Access-Control-Allow-Origin: *`.
Đã thêm `_headers` cho Cloudflare Pages (áp dụng khi deploy lại). GitHub Pages không cho chỉnh header.

### 10. Privacy

```js
document.cookie; localStorage; sessionStorage;
await indexedDB.databases(); await caches.keys();
```

Kỳ vọng: không cookie, chỉ key `offline-cube-timer.*`, không indexedDB/cache. Export times chỉ chứa `session`, `exportedAt`, `solves`.

## Giới hạn đã biết

- Đây là web tĩnh chạy client-side: chống cheat chỉ là deterrence (`isTrusted`, chặn solve < 1s khỏi XP), không thể tuyệt đối.
- Không thể chống clone trang public; mã nguồn đã công khai nên dùng license/attribution.
- Phần Headers kiểm tra bản csTimer đang deploy online, không phải bản clone local.
