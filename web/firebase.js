// Shared bookings on Firebase: Google sign-in limited to @iset.ge, bookings in Firestore.
// Loaded only when web/firebase-config.js has a config. The data layout and its guarantees are in firestore.rules.
const V = '13.5.1'; // same version as the firebase package in package.json (used by the rules tests)
const SDK = `https://www.gstatic.com/firebasejs/${V}/`;

export async function firestoreStore(config, { onUser, onData, onError }) {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js'),
  ]);
  const app = initializeApp(config);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  if (config.emulator) { A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ hd: 'iset.ge', prompt: 'select_account' });

  let user = null, admin = false;
  let bookings = new Map(), slots = new Map(), got = { b: false, s: false };

  const okAccount = (u) => !!u && u.emailVerified && /@iset\.ge$/i.test(u.email || '');
  A.onAuthStateChanged(auth, async (u) => {
    if (u && !okAccount(u)) { await A.signOut(auth); onError('wrongAccount'); return; }
    user = u ? { uid: u.uid, name: u.displayName || u.email.split('@')[0], email: u.email } : null;
    store.me = user?.uid || null;
    onUser(user);
  });
  A.getRedirectResult(auth).catch((e) => { console.warn(e); onError('signInFailed'); });

  // A booking counts only when every half hour it covers is locked by a slot that points back to it.
  function publish() {
    if (!got.b || !got.s) return;
    const out = [];
    for (const [id, b] of bookings) {
      let ok = true;
      for (let s = b.start; s < b.end; s += 30) { const x = slots.get(`${b.room}_${b.date}_${s}`); if (!x || x.booking !== id) { ok = false; break; } }
      if (ok) out.push({ id, room: b.room, date: b.date, start: b.start, end: b.end, purpose: b.purpose, name: b.name, owner: b.uid, created: b.created?.toMillis?.() || 0 });
    }
    onData(out);
  }

  const store = {
    kind: 'firestore', me: null,
    user: () => user,
    start() {
      // Bookings from a week back: enough for "My bookings" and the week view, small enough to stay well inside the free reads.
      const from = new Date(Date.now() + 4 * 3600e3 - 7 * 864e5).toISOString().slice(0, 10);
      F.onSnapshot(F.query(F.collection(db, 'bookings'), F.where('date', '>=', from)), (snap) => {
        bookings = new Map(snap.docs.map((d) => [d.id, d.data()])); got.b = true; publish();
      }, (e) => { console.warn(e); onError('dbError'); });
      F.onSnapshot(F.query(F.collection(db, 'slots'), F.where('date', '>=', from)), (snap) => {
        slots = new Map(snap.docs.map((d) => [d.id, d.data()])); got.s = true; publish();
      }, (e) => { console.warn(e); onError('dbError'); });
    },
    // Signed in: [] (the page reads your bookings from the shared list). Signed out: null, which keeps the Book button off.
    mine() { return user ? [] : null; },
    async add(b) {
      if (!user) throw Object.assign(new Error('signin'), { code: 'signin' });
      const ref = F.doc(F.collection(db, 'bookings'));
      const batch = F.writeBatch(db);
      batch.set(ref, { room: b.room, date: b.date, start: b.start, end: b.end, purpose: b.purpose, name: user.name, uid: user.uid, created: F.serverTimestamp() });
      for (let s = b.start; s < b.end; s += 30) batch.set(F.doc(db, 'slots', `${b.room}_${b.date}_${s}`), { booking: ref.id, uid: user.uid, room: b.room, date: b.date, start: s });
      try { await batch.commit(); } catch (e) {
        // A slot that already exists can't be created again: someone else holds part of that time.
        if (e.code === 'permission-denied') throw Object.assign(new Error('taken'), { code: 'taken' });
        throw e;
      }
      return ref.id;
    },
    async remove(id) {
      const b = bookings.get(id); if (!b) return;
      const batch = F.writeBatch(db);
      batch.delete(F.doc(db, 'bookings', id));
      for (let s = b.start; s < b.end; s += 30) {
        const key = `${b.room}_${b.date}_${s}`;
        if (slots.get(key)?.booking === id) batch.delete(F.doc(db, 'slots', key));
      }
      await batch.commit();
    },
    async signIn() {
      const failed = (e) => { console.warn(e); onError(e.code === 'auth/unauthorized-domain' ? 'signInWrongSite' : 'signInFailed'); };
      try { await A.signInWithPopup(auth, provider); } catch (e) {
        if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) return A.signInWithRedirect(auth, provider).catch(failed);
        if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) failed(e);
      }
    },
    signOut() { return A.signOut(auth); },
    // Chats: chats/{channel}/messages. Rules let only @iset.ge accounts read or write.
    chat: {
      admin: () => admin,
      // The latest 30 messages, live. Few on purpose: each one read counts towards the free daily limit.
      listen(channel, onList, onFail, onReports) {
        const stops = [F.onSnapshot(F.query(F.collection(db, 'chats', channel, 'messages'), F.orderBy('created', 'desc'), F.limit(30)), (snap) => {
          onList(snap.docs.map((d) => { const m = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, uid: m.uid, name: m.name, text: m.text, at: m.created.toMillis() }; }).reverse());
        }, (e) => { console.warn(e); onFail(); })];
        // Only the owner may read reports, so being able to is how the page knows it's them.
        stops.push(F.onSnapshot(F.query(F.collection(db, 'reports'), F.where('channel', '==', channel), F.limit(50)),
          (snap) => { admin = true; onReports(new Set(snap.docs.map((d) => d.data().message))); }, () => { admin = false; }));
        return () => stops.forEach((f) => f());
      },
      async send(channel, text) {
        const ref = F.doc(F.collection(db, 'chats', channel, 'messages'));
        const batch = F.writeBatch(db);
        batch.set(ref, { uid: user.uid, name: user.name, text, created: F.serverTimestamp() });
        batch.set(F.doc(db, 'chatters', user.uid), { last: F.serverTimestamp(), message: ref.id }); // one message every 2 seconds
        await batch.commit();
      },
      remove(channel, id) { return F.deleteDoc(F.doc(db, 'chats', channel, 'messages', id)); },
      report(channel, id) { return F.setDoc(F.doc(db, 'reports', `${id}_${user.uid}`), { channel, message: id, uid: user.uid, created: F.serverTimestamp() }); },
    },
  };
  return store;
}
