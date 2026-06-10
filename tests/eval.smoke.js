'use strict';
/*
 * Smoke test for 메이플스토리월드 평가표·멘토링 기록지.html
 *
 * The deliverable is a single self-contained HTML file, so this test reads it as
 * text and verifies (a) the key markup/wiring invariants and (b) the two pure
 * scoring functions — bands() and the grade chain — by extracting their source
 * and running it in a vm sandbox. No browser/DOM required.
 *
 *   node tests/eval.smoke.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const FILE = path.join(__dirname, '..', '메이플스토리월드 평가표·멘토링 기록지.html');
const html = fs.readFileSync(FILE, 'utf8');

let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; }
  else { fail++; console.error('  ✗ ' + msg); }
}

/* ---------- structural / wiring invariants ---------- */
ok(html.includes('msw_eval_v1'), 'localStorage key msw_eval_v1 present');
ok((html.match(/assets\/maplestory-logo\.png/g) || []).length >= 2, 'logo referenced in both mastheads');
ok(/onclick="addRubric\(\)"/.test(html), 'add-rubric button wired');
ok(/onclick="addSession\(\)"/.test(html), 'add-session button wired');
ok(/onclick="clearAll\(\)"/.test(html), 'clear button wired');
ok(/onclick="window\.print\(\)"/.test(html), 'print/PDF button wired');
ok(/@media print/.test(html) && /size:A4/.test(html), 'A4 print rules present');
ok(/\[contenteditable\]/.test(html), 'editable-field styles present');
ok(/data-stamp=/.test(html), 'stamp/signature upload slots present');

/* ---------- CRITERIA: 6 items, weights = 100 ---------- */
const cm = html.match(/const CRITERIA\s*=\s*\[([\s\S]*?)\n\];/);
ok(!!cm, 'CRITERIA array found');
const pts = cm ? [...cm[1].matchAll(/pt:(\d+)/g)].map(m => Number(m[1])) : [];
ok(pts.length === 6, 'exactly 6 evaluation criteria (got ' + pts.length + ')');
ok(pts.reduce((a, b) => a + b, 0) === 100, 'criteria points sum to 100 (got ' + pts.reduce((a, b) => a + b, 0) + ')');
ok(JSON.stringify(pts) === JSON.stringify([20, 20, 15, 15, 15, 15]), 'criteria weights = [20,20,15,15,15,15]');

/* ---------- STAGES: 6 mentoring stages ---------- */
const sm = html.match(/const STAGES\s*=\s*\[([\s\S]*?)\];/);
ok(!!sm, 'STAGES array found');
const stages = sm ? [...sm[1].matchAll(/"([^"]+)"/g)].map(m => m[1]) : [];
ok(stages.length === 6, '6 mentoring stages (got ' + stages.length + ')');

/* ---------- bands(): score-band labels ---------- */
const bm = html.match(/function bands\(pt\)\{[\s\S]*?\n\}/);
ok(!!bm, 'bands() function found');
let bands = null;
if (bm) {
  const ctx = { Math };
  vm.runInNewContext(bm[0] + '\nthis.bands = bands;', ctx);
  bands = ctx.bands;
}
if (bands) {
  const b20 = bands(20);
  ok(b20.best === '16~20점' && b20.mid === '10~15점' && b20.low === '0~9점', 'bands(20) → 16~20 / 10~15 / 0~9');
  const b15 = bands(15);
  ok(b15.best === '12~15점' && b15.mid === '8~11점' && b15.low === '0~7점', 'bands(15) → 12~15 / 8~11 / 0~7');
} else {
  ok(false, 'bands(20) [skipped: eval failed]');
  ok(false, 'bands(15) [skipped: eval failed]');
}

/* ---------- grade chain: total → A/B/C/D/F ---------- */
const gm = html.match(/let g='[^']*';\s*([\s\S]*?g='F';)/);
ok(!!gm, 'grade chain found');
let grade = null;
if (gm) {
  const ctx = {};
  vm.runInNewContext("this.grade = function(sum){ let g='-'; " + gm[1] + " return g; };", ctx);
  grade = ctx.grade;
}
if (grade) {
  ok(grade(95) === 'A', 'grade 95 → A');
  ok(grade(80) === 'B', 'grade 80 → B (lower bound)');
  ok(grade(70) === 'C', 'grade 70 → C (lower bound)');
  ok(grade(60) === 'D', 'grade 60 → D (lower bound)');
  ok(grade(30) === 'F', 'grade 30 → F');
  ok(grade(0) === '-', 'grade 0 → no grade');
} else {
  for (let i = 0; i < 6; i++) ok(false, 'grade case [skipped: eval failed]');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
