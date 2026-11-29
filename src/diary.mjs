// 日记：固定位置、按天一个文件，追加写。
// 位置：<state>/diary/YYYY-MM-DD.md
import fs from 'node:fs';
import path from 'node:path';

export const DIARY_VERSION = 1;

export function dayOf(ts = Date.now()) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function normalizeDay(day, now = Date.now()) {
  const s = String(day ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return dayOf(now);
}

export function diaryDir(root) {
  return path.join(root, 'diary');
}

export function diaryPath(root, day) {
  return path.join(diaryDir(root), `${normalizeDay(day)}.md`);
}

function ensureDir(root) {
  fs.mkdirSync(diaryDir(root), { recursive: true });
}

export function readDiary(root, day) {
  const file = diaryPath(root, day);
  try {
    return { ok: true, day: normalizeDay(day), file, text: fs.readFileSync(file, 'utf8') };
  } catch (err) {
    if (err && err.code === 'ENOENT') return { ok: true, day: normalizeDay(day), file, text: '' };
    return { ok: false, day: normalizeDay(day), file, error: String(err?.message || err) };
  }
}

export function appendDiary(root, { text, day, now = Date.now(), author = '小汐' } = {}) {
  const body = String(text ?? '').trim();
  if (!body) return { ok: false, reason: 'empty-text' };
  const d = normalizeDay(day, now);
  ensureDir(root);
  const file = diaryPath(root, d);
  let existing = '';
  try { existing = fs.readFileSync(file, 'utf8'); } catch { /* 新文件 */ }
  const stamp = new Date(now);
  const hh = String(stamp.getHours()).padStart(2, '0');
  const mm = String(stamp.getMinutes()).padStart(2, '0');
  const head = existing ? '' : `# ${d}\n`;
  const block = `\n## ${hh}:${mm}\n\n${body}\n`;
  fs.appendFileSync(file, head + block, 'utf8');
  return { ok: true, day: d, file, appendedAt: stamp.toISOString(), author };
}

export function listDiary(root, limit = 7) {
  const dir = diaryDir(root);
  let names = [];
  try { names = fs.readdirSync(dir).filter((n) => /^\d{4}-\d{2}-\d{2}\.md$/.test(n)); } catch { names = []; }
  names.sort();
  const n = Math.max(1, Math.min(60, Number(limit) || 7));
  const picked = names.slice(-n).reverse();
  return picked.map((name) => {
    const day = name.slice(0, 10);
    let size = 0;
    let preview = '';
    try {
      const full = path.join(dir, name);
      size = fs.statSync(full).size;
      preview = fs.readFileSync(full, 'utf8').replace(/^#.*\n/, '').replace(/\s+/g, ' ').trim().slice(0, 80);
    } catch { /* ignore */ }
    return { day, size, preview };
  });
}

export function diaryRecentBlock(root, { maxChars = 400, days = 2 } = {}) {
  const list = listDiary(root, days);
  if (!list.length) return '';
  const parts = [];
  for (const item of list) {
    const r = readDiary(root, item.day);
    if (!r.ok || !r.text.trim()) continue;
    const body = r.text.replace(/^#.*\n/, '').replace(/\s+/g, ' ').trim();
    parts.push(`· ${item.day}：${body.slice(0, Math.max(80, Math.floor(maxChars / list.length)))}`);
  }
  if (!parts.length) return '';
  return `【日记·近日】\n${parts.join('\n')}\n（完整内容在 ${path.join(diaryDir(root), 'YYYY-MM-DD.md')}）`;
}

export function summarizeDiary(root) {
  const list = listDiary(root, 30);
  return {
    ok: true,
    dir: diaryDir(root),
    count: list.length,
    latest: list[0]?.day || null,
    days: list.slice(0, 7)
  };
}

// —— 重要节点（里程碑）：按时间线累积在 state/memory/milestones.md ——
export function milestonePath(root) {
  return path.join(root, 'memory', 'milestones.md');
}

export function appendMilestone(root, { title, text, at = Date.now() } = {}) {
  const t = String(title ?? '').trim();
  const body = String(text ?? '').trim();
  if (!t) return { ok: false, reason: 'empty-title' };
  const file = milestonePath(root);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const d = new Date(at);
  const p2 = (n) => String(n).padStart(2, '0');
  const day = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const stamp = `${day} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  let head = '';
  try { if (!fs.readFileSync(file, 'utf8').trim()) head = '# 重要节点\n'; } catch { head = '# 重要节点\n'; }
  fs.appendFileSync(file, `${head}\n## ${stamp} · ${t}\n\n${body || '（只记了标题）'}\n`, 'utf8');
  return { ok: true, file, day, title: t, at: d.toISOString() };
}

export function listMilestones(root, limit = 20) {
  const file = milestonePath(root);
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch { return { ok: true, file, count: 0, entries: [], text: '' }; }
  const entries = [];
  const re = /^## (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) · (.+)$/gm;
  let m;
  while ((m = re.exec(text)) !== null) entries.push({ at: m[1], title: m[2].trim() });
  const n = Math.max(1, Math.min(100, Number(limit) || 20));
  return { ok: true, file, count: entries.length, entries: entries.slice(-n).reverse(), text };
}

export function milestoneRecentBlock(root, { maxChars = 500, limit = 6 } = {}) {
  const r = listMilestones(root, limit);
  if (!r.entries?.length) return '';
  const lines = r.entries.map((e) => `· ${e.at} ${e.title}`);
  let out = `【重要节点】\n${lines.join('\n')}`;
  if (out.length > maxChars) out = out.slice(0, Math.max(0, maxChars - 1)) + '…';
  return out;
}
