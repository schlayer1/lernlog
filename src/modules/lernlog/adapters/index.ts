import { isLernLogFirebaseConfigured, lernlogDb } from '../services/lernlogFirebase';
import { FirebaseR2LernLogAdapter } from './firebaseR2Adapter';
import { LocalLernLogAdapter } from './localAdapter';
import { LernLogBackendAdapter } from './types';

export function createDefaultLernLogAdapter(): LernLogBackendAdapter {
  if (isLernLogFirebaseConfigured && lernlogDb) {
    return new FirebaseR2LernLogAdapter(lernlogDb);
  }
  return new LocalLernLogAdapter();
}

export * from './types';
export { LocalLernLogAdapter } from './localAdapter';
export { FirebaseR2LernLogAdapter } from './firebaseR2Adapter';
