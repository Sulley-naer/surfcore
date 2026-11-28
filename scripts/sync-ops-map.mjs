#!/usr/bin/env node
// 把 dsh/agent-presets/qq-chat-v2/ops-map.txt 同步进 QQ 预设提示词。
//
// 背景：新会话只吃预设里的静态提示词，桥接的唤醒提示（能力地图/记忆召回）只在
// 主动唤醒时注入。于是换会话后她不知道 dsh-restart.ps1 在哪这类"环境常识"。
// 这里把环境地图做成可生成的一段，插在 16.6 与 17 之间，改功能后跑一次即可。
//
// 用法：node scripts/sync-ops-map.mjs [--check]
//   --check 只校验是否最新，不写文件（退出码 1 表示过期）

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'dsh/agent-presets/qq-chat-v2/ops-map.txt');
const YML = path.join(ROOT, 'dsh/agent-presets/qq-chat-v2/agent.cordis.yml');
const BEGIN = '      # === OPS-MAP BEGIN（由 scripts/sync-ops-map.mjs 生成，勿手改） ===';
const END = '      # === OPS-MAP END ===';
const INDENT = '      ';

const check = process.argv.includes('--check');

const src = fs.readFileSync(SRC, 'utf8').replace(/\r\n/g, '\n').trimEnd();
const yml = fs.readFileSync(YML, 'utf8').replace(/\r\n/g, '\n');

const body = src
  .split('\n')
  .map((line) => (line.trim() ? INDENT + line : ''))
  .join('\n');
const block = `${BEGIN}\n${body}\n${END}`;

let next;
const start = yml.indexOf(BEGIN);
if (start >= 0) {
  const end = yml.indexOf(END, start);
  if (end < 0) {
    console.error('ops-map: 找到 BEGIN 却没有 END，请手工修 yml');
    process.exit(2);
  }
  next = yml.slice(0, start) + block + yml.slice(end + END.length);
} else {
  // 首次插入：放在「17. 【提问分类】」之前
  const anchor = /\n(\s+)17\. 【提问分类】/;
  const m = anchor.exec(yml);
  if (!m) {
    console.error('ops-map: 找不到插入锚点「17. 【提问分类】」，请检查预设结构');
    process.exit(2);
  }
  next = yml.slice(0, m.index) + '\n\n' + block + yml.slice(m.index);
}

if (next === yml) {
  console.log(`[ops-map] 已是最新（${src.split('\n').length} 行）`);
  process.exit(0);
}
if (check) {
  console.error('[ops-map] 预设里的环境地图已过期，请运行 node scripts/sync-ops-map.mjs');
  process.exit(1);
}
fs.writeFileSync(YML, next, 'utf8');
console.log(`[ops-map] 已写入 ${path.relative(ROOT, YML)}（${src.split('\n').length} 行）`);
