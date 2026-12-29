import { copyFile, mkdir } from 'node:fs/promises';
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
