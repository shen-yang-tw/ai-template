import { copyFile, mkdir } from 'node:fs/promises';
import { readdirSync, statSync, writeFileSync, readFileSync } from 'node:fs';
import { brotliCompressSync, constants as zlibConstants } from 'node:zlib';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 專案根目錄 = scripts/ 的上一層
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcFile = path.join(projectRoot, 'out', 'index.html');
const destFile = path.join(projectRoot, 'index.html');

if (!existsSync(srcFile)) {
  console.error(
    '找不到 out/index.html：建置沒有成功產生靜態輸出。' +
      '請先確認「npm run build」有跑完且沒有報錯，再執行本腳本。'
  );
  process.exit(1);
}

await mkdir(path.dirname(destFile), { recursive: true });
await copyFile(srcFile, destFile);
console.log(`已把 out/index.html 複製到專案根目錄：${destFile}`);

// 與 GitHub Pages 相近：預先為靜態文字檔產生 Brotli 壓縮（serve.py 優先回傳 .br，減少 4G 首屏傳輸量）
const outDir = path.join(projectRoot, 'out');
const compressible = new Set(['.html', '.js', '.css', '.json', '.txt', '.svg', '.webmanifest']);
const brFiles = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) { walk(full); continue; }
    const ext = path.extname(name).toLowerCase();
    if (!compressible.has(ext) || st.size < 1024) continue;
    const raw = readFileSync(full);
    const br = brotliCompressSync(raw, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 9 } });
    writeFileSync(`${full}.br`, br);
    brFiles.push(path.relative(outDir, full));
  }
}
walk(outDir);
console.log(`已產生 ${brFiles.length} 個 Brotli 預壓縮檔（out/**/*.br）`);
