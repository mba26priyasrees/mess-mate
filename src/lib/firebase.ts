'use client';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

const cfg = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim(),
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim(),
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim(),
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim(),
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim(),
};
/** False when env vars are missing: the app then runs in local demo mode (localStorage), as before. */
export const fbEnabled = !!cfg.apiKey && !!cfg.projectId;

let app: FirebaseApp | null = null, db: Firestore | null = null, auth: Auth | null = null;
export function fb() {
  if (!fbEnabled) throw new Error('Firebase not configured');
  if (!app) {
    app = getApps().length ? getApp() : initializeApp(cfg as Record<string, string>);
    try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }   // offline queue for weak connections
    catch { db = getFirestore(app); }
    auth = getAuth(app);
  }
  return { app: app!, db: db!, auth: auth! };
}
