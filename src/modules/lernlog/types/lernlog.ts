export type TrackStatus = 'draft' | 'published';
export type TrackMode = 'stationsarbeit' | 'lerntheke';
export type MaterialType = 'text' | 'pdf' | 'file' | 'link' | 'video' | 'image';
export type SolutionVisibilityRule =
  | 'immediate'
  | 'after_work_or_submission'
  | 'after_module_done'
  | 'teacher_release';

export type GoalCheckValue = 'can_do' | 'partially' | 'not_yet';
export type DifficultyRatingValue = 1 | 2 | 3 | 4 | 5;
export type ModuleCompletionStatus = 'not_started' | 'in_progress' | 'completed';
export type NodeUnlockState = 'unlocked' | 'locked' | 'excluded_alternative';
export type ModuleLevelTag = 'basis' | 'standard' | 'vertiefung';

export interface StoredFileRef {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  storage: 'r2' | 'indexeddb' | 'external';
  key?: string;
  url?: string;
}

export interface MaterialSolution {
  enabled: boolean;
  contentType: 'text' | 'file' | 'link' | 'image';
  textContent?: string;
  url?: string;
  fileRef?: StoredFileRef;
  visibilityRule: SolutionVisibilityRule;
}

export interface MaterialItem {
  id: string;
  type: MaterialType;
  title: string;
  textContent?: string;
  url?: string;
  fileRef?: StoredFileRef;
  allowSubmission: boolean;
  solution?: MaterialSolution;
}

export interface SubTask {
  id: string;
  title: string;
  allowSubmission?: boolean;
}

export interface TipItem {
  contentType: 'text' | 'pdf' | 'file' | 'link' | 'video';
  title?: string;
  textContent?: string;
  url?: string;
  fileRef?: StoredFileRef;
}

export interface LearningModule {
  id: string;
  title: string;
  description?: string;
  learningGoal?: string;
  estimatedMinutes?: number;
  levelTag?: ModuleLevelTag;
  requireTeacherConfirmation?: boolean;
  materials: MaterialItem[];
  subtasks: SubTask[];
  tip?: TipItem;
  allowModuleDifficultyRating?: boolean;
}

export interface StandardModuleNode {
  id: string;
  kind: 'module';
  module: LearningModule;
}

export interface ChoiceGroupNode {
  id: string;
  kind: 'choice_group';
  title: string;
  prompt: string;
  options: LearningModule[];
}

export interface AdaptiveBranchNode {
  id: string;
  kind: 'adaptive_branch';
  title: string;
  sourceModuleId: string;
  threshold: number;
  belowLabel: string;
  atOrAboveLabel: string;
  belowBranch: LearningModule[];
  atOrAboveBranch: LearningModule[];
}

export type TrackNode = StandardModuleNode | ChoiceGroupNode | AdaptiveBranchNode;

export interface AssignmentTarget {
  type: 'class' | 'grade';
  value: string;
}

export interface LearningTrack {
  id: string;
  joinCode: string;
  title: string;
  subject: string;
  description: string;
  status: TrackStatus;
  mode: TrackMode;
  assignedTargets: AssignmentTarget[];
  enableDifficultyReflection: boolean;
  enableAdaptiveBranching: boolean;
  nodes: TrackNode[];
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface ModuleStudentState {
  openedAt?: number;
  completedSubtaskIds: string[];
  markedAllDone: boolean;
  difficultyRatings: Record<string, DifficultyRatingValue>;
  goalCheck?: GoalCheckValue;
  personalNote?: string;
}

export interface StudentSubmission {
  id: string;
  moduleId: string;
  targetType: 'material' | 'subtask' | 'module';
  targetId: string;
  targetLabel: string;
  submissionKind?: 'file' | 'text';
  fileRef?: StoredFileRef;
  textAnswer?: string;
  submittedAt: number;
  seenByTeacher: boolean;
  teacherFeedback?: string;
  feedbackAt?: number;
}

export interface HelpRequest {
  active: boolean;
  moduleId: string;
  moduleTitle: string;
  message?: string;
  requestedAt: number;
}

export interface UnlockRequest {
  id: string;
  targetType: 'module' | 'solution';
  moduleId: string;
  targetId: string;
  targetLabel: string;
  requestedAt: number;
  resolved: boolean;
  resolvedAt?: number;
}

export interface LearningPlanGoal {
  targetDate?: string;
  goalText: string;
  reflection?: string;
  coachingNote?: string;
  updatedAt: number;
}

export interface StudentTrackProgress {
  id: string;
  trackId: string;
  classId: string;
  studentCode: string;
  studentName: string;
  moduleStates: Record<string, ModuleStudentState>;
  choiceSelections: Record<string, string>;
  submissions: StudentSubmission[];
  teacherConfirmedModuleIds?: string[];
  unlockRequests?: UnlockRequest[];
  teacherPrivateNotes?: Record<string, string>;
  learningPlanGoal?: LearningPlanGoal;
  helpRequest?: HelpRequest;
  updatedAt: number;
}

export interface MaterialReleaseEntry {
  classWide: boolean;
  studentCodes: string[];
}

export interface TrackReleaseConfig {
  id: string;
  trackId: string;
  classId: string;
  materialSolutions: Record<string, MaterialReleaseEntry>;
  updatedAt: number;
}

export interface StudentRecord {
  id: string;
  studentCode: string;
  studentName: string;
  classId: string;
  createdAt: number;
}

export interface LernLogTemplate {
  id: string;
  kind: 'track' | 'module';
  title: string;
  subject?: string;
  description?: string;
  trackData?: Omit<
    LearningTrack,
    'id' | 'joinCode' | 'assignedTargets' | 'status' | 'createdAt' | 'updatedAt'
  >;
  moduleData?: LearningModule;
  createdBy: string;
  createdAt: number;
}

export interface LernLogUser {
  role: 'teacher' | 'student';
  id: string;
  displayName: string;
  classId?: string;
  studentCode?: string;
}
