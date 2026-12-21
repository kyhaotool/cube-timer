# Security test report

Generated: 2026-12-21T16:17:58.117Z

App under test: `file:///home/kyhao/cstimer-offline/index.html` (headless Chromium via CDP)

| Section | Passed | Failed |
| --- | --- | --- |
| XSS | 20 | 0 |
| Code audit | 20 | 0 |
| Storage | 20 | 0 |
| Input | 20 | 0 |
| Event spoofing | 20 | 0 |
| Offline integrity | 20 | 0 |
| Prototype pollution | 20 | 0 |
| Robustness | 20 | 0 |
| Headers | 9 | 11 |
| Privacy | 20 | 0 |

## Findings (failed checks)

- **[Headers]** cstimer-offline.pages.dev: CSP present
- **[Headers]** cstimer-offline.pages.dev: frame protection - `null`
- **[Headers]** cstimer-offline.pages.dev: HSTS - `null`
- **[Headers]** cstimer-offline.pages.dev: permissions-policy - `null`
- **[Headers]** cstimer-offline.pages.dev: no wildcard CORS - `*`
- **[Headers]** kyhaotool.github.io/cstimer-offline: CSP present
- **[Headers]** kyhaotool.github.io/cstimer-offline: frame protection - `null`
- **[Headers]** kyhaotool.github.io/cstimer-offline: nosniff - `null`
- **[Headers]** kyhaotool.github.io/cstimer-offline: referrer-policy - `null`
- **[Headers]** kyhaotool.github.io/cstimer-offline: permissions-policy - `null`
- **[Headers]** kyhaotool.github.io/cstimer-offline: no wildcard CORS - `*`

## All checks

