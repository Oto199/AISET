import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, course, needsOf, blockedBy, plan, semesterOf, termOf, addFailed, findSubjects } from '../src/matrix.js';

test('the matrix matches the totals printed on it', () => {
  const sum = (f) => COURSES.filter(f).reduce((n, c) => n + c.ects, 0);
  assert.equal(COURSES.length, 56);
  assert.deepEqual(['O', 'E', 'F'].map((k) => sum((c) => c.kind === k)), [185, 70, 40]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((s) => sum((c) => c.sem === s)), [35, 35, 35, 35, 50, 45, 30, 30]);
  for (const c of COURSES) for (const p of c.needs) assert.ok(course(p)?.sem < c.sem, `${c.name} needs ${p}`);
});
test('what a subject needs and blocks', () => {
  assert.deepEqual([...needsOf('Game Theory')].sort(), ['Microeconomics 1', 'Microeconomics 2', 'Principles of Microeconomics']);
  assert.deepEqual([...blockedBy('English 1')].sort(), ['Academic Writing', 'Economic Research and Communication', 'English 2', 'Research/Applied Project']);
  assert.equal(blockedBy('Principles of Microeconomics').size, 23);
});
test('nothing failed: everything on time, no semester over the normal load', () => {
  const p = plan(); assert.deepEqual([p.moved, p.end, p.heavy], [[], 8, []]);
});
test('a failed subject waits a year and moves what needs it', () => {
  const p = plan({ failed: ['Calculus 2'] });
  assert.equal(p.at['Calculus 2'], 4); assert.equal(p.at['Mathematics for Economists 1'], 5); assert.equal(p.at['Economic Growth'], 8); assert.equal(p.end, 8);
});
test('failing late adds a fifth year', () => {
  assert.equal(plan({ failed: ['Academic Writing'] }).year, 5);
  assert.equal(plan({ failed: ['Professional Internship'] }).year, 5);
});
test('the semester limit decides whether Microeconomics 1 costs a year', () => {
  assert.equal(plan({ failed: ['Microeconomics 1'], limit: 40 }).year, 4);
  assert.equal(plan({ failed: ['Microeconomics 1'], limit: 35 }).year, 5);
});
test('every plan keeps the rules, whichever subject fails', () => {
  for (const f of COURSES) for (const limit of [30, 40]) {
    const p = plan({ failed: [f.name], limit });
    for (const c of COURSES) { assert.ok(p.at[c.name] >= c.sem && (p.at[c.name] - c.sem) % 2 === 0, c.name); for (const n of c.needs) assert.ok(p.at[n] < p.at[c.name]); }
    assert.ok(Object.values(p.load).every((x) => x <= limit));
  }
});
test('a retake is never in the past', () => assert.equal(plan({ failed: ['English 1'], now: 6 }).at['English 1'], 7));
test('the semester a class is in', () => {
  assert.equal(semesterOf('BA class of 2029', '2026-12-25'), 3); assert.equal(semesterOf('BA class of 2029', '2027-01-20'), 3);
  assert.equal(semesterOf('BA class of 2029', '2027-03-01'), 4); assert.equal(semesterOf('BA class of 2030', '2026-10-01'), 1);
  assert.equal(semesterOf('MA Economics class of 2027', '2026-12-25'), null);
});
test('terms follow each other', () => {
  assert.equal(termOf('2027-01-15'), termOf('2026-10-01')); assert.equal(termOf('2027-02-10'), termOf('2026-10-01') + 1); assert.equal(termOf('2027-09-10'), termOf('2026-10-01') + 2);
});
test('a failed subject takes the place of failed ones that wait for it', () => {
  assert.deepEqual(addFailed(['Microeconomics 2', 'English 1'], 'Microeconomics 1'), ['English 1', 'Microeconomics 1']);
  assert.deepEqual(addFailed(['English 1'], 'English 1'), ['English 1']);
});
test('finding a subject', () => {
  const f = (x) => findSubjects(COURSES, x).map((c) => c.name);
  assert.deepEqual(f('macro 1'), ['Macroeconomics 1']); assert.deepEqual(f('ML'), ['Mathematical Logic', 'Machine Learning 1', 'Machine Learning 2']);
  assert.ok(f('micro').includes('Principles of Microeconomics')); assert.equal(f('').length, 56); assert.deepEqual(f('zzz'), []);
});
