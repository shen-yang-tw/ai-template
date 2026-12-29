#!/usr/bin/env node
/**
 * 輕量靜態預覽伺服器（部署用 out/ 目錄）。
 * - 與 GitHub Pages 相近：text 檔 gzip 壓縮、HTTP keep-alive、快取標頭
 * - 用法：node scripts/serve.mjs [port] [host]   （預設 8931, 0.0.0.0）
 * - 生產環境以 nohup 背景常駐（見 README-DELIVERY.md）
 */
import http from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'out');
const PORT = Number(process.argv[2] || process.env.PORT || 8931);
const HOST = process.argv[3] || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const gzipCache = new Map();

function resolvePath(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split('?')[0]);
  } catch {
    return null;
  }
  const target = path.resolve(ROOT, '.' + decoded);
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) return null;
  if (existsSync(target) && statSync(target).isDirectory()) {
    const index = path.join(target, 'index.html');
    if (existsSync(index)) return index;
    return null;
  }
  if (existsSync(target) && statSync(target).isFile()) return target;
  // 無結尾斜線的靜態輸出目錄（Next trailingSlash）
  const withHtml = target + '.html';
  if (existsSync(withHtml) && statSync(withHtml).isFile()) return withHtml;
  return null;
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }
  const file = resolvePath(req.url || '/');
  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }
  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const stat = statSync(file);
  const compressible = ['.html', '.js', '.css', '.json', '.txt', '.svg'].includes(ext);
  const acceptGzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  let cacheControl = 'no-cache';
  if (file.includes(`${path.sep}_next${path.sep}static${path.sep}`)) {
    cacheControl = 'public, max-age=31536000, immutable';
  } else if (['.webp', '.png', '.jpg', '.jpeg', '.ico', '.svg'].includes(ext)) {
    cacheControl = 'public, max-age=3600';
  }
  const headers = {
    'Content-Type': type,
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy':
      "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; media-src 'self'; frame-ancestors 'none'; base-uri 'self'",
  };
  if (compressible && acceptGzip) {
    const cacheKey = `${file}:${stat.mtimeMs}:${stat.size}`;
    let buf = gzipCache.get(cacheKey);
    if (!buf) {
      buf = gzipSync(stat.size > 0 ? requireBuffer(file) : Buffer.alloc(0), { level: 6 });
      gzipCache.clear();
      gzipCache.set(cacheKey, buf);
    }
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
    headers['Content-Length'] = buf.length;
    res.writeHead(200, headers);
    if (req.method === 'HEAD') res.end();
    else res.end(buf);
    return;
  }
  headers['Content-Length'] = stat.size;
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(file).pipe(res);
});

function requireBuffer(file) {
  return readFileSync(file);
}

server.listen(PORT, HOST, () => {
  console.log(`kukuwow prototype static server: http://${HOST}:${PORT}/ (root=${ROOT})`);
});
