#!/usr/bin/env node
/** 呼叫 stage4-direction-audit.py（素材方向／風格／語意審核）。 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  const out = execFileSync('python3', [path.join(ROOT, 'scripts/stage4-direction-audit.py')], { cwd: ROOT, encoding: 'utf8' });
  process.stdout.write(out);
} catch (e) {
  process.stdout.write(String(e.stdout || e.message));
  process.exit(1);
}
