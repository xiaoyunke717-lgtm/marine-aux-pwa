import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {
  applyAnswerRecord,
  DEFAULT_STATE,
  scheduleCardReview,
  validateBackup
} from '../src/utils/storage.js';

const root = path.resolve(process.cwd());
const bank = JSON.parse(fs.readFileSync(path.join(root, 'src/data/marineBank.json'), 'utf8'));

// 1. Verify 7 chapters summing to 400
assert.equal(bank.chapters.length, 7);
assert.equal(bank.chapters.reduce((s, c) => s + c.count, 0), 400);
assert.equal(bank.mcq.length, 400);

for (let i = 0; i < 400; i++) {
  const q = bank.mcq[i];
  assert.equal(q.no, i + 1, `Question numbering mismatch at index ${i}`);
  assert.ok(q.stem.length >= 4, `Empty stem at Q${q.no}`);
  assert.equal(q.options.length, 4, `Options count at Q${q.no}`);
  assert.ok(q.options.every(o => o.text.trim().length > 0), `Empty option at Q${q.no}`);
  assert.ok(['A', 'B', 'C', 'D'].includes(q.answer), `Bad answer at Q${q.no}`);
}

// Spot-check known boundary answers from docx page 92-93
assert.equal(bank.mcq[0].answer, 'B');
assert.equal(bank.mcq[9].answer, 'B');
assert.equal(bank.mcq[99].answer, 'D');
assert.equal(bank.mcq[199].answer, 'C');
assert.equal(bank.mcq[299].answer, 'C');
assert.equal(bank.mcq[399].answer, 'D');

// 2. Verify 7 diagrams & 10 short answers + all 13 PNG files
assert.equal(bank.diagrams.length, 7);
assert.equal(bank.shortAnswers.length, 10);

const expectedImgs = [
  'sys-1.png', 'sys-2.png', 'sys-3.png', 'sys-4.png', 'sys-5.png', 'sys-6.png', 'sys-7.png',
  'sa-1.png', 'sa-2.png', 'sa-3.png', 'sa-4.png', 'sa-5.png', 'sa-7.png'
];
for (const img of expectedImgs) {
  const p = path.join(root, 'public/diagrams', img);
  assert.ok(fs.existsSync(p), `Missing diagram: ${p}`);
  const st = fs.statSync(p);
  assert.ok(st.size > 10000, `Diagram file too small: ${img} (${st.size})`);
}

for (const s of bank.shortAnswers) {
  assert.ok(s.stem.length > 5 && s.answer.length > 5, `Short answer invalid at ${s.id}`);
}

// 3. Verify dist/sw.js includes all 13 diagrams + icons + hashed assets
const swPath = path.join(root, 'dist/sw.js');
assert.ok(fs.existsSync(swPath), 'dist/sw.js must exist after npm run build');
const swText = fs.readFileSync(swPath, 'utf8');
for (const img of expectedImgs) {
  assert.ok(swText.includes(`./diagrams/${img}`), `sw.js missing precache for ${img}`);
}
assert.ok(swText.includes('./manifest.webmanifest'), 'sw.js missing manifest');
assert.ok(swText.includes('./icons/icon-180.png'), 'sw.js missing icon-180');

// 4. Unit test wrong-book rules, FSRS scheduler, and JSON backup
let st = structuredClone(DEFAULT_STATE);
st = applyAnswerRecord(st, 'm001', false, 'A');
assert.deepEqual(st.wrongIds, ['m001']);
st = applyAnswerRecord(st, 'm001', true, 'B');
assert.deepEqual(st.wrongIds, []);

st.settings.wrongRule = '2';
st = applyAnswerRecord(st, 'm010', false, 'A');
st = applyAnswerRecord(st, 'm010', true, 'B');
assert.deepEqual(st.wrongIds, ['m010']);
st = applyAnswerRecord(st, 'm010', true, 'B');
assert.deepEqual(st.wrongIds, []);

const now = 1700000000000;
st = scheduleCardReview(st, 'sys1', 1, now);
assert.equal(st.reviews.sys1.reps, 0);
assert.ok(st.wrongIds.includes('sys1'), 'Grade 1 adds diagram to wrongIds');

st = scheduleCardReview(st, 'sys1', 4, now + 600000);
assert.equal(st.reviews.sys1.intervalDays, 7);
assert.equal(st.reviews.sys1.reps, 1);

const bk = validateBackup(JSON.stringify(st));
assert.equal(bk.ok, true);
assert.equal(bk.state.reviews.sys1.intervalDays, 7);

console.log('ALL MARINE PWA CHECKS PASSED:', {
  mcq: bank.mcq.length,
  tips: bank.mcq.filter(x => x.tip).length,
  diagrams: bank.diagrams.length,
  shortAnswers: bank.shortAnswers.length,
  precachedDiagrams: expectedImgs.length
});
