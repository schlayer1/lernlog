import {
  LearningTrack,
  LernLogTemplate,
  StoredFileRef,
  StudentRecord,
  StudentTrackProgress,
  TrackReleaseConfig,
} from '../types/lernlog';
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

const STORAGE_KEYS = {
  tracks: 'hbs_lernlog_tracks_v1',
  templates: 'hbs_lernlog_templates_v1',
  students: 'hbs_lernlog_students_v1',
  progress: 'hbs_lernlog_progress_v1',
  releases: 'hbs_lernlog_releases_v1',
  seeded: 'hbs_lernlog_seeded_v1',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

function ensureSeeded(): void {
  if (localStorage.getItem(STORAGE_KEYS.seeded) === 'true') return;
  writeJson(STORAGE_KEYS.tracks, DEMO_TRACKS);
  writeJson(STORAGE_KEYS.templates, DEMO_TEMPLATES);
  writeJson(STORAGE_KEYS.students, DEMO_STUDENTS);
  writeJson(STORAGE_KEYS.progress, DEMO_PROGRESS);
  writeJson(STORAGE_KEYS.releases, DEMO_RELEASES);
  localStorage.setItem(STORAGE_KEYS.seeded, 'true');
}

export class LocalLernLogAdapter implements LernLogBackendAdapter {
  readonly modeLabel = 'Lokaler Testmodus (Browser + IndexedDB)';
  readonly isCloud = false;

  constructor() {
    if (typeof window !== 'undefined') {
      ensureSeeded();
    }
  }

  async loadTracks(): Promise<LearningTrack[]> {
    ensureSeeded();
    return readJson<LearningTrack[]>(STORAGE_KEYS.tracks, []).sort(
      (a, b) => b.updatedAt - a.updatedAt
    );
  }

  async saveTrack(track: LearningTrack): Promise<void> {
    const tracks = await this.loadTracks();
    const idx = tracks.findIndex((t) => t.id === track.id);
    if (idx >= 0) tracks[idx] = track;
    else tracks.unshift(track);
    writeJson(STORAGE_KEYS.tracks, tracks);
  }

  async deleteTrack(trackId: string): Promise<void> {
    const tracks = await this.loadTracks();
    writeJson(
      STORAGE_KEYS.tracks,
      tracks.filter((t) => t.id !== trackId)
    );
  }

  async loadTemplates(): Promise<LernLogTemplate[]> {
    ensureSeeded();
    return readJson<LernLogTemplate[]>(STORAGE_KEYS.templates, []).sort(
      (a, b) => b.createdAt - a.createdAt
    );
  }

  async saveTemplate(template: LernLogTemplate): Promise<void> {
    const list = await this.loadTemplates();
    const idx = list.findIndex((t) => t.id === template.id);
    if (idx >= 0) list[idx] = template;
    else list.unshift(template);
    writeJson(STORAGE_KEYS.templates, list);
  }

  async deleteTemplate(templateId: string): Promise<void> {
    const list = await this.loadTemplates();
    writeJson(
      STORAGE_KEYS.templates,
      list.filter((t) => t.id !== templateId)
    );
  }

  async loadStudents(): Promise<StudentRecord[]> {
    ensureSeeded();
    return readJson<StudentRecord[]>(STORAGE_KEYS.students, []);
  }

  async upsertStudent(student: StudentRecord): Promise<void> {
    const list = await this.loadStudents();
    const idx = list.findIndex(
      (s) =>
        s.id === student.id ||
        (s.classId === student.classId && s.studentCode === student.studentCode)
    );
    if (idx >= 0) list[idx] = student;
    else list.push(student);
    writeJson(STORAGE_KEYS.students, list);
  }

  async loadProgressForStudent(
    trackId: string,
    classId: string,
    studentCode: string
  ): Promise<StudentTrackProgress | null> {
    const list = readJson<StudentTrackProgress[]>(STORAGE_KEYS.progress, []);
    const normalizedCode = studentCode.trim().toUpperCase();
    return (
      list.find(
        (p) =>
          p.trackId === trackId &&
          p.classId === classId &&
          p.studentCode === normalizedCode
      ) || null
    );
  }

  async loadProgressForTrack(
    trackId: string,
    classId?: string
  ): Promise<StudentTrackProgress[]> {
    const list = readJson<StudentTrackProgress[]>(STORAGE_KEYS.progress, []);
    return list.filter(
      (p) => p.trackId === trackId && (!classId || p.classId === classId)
    );
  }

  subscribeProgressForTrack(
    trackId: string,
    classId: string,
    onChange: (list: StudentTrackProgress[]) => void
  ): () => void {
    const emit = () => {
      const list = readJson<StudentTrackProgress[]>(STORAGE_KEYS.progress, []);
      onChange(
        list.filter((p) => p.trackId === trackId && p.classId === classId)
      );
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.progress) emit();
    };
    window.addEventListener('storage', onStorage);
    const timer = setInterval(emit, 3000);
    return () => {
      window.removeEventListener('storage', onStorage);
      clearInterval(timer);
    };
  }

  async saveProgress(progress: StudentTrackProgress): Promise<void> {
    const list = readJson<StudentTrackProgress[]>(STORAGE_KEYS.progress, []);
    const idx = list.findIndex((p) => p.id === progress.id);
    if (idx >= 0) list[idx] = progress;
    else list.push(progress);
    writeJson(STORAGE_KEYS.progress, list);
  }

  async loadReleaseConfig(
    trackId: string,
    classId: string
  ): Promise<TrackReleaseConfig | null> {
    const list = readJson<TrackReleaseConfig[]>(STORAGE_KEYS.releases, []);
    return list.find((r) => r.trackId === trackId && r.classId === classId) || null;
  }

  async saveReleaseConfig(config: TrackReleaseConfig): Promise<void> {
    const list = readJson<TrackReleaseConfig[]>(STORAGE_KEYS.releases, []);
    const idx = list.findIndex((r) => r.id === config.id);
    if (idx >= 0) list[idx] = config;
    else list.push(config);
    writeJson(STORAGE_KEYS.releases, list);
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
    return {
      version: 1,
      exportedAt: Date.now(),
      tracks: await this.loadTracks(),
      templates: await this.loadTemplates(),
      students: await this.loadStudents(),
      progressList: readJson<StudentTrackProgress[]>(STORAGE_KEYS.progress, []),
      releases: readJson<TrackReleaseConfig[]>(STORAGE_KEYS.releases, []),
    };
  }

  async importSnapshot(payload: LernLogSnapshotPayload): Promise<void> {
    writeJson(STORAGE_KEYS.tracks, payload.tracks || []);
    writeJson(STORAGE_KEYS.templates, payload.templates || []);
    writeJson(STORAGE_KEYS.students, payload.students || []);
    writeJson(STORAGE_KEYS.progress, payload.progressList || []);
    writeJson(STORAGE_KEYS.releases, payload.releases || []);
    localStorage.setItem(STORAGE_KEYS.seeded, 'true');
  }

  async resetDemoData(): Promise<void> {
    localStorage.removeItem(STORAGE_KEYS.seeded);
    ensureSeeded();
  }
}
