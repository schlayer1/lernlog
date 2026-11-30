import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  Firestore,
} from 'firebase/firestore';

export const LERNLOG_FIREBASE_APP_NAME = 'hbs-lernlog';

export const LERNLOG_COLLECTIONS = {
  tracks: 'lernlog_tracks',
  templates: 'lernlog_templates',
  progress: 'lernlog_progress',
  releases: 'lernlog_releases',
  students: 'lernlog_students',
} as const;

const firebaseConfig = {
  apiKey: import.meta.env.VITE_LERNLOG_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_LERNLOG_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_LERNLOG_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_LERNLOG_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_LERNLOG_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_LERNLOG_FIREBASE_APP_ID as string | undefined,
};

export const isLernLogFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

function createPersistentDb(app: FirebaseApp): Firestore {
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    return getFirestore(app);
  }
}

let lernlogDb: Firestore | null = null;

if (isLernLogFirebaseConfigured) {
  try {
    const existing = getApps().find((a) => a.name === LERNLOG_FIREBASE_APP_NAME);
    const app = existing || initializeApp(firebaseConfig as Record<string, string>, LERNLOG_FIREBASE_APP_NAME);
    lernlogDb = createPersistentDb(app);
  } catch (err) {
    console.warn('LernLOG Firebase Init-Warnung (lokaler Fallback aktiv):', err);
    lernlogDb = null;
  }
}

export { lernlogDb };
