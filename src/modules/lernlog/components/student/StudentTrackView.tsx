import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  GitBranch,
  GitFork,
  Lock,
  MessageSquare,
} from 'lucide-react';
import {
  DifficultyRatingValue,
  GoalCheckValue,
  LearningPlanGoal,
  LearningTrack,
  LernLogUser,
  ModuleStudentState,
  StoredFileRef,
  StudentSubmission,
  StudentTrackProgress,
  TrackReleaseConfig,
  UnlockRequest,
} from '../../types/lernlog';
import {
  EvaluatedModuleEntry,
  evaluateTrackForStudent,
} from '../../engine/progressEngine';
import { createId } from '../../utils/studentCode';
import { HbsBadge, HbsButton, HbsCard } from '../ui/HbsUi';
import { LevelBadge } from '../ui/LevelBadge';
import { StudentModuleWorkspace } from './StudentModuleWorkspace';

interface StudentTrackViewProps {
  track: LearningTrack;
  user: LernLogUser;
  progress?: StudentTrackProgress;
  releaseConfig?: TrackReleaseConfig;
  onBack: () => void;
  onSaveProgress: (updated: StudentTrackProgress, immediate?: boolean) => Promise<void>;
  onUploadFile: (
    file: File,
    scope: 'submissions'
  ) => Promise<StoredFileRef>;
  onDeleteFile: (fileRef: StoredFileRef) => Promise<void>;
  resolveFileUrl: (fileRef: StoredFileRef) => Promise<string | null>;
}

function emptyModuleState(): ModuleStudentState {
  return {
    openedAt: Date.now(),
    completedSubtaskIds: [],
    markedAllDone: false,
    difficultyRatings: {},
  };
}

