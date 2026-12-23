// Firestore security rules, run against the local emulator: npm run test:rules (needs Java).
import { test, before, after, beforeEach } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, writeBatch, serverTimestamp, deleteDoc, setDoc, collection } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-aiset',
    firestore: { rules: fs.readFileSync('firestore.rules', 'utf8').replace(/token\.email in \[[^\]]*\]/, "token.email in ['boss@iset.ge']"), host: '127.0.0.1', port: 8080 },
  });
});
after(() => env?.cleanup());
beforeEach(() => env.clearFirestore());

const user = (uid, email, name = 'Nino Test', verified = true) => env.authenticatedContext(uid, { email, email_verified: verified, name }).firestore();
const nino = () => user('nino', 'nino@iset.ge', 'Nino Test');
const giorgi = () => user('giorgi', 'giorgi@iset.ge', 'Giorgi Test');

// The batch the page writes: the booking plus one slot per 30 minutes.
function book(db, uid, { id = 'b1', room = '3.13', date = '2026-12-21', start = 720, end = 810, name = 'Nino Test', purpose = 'Study group', slots } = {}) {
  const b = writeBatch(db);
  b.set(doc(db, 'bookings', id), { room, date, start, end, purpose, name, uid, created: serverTimestamp() });
  for (let s = start; s < end; s += 30) if (!slots || slots.includes(s)) b.set(doc(db, 'slots', `${room}_${date}_${s}`), { booking: id, uid, room, date, start: s });
  return b.commit();
}

test('anyone can read bookings without signing in', async () => {
  await assertSucceeds(book(nino(), 'nino'));
  const anon = env.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(anon, 'bookings/b1')));
  await assertSucceeds(getDoc(doc(anon, 'slots/3.13_2026-12-21_720')));
});

test('only verified @iset.ge accounts can book', async () => {
  await assertFails(book(env.unauthenticatedContext().firestore(), 'x'));
  await assertFails(book(user('g', 'someone@gmail.com', 'Nino Test'), 'g'));
  await assertFails(book(user('f', 'fake@iset.ge.evil.com', 'Nino Test'), 'f'));
  await assertFails(book(user('u', 'nino@iset.ge', 'Nino Test', false), 'u'));
  await assertSucceeds(book(nino(), 'nino'));
});

test('a booking must be in your own name and uid', async () => {
  await assertFails(book(nino(), 'giorgi'));
  await assertFails(book(nino(), 'nino', { name: 'Somebody Else' }));
});

test('times: building hours, half hours, at most 4 hours, known rooms', async () => {
  await assertFails(book(nino(), 'nino', { start: 480, end: 540 }));
  await assertFails(book(nino(), 'nino', { start: 1320, end: 1380 }));
  await assertFails(book(nino(), 'nino', { start: 600, end: 615 }));
  await assertFails(book(nino(), 'nino', { start: 600, end: 870 }));
  await assertFails(book(nino(), 'nino', { room: '9.9' }));
  await assertSucceeds(book(nino(), 'nino', { start: 600, end: 840 }));
});

test('nobody can book a half hour that is already taken, even partly', async () => {
  await assertSucceeds(book(nino(), 'nino'));                                          // 12:00–13:30
  await assertFails(book(giorgi(), 'giorgi', { id: 'b2', start: 780, end: 840, name: 'Giorgi Test' }));   // 13:00–14:00 overlaps
  await assertSucceeds(book(giorgi(), 'giorgi', { id: 'b2', start: 810, end: 870, name: 'Giorgi Test' })); // 13:30 back-to-back is fine
  await assertSucceeds(book(giorgi(), 'giorgi', { id: 'b3', room: '2.8', name: 'Giorgi Test' }));         // same time, other room
});

test('slots must match their booking', async () => {
  const db = nino();
  // a slot outside the booking's time
  let b = writeBatch(db);
  b.set(doc(db, 'bookings/b1'), { room: '3.13', date: '2026-12-21', start: 720, end: 780, purpose: 'Study', name: 'Nino Test', uid: 'nino', created: serverTimestamp() });
  b.set(doc(db, 'slots/3.13_2026-12-21_900'), { booking: 'b1', uid: 'nino', room: '3.13', date: '2026-12-21', start: 900 });
  await assertFails(b.commit());
  // a slot whose id doesn't match its fields
  b = writeBatch(db);
  b.set(doc(db, 'bookings/b1'), { room: '3.13', date: '2026-12-21', start: 720, end: 780, purpose: 'Study', name: 'Nino Test', uid: 'nino', created: serverTimestamp() });
  b.set(doc(db, 'slots/2.8_2026-12-21_720'), { booking: 'b1', uid: 'nino', room: '3.13', date: '2026-12-21', start: 720 });
  await assertFails(b.commit());
  // a slot pointing at no booking
  await assertFails(setDoc(doc(db, 'slots/3.13_2026-12-22_720'), { booking: 'nope', uid: 'nino', room: '3.13', date: '2026-12-22', start: 720 }));
});

