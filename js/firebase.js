import { getApps, initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";
import { getDatabase } from "firebase/database";
import { firebaseConfig } from "./firebase-config.js";

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getDatabase(app);

let authInitialization;

function waitForAuthInitialization() {
  if (!authInitialization) {
    authInitialization = new Promise((resolve, reject) => {
      let unsubscribe = () => {};
      unsubscribe = onAuthStateChanged(auth, (user) => {
        unsubscribe();
        resolve(user);
      }, (error) => {
        unsubscribe();
        reject(error);
      });
    });
  }
  return authInitialization;
}

export function watchAuthState(callback, onError) {
  return onAuthStateChanged(auth, callback, onError);
}

export async function requireUser() {
  await waitForAuthInitialization();
  const user = auth.currentUser;
  if (!user || user.isAnonymous) {
    const error = new Error("Entre ou crie uma conta com e-mail e senha para jogar em salas.");
    error.code = "AUTH_REQUIRED";
    throw error;
  }
  if (typeof user.uid !== "string" || !user.uid) {
    throw new Error("A conta autenticada não possui um identificador válido.");
  }
  return user;
}

export async function requireUid() {
  const user = await requireUser();
  const uid = user.uid;
  if (typeof uid !== "string" || !uid) {
    throw new Error("A conta autenticada não possui um identificador válido.");
  }
  return uid;
}

export function createEmailAccount(email, password) {
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export function signInWithEmail(email, password) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export function signOutAccount() {
  return signOut(auth);
}
