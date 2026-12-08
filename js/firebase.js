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

let authInitialization;
let anonymousSignIn;

function waitForAuthInitialization() {
  if (!authInitialization) {
    authInitialization = new Promise((resolve, reject) => {
      let unsubscribe = () => {};
      unsubscribe = onAuthStateChanged(auth, () => {
        unsubscribe();
        resolve();
      }, (error) => {
        unsubscribe();
        reject(error);
      });
    });
  }
  return authInitialization;
}

export async function requireUid() {
  await waitForAuthInitialization();
  if (!auth.currentUser) {
    if (!anonymousSignIn) {
      anonymousSignIn = signInAnonymously(auth).finally(() => {
        anonymousSignIn = null;
      });
    }
    await anonymousSignIn;
  }
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Não foi possível autenticar sua sessão.");
  return uid;
}
