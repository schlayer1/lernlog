import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  LearningTrack,
  LernLogTemplate,
  StoredFileRef,
  StudentRecord,
  StudentTrackProgress,
  TrackReleaseConfig,
} from '../types/lernlog';
import { LERNLOG_COLLECTIONS, lernlogDb } from '../services/lernlogFirebase';
import {
  deleteLernLogFile,
  resolveLernLogFileUrl,
  uploadLernLogFile,
} from '../services/r2FileService';
import {
  DEMO_PROGRESS,
  DEMO_RELEASES,
  DEMO_STUDENTS,
  DEMO_TEMPLATES,
  DEMO_TRACKS,
} from './demoData';
import { LernLogBackendAdapter, LernLogSnapshotPayload } from './types';

function stripUndefinedDeep<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (obj !== null && typeof obj === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (v !== undefined) {
        clean[k] = stripUndefinedDeep(v);
      }
    }
    return clean as T;
  }
  return obj;
}

export class FirebaseR2LernLogAdapter implements LernLogBackendAdapter {
  readonly modeLabel = 'Cloud: Firebase + R2';
  readonly isCloud = true;

  private readonly db: Firestore;
  private progressTimers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(db?: Firestore | null) {
    const targetDb = db ?? lernlogDb;
    if (!targetDb) {
      throw new Error('Firebase Firestore ist für LernLOG nicht konfiguriert.');
    }
    this.db = targetDb;
  }

