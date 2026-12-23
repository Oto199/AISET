// The web-app config of the Firebase project aiset-app (Firebase console → Project settings → Your apps).
// These values identify the project; they are not secrets. Access is controlled by firestore.rules.
// If this is null, AISET runs without sign-in: bookings stay in the browser (or the claude.ai database when opened there).
export const firebaseConfig = {
  projectId: 'aiset-app',
  appId: '1:945025174956:web:2ff93a6af925a1a4253e09',
  apiKey: 'AIzaSyCquGWrw6c3t4BdSmJAMngfOq6AfKxC5Qg',
  // Sign-in must run on the site's own address, or Safari and Chrome block the redirect fallback.
  // A new domain goes here only after its /__/auth/handler address is allowed in the Google sign-in client (docs/setup.md).
  authDomain: globalThis.location?.hostname === 'aiset-app.web.app' ? 'aiset-app.web.app' : 'aiset-app.firebaseapp.com',
  messagingSenderId: '945025174956',
};
