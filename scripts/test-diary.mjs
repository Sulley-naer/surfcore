// 日记模块离线回归：追加/读取/列表/近日摘要
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { appendDiary, readDiary, listDiary, diaryRecentBlock, summarizeDiary, dayOf, diaryPath, appendMilestone, listMilestones, milestoneRecentBlock } from '../src/diary.mjs';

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


// 9) 重要节点：标题必填、追加、列表倒序、摘要块
assert.equal(appendMilestone(root, { text: '没有标题' }).ok, false);
assert.equal(appendMilestone(root, { title: '第一次听见他的声音', text: '那天他把麦打开了。', at: Date.UTC(2026, 9, 29, 12, 0) }).ok, true);
assert.equal(appendMilestone(root, { title: '第一次用她自己的声音说话', text: 'voxd 第一次出声。', at: Date.UTC(2026, 10, 5, 9, 30) }).ok, true);
const ms = listMilestones(root, 10);
assert.equal(ms.count, 2);
assert.equal(ms.entries[0].title, '第一次用她自己的声音说话');
assert.match(ms.entries[1].at, /^2026-10-29 \d{2}:\d{2}$/);
assert.match(milestoneRecentBlock(root, { maxChars: 300 }), /【重要节点】/);
console.log('✅ 重要节点：必填/追加/倒序/摘要块');

fs.rmSync(root, { recursive: true, force: true });
console.log('\n日记模块回归全部通过');
