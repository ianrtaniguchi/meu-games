import { getApps, initializeApp } from "firebase/app";
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously
} from "firebase/auth";
import { getDatabase } from "firebase/database";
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
  signInAnonymously(auth).catch(rejectAuthReady);
});

export async function requireUser() {
  const user = auth.currentUser || await authReady;
  if (!user?.uid || auth.currentUser?.uid !== user.uid) {
    throw new Error("N\u00e3o foi poss\u00edvel autenticar sua sess\u00e3o.");
  }
  return user;
}
