#!/usr/bin/env python3
"""輕量靜態預覽伺服器（服務 Next.js 靜態輸出 out/）。

- 與 GitHub Pages 相近：text 檔 gzip、HTTP/1.1 keep-alive、快取標頭
- 以 `setsid nohup python3 scripts/serve.py 8931 0.0.0.0 &` 背景常駐
- 用法：python3 scripts/serve.py [port] [host]（預設 8931, 0.0.0.0）
"""
from __future__ import annotations

import gzip
import mimetypes
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent / "out"
PORT = int(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("PORT", "8931"))
HOST = sys.argv[2] if len(sys.argv) > 2 else "0.0.0.0"

MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".woff2": "font/woff2",
}
COMPRESSIBLE = {".html", ".js", ".css", ".json", ".txt", ".svg", ".webmanifest"}
_GZIP_CACHE: dict[tuple[str, float, int], bytes] = {}


def resolve(url_path: str) -> Path | None:
    try:
        decoded = unquote(urlsplit(url_path).path)
    except Exception:
        return None
    target = (ROOT / decoded.lstrip("/")).resolve()
    if target != ROOT and ROOT not in target.parents:
        return None
    if target.is_dir():
        index = target / "index.html"
        return index if index.is_file() else None
    if target.is_file():
        return target
    with_html = target.with_name(target.name + ".html")
    if with_html.is_file():
        return with_html
    return None


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "KukuwowPreview/1.0"

    def log_message(self, fmt: str, *args) -> None:  # 安靜但不影響錯誤
        pass

    def _send(self, code: int, headers: dict[str, str], body: bytes = b"", head_only: bool = False) -> None:
        self.send_response(code)
        for key, value in headers.items():
            self.send_header(key, value)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if not head_only and body:
            self.wfile.write(body)

    def handle_request(self, head_only: bool) -> None:
        if self.command not in ("GET", "HEAD"):
            self._send(405, {"Content-Type": "text/plain; charset=utf-8", "Allow": "GET, HEAD"}, b"Method Not Allowed")
            return
        file = resolve(self.path)
        if not file:
            self._send(404, {"Content-Type": "text/plain; charset=utf-8"}, b"404 Not Found", head_only)
            return
        ext = file.suffix.lower()
        stat = file.stat()
        cache = "no-cache"
        if f"{os.sep}_next{os.sep}static{os.sep}" in str(file):
            cache = "public, max-age=31536000, immutable"
        elif ext in (".webp", ".png", ".jpg", ".jpeg", ".ico", ".svg"):
            cache = "public, max-age=3600"
        headers = {
            "Content-Type": MIME.get(ext) or mimetypes.guess_type(file.name)[0] or "application/octet-stream",
            "Cache-Control": cache,
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": (
                "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob: data:; "
                "script-src 'self' 'unsafe-inline'; connect-src 'self' data: blob: https://openrouter.ai; "
                " worker-src 'self' blob:; manifest-src 'self'; "
                "frame-ancestors 'none'; base-uri 'self'"
            ),
        }
        raw = file.read_bytes()
        accepts = self.headers.get("Accept-Encoding") or ""
        br_file = Path(str(file) + ".br")
        if ext in COMPRESSIBLE and "br" in accepts and br_file.is_file():
            headers["Content-Encoding"] = "br"
            headers["Vary"] = "Accept-Encoding"
            self._send(200, headers, br_file.read_bytes(), head_only)
            return
        accepts_gzip = "gzip" in accepts
        if ext in COMPRESSIBLE and accepts_gzip and raw:
            key = (str(file), stat.st_mtime, stat.st_size)
            body = _GZIP_CACHE.get(key)
            if body is None:
                body = gzip.compress(raw, compresslevel=9)
                _GZIP_CACHE.clear()
                _GZIP_CACHE[key] = body
            headers["Content-Encoding"] = "gzip"
            headers["Vary"] = "Accept-Encoding"
            self._send(200, headers, body, head_only)
            return
        self._send(200, headers, raw, head_only)

    def do_GET(self) -> None:
        self.handle_request(False)

    def do_HEAD(self) -> None:
        self.handle_request(True)


if __name__ == "__main__":
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"kukuwow prototype static server: http://{HOST}:{PORT}/ (root={ROOT})", flush=True)
    server.serve_forever()