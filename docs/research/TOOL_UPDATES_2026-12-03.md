# The pinned tools, 2026-12-03 (night n° 25)

The day since [TOOL_UPDATES_2026-12-02](TOOL_UPDATES_2026-12-02.md), read before 03:08 (the clock at the commit) from the release pages (`gh release
list/view`, PyPI's JSON, `npm view`).

| Tool | Pinned | Newest | For us |
|---|---|---|---|
| **Electron** | 45.5.0 (client and Farm app) | **45.6.0** (2026-12-02) | Chromium 156.0.8078.114 (Chrome's own notes for it not read) and Node 24.23.0. Its four fixes miss us: a moved `WebContentsView`'s `<webview>` (we move none), a shared texture, a menu underline, Node timers in a renderer after a reload (ours have no Node integration). The client's `^45.5.0` admits it at the next `npm install`; take it at a release with `node test/safe-storage.js <45.5.0>` (release.md) and the suites, which now run on that Node (ELECTRON_NODE_TESTS_PLAN). |
| **python-build-standalone** | 20261124 (`farm-app/src/main/runtimeManager.ts` `RUNTIME_PINS`) | **20261201** (2026-12-01) | OpenSSL 3.5.9 → **3.5.10**, a security patch release whose most severe CVE is **Low** (its [notes](https://github.com/openssl/openssl/releases/tag/openssl-3.5.10): TLS 1.3 key-share with Suite B, QUIC, DANE, AES-GCM-SIV, a PEM reader); libffi 3.8.2, now on Windows too; pkgconf. The farm's Python serves plain HTTP on the LAN and uses TLS for downloads. Worth the pin at the next Farm app release, not alone. |
| LiteLLM | 1.108.19 | LTS **1.108.23** (2026-12-02); 1.112.1 | 1.108.23 changes the Messages API (`/v1/messages`) and MCP OAuth only; nothing of ours calls `/v1/messages` (the gate only counts a seat for it, `seats.js:81`). Nothing to take. |
| vLLM | 0.33.0 | 0.34.0 on PyPI (2026-11-16) | Still no 0.34.1: Inkling waits. |
| Open WebUI | 0.13.3 | 0.13.5 (2026-11-25) | Unchanged. |
| Ollama | v0.40.16 | v0.40.19; v0.40.20-rc1 (2026-11-28) | Unchanged but the rc. |
| mcpo | 0.0.21 | 0.0.22 (2026-11-29) | Unchanged since yesterday's note. |
| llama.cpp | b12774 | b12936 (2026-12-03 02:03) | Daily builds; yesterday's note stands (#33280 before the next bump). |
| dsh | 0.1.7-rc.2 | `latest` 0.2.2-rc.5, `alpha` 0.2.3-alpha.3 | Unchanged. |
