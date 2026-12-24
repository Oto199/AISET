// End-to-end booking check against the built site (local-storage mode). Run: npm run build && node test/e2e.cjs (server on :8765)
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); await ctx.addInitScript(() => localStorage.setItem('aiset.view', '"simple"')); // this script drives the Simplified view
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/#rooms'); await p.waitForSelector('.room.free, .room.busy, .room.soon');
  // book tomorrow-ish: pick next weekday Tue 15 Dec in 3.13 at 12:00-13:30
  await p.click('.room[data-room="3.13"]');
  await p.fill('#bdate', '2026-12-15'); await p.dispatchEvent('#bdate', 'change');
  await p.selectOption('#bstart', '720'); await p.dispatchEvent('#bstart', 'change'); await p.selectOption('#bend', '810');
  await p.fill('#bname', 'Test Student'); await p.fill('#bemail', 'test@example.com'); await p.fill('#bpurpose', 'Study group');
  await p.click('#bsubmit'); await p.waitForTimeout(300);
  assert.equal(await p.textContent('#berr'), '', 'no errors on valid booking');
  assert.match(await p.textContent('#toast'), /Booked Room 3.13/);
  assert.match(await p.textContent('#ptl'), /12:00–13:30 Study group/);
  // double booking refused
  await p.selectOption('#bstart', '750'); await p.dispatchEvent('#bstart', 'change'); await p.selectOption('#bend', '840'); await p.fill('#bpurpose', 'Clash');
  await p.click('#bsubmit'); await p.waitForTimeout(200);
  assert.match(await p.textContent('#berr'), /Another booking/);
  // class clash refused (3.13 Tue 19:30 final exam)
  await p.selectOption('#bstart', '1170'); await p.dispatchEvent('#bstart', 'change'); await p.selectOption('#bend', '1230');
  await p.click('#bsubmit'); await p.waitForTimeout(200);
  assert.match(await p.textContent('#berr'), /A class is in the room/);
  // past refused
  await p.fill('#bdate', '2026-12-01'); await p.selectOption('#bstart', '720'); await p.dispatchEvent('#bstart', 'change'); await p.selectOption('#bend', '780');
  await p.click('#bsubmit'); await p.waitForTimeout(200);
  assert.match(await p.textContent('#berr'), /already passed/);
  await p.keyboard.press('Escape');
  // persists after reload and shows in My bookings
  await p.reload(); await p.waitForSelector('.bk');
  assert.match(await p.textContent('#mine'), /Room 3.13[\s\S]*Study group/);
  // cancel (two-step)
  await p.click('[data-cancel]'); await p.click('[data-cancel]'); await p.waitForTimeout(200);
  assert.match(await p.textContent('#mine'), /No bookings yet/);
  // search + elevator + keyboard open
  await p.fill('#q', 'tue 12:00 for 2h'); await p.press('#q', 'Enter'); await p.waitForTimeout(200);
  assert.ok((await p.$$('.room.match')).length > 0, 'search highlights rooms');
  await p.click('.lift[data-f="3"]'); assert.equal(await p.getAttribute('.lift[data-f="3"]', 'aria-pressed'), 'true');
  await p.focus('.room[data-room="5.1"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  assert.equal(await p.getAttribute('#panel', 'aria-hidden'), 'false');
  await p.keyboard.press('Escape'); assert.equal(await p.getAttribute('#panel', 'aria-hidden'), 'true');
  assert.deepEqual(errs, []);
  console.log('e2e ok'); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
