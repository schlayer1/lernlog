import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  HandHelping,
  Image as ImageIcon,
  Lightbulb,
  Link2,
  Loader2,
  Lock,
  MessageSquare,
  Paperclip,
  Pause,
  PenLine,
  Play,
  RotateCcw,
  StickyNote,
  Target,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import {
  DifficultyRatingValue,
  GoalCheckValue,
  HelpRequest,
  LearningModule,
  MaterialItem,
  ModuleStudentState,
  StoredFileRef,
  StudentSubmission,
  TrackReleaseConfig,
  UnlockRequest,
} from '../../types/lernlog';
import {
  isMaterialSolutionVisible,
  ModuleStatusResult,
} from '../../engine/progressEngine';
import { HbsBadge, HbsButton, HbsModal } from '../ui/HbsUi';
import { LevelBadge } from '../ui/LevelBadge';
import { FilePreviewModal } from '../ui/FilePreviewModal';
import { RichTextView } from '../ui/RichTextView';

const DIFFICULTY_LABELS: Record<DifficultyRatingValue, string> = {
  1: '1 · sehr leicht',
  2: '2 · eher leicht',
  3: '3 · mittel',
  4: '4 · eher schwierig',
  5: '5 · sehr schwierig',
};

function getYoutubeEmbedUrl(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
    }
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace('/', '');
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
    return null;
  } catch {
    return null;
  }
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface StudentModuleWorkspaceProps {
  module: LearningModule;
  moduleState?: ModuleStudentState;
  statusInfo: ModuleStatusResult;
  submissions: StudentSubmission[];
  releaseConfig?: TrackReleaseConfig;
  unlockRequests?: UnlockRequest[];
  helpRequest?: HelpRequest;
  studentCode: string;
  enableDifficultyReflection: boolean;
  isDecisionSource: boolean;
  nextModuleTitle?: string;
  onGoToNextModule?: () => void;
  onToggleSubtask: (subtaskId: string) => void;
  onToggleAllDone: () => void;
  onRateDifficulty: (targetKey: string, value: DifficultyRatingValue) => void;
  onSetGoalCheck: (value: GoalCheckValue) => void;
  onUpdatePersonalNote: (note: string) => void;
  onRequestUnlock: (params: {
    targetType: 'module' | 'solution';
    targetId: string;
    targetLabel: string;
  }) => Promise<void>;
  onToggleHelpRequest: (params: {
    active: boolean;
    message?: string;
  }) => Promise<void>;
  onUploadSubmission: (params: {
    targetType: 'material' | 'subtask' | 'module';
    targetId: string;
    targetLabel: string;
    file: File;
  }) => Promise<void>;
  onSubmitTextAnswer: (params: {
    targetType: 'material' | 'subtask' | 'module';
    targetId: string;
    targetLabel: string;
    textAnswer: string;
  }) => Promise<void>;
  onDeleteSubmission: (submissionId: string) => Promise<void>;
  resolveFileUrl: (ref: StoredFileRef) => Promise<string | null>;
}