export const StudentTrackView: React.FC<StudentTrackViewProps> = ({
  track,
  user,
  progress,
  releaseConfig,
  onBack,
  onSaveProgress,
  onUploadFile,
  onDeleteFile,
  resolveFileUrl,
}) => {
  const evaluation = useMemo(
    () => evaluateTrackForStudent(track, progress),
    [track, progress]
  );

  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(() => {
    const firstUnlocked = evaluation.relevantModules.find(
      (m) => m.unlockState === 'unlocked'
    );
    return firstUnlocked?.module.id || null;
  });

  const [showPlanCard, setShowPlanCard] = useState(
    Boolean(progress?.learningPlanGoal?.goalText || progress?.learningPlanGoal?.coachingNote)
  );
  const [goalTextDraft, setGoalTextDraft] = useState(
    progress?.learningPlanGoal?.goalText || ''
  );
  const [goalDateDraft, setGoalDateDraft] = useState(
    progress?.learningPlanGoal?.targetDate || ''
  );
  const [goalReflectionDraft, setGoalReflectionDraft] = useState(
    progress?.learningPlanGoal?.reflection || ''
  );
  const [mobilePathOpen, setMobilePathOpen] = useState(false);

  useEffect(() => {
    setGoalTextDraft(progress?.learningPlanGoal?.goalText || '');
    setGoalDateDraft(progress?.learningPlanGoal?.targetDate || '');
    setGoalReflectionDraft(progress?.learningPlanGoal?.reflection || '');
  }, [progress?.id, progress?.learningPlanGoal?.goalText, progress?.learningPlanGoal?.targetDate, progress?.learningPlanGoal?.reflection]);

  useEffect(() => {
    if (!selectedModuleId) {
      const first = evaluation.relevantModules.find(
        (m) => m.unlockState === 'unlocked'
      );
      if (first) setSelectedModuleId(first.module.id);
    }
  }, [evaluation.relevantModules, selectedModuleId]);

  const ensureProgress = (): StudentTrackProgress => {
    if (progress) return progress;
    const classId = user.classId || '7a';
    const studentCode = user.studentCode || 'GAST';
    return {
      id: `${track.id}__${classId}__${studentCode}`,
      trackId: track.id,
      classId,
      studentCode,
      studentName: user.displayName,
      moduleStates: {},
      choiceSelections: {},
      submissions: [],
      updatedAt: Date.now(),
    };
  };

  const openModule = async (entry: EvaluatedModuleEntry) => {
    if (entry.unlockState !== 'unlocked') return;
    setSelectedModuleId(entry.module.id);
    const base = ensureProgress();
    if (!base.moduleStates[entry.module.id]?.openedAt) {
      const updated: StudentTrackProgress = {
        ...base,
        moduleStates: {
          ...base.moduleStates,
          [entry.module.id]: {
            ...(base.moduleStates[entry.module.id] || emptyModuleState()),
            openedAt: Date.now(),
          },
        },
        updatedAt: Date.now(),
      };
      await onSaveProgress(updated, false);
    }
  };

  const selectChoiceOption = async (
    choiceGroupId: string,
    optionId: string,
    canSwitchFreely: boolean
  ) => {
    const base = ensureProgress();
    const currentChoice = base.choiceSelections[choiceGroupId];
    if (currentChoice === optionId) {
      setSelectedModuleId(optionId);
      return;
    }
    if (currentChoice && !canSwitchFreely) {
      const ok = window.confirm(
        'Du hast in deiner bisherigen Wahlaufgabe bereits begonnen. Möchtest du trotzdem zu der anderen Option wechseln?'
      );
      if (!ok) return;
    }
    const updated: StudentTrackProgress = {
      ...base,
      choiceSelections: {
        ...base.choiceSelections,
        [choiceGroupId]: optionId,
      },
      moduleStates: {
        ...base.moduleStates,
        [optionId]: {
          ...(base.moduleStates[optionId] || emptyModuleState()),
          openedAt: base.moduleStates[optionId]?.openedAt || Date.now(),
        },
      },
      updatedAt: Date.now(),
    };
    await onSaveProgress(updated, true);
    setSelectedModuleId(optionId);
  };

  const activeEntry = evaluation.relevantModules.find(
    (m) => m.module.id === selectedModuleId && m.unlockState === 'unlocked'
  );

  const mutateActiveModuleState = async (
    updater: (cur: ModuleStudentState) => ModuleStudentState,
    immediate = false
  ) => {
    if (!activeEntry) return;
    const base = ensureProgress();
    const current = base.moduleStates[activeEntry.module.id] || emptyModuleState();
    const nextState = updater({
      ...current,
      openedAt: current.openedAt || Date.now(),
      completedSubtaskIds: [...current.completedSubtaskIds],
      difficultyRatings: { ...current.difficultyRatings },
    });
    const updated: StudentTrackProgress = {
      ...base,
      moduleStates: {
        ...base.moduleStates,
        [activeEntry.module.id]: nextState,
      },
      updatedAt: Date.now(),
    };
    await onSaveProgress(updated, immediate);
  };

  const handleUploadSubmission = async (params: {
    targetType: 'material' | 'subtask' | 'module';
    targetId: string;
    targetLabel: string;
    file: File;
  }) => {
    if (!activeEntry) return;
    const fileRef = await onUploadFile(params.file, 'submissions');
    const base = ensureProgress();
    const newSub: StudentSubmission = {
      id: createId('sub'),
      moduleId: activeEntry.module.id,
      targetType: params.targetType,
      targetId: params.targetId,
      targetLabel: params.targetLabel,
      submissionKind: 'file',
      fileRef,
      submittedAt: Date.now(),
      seenByTeacher: false,
    };
    const updated: StudentTrackProgress = {
      ...base,
      moduleStates: {
        ...base.moduleStates,
        [activeEntry.module.id]: {
          ...(base.moduleStates[activeEntry.module.id] || emptyModuleState()),
          openedAt:
            base.moduleStates[activeEntry.module.id]?.openedAt || Date.now(),
        },
      },
      submissions: [newSub, ...base.submissions],
      updatedAt: Date.now(),
    };
    await onSaveProgress(updated, true);
  };

  const handleSubmitTextAnswer = async (params: {
    targetType: 'material' | 'subtask' | 'module';
    targetId: string;
    targetLabel: string;
    textAnswer: string;
  }) => {
    if (!activeEntry) return;
    const base = ensureProgress();
    const newSub: StudentSubmission = {
      id: createId('sub'),
      moduleId: activeEntry.module.id,
      targetType: params.targetType,
      targetId: params.targetId,
      targetLabel: params.targetLabel,
      submissionKind: 'text',
      textAnswer: params.textAnswer,
      submittedAt: Date.now(),
      seenByTeacher: false,
    };
    const updated: StudentTrackProgress = {
      ...base,
      moduleStates: {
        ...base.moduleStates,
        [activeEntry.module.id]: {
          ...(base.moduleStates[activeEntry.module.id] || emptyModuleState()),
          openedAt:
            base.moduleStates[activeEntry.module.id]?.openedAt || Date.now(),
        },
      },
      submissions: [newSub, ...base.submissions],
      updatedAt: Date.now(),
    };
    await onSaveProgress(updated, true);
  };

  const handleDeleteSubmission = async (submissionId: string) => {
    const base = ensureProgress();
    const target = base.submissions.find((s) => s.id === submissionId);
    if (target?.fileRef) {
      await onDeleteFile(target.fileRef);
    }
    const updated: StudentTrackProgress = {
      ...base,
      submissions: base.submissions.filter((s) => s.id !== submissionId),
      updatedAt: Date.now(),
    };
    await onSaveProgress(updated, true);
  };

  const nextUnlockedEntry = useMemo(() => {
    if (!activeEntry) return undefined;
    const idx = evaluation.relevantModules.findIndex(
      (m) => m.module.id === activeEntry.module.id
    );
    if (idx < 0) return undefined;
    return evaluation.relevantModules
      .slice(idx + 1)
      .find((m) => m.unlockState === 'unlocked');
  }, [activeEntry, evaluation.relevantModules]);

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <HbsButton variant="secondary" onClick={onBack}>
            <ArrowLeft className="w-4 h-4" /> Alle Lernstrecken
          </HbsButton>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <HbsBadge label={track.subject} variant="blue" />
              <HbsBadge
                label={
                  track.mode === 'stationsarbeit' ? 'Stationsarbeiten' : 'Lerntheke'
                }
                variant="teal"
              />
            </div>
            <h2 className="text-lg sm:text-2xl font-black text-hbs-slate-dark mt-0.5">
              {track.title}
            </h2>
          </div>
        </div>

        <div className="min-w-[200px] bg-white px-4 py-2.5 rounded-2xl border border-hbs-slate-border space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-hbs-slate">
            <span>Gesamtfortschritt</span>
            <span className="text-hbs-teal-deep font-black">
              {evaluation.overallPercent} %
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-hbs-teal rounded-full transition-all duration-300"
              style={{ width: `${evaluation.overallPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Klappbare Mobile-Navigation (< lg) */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePathOpen((v) => !v)}
          className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-white border border-hbs-slate-border shadow-hbs-card flex items-center justify-between gap-2 text-left"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-hbs-blue">
              Lernpfad ({evaluation.completedRelevantCount}/{evaluation.totalRelevantCount} erledigt)
            </div>
            <div className="text-sm font-black text-hbs-slate-dark truncate">
              {activeEntry?.module.title || 'Baustein auswählen'}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-hbs-blue shrink-0">
            {mobilePathOpen ? (
              <>
                Zuklappen <ChevronUp className="w-4 h-4" />
              </>
            ) : (
              <>
                Pfad öffnen <ChevronDown className="w-4 h-4" />
              </>
            )}
          </span>
        </button>
      </div>

      {/* Main Split: Lernpfad Sidebar + Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          className={`lg:col-span-4 xl:col-span-4 space-y-3 ${
            mobilePathOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <HbsCard className="p-4 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted">
              Dein Lernweg
            </h3>

            <div className="relative pl-5 space-y-3 before:content-[''] before:absolute before:left-[9px] before:top-3 before:bottom-3 before:w-0.5 before:bg-hbs-slate-border">

            {evaluation.nodes.map((evNode, idx) => {
              if (evNode.node.kind === 'module') {
                const entry = evNode.modules[0];
                const isSelected = selectedModuleId === entry.module.id;
                const locked = entry.unlockState === 'locked';
                return (
                  <button
                    key={evNode.node.id}
                    type="button"
                    disabled={locked}
                    onClick={() => openModule(entry)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all min-h-[56px] flex items-start gap-3 ${
                      locked
                        ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                        : isSelected
                        ? 'bg-hbs-blue-soft border-hbs-blue ring-2 ring-hbs-blue/20'
                        : 'bg-white border-hbs-slate-border hover:bg-slate-50'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {locked ? (
                        <Lock className="w-5 h-5 text-slate-400" />
                      ) : entry.statusInfo.status === 'completed' ? (
                        <CheckCircle2 className="w-5 h-5 text-hbs-teal" />
                      ) : (
                        <Circle
                          className={`w-5 h-5 ${
                            entry.statusInfo.status === 'in_progress'
                              ? 'text-hbs-blue'
                              : 'text-slate-300'
                          }`}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-hbs-slate-muted">
                          Schritt {idx + 1}
                        </span>
                        <LevelBadge level={entry.module.levelTag} compact />
                      </div>
                      <div className="text-sm font-extrabold text-hbs-slate-dark truncate">
                        {entry.module.title}
                      </div>
                      <div className="text-xs text-hbs-slate-muted mt-0.5">
                        {locked
                          ? 'Noch gesperrt'
                          : entry.statusInfo.awaitingTeacherConfirmation
                          ? 'Wartet auf Gegenprüfung'
                          : entry.statusInfo.status === 'completed'
                          ? 'Erledigt · 100 %'
                          : entry.statusInfo.status === 'in_progress'
                          ? `In Bearbeitung · ${entry.statusInfo.percent} %`
                          : 'Nicht begonnen'}
                      </div>
                    </div>
                  </button>
                );
              }

              if (evNode.node.kind === 'choice_group') {
                const group = evNode.node;
                const locked = evNode.unlockState === 'locked';
                return (
                  <div
                    key={group.id}
                    className={`p-3.5 rounded-xl border space-y-2.5 ${
                      locked
                        ? 'bg-slate-50 border-slate-200 opacity-60'
                        : 'bg-hbs-amber-light/40 border-hbs-amber/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-hbs-amber-dark uppercase">
                        <GitFork className="w-4 h-4" />
                        {group.prompt}
                      </span>
                      {locked && <Lock className="w-4 h-4 text-slate-400" />}
                    </div>

                    <div className="space-y-2">
                      {evNode.modules.map((optEntry) => {
                        const isChosen = optEntry.isChosenOption;
                        const isExcluded =
                          optEntry.unlockState === 'excluded_alternative';
                        const isSelected = selectedModuleId === optEntry.module.id;
                        return (
                          <button
                            key={optEntry.module.id}
                            type="button"
                            disabled={locked}
                            onClick={() =>
                              selectChoiceOption(
                                group.id,
                                optEntry.module.id,
                                Boolean(evNode.canSwitchChoiceFreely)
                              )
                            }
                            className={`w-full text-left p-3 rounded-xl border transition-all min-h-[48px] ${
                              isSelected
                                ? 'bg-white border-hbs-blue ring-2 ring-hbs-blue/25'
                                : isChosen
                                ? 'bg-white border-hbs-teal'
                                : isExcluded
                                ? 'bg-white/60 border-slate-200 opacity-70 hover:opacity-100'
                                : 'bg-white border-hbs-amber/40 hover:bg-hbs-amber-light/40'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs sm:text-sm font-extrabold text-hbs-slate-dark">
                                {optEntry.module.title}
                              </span>
                              {isChosen && (
                                <HbsBadge label="Gewählt" variant="teal" />
                              )}
                            </div>
                            <div className="text-[11px] text-hbs-slate-muted mt-0.5">
                              {isExcluded
                                ? 'Nicht gewählt (zählt nicht als offen)'
                                : isChosen
                                ? optEntry.statusInfo.status === 'completed'
                                  ? 'Erledigt · 100 %'
                                  : `In Bearbeitung · ${optEntry.statusInfo.percent} %`
                                : 'Tippen zum Auswählen'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              // adaptive_branch
              const branch = evNode.node;
              const res = evNode.branchResolution;
              return (
                <div
                  key={branch.id}
                  className="p-3.5 rounded-xl border border-hbs-teal/35 bg-hbs-teal-light/30 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-hbs-teal-deep uppercase">
                      <GitBranch className="w-4 h-4" />
                      {branch.title}
                    </span>
                    {res?.state === 'pending' && (
                      <Lock className="w-4 h-4 text-slate-400" />
                    )}
                  </div>

                  {res?.state === 'pending' ? (
                    <p className="text-xs text-hbs-slate-muted">
                      Schließe den vorherigen Entscheidungspunkt ab und gib deine Schwierigkeitseinschätzung ab, um deinen Weg freizuschalten.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {evNode.modules.map((bEntry) => {
                        const isExcluded =
                          bEntry.unlockState === 'excluded_alternative';
                        const isLocked = bEntry.unlockState === 'locked';
                        const isSelected = selectedModuleId === bEntry.module.id;
                        if (isExcluded) {
                          return (
                            <div
                              key={bEntry.module.id}
                              className="p-2.5 rounded-lg bg-white/50 border border-slate-200 text-[11px] text-hbs-slate-muted flex items-center justify-between"
                            >
                              <span className="truncate">{bEntry.module.title}</span>
                              <span>Anderer Weg</span>
                            </div>
                          );
                        }
                        return (
                          <button
                            key={bEntry.module.id}
                            type="button"
                            disabled={isLocked}
                            onClick={() => openModule(bEntry)}
                            className={`w-full text-left p-3 rounded-xl border transition-all min-h-[48px] ${
                              isSelected
                                ? 'bg-white border-hbs-blue ring-2 ring-hbs-blue/25'
                                : 'bg-white border-hbs-teal/40 hover:bg-hbs-teal-light/30'
                            }`}
                          >
                            <div className="text-[11px] font-extrabold text-hbs-teal-deep uppercase">
                              {bEntry.branchSide === 'below'
                                ? branch.belowLabel
                                : branch.atOrAboveLabel}
                            </div>
                            <div className="text-sm font-extrabold text-hbs-slate-dark">
                              {bEntry.module.title}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
            </div>
          </HbsCard>

          {/* #6 Persönlicher Lernplan / Zielvereinbarung */}
          <HbsCard className="p-4 space-y-3">
            <button
              type="button"
              onClick={() => setShowPlanCard((v) => !v)}
              className="w-full min-h-[40px] flex items-center justify-between text-left"
            >
              <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-hbs-blue-deep">
                <Calendar className="w-4 h-4 text-hbs-blue" />
                Mein Lern-Log & Ziel
              </span>
              <span className="text-xs font-bold text-hbs-blue">
                {showPlanCard ? 'Ausblenden' : 'Öffnen'}
              </span>
            </button>

            {showPlanCard && (
              <div className="space-y-3 pt-1 border-t border-slate-100">
                <div>
                  <label className="block text-[11px] font-bold text-hbs-slate-muted mb-1">
                    Mein Ziel-Datum
                  </label>
                  <input
                    type="date"
                    value={goalDateDraft}
                    onChange={(e) => setGoalDateDraft(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-hbs-slate-border text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-hbs-slate-muted mb-1">
                    Mein Vorhaben für diese Lernstrecke
                  </label>
                  <textarea
                    rows={2}
                    value={goalTextDraft}
                    onChange={(e) => setGoalTextDraft(e.target.value)}
                    placeholder="z. B. Bis Freitag Baustein 1 & 2 sicher abschließen"
                    className="w-full p-2.5 rounded-xl border border-hbs-slate-border text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-hbs-slate-muted mb-1">
                    Kurze Zwischenreflexion (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={goalReflectionDraft}
                    onChange={(e) => setGoalReflectionDraft(e.target.value)}
                    placeholder="Was klappt gut? Wobei brauche ich Hilfe?"
                    className="w-full p-2.5 rounded-xl border border-hbs-slate-border text-xs sm:text-sm"
                  />
                </div>

                {progress?.learningPlanGoal?.coachingNote && (
                  <div className="p-2.5 rounded-xl bg-hbs-teal-light/50 border border-hbs-teal/25 text-xs text-hbs-slate-dark flex items-start gap-2">
                    <MessageSquare className="w-4 h-4 text-hbs-teal shrink-0 mt-0.5" />
                    <div>
                      <span className="font-extrabold text-hbs-teal-deep">
                        Coaching-Hinweis:{' '}
                      </span>
                      {progress.learningPlanGoal.coachingNote}
                    </div>
                  </div>
                )}

                <HbsButton
                  variant="secondary"
                  className="w-full"
                  onClick={async () => {
                    const base = ensureProgress();
                    const nextGoal: LearningPlanGoal = {
                      targetDate: goalDateDraft || undefined,
                      goalText: goalTextDraft.trim(),
                      reflection: goalReflectionDraft.trim() || undefined,
                      coachingNote: base.learningPlanGoal?.coachingNote,
                      updatedAt: Date.now(),
                    };
                    await onSaveProgress(
                      {
                        ...base,
                        learningPlanGoal: nextGoal,
                        updatedAt: Date.now(),
                      },
                      true
                    );
                  }}
                >
                  Lernziel speichern
                </HbsButton>
              </div>
            )}
          </HbsCard>
        </div>

        {/* Workspace rechts */}
        <div className="lg:col-span-8 xl:col-span-8">
          {activeEntry ? (
            <StudentModuleWorkspace
              module={activeEntry.module}
              moduleState={progress?.moduleStates?.[activeEntry.module.id]}
              statusInfo={activeEntry.statusInfo}
              submissions={progress?.submissions || []}
              releaseConfig={releaseConfig}
              unlockRequests={progress?.unlockRequests || []}
              helpRequest={progress?.helpRequest}
              studentCode={user.studentCode || ''}
              enableDifficultyReflection={track.enableDifficultyReflection}
              isDecisionSource={activeEntry.isDecisionSource}
              nextModuleTitle={nextUnlockedEntry?.module.title}
              onGoToNextModule={
                nextUnlockedEntry
                  ? () => {
                      openModule(nextUnlockedEntry);
                      setMobilePathOpen(false);
                    }
                  : undefined
              }
              onToggleSubtask={(subtaskId) => {
                mutateActiveModuleState((cur) => {
                  const exists = cur.completedSubtaskIds.includes(subtaskId);
                  return {
                    ...cur,
                    markedAllDone: exists ? false : cur.markedAllDone,
                    completedSubtaskIds: exists
                      ? cur.completedSubtaskIds.filter((id) => id !== subtaskId)
                      : [...cur.completedSubtaskIds, subtaskId],
                  };
                }, true);
              }}
              onToggleAllDone={() => {
                mutateActiveModuleState(
                  (cur) => ({
                    ...cur,
                    markedAllDone: !cur.markedAllDone,
                  }),
                  true
                );
              }}
              onRateDifficulty={(key, value: DifficultyRatingValue) => {
                mutateActiveModuleState(
                  (cur) => ({
                    ...cur,
                    difficultyRatings: {
                      ...cur.difficultyRatings,
                      [key]: value,
                    },
                  }),
                  true
                );
              }}
              onSetGoalCheck={(value: GoalCheckValue) => {
                mutateActiveModuleState(
                  (cur) => ({ ...cur, goalCheck: value }),
                  true
                );
              }}
              onUpdatePersonalNote={(note: string) => {
                mutateActiveModuleState(
                  (cur) => ({ ...cur, personalNote: note }),
                  false
                );
              }}
              onRequestUnlock={async ({ targetType, targetId, targetLabel }) => {
                if (!activeEntry) return;
                const base = ensureProgress();
                const existing = base.unlockRequests || [];
                const already = existing.some(
                  (r) =>
                    !r.resolved &&
                    r.targetType === targetType &&
                    r.targetId === targetId
                );
                if (already) return;
                const req: UnlockRequest = {
                  id: createId('req'),
                  targetType,
                  moduleId: activeEntry.module.id,
                  targetId,
                  targetLabel,
                  requestedAt: Date.now(),
                  resolved: false,
                };
                await onSaveProgress(
                  {
                    ...base,
                    unlockRequests: [req, ...existing],
                    updatedAt: Date.now(),
                  },
                  true
                );
              }}
              onToggleHelpRequest={async ({ active, message }) => {
                if (!activeEntry) return;
                const base = ensureProgress();
                await onSaveProgress(
                  {
                    ...base,
                    helpRequest: active
                      ? {
                          active: true,
                          moduleId: activeEntry.module.id,
                          moduleTitle: activeEntry.module.title,
                          message,
                          requestedAt: Date.now(),
                        }
                      : undefined,
                    updatedAt: Date.now(),
                  },
                  true
                );
              }}
              onUploadSubmission={handleUploadSubmission}
              onSubmitTextAnswer={handleSubmitTextAnswer}
              onDeleteSubmission={handleDeleteSubmission}
              resolveFileUrl={resolveFileUrl}
            />
          ) : (
            <HbsCard className="p-8 text-center space-y-2">
              <p className="text-base font-extrabold text-hbs-slate-dark">
                Wähle links einen freigeschalteten Lernbaustein aus
              </p>
              <p className="text-xs sm:text-sm text-hbs-slate-muted">
                Bei Wahlbausteinen wähle zuerst eine der angebotenen Optionen.
              </p>
            </HbsCard>
          )}
        </div>
      </div>
    </div>
  );
};