test('bookings and slots cannot be edited, only cancelled', async () => {
  await assertSucceeds(book(nino(), 'nino'));
  await assertFails(setDoc(doc(nino(), 'bookings/b1'), { purpose: 'changed' }, { merge: true }));
  await assertFails(setDoc(doc(giorgi(), 'slots/3.13_2026-12-21_720'), { booking: 'b9', uid: 'giorgi', room: '3.13', date: '2026-12-21', start: 720 }));
});

test('cancel: your own booking, or anyone\'s if you are the owner', async () => {
  await assertSucceeds(book(nino(), 'nino'));
  const cancel = (db) => { const b = writeBatch(db); b.delete(doc(db, 'bookings/b1')); for (const s of [720, 750, 780]) b.delete(doc(db, `slots/3.13_2026-12-21_${s}`)); return b.commit(); };
  await assertFails(cancel(giorgi()));
  await assertSucceeds(cancel(user('boss', 'boss@iset.ge', 'Boss')));
  await assertSucceeds(book(nino(), 'nino'));
  await assertSucceeds(cancel(nino()));
});

// The batch the page writes for a chat message.
function say(db, uid, { channel = 'all', id = 'm1', name = 'Nino Test', text = 'Hello', chatter = true } = {}) {
  const b = writeBatch(db);
  b.set(doc(db, 'chats', channel, 'messages', id), { uid, name, text, created: serverTimestamp() });
  if (chatter) b.set(doc(db, 'chatters', uid), { last: serverTimestamp(), message: id });
  return b.commit();
}

test('chat: only @iset.ge accounts can read or write', async () => {
  await assertSucceeds(say(nino(), 'nino'));
  await assertSucceeds(getDoc(doc(giorgi(), 'chats/all/messages/m1')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'chats/all/messages/m1')));
  const gmail = user('g', 'someone@gmail.com');
  await assertFails(getDoc(doc(gmail, 'chats/all/messages/m1')));
  await assertFails(say(gmail, 'g', { id: 'm2' }));
});

test('chat: own name, sane text, real channels, no editing', async () => {
  await assertFails(say(nino(), 'nino', { name: 'Somebody Else' }));
  await assertFails(say(nino(), 'giorgi'));
  await assertFails(say(nino(), 'nino', { text: '' }));
  await assertFails(say(nino(), 'nino', { text: 'x'.repeat(501) }));
  await assertFails(say(nino(), 'nino', { channel: 'secret' }));
  await assertSucceeds(say(nino(), 'nino', { channel: 'BA29' }));
  await assertFails(setDoc(doc(nino(), 'chats/BA29/messages/m1'), { text: 'changed' }, { merge: true }));
});

test('chat: at most one message every 2 seconds', async () => {
  await assertSucceeds(say(nino(), 'nino'));
  await assertFails(say(nino(), 'nino', { id: 'm2' }));
  await assertFails(say(nino(), 'nino', { id: 'm2', chatter: false }));
  await assertSucceeds(say(giorgi(), 'giorgi', { id: 'm3', name: 'Giorgi Test' }));
  await new Promise((r) => setTimeout(r, 2200));
  await assertSucceeds(say(nino(), 'nino', { id: 'm2' }));
});

test('chat: delete your own, the owner deletes any; reports are seen by the owner only', async () => {
  const boss = user('boss', 'boss@iset.ge', 'Boss');
  await assertSucceeds(say(nino(), 'nino'));
  await assertFails(deleteDoc(doc(giorgi(), 'chats/all/messages/m1')));
  const report = (message) => setDoc(doc(giorgi(), `reports/${message}_giorgi`), { channel: 'all', message, uid: 'giorgi', created: serverTimestamp() });
  await assertSucceeds(report('m1'));
  await assertFails(report('nope'));
  await assertFails(getDoc(doc(nino(), 'reports/m1_giorgi')));
  await assertSucceeds(getDoc(doc(boss, 'reports/m1_giorgi')));
  await assertSucceeds(deleteDoc(doc(boss, 'chats/all/messages/m1')));
});
