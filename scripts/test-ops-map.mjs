#!/usr/bin/env node
// 校验 QQ 预设里的「环境地图」与 ops-map.txt 同步（改了功能忘了同步会在回归里暴露）。
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/sync-ops-map.mjs'), '--check'], {
  cwd: ROOT,
  encoding: 'utf8'
});
if (r.status === 0) {
  console.log('✅ 环境地图与预设同步');
  process.exit(0);
}
console.error(r.stderr || r.stdout || '环境地图过期');
process.exit(1);
