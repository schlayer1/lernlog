import {
  LearningTrack,
  LernLogTemplate,
  StoredFileRef,
  StudentRecord,
  StudentTrackProgress,
  TrackReleaseConfig,
} from '../types/lernlog';

export interface LernLogSnapshotPayload {
  version: 1;
  exportedAt: number;
  tracks: LearningTrack[];
  templates: LernLogTemplate[];
  students: StudentRecord[];
  progressList: StudentTrackProgress[];
  releases: TrackReleaseConfig[];
}

export interface LernLogBackendAdapter {
  readonly modeLabel: string;
  readonly isCloud: boolean;

  // Tracks
  loadTracks(): Promise<LearningTrack[]>;
  saveTrack(track: LearningTrack): Promise<void>;
  deleteTrack(trackId: string): Promise<void>;

  // Templates
  loadTemplates(): Promise<LernLogTemplate[]>;
  saveTemplate(template: LernLogTemplate): Promise<void>;
  deleteTemplate(templateId: string): Promise<void>;

  // Students
  loadStudents(): Promise<StudentRecord[]>;
  upsertStudent(student: StudentRecord): Promise<void>;

  // Student Progress (strictly per track + class + studentCode)
  loadProgressForStudent(
    trackId: string,
    classId: string,
    studentCode: string
  ): Promise<StudentTrackProgress | null>;
  loadProgressForTrack(
    trackId: string,
    classId?: string
  ): Promise<StudentTrackProgress[]>;
  subscribeProgressForTrack(
    trackId: string,
    classId: string,
    onChange: (list: StudentTrackProgress[]) => void
  ): () => void;
  saveProgress(progress: StudentTrackProgress, immediate?: boolean): Promise<void>;

  // Manual solution releases (per track + class)
  loadReleaseConfig(trackId: string, classId: string): Promise<TrackReleaseConfig | null>;
  saveReleaseConfig(config: TrackReleaseConfig): Promise<void>;

  // Files (R2 or IndexedDB)
  uploadFile(
    file: File,
    scope: 'materials' | 'submissions' | 'solutions',
    onProgress?: (percent: number) => void
  ): Promise<StoredFileRef>;
  resolveFileUrl(fileRef: StoredFileRef): Promise<string | null>;
  deleteFile(fileRef: StoredFileRef): Promise<void>;

  // Demo / Portability utilities
  exportSnapshot(): Promise<LernLogSnapshotPayload>;
  importSnapshot(payload: LernLogSnapshotPayload): Promise<void>;
  resetDemoData(): Promise<void>;
}
