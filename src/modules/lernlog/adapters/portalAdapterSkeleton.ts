/**
 * Referenz-Vorlage für die spätere direkte Integration in `Landingpage Schulapps` (HBS App-Portal).
 *
 * Integrationsschritte im Portal:
 * 1. Ordner `src/modules/lernlog/` ins Appportal kopieren.
 * 2. In `App.tsx` oder einem Tool-Tab `<LernLogModule embeddedInPortal initialUser={...} />` einbinden.
 * 3. Optional `FirebaseR2LernLogAdapter` direkt mit dem dedizierten `lernlogDb` verbinden,
 *    damit LernLOG weiterhin sein eigenes Firebase-Free-Tier-Projekt nutzt, während `/api/r2-presign`
 *    und `/api/r2-delete` gemeinsam vom Appportal bereitgestellt werden.
 */

import { LernLogUser } from '../types/lernlog';
import { FirebaseR2LernLogAdapter } from './firebaseR2Adapter';
import { lernlogDb } from '../services/lernlogFirebase';

export interface PortalAuthUserLike {
  id: string;
  name: string;
  role: 'teacher' | 'admin' | 'student';
  classId?: string;
  studentCode?: string;
}

export function mapPortalUserToLernLogUser(user: PortalAuthUserLike): LernLogUser {
  if (user.role === 'teacher' || user.role === 'admin') {
    return {
      role: 'teacher',
      id: user.id,
      displayName: user.name,
    };
  }
  return {
    role: 'student',
    id: user.id,
    displayName: user.name,
    classId: user.classId || '7a',
    studentCode: user.studentCode || 'GAST',
  };
}

export function createPortalLernLogAdapter() {
  return lernlogDb ? new FirebaseR2LernLogAdapter(lernlogDb) : undefined;
}
