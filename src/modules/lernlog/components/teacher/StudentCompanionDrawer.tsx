import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Eye,
  FileText,
  HandHelping,
  Lock,
  MessageSquare,
  Plus,
  Printer,
  ShieldAlert,
  Target,
  X,
} from 'lucide-react';
import {
  GoalCheckValue,
  LearningTrack,
  StoredFileRef,
  StudentSubmission,
  StudentTrackProgress,
} from '../../types/lernlog';
import {
  evaluateTrackForStudent,
  findModuleInTrack,
} from '../../engine/progressEngine';
import {
  loadFeedbackSnippets,
  saveFeedbackSnippets,
} from '../../utils/feedbackSnippets';
import { HbsBadge, HbsButton, HbsModal } from '../ui/HbsUi';
import { FilePreviewModal } from '../ui/FilePreviewModal';

export type CompanionTab = 'overview' | 'submissions' | 'coaching' | 'private';

interface StudentCompanionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  track: LearningTrack;
  progress: StudentTrackProgress | null;
  initialTab?: CompanionTab;
  filterModuleId?: string | null;
  onUpdateSubmission: (
    submissionId: string,
    patch: Partial<StudentSubmission>
  ) => Promise<void>;
  onSaveProgress: (updated: StudentTrackProgress) => Promise<void>;
  onOpenReport: () => void;
  resolveFileUrl: (ref: StoredFileRef) => Promise<string | null>;
}

const GOAL_CHECK_LABELS: Record<GoalCheckValue, string> = {
  can_do: 'Kann ich',
  partially: 'Teilweise',
  not_yet: 'Noch nicht',
};