export const StudentModuleWorkspace: React.FC<StudentModuleWorkspaceProps> = ({
  module,
  moduleState,
  statusInfo,
  submissions,
  releaseConfig,
  unlockRequests = [],
  helpRequest,
  studentCode,
  enableDifficultyReflection,
  isDecisionSource,
  nextModuleTitle,
  onGoToNextModule,
  onToggleSubtask,
  onToggleAllDone,
  onRateDifficulty,
  onSetGoalCheck,
  onUpdatePersonalNote,
  onRequestUnlock,
  onToggleHelpRequest,
  onUploadSubmission,
  onSubmitTextAnswer,
  onDeleteSubmission,
  resolveFileUrl,
}) => {
  const [showTipModal, setShowTipModal] = useState(false);
  const [solutionModalMat, setSolutionModalMat] = useState<MaterialItem | null>(
    null
  );
  const [previewState, setPreviewState] = useState<{
    title: string;
    fileRef?: StoredFileRef;
    externalUrl?: string;
    textContent?: string;
  } | null>(null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [showNotes, setShowNotes] = useState(Boolean(moduleState?.personalNote));
  const [noteDraft, setNoteDraft] = useState(moduleState?.personalNote || '');
  const [inlineImageUrls, setInlineImageUrls] = useState<Record<string, string>>({});

  // Direkt-Textantwort State pro Material/Teilaufgabe
  const [openTextBoxKey, setOpenTextBoxKey] = useState<string | null>(null);
  const [textAnswerDrafts, setTextAnswerDrafts] = useState<Record<string, string>>(
    {}
  );

  // Stilles Hilfe-Signal
  const isHelpActiveForModule = Boolean(
    helpRequest?.active && helpRequest.moduleId === module.id
  );
  const [showHelpInput, setShowHelpInput] = useState(false);
  const [helpMessageDraft, setHelpMessageDraft] = useState(
    helpRequest?.moduleId === module.id ? helpRequest.message || '' : ''
  );

  // Eingebauter Fokus-Timer
  const initialSeconds = (module.estimatedMinutes || 15) * 60;
  const [timerSeconds, setTimerSeconds] = useState(initialSeconds);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    setNoteDraft(moduleState?.personalNote || '');
    setShowNotes(Boolean(moduleState?.personalNote));
    setUploadNotice(null);
    setOpenTextBoxKey(null);
    setShowHelpInput(false);
  }, [module.id, moduleState?.personalNote]);

  useEffect(() => {
    setTimerRunning(false);
    setTimerSeconds((module.estimatedMinutes || 15) * 60);
  }, [module.id, module.estimatedMinutes]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    let active = true;
    const imageMats = module.materials.filter(
      (m) => m.type === 'image' && m.fileRef && !m.url
    );
    imageMats.forEach((m) => {
      if (m.fileRef) {
        resolveFileUrl(m.fileRef).then((url) => {
          if (active && url) {
            setInlineImageUrls((prev) => ({ ...prev, [m.id]: url }));
          }
        });
      }
    });
    return () => {
      active = false;
    };
  }, [module.id, module.materials, resolveFileUrl]);

  const hasWorkStarted =
    (moduleState?.completedSubtaskIds?.length || 0) > 0 ||
    statusInfo.status === 'completed';

  const handleFileUpload = async (
    targetType: 'material' | 'subtask' | 'module',
    targetId: string,
    targetLabel: string,
    file: File
  ) => {
    setUploadingKey(`${targetType}_${targetId}`);
    setUploadNotice(null);
    try {
      await onUploadSubmission({ targetType, targetId, targetLabel, file });
      setUploadNotice(`Lösung „${file.name}“ erfolgreich hochgeladen.`);
    } catch (err: any) {
      setUploadNotice(err?.message || 'Upload fehlgeschlagen.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleTextSubmit = async (
    targetType: 'material' | 'subtask' | 'module',
    targetId: string,
    targetLabel: string
  ) => {
    const key = `${targetType}_${targetId}`;
    const text = (textAnswerDrafts[key] || '').trim();
    if (!text) return;
    setUploadingKey(key);
    setUploadNotice(null);
    try {
      await onSubmitTextAnswer({ targetType, targetId, targetLabel, textAnswer: text });
      setTextAnswerDrafts((prev) => ({ ...prev, [key]: '' }));
      setOpenTextBoxKey(null);
      setUploadNotice('Textantwort erfolgreich abgegeben.');
    } finally {
      setUploadingKey(null);
    }
  };

  const renderStatusPill = () => {
    if (statusInfo.status === 'completed') {
      return <HbsBadge label="Erledigt · 100 %" variant="teal" />;
    }
    if (statusInfo.status === 'in_progress') {
      return (
        <HbsBadge
          label={`In Bearbeitung · ${statusInfo.percent} %`}
          variant="blue"
        />
      );
    }
    return <HbsBadge label="Nicht begonnen" variant="neutral" />;
  };

  const visibilityHint = (reasonKey: string): string => {
    switch (reasonKey) {
      case 'needs_work':
        return 'Wird nach eigener Abgabe / Bearbeitung sichtbar';
      case 'needs_module_done':
        return 'Wird nach Erledigung des Bausteins sichtbar';
      case 'needs_teacher_release':
        return 'Wird nach Freigabe durch die Lehrkraft sichtbar';
      default:
        return 'Noch gesperrt';
    }
  };

  const renderSubmissionList = (subs: StudentSubmission[]) => {
    if (subs.length === 0) return null;
    return (
      <div className="space-y-2">
        {subs.map((sub) => {
          const isText = sub.submissionKind === 'text';
          return (
            <div
              key={sub.id}
              className="p-3 rounded-xl bg-hbs-teal-light/40 border border-hbs-teal/25 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-hbs-slate-dark min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-hbs-teal shrink-0" />
                  <span className="truncate">
                    {isText
                      ? 'Textantwort eingereicht'
                      : `Abgegeben: ${sub.fileRef?.name || 'Datei'}`}
                  </span>
                  {sub.seenByTeacher && (
                    <HbsBadge label="Von Lehrkraft gesehen" variant="teal" />
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {!isText && sub.fileRef && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewState({
                          title: `Abgabe: ${sub.fileRef?.name || 'Datei'}`,
                          fileRef: sub.fileRef,
                        })
                      }
                      className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-hbs-blue hover:bg-white"
                    >
                      Ansehen
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteSubmission(sub.id)}
                    aria-label="Abgabe entfernen"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-white"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {isText && sub.textAnswer && (
                <div className="p-2.5 rounded-lg bg-white border border-hbs-teal/20 text-xs sm:text-sm text-hbs-slate-dark whitespace-pre-wrap">
                  {sub.textAnswer}
                </div>
              )}

              {sub.teacherFeedback && (
                <div className="text-xs sm:text-sm text-hbs-slate-dark bg-white/90 p-2.5 rounded-lg border border-hbs-teal/20 flex items-start gap-2">
                  <MessageSquare className="w-4 h-4 text-hbs-teal shrink-0 mt-0.5" />
                  <div>
                    <span className="font-extrabold text-hbs-teal-deep">
                      Rückmeldung:{' '}
                    </span>
                    {sub.teacherFeedback}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="bg-hbs-bg-paper rounded-2xl border border-hbs-slate-border shadow-hbs-card p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="space-y-3 pb-4 border-b border-slate-200/80">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {renderStatusPill()}
            <LevelBadge level={module.levelTag} />
            {module.estimatedMinutes && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-white border border-slate-200 text-hbs-slate">
                <Clock className="w-3.5 h-3.5 text-hbs-blue" /> ca.{' '}
                {module.estimatedMinutes} Min.
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Eingebauter Fokus-Timer */}
            <div className="inline-flex items-center gap-1.5 bg-white border border-hbs-slate-border rounded-full px-2.5 py-1">
              <Clock
                className={`w-3.5 h-3.5 ${
                  timerSeconds === 0
                    ? 'text-hbs-teal'
                    : timerRunning
                    ? 'text-hbs-amber animate-pulse'
                    : 'text-hbs-blue'
                }`}
              />
              <span className="font-mono text-xs font-black text-hbs-slate-dark">
                {timerSeconds === 0 ? 'Zeit um!' : formatTimer(timerSeconds)}
              </span>
              <button
                type="button"
                onClick={() => setTimerRunning((v) => !v)}
                aria-label={timerRunning ? 'Timer pausieren' : 'Fokus-Timer starten'}
                title={timerRunning ? 'Pause' : 'Fokus-Timer starten'}
                className="w-7 h-7 rounded-full hover:bg-hbs-blue-soft flex items-center justify-center text-hbs-blue"
              >
                {timerRunning ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSeconds(initialSeconds);
                }}
                aria-label="Timer zurücksetzen"
                title="Timer zurücksetzen"
                className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>

            {enableDifficultyReflection && statusInfo.difficultyIndex !== null && (
              <span className="text-xs font-bold text-hbs-slate bg-white px-3 py-1.5 rounded-full border border-slate-200">
                Index: {statusInfo.difficultyIndex.toFixed(1).replace('.', ',')} / 5
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 flex-1 min-w-[220px]">
            <h3 className="text-xl sm:text-2xl font-black text-hbs-slate-dark">
              {module.title}
            </h3>
            {module.description && (
              <p className="text-sm sm:text-base text-hbs-slate leading-relaxed">
                {module.description}
              </p>
            )}
          </div>

          {/* Stilles „Ich brauche Hilfe“-Signal */}
          <div className="shrink-0">
            {isHelpActiveForModule ? (
              <button
                type="button"
                onClick={() => onToggleHelpRequest({ active: false })}
                className="min-h-[44px] px-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 hover:bg-rose-100 transition-colors"
              >
                <HandHelping className="w-4 h-4" />
                <span>Hilfe angefordert ✓ (zurücknehmen)</span>
              </button>
            ) : (
              <HbsButton
                variant="secondary"
                onClick={() => setShowHelpInput((v) => !v)}
                className="border-rose-200 text-rose-700 hover:bg-rose-50"
              >
                <HandHelping className="w-4 h-4" />
                <span>Ich brauche Hilfe</span>
              </HbsButton>
            )}
          </div>
        </div>

        {showHelpInput && !isHelpActiveForModule && (
          <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={helpMessageDraft}
              onChange={(e) => setHelpMessageDraft(e.target.value)}
              placeholder="Optional: Wobei hängst du kurz? (z. B. Aufgabe 2 nicht verstanden)"
              maxLength={300}
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-rose-200 bg-white text-sm"
            />
            <HbsButton
              variant="danger"
              onClick={async () => {
                await onToggleHelpRequest({
                  active: true,
                  message: helpMessageDraft.trim() || undefined,
                });
                setShowHelpInput(false);
              }}
            >
              Stilles Signal senden
            </HbsButton>
          </div>
        )}

        {module.subtasks.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs font-bold text-hbs-slate">
              <span>
                {statusInfo.completedCount} / {statusInfo.totalCount} Teilaufgaben
              </span>
              <span className="text-hbs-teal-deep">{statusInfo.percent} %</span>
            </div>
            <div className="w-full h-3 rounded-full bg-white border border-slate-200 overflow-hidden">
              <div
                className="h-full bg-hbs-teal rounded-full transition-all duration-300"
                style={{ width: `${statusInfo.percent}%` }}
              />
            </div>
          </div>
        )}

        {module.learningGoal && (
          <div className="p-3.5 rounded-xl bg-hbs-blue-soft border border-hbs-blue/20 flex items-start gap-2.5">
            <Target className="w-5 h-5 text-hbs-blue shrink-0 mt-0.5" />
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-hbs-blue-deep">
                Lernziel dieses Bausteins
              </div>
              <div className="text-sm font-semibold text-hbs-slate-dark">
                {module.learningGoal}
              </div>
            </div>
          </div>
        )}
      </div>

      {module.requireTeacherConfirmation && (
        <div
          className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
            statusInfo.teacherConfirmed
              ? 'bg-hbs-teal-light/50 border-hbs-teal/35 text-hbs-teal-deep'
              : statusInfo.awaitingTeacherConfirmation
              ? 'bg-hbs-amber-light border-hbs-amber/40 text-hbs-amber-dark'
              : 'bg-white border-hbs-slate-border text-hbs-slate'
          }`}
        >
          <div className="text-xs sm:text-sm font-bold flex items-center gap-2">
            {statusInfo.teacherConfirmed ? (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Von deiner Lehrkraft geprüft &amp; bestätigt ✓</span>
              </>
            ) : statusInfo.awaitingTeacherConfirmation ? (
              <>
                <Clock className="w-4 h-4 shrink-0" />
                <span>
                  Bereit zur Prüfung – wartet auf Gegenprüfung durch deine Lehrkraft
                </span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4 shrink-0 text-hbs-blue" />
                <span>
                  Dieser Baustein wird am Ende kurz von deiner Lehrkraft gegengeprüft.
                </span>
              </>
            )}
          </div>

          {!statusInfo.teacherConfirmed &&
            (() => {
              const requested = unlockRequests.some(
                (r) =>
                  !r.resolved &&
                  r.targetType === 'module' &&
                  r.moduleId === module.id
              );
              return requested ? (
                <HbsBadge label="Bestätigung angefragt ✓" variant="amber" />
              ) : (
                <HbsButton
                  variant="secondary"
                  onClick={() =>
                    onRequestUnlock({
                      targetType: 'module',
                      targetId: module.id,
                      targetLabel: `Gegenprüfung: ${module.title}`,
                    })
                  }
                >
                  Prüfung / Bestätigung anfragen
                </HbsButton>
              );
            })()}
        </div>
      )}

      {isDecisionSource && statusInfo.missingRequiredRating && (
        <div className="p-3.5 rounded-xl bg-hbs-amber-light border border-hbs-amber/40 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-hbs-amber-dark shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm font-semibold text-hbs-amber-dark">
            Hinweis zum Lernpfad: Nach diesem Baustein verzweigt sich dein Lernweg. Bitte schätze unten die Schwierigkeit (1–5) ein, damit dein passender nächster Baustein freigeschaltet wird.
          </div>
        </div>
      )}

      {uploadNotice && (
        <div className="p-3 rounded-xl bg-hbs-teal-light border border-hbs-teal/30 text-hbs-teal-deep text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{uploadNotice}</span>
        </div>
      )}

      {/* Materialien */}
      {module.materials.length > 0 && (
        <div className="space-y-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted">
            Materialien &amp; Arbeitsaufträge
          </h4>

          {module.materials.map((mat) => {
            const matSubs = submissions.filter(
              (s) =>
                s.moduleId === module.id &&
                s.targetType === 'material' &&
                s.targetId === mat.id
            );
            const solState = isMaterialSolutionVisible({
              material: mat,
              moduleStatus: statusInfo.status,
              hasSubmissionForMaterial: matSubs.length > 0,
              hasWorkStarted,
              releaseConfig,
              studentCode,
            });
            const ytEmbed =
              mat.type === 'video' && mat.url ? getYoutubeEmbedUrl(mat.url) : null;
            const imgSrc = mat.url || inlineImageUrls[mat.id];
            const matKey = `material_${mat.id}`;

            return (
              <div
                key={mat.id}
                className="p-4 sm:p-5 rounded-2xl bg-white border border-hbs-slate-border/90 space-y-3 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {mat.type === 'text' && (
                      <FileText className="w-4 h-4 text-hbs-blue" />
                    )}
                    {(mat.type === 'pdf' || mat.type === 'file') && (
                      <Paperclip className="w-4 h-4 text-hbs-blue" />
                    )}
                    {mat.type === 'link' && (
                      <Link2 className="w-4 h-4 text-hbs-blue" />
                    )}
                    {mat.type === 'video' && (
                      <Video className="w-4 h-4 text-hbs-blue" />
                    )}
                    {mat.type === 'image' && (
                      <ImageIcon className="w-4 h-4 text-hbs-blue" />
                    )}
                    <h5 className="text-sm sm:text-base font-extrabold text-hbs-slate-dark">
                      {mat.title}
                    </h5>
                  </div>
                </div>

                {mat.type === 'text' && mat.textContent && (
                  <div className="bg-hbs-bg-paper/60 p-3.5 rounded-xl border border-slate-100">
                    <RichTextView content={mat.textContent} />
                  </div>
                )}

                {mat.type === 'image' && imgSrc && (
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 flex justify-center">
                    <img
                      src={imgSrc}
                      alt={mat.title}
                      className="max-h-96 w-auto rounded-lg object-contain"
                    />
                  </div>
                )}

                {mat.type === 'video' && (
                  <>
                    {ytEmbed ? (
                      <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-200 bg-black">
                        <iframe
                          src={ytEmbed}
                          title={mat.title}
                          className="w-full h-full"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      mat.url && (
                        <a
                          href={mat.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-hbs-blue-soft text-hbs-blue-deep font-bold text-sm hover:bg-hbs-blue-light"
                        >
                          <ExternalLink className="w-4 h-4" /> Video öffnen
                        </a>
                      )
                    )}
                  </>
                )}

                {mat.type === 'link' && mat.url && (
                  <a
                    href={mat.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-hbs-blue-soft text-hbs-blue-deep font-bold text-sm hover:bg-hbs-blue-light"
                  >
                    <ExternalLink className="w-4 h-4" /> Link im neuen Tab öffnen
                  </a>
                )}

                {(mat.type === 'pdf' || mat.type === 'file') && mat.fileRef && (
                  <HbsButton
                    variant="secondary"
                    onClick={() =>
                      setPreviewState({
                        title: mat.title,
                        fileRef: mat.fileRef,
                      })
                    }
                  >
                    <Eye className="w-4 h-4" /> {mat.fileRef.name} öffnen
                  </HbsButton>
                )}

                {/* Aktionen je Material: Datei, Foto, Direkt-Textantwort + Musterlösung */}
                {(mat.allowSubmission || mat.solution?.enabled) && (
                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {mat.allowSubmission && (
                        <>
                          <label className="min-h-[44px] px-3.5 rounded-xl bg-hbs-blue hover:bg-hbs-blue-deep text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors">
                            {uploadingKey === matKey ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Upload className="w-4 h-4" />
                            )}
                            <span>Datei hochladen</span>
                            <input
                              type="file"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  handleFileUpload('material', mat.id, mat.title, f);
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>

                          <label className="min-h-[44px] px-3.5 rounded-xl border border-hbs-blue/35 bg-hbs-blue-soft hover:bg-hbs-blue-light text-hbs-blue-deep text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors">
                            <Camera className="w-4 h-4" />
                            <span>Heft / Foto</span>
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  handleFileUpload('material', mat.id, mat.title, f);
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>

                          <HbsButton
                            variant="secondary"
                            onClick={() =>
                              setOpenTextBoxKey((cur) =>
                                cur === matKey ? null : matKey
                              )
                            }
                          >
                            <PenLine className="w-4 h-4" /> Textantwort
                          </HbsButton>
                        </>
                      )}

                      {mat.solution?.enabled && (
                        <>
                          {solState.visible ? (
                            <HbsButton
                              variant="teal"
                              onClick={() => setSolutionModalMat(mat)}
                            >
                              <Eye className="w-4 h-4" /> Musterlösung ansehen
                            </HbsButton>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-hbs-slate-muted text-xs font-bold inline-flex items-center gap-1.5">
                                <Lock className="w-4 h-4" />
                                <span>
                                  Musterlösung: {visibilityHint(solState.reasonKey)}
                                </span>
                              </div>
                              {solState.reasonKey === 'needs_teacher_release' &&
                                (() => {
                                  const alreadyRequested = unlockRequests.some(
                                    (r) =>
                                      !r.resolved &&
                                      r.targetType === 'solution' &&
                                      r.targetId === mat.id
                                  );
                                  return alreadyRequested ? (
                                    <HbsBadge
                                      label="Freigabe angefragt ✓"
                                      variant="amber"
                                    />
                                  ) : (
                                    <HbsButton
                                      variant="action"
                                      onClick={() =>
                                        onRequestUnlock({
                                          targetType: 'solution',
                                          targetId: mat.id,
                                          targetLabel: `Musterlösung: ${mat.title}`,
                                        })
                                      }
                                    >
                                      Freigabe anfragen
                                    </HbsButton>
                                  );
                                })()}
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {openTextBoxKey === matKey && (
                      <div className="p-3 rounded-xl bg-hbs-bg border border-hbs-blue/25 space-y-2">
                        <textarea
                          rows={3}
                          value={textAnswerDrafts[matKey] || ''}
                          onChange={(e) =>
                            setTextAnswerDrafts((prev) => ({
                              ...prev,
                              [matKey]: e.target.value,
                            }))
                          }
                          placeholder="Schreibe deine Lösung oder Begründung direkt hier hinein …"
                          className="w-full p-2.5 rounded-xl border border-hbs-slate-border bg-white text-sm"
                        />
                        <div className="flex justify-end gap-2">
                          <HbsButton
                            variant="secondary"
                            onClick={() => setOpenTextBoxKey(null)}
                          >
                            Abbrechen
                          </HbsButton>
                          <HbsButton
                            variant="teal"
                            disabled={!(textAnswerDrafts[matKey] || '').trim()}
                            onClick={() =>
                              handleTextSubmit('material', mat.id, mat.title)
                            }
                          >
                            Antwort abgeben
                          </HbsButton>
                        </div>
                      </div>
                    )}

                    {renderSubmissionList(matSubs)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Teilaufgaben & Schwierigkeitseinschätzung */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted">
            {module.subtasks.length > 0 ? 'Teilaufgaben' : 'Bearbeitung & Abschluss'}
          </h4>
          {enableDifficultyReflection && (
            <span className="text-[11px] font-semibold text-hbs-slate-muted">
              Schwierigkeitsindex = persönliche Einschätzung, keine Note
            </span>
          )}
        </div>

        {module.subtasks.map((st) => {
          const checked = Boolean(
            moduleState?.completedSubtaskIds?.includes(st.id)
          );
          const rating = moduleState?.difficultyRatings?.[st.id];
          const stSubs = submissions.filter(
            (s) =>
              s.moduleId === module.id &&
              s.targetType === 'subtask' &&
              s.targetId === st.id
          );
          const stKey = `subtask_${st.id}`;

          return (
            <div
              key={st.id}
              className={`p-3.5 rounded-xl border transition-colors space-y-2.5 ${
                checked
                  ? 'bg-hbs-teal-light/35 border-hbs-teal/35'
                  : 'bg-white border-hbs-slate-border'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onToggleSubtask(st.id)}
                  className="flex items-center gap-3 text-left min-h-[44px] flex-1"
                >
                  <span
                    className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? 'bg-hbs-teal border-hbs-teal text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {checked && <Check className="w-4 h-4" />}
                  </span>
                  <span
                    className={`text-sm sm:text-base font-bold ${
                      checked
                        ? 'text-hbs-teal-deep line-through decoration-hbs-teal/50'
                        : 'text-hbs-slate-dark'
                    }`}
                  >
                    {st.title}
                  </span>
                </button>

                {st.allowSubmission && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="min-h-[40px] px-3 rounded-xl border border-hbs-blue/30 bg-hbs-blue-soft/60 text-hbs-blue-deep text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      {uploadingKey === stKey ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>Datei</span>
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFileUpload('subtask', st.id, st.title, f);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <label className="min-h-[40px] px-3 rounded-xl border border-hbs-blue/30 bg-white text-hbs-blue-deep text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      <Camera className="w-3.5 h-3.5" />
                      <span>Foto</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFileUpload('subtask', st.id, st.title, f);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenTextBoxKey((cur) => (cur === stKey ? null : stKey))
                      }
                      className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-hbs-slate text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-50"
                    >
                      <PenLine className="w-3.5 h-3.5" /> Text
                    </button>
                  </div>
                )}
              </div>

              {openTextBoxKey === stKey && (
                <div className="pl-0 sm:pl-9 p-3 rounded-xl bg-hbs-bg border border-hbs-blue/25 space-y-2">
                  <textarea
                    rows={2}
                    value={textAnswerDrafts[stKey] || ''}
                    onChange={(e) =>
                      setTextAnswerDrafts((prev) => ({
                        ...prev,
                        [stKey]: e.target.value,
                      }))
                    }
                    placeholder="Antwort zu dieser Teilaufgabe …"
                    className="w-full p-2.5 rounded-xl border border-hbs-slate-border bg-white text-sm"
                  />
                  <div className="flex justify-end gap-2">
                    <HbsButton
                      variant="secondary"
                      onClick={() => setOpenTextBoxKey(null)}
                    >
                      Abbrechen
                    </HbsButton>
                    <HbsButton
                      variant="teal"
                      disabled={!(textAnswerDrafts[stKey] || '').trim()}
                      onClick={() => handleTextSubmit('subtask', st.id, st.title)}
                    >
                      Abgeben
                    </HbsButton>
                  </div>
                </div>
              )}

              {stSubs.length > 0 && (
                <div className="pl-0 sm:pl-9">{renderSubmissionList(stSubs)}</div>
              )}

              {enableDifficultyReflection && (
                <div className="pl-0 sm:pl-9 pt-1 space-y-1.5">
                  <div className="text-xs font-semibold text-hbs-slate-muted">
                    Wie schwierig war diese Teilaufgabe für dich?{' '}
                    {isDecisionSource && '(für Weiterweg erforderlich)'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {([1, 2, 3, 4, 5] as DifficultyRatingValue[]).map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onRateDifficulty(st.id, val)}
                        className={`min-h-[38px] px-2.5 rounded-lg text-xs font-bold border transition-all ${
                          rating === val
                            ? 'bg-hbs-blue text-white border-hbs-blue shadow-xs'
                            : 'bg-slate-50 text-hbs-slate border-slate-200 hover:bg-hbs-blue-soft'
                        }`}
                      >
                        {DIFFICULTY_LABELS[val]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {module.subtasks.length === 0 &&
          enableDifficultyReflection &&
          module.allowModuleDifficultyRating !== false && (
            <div className="p-4 rounded-xl bg-white border border-hbs-slate-border space-y-2">
              <div className="text-xs sm:text-sm font-bold text-hbs-slate-dark">
                Wie schwierig war dieser Baustein insgesamt für dich?
              </div>
              <div className="flex flex-wrap gap-1.5">
                {([1, 2, 3, 4, 5] as DifficultyRatingValue[]).map((val) => {
                  const active =
                    moduleState?.difficultyRatings?.['__module__'] === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onRateDifficulty('__module__', val)}
                      className={`min-h-[40px] px-3 rounded-lg text-xs font-bold border transition-all ${
                        active
                          ? 'bg-hbs-blue text-white border-hbs-blue'
                          : 'bg-slate-50 text-hbs-slate border-slate-200 hover:bg-hbs-blue-soft'
                      }`}
                    >
                      {DIFFICULTY_LABELS[val]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
      </div>

      {/* Aktionsleiste: Alles erledigt + Tipp + Nächster Baustein */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-3">
          <HbsButton
            variant={moduleState?.markedAllDone ? 'secondary' : 'teal'}
            size="lg"
            onClick={onToggleAllDone}
          >
            <CheckCircle2 className="w-5 h-5" />
            {moduleState?.markedAllDone
              ? '„Alles erledigt“ wieder aufheben'
              : 'Alles erledigt (100 %)'}
          </HbsButton>

          {module.tip && (
            <HbsButton
              variant="action"
              size="lg"
              onClick={() => setShowTipModal(true)}
            >
              <Lightbulb className="w-5 h-5" /> Tipp anzeigen
            </HbsButton>
          )}
        </div>

        {nextModuleTitle &&
          onGoToNextModule &&
          statusInfo.status === 'completed' && (
            <HbsButton variant="primary" size="lg" onClick={onGoToNextModule}>
              <span className="truncate max-w-[220px]">
                Weiter: {nextModuleTitle}
              </span>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </HbsButton>
          )}
      </div>

      {/* Lernziel-Check */}
      {module.learningGoal && (
        <div className="p-4 rounded-2xl bg-white border border-hbs-slate-border space-y-2.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted">
            Lernziel-Check zum Abschluss
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { value: 'can_do' as GoalCheckValue, label: 'Kann ich' },
                { value: 'partially' as GoalCheckValue, label: 'Teilweise' },
                { value: 'not_yet' as GoalCheckValue, label: 'Noch nicht' },
              ] as const
            ).map((opt) => {
              const active = moduleState?.goalCheck === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onSetGoalCheck(opt.value)}
                  className={`min-h-[44px] px-4 rounded-xl border text-sm font-bold transition-all ${
                    active
                      ? 'bg-hbs-teal text-white border-hbs-teal shadow-xs'
                      : 'bg-slate-50 text-hbs-slate border-slate-200 hover:bg-hbs-teal-light/50'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Persönliche Notizen */}
      <div className="p-4 rounded-2xl bg-white border border-hbs-slate-border space-y-2">
        <button
          type="button"
          onClick={() => setShowNotes((v) => !v)}
          className="w-full min-h-[40px] flex items-center justify-between text-left"
        >
          <span className="inline-flex items-center gap-2 text-sm font-extrabold text-hbs-slate-dark">
            <StickyNote className="w-4 h-4 text-hbs-amber" />
            Persönliche Notizen (nur für dich sichtbar)
          </span>
          <span className="text-xs font-bold text-hbs-blue">
            {showNotes ? 'Ausblenden' : 'Notiz schreiben'}
          </span>
        </button>

        {showNotes && (
          <textarea
            rows={3}
            value={noteDraft}
            onChange={(e) => {
              setNoteDraft(e.target.value);
              onUpdatePersonalNote(e.target.value);
            }}
            placeholder="Eigene Gedanken, Merksätze oder offene Fragen für später notieren …"
            className="w-full p-3 rounded-xl border border-slate-200 bg-hbs-bg-paper text-sm text-hbs-slate focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
          />
        )}
      </div>

      {/* Tipp-Modal */}
      {module.tip && (
        <HbsModal
          isOpen={showTipModal}
          onClose={() => setShowTipModal(false)}
          title={module.tip.title || 'Tipp zum Baustein'}
          maxWidthClass="max-w-xl"
          footer={
            <HbsButton variant="secondary" onClick={() => setShowTipModal(false)}>
              Schließen
            </HbsButton>
          }
        >
          {module.tip.contentType === 'text' && (
            <div className="p-4 rounded-xl bg-hbs-amber-light/50 border border-hbs-amber/30">
              <RichTextView content={module.tip.textContent || ''} />
            </div>
          )}
          {(module.tip.contentType === 'link' ||
            module.tip.contentType === 'video') &&
            module.tip.url && (
              <a
                href={module.tip.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-hbs-amber text-white font-bold text-sm"
              >
                <ExternalLink className="w-4 h-4" /> Tipp öffnen
              </a>
            )}
          {module.tip.fileRef && (
            <HbsButton
              variant="primary"
              onClick={() => {
                setShowTipModal(false);
                setPreviewState({
                  title: module.tip?.title || 'Tipp-Datei',
                  fileRef: module.tip?.fileRef,
                });
              }}
            >
              <Eye className="w-4 h-4" /> Tipp-Datei ansehen
            </HbsButton>
          )}
        </HbsModal>
      )}

      {/* Musterlösungs-Modal */}
      {solutionModalMat?.solution && (
        <HbsModal
          isOpen
          onClose={() => setSolutionModalMat(null)}
          title={`Musterlösung: ${solutionModalMat.title}`}
          maxWidthClass="max-w-2xl"
          footer={
            <HbsButton
              variant="secondary"
              onClick={() => setSolutionModalMat(null)}
            >
              Schließen
            </HbsButton>
          }
        >
          {solutionModalMat.solution.contentType === 'text' && (
            <div className="p-4 rounded-xl bg-hbs-teal-light/40 border border-hbs-teal/30">
              <RichTextView content={solutionModalMat.solution.textContent || ''} />
            </div>
          )}
          {solutionModalMat.solution.contentType === 'link' &&
            solutionModalMat.solution.url && (
              <a
                href={solutionModalMat.solution.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-hbs-teal text-white font-bold text-sm"
              >
                <ExternalLink className="w-4 h-4" /> Lösung öffnen
              </a>
            )}
          {solutionModalMat.solution.fileRef && (
            <HbsButton
              variant="teal"
              onClick={() => {
                const ref = solutionModalMat.solution?.fileRef;
                const t = `Musterlösung: ${solutionModalMat.title}`;
                setSolutionModalMat(null);
                if (ref) setPreviewState({ title: t, fileRef: ref });
              }}
            >
              <Eye className="w-4 h-4" /> Lösungsdatei öffnen
            </HbsButton>
          )}
        </HbsModal>
      )}

      <FilePreviewModal
        isOpen={Boolean(previewState)}
        onClose={() => setPreviewState(null)}
        title={previewState?.title || 'Vorschau'}
        fileRef={previewState?.fileRef}
        externalUrl={previewState?.externalUrl}
        textContent={previewState?.textContent}
        resolveFileUrl={resolveFileUrl}
      />
    </div>
  );
};
