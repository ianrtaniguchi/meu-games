import { getApps, initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { firebaseConfig } from "./firebase-config.js";

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getDatabase(app);

let resolveAuthReady;
let rejectAuthReady;
let signInStarted = false;

export const authReady = new Promise((resolve, reject) => {
  resolveAuthReady = resolve;
  rejectAuthReady = reject;
});

onAuthStateChanged(auth, (user) => {
  if (user) {
    resolveAuthReady(user);
    return;
  }
  if (signInStarted) return;
  signInStarted = true;
  signInAnonymously(auth).then(
    (credential) => resolveAuthReady(credential.user),
    rejectAuthReady
  );
});

export function requireUser() {
  return auth.currentUser ? Promise.resolve(auth.currentUser) : authReady;
}