  async loadTracks(): Promise<LearningTrack[]> {
    const snap = await getDocs(collection(this.db, LERNLOG_COLLECTIONS.tracks));
    const list = snap.docs.map((d) => d.data() as LearningTrack);
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async saveTrack(track: LearningTrack): Promise<void> {
    await setDoc(
      doc(this.db, LERNLOG_COLLECTIONS.tracks, track.id),
      stripUndefinedDeep(track)
    );
  }

  async deleteTrack(trackId: string): Promise<void> {
    await deleteDoc(doc(this.db, LERNLOG_COLLECTIONS.tracks, trackId));
  }

  async loadTemplates(): Promise<LernLogTemplate[]> {
    const snap = await getDocs(collection(this.db, LERNLOG_COLLECTIONS.templates));
    const list = snap.docs.map((d) => d.data() as LernLogTemplate);
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  async saveTemplate(template: LernLogTemplate): Promise<void> {
    await setDoc(
      doc(this.db, LERNLOG_COLLECTIONS.templates, template.id),
      stripUndefinedDeep(template)
    );
  }

  async deleteTemplate(templateId: string): Promise<void> {
    await deleteDoc(doc(this.db, LERNLOG_COLLECTIONS.templates, templateId));
  }

  async loadStudents(): Promise<StudentRecord[]> {
    const snap = await getDocs(collection(this.db, LERNLOG_COLLECTIONS.students));
    return snap.docs.map((d) => d.data() as StudentRecord);
  }

  async upsertStudent(student: StudentRecord): Promise<void> {
    await setDoc(
      doc(this.db, LERNLOG_COLLECTIONS.students, student.id),
      stripUndefinedDeep(student)
    );
  }

  async loadProgressForStudent(
    trackId: string,
    classId: string,
    studentCode: string
  ): Promise<StudentTrackProgress | null> {
    const id = `${trackId}__${classId}__${studentCode.trim().toUpperCase()}`;
    const snap = await getDoc(doc(this.db, LERNLOG_COLLECTIONS.progress, id));
    return snap.exists() ? (snap.data() as StudentTrackProgress) : null;
  }

  async loadProgressForTrack(
    trackId: string,
    classId?: string
  ): Promise<StudentTrackProgress[]> {
    const colRef = collection(this.db, LERNLOG_COLLECTIONS.progress);
    const q = classId
      ? query(colRef, where('trackId', '==', trackId), where('classId', '==', classId))
      : query(colRef, where('trackId', '==', trackId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StudentTrackProgress);
  }

  subscribeProgressForTrack(
    trackId: string,
    classId: string,
    onChange: (list: StudentTrackProgress[]) => void
  ): () => void {
    const colRef = collection(this.db, LERNLOG_COLLECTIONS.progress);
    const q = query(
      colRef,
      where('trackId', '==', trackId),
      where('classId', '==', classId)
    );
    return onSnapshot(q, (snap) => {
      onChange(snap.docs.map((d) => d.data() as StudentTrackProgress));
    });
  }

  async saveProgress(
    progress: StudentTrackProgress,
    immediate = false
  ): Promise<void> {
    const existingTimer = this.progressTimers.get(progress.id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.progressTimers.delete(progress.id);
    }

    const writeNow = async () => {
      await setDoc(
        doc(this.db, LERNLOG_COLLECTIONS.progress, progress.id),
        stripUndefinedDeep(progress)
      );
    };

    if (immediate) {
      await writeNow();
      return;
    }

    // Debounced write (800ms) schont das Firestore Free-Tier Schreibkontingent bei Notizen/Bewertungen
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.progressTimers.delete(progress.id);
        writeNow().then(resolve).catch(reject);
      }, 800);
      this.progressTimers.set(progress.id, timer);
    });
  }

  async loadReleaseConfig(
    trackId: string,
    classId: string
  ): Promise<TrackReleaseConfig | null> {
    const id = `${trackId}__${classId}`;
    const snap = await getDoc(doc(this.db, LERNLOG_COLLECTIONS.releases, id));
    return snap.exists() ? (snap.data() as TrackReleaseConfig) : null;
  }

  async saveReleaseConfig(config: TrackReleaseConfig): Promise<void> {
    await setDoc(
      doc(this.db, LERNLOG_COLLECTIONS.releases, config.id),
      stripUndefinedDeep(config)
    );
  }

  uploadFile(
    file: File,
    scope: 'materials' | 'submissions' | 'solutions',
    onProgress?: (percent: number) => void
  ): Promise<StoredFileRef> {
    return uploadLernLogFile(file, scope, onProgress);
  }

  resolveFileUrl(fileRef: StoredFileRef): Promise<string | null> {
    return resolveLernLogFileUrl(fileRef);
  }

  deleteFile(fileRef: StoredFileRef): Promise<void> {
    return deleteLernLogFile(fileRef);
  }

  async exportSnapshot(): Promise<LernLogSnapshotPayload> {
    const [tracks, templates, students, progressSnap, releaseSnap] =
      await Promise.all([
        this.loadTracks(),
        this.loadTemplates(),
        this.loadStudents(),
        getDocs(collection(this.db, LERNLOG_COLLECTIONS.progress)),
        getDocs(collection(this.db, LERNLOG_COLLECTIONS.releases)),
      ]);

    return {
      version: 1,
      exportedAt: Date.now(),
      tracks,
      templates,
      students,
      progressList: progressSnap.docs.map((d) => d.data() as StudentTrackProgress),
      releases: releaseSnap.docs.map((d) => d.data() as TrackReleaseConfig),
    };
  }

  async importSnapshot(payload: LernLogSnapshotPayload): Promise<void> {
    await Promise.all([
      ...(payload.tracks || []).map((t) => this.saveTrack(t)),
      ...(payload.templates || []).map((t) => this.saveTemplate(t)),
      ...(payload.students || []).map((s) => this.upsertStudent(s)),
      ...(payload.progressList || []).map((p) => this.saveProgress(p, true)),
      ...(payload.releases || []).map((r) => this.saveReleaseConfig(r)),
    ]);
  }

  async resetDemoData(): Promise<void> {
    await this.importSnapshot({
      version: 1,
      exportedAt: Date.now(),
      tracks: DEMO_TRACKS,
      templates: DEMO_TEMPLATES,
      students: DEMO_STUDENTS,
      progressList: DEMO_PROGRESS,
      releases: DEMO_RELEASES,
    });
  }
}
