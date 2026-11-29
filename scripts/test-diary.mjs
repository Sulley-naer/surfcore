// 日记模块离线回归：追加/读取/列表/近日摘要
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { appendDiary, readDiary, listDiary, diaryRecentBlock, summarizeDiary, dayOf, diaryPath } from '../src/diary.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'diary-test-'));
const today = dayOf(Date.now());

// 1) 空文本拒
assert.equal(appendDiary(root, { text: '   ' }).ok, false);
console.log('✅ 空文本拒绝');

// 2) 追加与自动标题
const a = appendDiary(root, { text: '今天把桥接重启脚本修好了。' });
assert.equal(a.ok, true);
assert.equal(a.day, today);
let r = readDiary(root, today);
assert.match(r.text, /^# \d{4}-\d{2}-\d{2}/);
assert.match(r.text, /桥接重启脚本/);
console.log('✅ 追加 + 自动标题');

// 3) 同一天再追加，只追加不覆盖
appendDiary(root, { text: '晚上她又主动找我说了一句。' });
r = readDiary(root, today);
assert.equal((r.text.match(/桥接重启脚本/g) || []).length, 1);
assert.match(r.text, /主动找我/);
console.log('✅ 同日追加不覆盖');

// 4) 指定日期
const b = appendDiary(root, { text: '补记昨天的事。', day: '2026-11-25' });
assert.equal(b.day, '2026-11-25');
assert.match(readDiary(root, '2026-11-25').text, /补记昨天/);
console.log('✅ 指定日期写入');

// 5) 列表按日期倒序
const list = listDiary(root, 10);
assert.ok(list.length >= 2);
assert.equal(list[0].day, today);
assert.ok(list.every((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.day)));
console.log('✅ 列表倒序');

// 6) 不存在的日期读空
assert.equal(readDiary(root, '2020-01-01').text, '');
console.log('✅ 不存在日期返回空');

// 7) 近日摘要块
const block = diaryRecentBlock(root, { maxChars: 300, days: 2 });
assert.match(block, /【日记·近日】/);
assert.match(block, /桥接重启脚本|主动找我|补记昨天/);
console.log('✅ 近日摘要块');

// 8) 概览 + 路径固定
const sum = summarizeDiary(root);
assert.equal(sum.ok, true);
assert.match(sum.dir, /diary$/);
assert.ok(sum.count >= 2);
assert.equal(diaryPath(root, today), path.join(root, 'diary', `${today}.md`));
console.log('✅ 概览与固定路径');

fs.rmSync(root, { recursive: true, force: true });
console.log('\n日记模块回归全部通过');
