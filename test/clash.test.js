import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clashes } from '../src/logic.js';
const ev = (r, s, e, t, c = 'BA class of 2029', d = '2026-12-29') => ({ r, d, s, e, t, c, p: 'BA' });

test('two different classes in one room are one clash, even across back-to-back sessions', () => {
  const got = clashes([ev('5.5', 660, 770, 'JOINT Economic History Gr. 1 and 2'), ev('5.5', 660, 705, 'Econometrics 3 GR 1', 'BA class of 2028'), ev('5.5', 720, 765, 'Econometrics 3 GR 1', 'BA class of 2028')]);
  assert.equal(got.length, 1);
  assert.deepEqual([got[0].r, got[0].s, got[0].e], ['5.5', 660, 765]);
});
test('no clash: other room, other day, back to back, shared exam hall, same class twice', () => {
  assert.deepEqual(clashes([ev('5.5', 600, 660, 'A'), ev('5.2', 600, 660, 'B')]), []);
  assert.deepEqual(clashes([ev('5.5', 600, 660, 'A'), ev('5.5', 600, 660, 'B', 'x', '2026-12-30')]), []);
  assert.deepEqual(clashes([ev('5.5', 600, 660, 'A'), ev('5.5', 660, 720, 'B')]), []);
  assert.deepEqual(clashes([ev('5.5', 600, 660, 'Final Exam in A'), ev('5.5', 600, 660, 'Make-up exam in B')]), []);
  assert.deepEqual(clashes([ev('MMA', 600, 660, 'Econometrics 3 GR1'), ev('MMA', 630, 690, 'Econometrics 3 GR 1')]), []);
});