- PASS [XSS] storage payload 1: no script execution - Cube Timer - offline 3x3 timer & virtual cube
- PASS [XSS] storage payload 1: session name kept as plain text - <img src=x onerror="document.title='XSS'">
- PASS [XSS] storage payload 2: no script execution - Cube Timer - offline 3x3 timer & virtual cube
- PASS [XSS] storage payload 2: session name kept as plain text - "><svg onload="document.title='XSS'">
- PASS [XSS] storage payload 3: no script execution - Cube Timer - offline 3x3 timer & virtual cube
- PASS [XSS] storage payload 3: session name kept as plain text - <script>document.title="XSS"</script>
- PASS [XSS] storage payload 4: no script execution - Cube Timer - offline 3x3 timer & virtual cube
- PASS [XSS] storage payload 4: session name kept as plain text - <iframe srcdoc="<script>parent.document.title='XSS'</script>">
- PASS [XSS] storage payload 5: no script execution - Cube Timer - offline 3x3 timer & virtual cube
- PASS [XSS] storage payload 5: session name kept as plain text - <details open ontoggle="document.title='XSS'">
- PASS [XSS] search payload 1: no script execution - Cube Timer - offline 3x3 timer & virtual cube
- PASS [XSS] search payload 1: rendered as text - <img src=x onerror="document.title='XSS'">
- PASS [XSS] search payload 2: no script execution - Cube Timer - offline 3x3 timer & virtual cube
- PASS [XSS] search payload 2: rendered as text - "><svg onload="document.title='XSS'">
- PASS [XSS] search payload 3: no script execution - Cube Timer - offline 3x3 timer & virtual cube
- PASS [XSS] search payload 3: rendered as text - <script>document.title="XSS"</script>
- PASS [XSS] search payload 4: no script execution - Cube Timer - offline 3x3 timer & virtual cube
- PASS [XSS] search payload 4: rendered as text - <iframe srcdoc="<script>parent.document.title='XSS'</script>">
- PASS [XSS] search payload 5: no script execution - Cube Timer - offline 3x3 timer & virtual cube
- PASS [XSS] search payload 5: rendered as text - <details open ontoggle="document.title='XSS'">
- PASS [Code audit] no eval()
- PASS [Code audit] no new Function()
- PASS [Code audit] no document.write
- PASS [Code audit] no innerHTML assignment
- PASS [Code audit] no insertAdjacentHTML
- PASS [Code audit] no outerHTML
- PASS [Code audit] no srcdoc
- PASS [Code audit] no inline event handlers
- PASS [Code audit] no javascript: URLs
- PASS [Code audit] all script srcs local
- PASS [Code audit] all link hrefs local or data:
- PASS [Code audit] no postMessage
- PASS [Code audit] no window.open
- PASS [Code audit] no cookie writes
- PASS [Code audit] no localStorage.clear
- PASS [Code audit] all JSON.parse in try/catch
- PASS [Code audit] no string setTimeout
- PASS [Code audit] no network APIs
- PASS [Code audit] no atob/base64 decoding
- PASS [Code audit] no remote URLs in JS
- PASS [Storage] solves "{}" - count=0
- PASS [Storage] solves "\"abc\"" - count=0
- PASS [Storage] solves "[null]" - count=0
- PASS [Storage] solves "[{\"a\":1}]" - count=0
- PASS [Storage] solves "not json" - count=0
- PASS [Storage] solves "[]" - count=0
- PASS [Storage] solves "[0]" - count=0
- PASS [Storage] solves "[-5]" - count=0
- PASS [Storage] solves "[1e400, \"x\", 12.3, -5]" - count=1
- PASS [Storage] solves "[1e308, 1e308]" - count=2
- PASS [Storage] settings "not json" - holdDelay=300 session="Session 1"
- PASS [Storage] settings "null" - holdDelay=300 session="Session 1"
- PASS [Storage] settings "[]" - holdDelay=300 session="Session 1"
- PASS [Storage] settings "{\"holdDelay\":\"abc\"}" - holdDelay=300 session="Session 1"
- PASS [Storage] settings "{\"sessionName\":123}" - holdDelay=300 session="123"
- PASS [Storage] settings "{\"holdDelay\":999999}" - holdDelay=10000 session="Session 1"
- PASS [Storage] features {"palette":"nope"} - palette=classic rank=0 / 200 XP
- PASS [Storage] features {"bonusXp":"abc"} - palette=classic rank=0 / 200 XP
- PASS [Storage] features {"bonusXp":1e400} - palette=classic rank=Infinity XP
- PASS [Storage] features {"palette":42} - palette=classic rank=0 / 200 XP
- PASS [Input] scramble token "" - valid cube
- PASS [Input] scramble token "   " - valid cube
- PASS [Input] scramble token "R3" - valid cube
- PASS [Input] scramble token "U'2" - valid cube
- PASS [Input] scramble token "X" - valid cube
- PASS [Input] scramble token "r" - valid cube
- PASS [Input] scramble token "M2" - valid cube
- PASS [Input] scramble token "R2'" - valid cube
- PASS [Input] scramble token "😀" - valid cube
- PASS [Input] scramble token "../../etc/passwd" - valid cube
- PASS [Input] scramble token "undefined" - valid cube
- PASS [Input] scramble token "R U R U" - valid cube
- PASS [Input] 100k-char session name - length=100000
- PASS [Input] 100k-move scramble does not hang - 57ms
- PASS [Input] bogus holdDelay value - ok
- PASS [Input] race mode 1v1 - 2
- PASS [Input] race mode 2v2 - 4
- PASS [Input] race mode multi - 4
- PASS [Input] bogus race mode/difficulty does not break - 4
- PASS [Input] bogus palette value - {"before":"classic","after":"classic"}
- PASS [Event spoofing] keydown space (key only) - idle moves=0 drag=false
- PASS [Event spoofing] keydown space (code only) - idle moves=0 drag=false
- PASS [Event spoofing] keydown space (keyCode) - idle moves=0 drag=false
- PASS [Event spoofing] keydown space repeat - idle moves=0 drag=false
- PASS [Event spoofing] keyup space - idle moves=0 drag=false
- PASS [Event spoofing] keydown U - idle moves=0 drag=false
- PASS [Event spoofing] keydown R - idle moves=0 drag=false
- PASS [Event spoofing] keydown F + shift - idle moves=0 drag=false
- PASS [Event spoofing] keydown Backspace - idle moves=0 drag=false
- PASS [Event spoofing] pointerdown timer (mouse) - idle moves=0 drag=false
- PASS [Event spoofing] pointerdown timer (touch) - idle moves=0 drag=false
- PASS [Event spoofing] pointerup timer - idle moves=0 drag=false
- PASS [Event spoofing] pointerdown canvas - idle moves=0 drag=false
- PASS [Event spoofing] pointermove canvas - idle moves=0 drag=false
- PASS [Event spoofing] pointerup canvas - idle moves=0 drag=false
- PASS [Event spoofing] wheel canvas - idle moves=0 drag=false
- PASS [Event spoofing] keydown space on document - idle moves=0 drag=false
- PASS [Event spoofing] keydown space (key + code) - idle moves=0 drag=false
- PASS [Event spoofing] pointerdown canvas (pen) - idle moves=0 drag=false
- PASS [Event spoofing] two keydown space - idle moves=0 drag=false
- PASS [Offline integrity] body background is the app theme
- PASS [Offline integrity] all resources local
- PASS [Offline integrity] at least 5 scripts and a stylesheet
- PASS [Offline integrity] no cookies
- PASS [Offline integrity] no iframe/object/embed
- PASS [Offline integrity] no forms
- PASS [Offline integrity] no fetch() in source
- PASS [Offline integrity] no XMLHttpRequest in source
- PASS [Offline integrity] no WebSocket in source
- PASS [Offline integrity] no sendBeacon in source
- PASS [Offline integrity] no http(s) URLs in JS
- PASS [Offline integrity] all script tags local
- PASS [Offline integrity] all stylesheet links local
- PASS [Offline integrity] external anchors only in about dialog
- PASS [Offline integrity] localStorage round-trip works
- PASS [Offline integrity] sessionStorage unused
- PASS [Offline integrity] indexedDB empty
- PASS [Offline integrity] cache storage empty
- PASS [Offline integrity] no <base> tag
- PASS [Offline integrity] no service worker controlling the page
- PASS [Prototype pollution] payload {"__proto__":{"polluted":true}}: no pollution - false
- PASS [Prototype pollution] payload {"__proto__":{"polluted":true}}: app still initialises
- PASS [Prototype pollution] payload {"constructor":{"prototype":{"poll: no pollution - false
- PASS [Prototype pollution] payload {"constructor":{"prototype":{"poll: app still initialises
- PASS [Prototype pollution] payload {"__proto__":{"polluted":{"x":1}}}: no pollution - false
- PASS [Prototype pollution] payload {"__proto__":{"polluted":{"x":1}}}: app still initialises
- PASS [Prototype pollution] payload [{"__proto__":{"polluted":true}}]: no pollution - false
- PASS [Prototype pollution] payload [{"__proto__":{"polluted":true}}]: app still initialises
- PASS [Prototype pollution] payload {"a":{"__proto__":{"polluted":true: no pollution - false
- PASS [Prototype pollution] payload {"a":{"__proto__":{"polluted":true: app still initialises
- PASS [Prototype pollution] payload {"__proto__":null}: no pollution - false
- PASS [Prototype pollution] payload {"__proto__":null}: app still initialises
- PASS [Prototype pollution] payload {"prototype":{"polluted":true}}: no pollution - false
- PASS [Prototype pollution] payload {"prototype":{"polluted":true}}: app still initialises
- PASS [Prototype pollution] payload {"toString":"polluted"}: no pollution - false
- PASS [Prototype pollution] payload {"toString":"polluted"}: app still initialises
- PASS [Prototype pollution] no Object.assign in source
- PASS [Prototype pollution] no deep jQuery extend
- PASS [Prototype pollution] no __proto__ handling in source
- PASS [Prototype pollution] no recursive merge helper
- PASS [Robustness] turn queue is capped after 200 rapid turns - queue=64
- PASS [Robustness] cancel clears the queue
- PASS [Robustness] renderer still usable after spam
- PASS [Robustness] 500 timer press/release cycles - ok
- PASS [Robustness] timer state valid afterwards - idle
- PASS [Robustness] 100k-move scramble under 3s - 65ms
- PASS [Robustness] cube valid after 100k moves
- PASS [Robustness] 10k solves reload under 8s - 907ms
- PASS [Robustness] solves capped at 5000
- PASS [Robustness] history rows capped at 100
- PASS [Robustness] rank rendered with 5000 solves
- PASS [Robustness] ao5 rendered with 5000 solves
- PASS [Robustness] 1MB session name does not crash - length=1000000
- PASS [Robustness] 2MB invalid settings JSON does not crash
- PASS [Robustness] 50 rapid race creations - lanes=2
- PASS [Robustness] particle count capped - particles=400
- PASS [Robustness] particles drain over time
- PASS [Robustness] 20 scramble/apply cycles - ok
- PASS [Robustness] 50 rapid palette changes - ok
- PASS [Robustness] no uncaught console errors during the run
- PASS [Headers] cstimer-offline.pages.dev: status 200 - 200
- PASS [Headers] cstimer-offline.pages.dev: content-type html - text/html; charset=utf-8
- FAIL [Headers] cstimer-offline.pages.dev: CSP present
- FAIL [Headers] cstimer-offline.pages.dev: frame protection - null
- PASS [Headers] cstimer-offline.pages.dev: nosniff - nosniff
- PASS [Headers] cstimer-offline.pages.dev: referrer-policy - strict-origin-when-cross-origin
- FAIL [Headers] cstimer-offline.pages.dev: HSTS - null
- FAIL [Headers] cstimer-offline.pages.dev: permissions-policy - null
- FAIL [Headers] cstimer-offline.pages.dev: no wildcard CORS - *
- PASS [Headers] cstimer-offline.pages.dev: http redirects to https
- PASS [Headers] kyhaotool.github.io/cstimer-offline: status 200 - 200
- PASS [Headers] kyhaotool.github.io/cstimer-offline: content-type html - text/html; charset=utf-8
- FAIL [Headers] kyhaotool.github.io/cstimer-offline: CSP present
- FAIL [Headers] kyhaotool.github.io/cstimer-offline: frame protection - null
- FAIL [Headers] kyhaotool.github.io/cstimer-offline: nosniff - null
- FAIL [Headers] kyhaotool.github.io/cstimer-offline: referrer-policy - null
- PASS [Headers] kyhaotool.github.io/cstimer-offline: HSTS - max-age=31556952
- FAIL [Headers] kyhaotool.github.io/cstimer-offline: permissions-policy - null
- FAIL [Headers] kyhaotool.github.io/cstimer-offline: no wildcard CORS - *
- PASS [Headers] kyhaotool.github.io/cstimer-offline: http redirects to https
- PASS [Privacy] no cookies
- PASS [Privacy] localStorage keys are namespaced
- PASS [Privacy] sessionStorage empty
- PASS [Privacy] no password inputs
- PASS [Privacy] no credit-card autocomplete
- PASS [Privacy] no geolocation use
- PASS [Privacy] no camera/mic use
- PASS [Privacy] no notifications
- PASS [Privacy] no clipboard reads
- PASS [Privacy] no user-agent fingerprinting
- PASS [Privacy] no canvas export in app code
- PASS [Privacy] no crypto.subtle
- PASS [Privacy] no third-party images in HTML
- PASS [Privacy] no remote CSS resources
- PASS [Privacy] export contains only session/date/solves
- PASS [Privacy] export revokes its blob URL
- PASS [Privacy] export uses JSON.stringify
- PASS [Privacy] solves present before clear - 2
- PASS [Privacy] clear button empties storage - {"count":"0","stored":"[]"}
- PASS [Privacy] no third-party scripts in HTML