export const StudentCompanionDrawer: React.FC<StudentCompanionDrawerProps> = ({
  isOpen,
  onClose,
  track,
  progress,
  initialTab = 'submissions',
  filterModuleId,
  onUpdateSubmission,
  onSaveProgress,
  onOpenReport,
  resolveFileUrl,
}) => {
  const [tab, setTab] = useState<CompanionTab>(initialTab);
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>(
    {}
  );
  const [snippets, setSnippets] = useState<string[]>(() =>
    loadFeedbackSnippets()
  );
  const [newSnippet, setNewSnippet] = useState('');
  const [showAddSnippet, setShowAddSnippet] = useState(false);

  const [coachingNoteDraft, setCoachingNoteDraft] = useState('');
  const [privateNoteDraft, setPrivateNoteDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [previewFile, setPreviewFile] = useState<{
    title: string;
    fileRef: StoredFileRef;
  } | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, progress?.id]);

  useEffect(() => {
    setCoachingNoteDraft(progress?.learningPlanGoal?.coachingNote || '');
    setPrivateNoteDraft(progress?.teacherPrivateNotes?.['__track__'] || '');
    setSavedNotice(null);
  }, [
    progress?.id,
    progress?.learningPlanGoal?.coachingNote,
    progress?.teacherPrivateNotes,
  ]);

  if (!progress) return null;

  const evalRes = evaluateTrackForStudent(track, progress);
  const submissions = progress.submissions.filter((s) =>
    filterModuleId ? s.moduleId === filterModuleId : true
  );
  const unseenCount = progress.submissions.filter((s) => !s.seenByTeacher).length;

  const confirmModules = (() => {
    const list: { id: string; title: string }[] = [];
    for (const node of track.nodes) {
      if (node.kind === 'module' && node.module.requireTeacherConfirmation) {
        list.push({ id: node.module.id, title: node.module.title });
      } else if (node.kind === 'choice_group') {
        node.options.forEach((o) => {
          if (o.requireTeacherConfirmation) list.push({ id: o.id, title: o.title });
        });
      } else if (node.kind === 'adaptive_branch') {
        [...node.belowBranch, ...node.atOrAboveBranch].forEach((m) => {
          if (m.requireTeacherConfirmation) list.push({ id: m.id, title: m.title });
        });
      }
    }
    return list;
  })();

  const handleAddSnippet = () => {
    const clean = newSnippet.trim();
    if (!clean) return;
    const next = snippets.includes(clean) ? snippets : [...snippets, clean];
    setSnippets(next);
    saveFeedbackSnippets(next);
    setNewSnippet('');
    setShowAddSnippet(false);
  };

  const handleRemoveSnippet = (snippet: string) => {
    const next = snippets.filter((s) => s !== snippet);
    setSnippets(next);
    saveFeedbackSnippets(next);
  };

  const toggleTeacherConfirmed = async (moduleId: string) => {
    const current = progress.teacherConfirmedModuleIds || [];
    const exists = current.includes(moduleId);
    const nextIds = exists
      ? current.filter((id) => id !== moduleId)
      : [...current, moduleId];
    const nextRequests = (progress.unlockRequests || []).map((r) =>
      r.targetType === 'module' && r.moduleId === moduleId && !exists
        ? { ...r, resolved: true, resolvedAt: Date.now() }
        : r
    );
    await onSaveProgress({
      ...progress,
      teacherConfirmedModuleIds: nextIds,
      unlockRequests: nextRequests,
      updatedAt: Date.now(),
    });
  };

  const saveCoachingNote = async () => {
    await onSaveProgress({
      ...progress,
      learningPlanGoal:
        progress.learningPlanGoal || coachingNoteDraft.trim()
          ? {
              targetDate: progress.learningPlanGoal?.targetDate,
              goalText: progress.learningPlanGoal?.goalText || '',
              reflection: progress.learningPlanGoal?.reflection,
              coachingNote: coachingNoteDraft.trim() || undefined,
              updatedAt: Date.now(),
            }
          : undefined,
      updatedAt: Date.now(),
    });
    setSavedNotice('Coaching-Hinweis gespeichert ✓');
    setTimeout(() => setSavedNotice(null), 2000);
  };

  const savePrivateNote = async () => {
    await onSaveProgress({
      ...progress,
      teacherPrivateNotes: {
        ...(progress.teacherPrivateNotes || {}),
        __track__: privateNoteDraft.trim(),
      },
      updatedAt: Date.now(),
    });
    setSavedNotice('Vertrauliche Notiz gespeichert ✓');
    setTimeout(() => setSavedNotice(null), 2000);
  };

  return (
    <HbsModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Lernbegleitung · ${progress.studentName}`}
      subtitle={`Klasse ${progress.classId} · Kürzel ${progress.studentCode} · Gesamtfortschritt ${evalRes.overallPercent} %`}
      maxWidthClass="max-w-4xl"
      footer={
        <>
          <HbsButton variant="secondary" onClick={onOpenReport}>
            <Printer className="w-4 h-4" /> Lernbericht drucken
          </HbsButton>
          <HbsButton variant="primary" onClick={onClose}>
            Schließen
          </HbsButton>
        </>
      }
    >
      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none touch-pan-x bg-slate-100 p-1 rounded-xl">
        {(
          [
            { key: 'overview' as CompanionTab, label: 'Übersicht & Check' },
            {
              key: 'submissions' as CompanionTab,
              label: `Abgaben (${submissions.length}${unseenCount > 0 ? ` · ${unseenCount} neu` : ''})`,
            },
            { key: 'coaching' as CompanionTab, label: 'Lernplan & Coaching' },
            { key: 'private' as CompanionTab, label: 'Vertrauliche Notiz' },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
              tab === t.key
                ? 'bg-white text-hbs-blue-deep shadow-xs'
                : 'text-hbs-slate-muted hover:text-hbs-slate-dark'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Aktives Hilfe-Signal */}
      {progress.helpRequest?.active && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs sm:text-sm text-rose-800 space-y-0.5">
            <div className="font-black inline-flex items-center gap-1.5">
              <HandHelping className="w-4 h-4" />
              Aktives Hilfe-Signal bei „{progress.helpRequest.moduleTitle}“
            </div>
            {progress.helpRequest.message && (
              <div>Nachricht: „{progress.helpRequest.message}“</div>
            )}
          </div>
          <HbsButton
            variant="danger"
            onClick={() =>
              onSaveProgress({
                ...progress,
                helpRequest: undefined,
                updatedAt: Date.now(),
              })
            }
          >
            Hilfe erledigt ✓
          </HbsButton>
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-4">
          {confirmModules.length > 0 && (
            <div className="p-4 rounded-xl border border-hbs-slate-border bg-hbs-bg space-y-2.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted">
                Bausteine mit Gegenprüfung
              </div>
              {confirmModules.map((cm) => {
                const confirmed = Boolean(
                  progress.teacherConfirmedModuleIds?.includes(cm.id)
                );
                return (
                  <div
                    key={cm.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-slate-200"
                  >
                    <span className="text-xs sm:text-sm font-bold text-hbs-slate-dark">
                      {cm.title}
                    </span>
                    <HbsButton
                      variant={confirmed ? 'teal' : 'secondary'}
                      onClick={() => toggleTeacherConfirmed(cm.id)}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {confirmed ? 'Geprüft & bestätigt ✓' : 'Als geprüft bestätigen'}
                    </HbsButton>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted">
              Aktive Bausteine in „{track.title}“
            </div>
            {evalRes.relevantModules.map((entry) => {
              const goalCheck = progress.moduleStates[entry.module.id]?.goalCheck;
              return (
                <div
                  key={entry.module.id}
                  className="p-3 rounded-xl border border-hbs-slate-border bg-white flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-extrabold text-hbs-slate-dark">
                      {entry.module.title}
                    </div>
                    <div className="text-xs text-hbs-slate-muted flex flex-wrap gap-2 mt-0.5">
                      <span>
                        Status:{' '}
                        {entry.statusInfo.status === 'completed'
                          ? 'Erledigt (100 %)'
                          : entry.statusInfo.awaitingTeacherConfirmation
                          ? 'Wartet auf Gegenprüfung (100 %)'
                          : entry.statusInfo.status === 'in_progress'
                          ? `In Bearbeitung (${entry.statusInfo.percent} %)`
                          : 'Nicht begonnen'}
                      </span>
                      {entry.statusInfo.difficultyIndex !== null && (
                        <span>
                          · Index:{' '}
                          {entry.statusInfo.difficultyIndex
                            .toFixed(1)
                            .replace('.', ',')}
                        </span>
                      )}
                      {goalCheck && (
                        <span className="inline-flex items-center gap-1 text-hbs-blue-deep font-semibold">
                          · <Target className="w-3 h-3" />{' '}
                          {GOAL_CHECK_LABELS[goalCheck]}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'submissions' && (
        <>
          {submissions.length === 0 ? (
            <div className="p-8 rounded-xl bg-hbs-bg border border-dashed border-hbs-slate-border text-center space-y-1.5">
              <FileText className="w-8 h-8 text-hbs-blue mx-auto opacity-70" />
              <p className="text-sm font-bold text-hbs-slate-dark">
                Noch keine Abgaben (Datei oder Text) vorhanden.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {submissions.map((sub) => {
                const mod = findModuleInTrack(track, sub.moduleId);
                const isText = sub.submissionKind === 'text';
                const draftVal =
                  feedbackDrafts[sub.id] !== undefined
                    ? feedbackDrafts[sub.id]
                    : sub.teacherFeedback || '';

                return (
                  <div
                    key={sub.id}
                    className="p-4 rounded-xl border border-hbs-slate-border bg-white space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-hbs-slate-muted">
                          {mod?.title || sub.moduleId} · {sub.targetLabel}
                        </div>
                        <div className="text-sm sm:text-base font-extrabold text-hbs-slate-dark">
                          {isText
                            ? 'Direkte Textantwort'
                            : sub.fileRef?.name || 'Datei'}
                        </div>
                        <div className="text-[11px] text-hbs-slate-muted">
                          Eingereicht am{' '}
                          {new Date(sub.submittedAt).toLocaleString('de-DE')}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!isText && sub.fileRef && (
                          <HbsButton
                            variant="primary"
                            onClick={() =>
                              setPreviewFile({
                                title: `${progress.studentName}: ${sub.fileRef?.name || 'Datei'}`,
                                fileRef: sub.fileRef!,
                              })
                            }
                          >
                            <Eye className="w-4 h-4" /> Öffnen / Laden
                          </HbsButton>
                        )}

                        <HbsButton
                          variant={sub.seenByTeacher ? 'teal' : 'secondary'}
                          onClick={() =>
                            onUpdateSubmission(sub.id, {
                              seenByTeacher: !sub.seenByTeacher,
                            })
                          }
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {sub.seenByTeacher
                            ? 'Gesehen ✓'
                            : 'Als gesehen markieren'}
                        </HbsButton>
                      </div>
                    </div>

                    {isText && sub.textAnswer && (
                      <div className="p-3 rounded-xl bg-hbs-bg-paper border border-hbs-slate-border text-sm text-hbs-slate-dark whitespace-pre-wrap">
                        {sub.textAnswer}
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-100 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-extrabold text-hbs-slate-muted inline-flex items-center gap-1.5">
                          <MessageSquare className="w-3.5 h-3.5 text-hbs-blue" />
                          Rückmeldung an {progress.studentName}
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowAddSnippet((v) => !v)}
                          className="text-[11px] font-bold text-hbs-blue hover:underline inline-flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> Baustein
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {snippets.map((snip) => (
                          <div
                            key={snip}
                            className="inline-flex items-center rounded-full bg-hbs-blue-soft border border-hbs-blue/20 text-[11px] font-bold text-hbs-blue-deep overflow-hidden"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setFeedbackDrafts((prev) => ({
                                  ...prev,
                                  [sub.id]: draftVal
                                    ? `${draftVal.trim()} ${snip}`
                                    : snip,
                                }))
                              }
                              className="px-2.5 py-1 hover:bg-hbs-blue-light transition-colors"
                            >
                              {snip}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveSnippet(snip)}
                              aria-label={`Textbaustein ${snip} entfernen`}
                              className="pr-2 pl-0.5 py-1 text-slate-400 hover:text-rose-600"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>

                      {showAddSnippet && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={newSnippet}
                            onChange={(e) => setNewSnippet(e.target.value)}
                            placeholder="Neuer Schnell-Textbaustein …"
                            className="flex-1 min-h-[38px] px-3 rounded-lg border border-slate-200 text-xs"
                          />
                          <HbsButton variant="secondary" onClick={handleAddSnippet}>
                            Speichern
                          </HbsButton>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={draftVal}
                          onChange={(e) =>
                            setFeedbackDrafts((prev) => ({
                              ...prev,
                              [sub.id]: e.target.value,
                            }))
                          }
                          placeholder="z. B. Prima gelöst, achte bei Aufgabe 2 auf …"
                          className="flex-1 min-h-[44px] px-3 rounded-xl border border-hbs-slate-border text-sm"
                        />
                        <HbsButton
                          variant="teal"
                          onClick={() =>
                            onUpdateSubmission(sub.id, {
                              seenByTeacher: true,
                              teacherFeedback: draftVal.trim(),
                              feedbackAt: Date.now(),
                            })
                          }
                        >
                          Rückmeldung speichern
                        </HbsButton>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'coaching' && (
        <div className="p-4 rounded-xl border border-hbs-blue/25 bg-hbs-blue-soft/35 space-y-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-hbs-blue-deep inline-flex items-center gap-1.5">
            <Calendar className="w-4 h-4" />
            Lernplan &amp; Coaching-Hinweis
          </div>
          {progress.learningPlanGoal?.goalText ? (
            <div className="text-xs sm:text-sm text-hbs-slate-dark space-y-1 bg-white p-3 rounded-xl border border-slate-200">
              {progress.learningPlanGoal.targetDate && (
                <div className="font-bold text-hbs-blue-deep">
                  Zieldatum:{' '}
                  {new Date(progress.learningPlanGoal.targetDate).toLocaleDateString(
                    'de-DE'
                  )}
                </div>
              )}
              <div>
                <strong>Schülerziel:</strong> {progress.learningPlanGoal.goalText}
              </div>
              {progress.learningPlanGoal.reflection && (
                <div className="text-hbs-slate-muted">
                  <strong>Reflexion:</strong> {progress.learningPlanGoal.reflection}
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-hbs-slate-muted">
              Noch kein persönliches Lernziel durch Schüler:in eingetragen.
            </p>
          )}
          <textarea
            rows={3}
            value={coachingNoteDraft}
            onChange={(e) => setCoachingNoteDraft(e.target.value)}
            placeholder="Coaching-Hinweis für Schüler:in (sichtbar im Lern-Log und Druckbericht) …"
            className="w-full p-3 rounded-xl border border-hbs-slate-border bg-white text-sm"
          />
          <div className="flex items-center justify-end gap-2">
            {savedNotice && (
              <span className="text-xs font-bold text-hbs-teal-deep">
                {savedNotice}
              </span>
            )}
            <HbsButton variant="teal" onClick={saveCoachingNote}>
              Coaching-Hinweis speichern
            </HbsButton>
          </div>
        </div>
      )}

      {tab === 'private' && (
        <div className="p-4 rounded-xl border border-hbs-amber/35 bg-hbs-amber-light/45 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-hbs-amber-dark inline-flex items-center gap-1.5">
              <Lock className="w-4 h-4" />
              Vertrauliche Lehrkraft-Notiz
            </span>
            <HbsBadge label="Nur Lehrkräfte" variant="amber" />
          </div>
          <p className="text-xs text-hbs-amber-dark flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            Niemals für Schüler:innen oder im Druckbericht sichtbar.
          </p>
          <textarea
            rows={4}
            value={privateNoteDraft}
            onChange={(e) => setPrivateNoteDraft(e.target.value)}
            placeholder="Interne Beobachtungen, Förderbedarf, Elterngespräch-Notiz …"
            className="w-full p-3 rounded-xl border border-hbs-amber/35 bg-white text-sm"
          />
          <div className="flex items-center justify-end gap-2">
            {savedNotice && (
              <span className="text-xs font-bold text-hbs-teal-deep">
                {savedNotice}
              </span>
            )}
            <HbsButton variant="primary" onClick={savePrivateNote}>
              Vertrauliche Notiz speichern
            </HbsButton>
          </div>
        </div>
      )}

      <FilePreviewModal
        isOpen={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        title={previewFile?.title || 'Abgabe'}
        fileRef={previewFile?.fileRef}
        resolveFileUrl={resolveFileUrl}
      />
    </HbsModal>
  );
};
