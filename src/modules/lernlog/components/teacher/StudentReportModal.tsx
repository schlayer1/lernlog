import React from 'react';
import { Printer } from 'lucide-react';
import {
  GoalCheckValue,
  LearningTrack,
  StudentTrackProgress,
} from '../../types/lernlog';
import { evaluateTrackForStudent } from '../../engine/progressEngine';
import { HbsBadge, HbsButton, HbsModal } from '../ui/HbsUi';
import { LevelBadge } from '../ui/LevelBadge';

interface StudentReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  track: LearningTrack;
  progress: StudentTrackProgress | null;
}

const GOAL_LABELS: Record<GoalCheckValue, string> = {
  can_do: 'Kann ich',
  partially: 'Teilweise',
  not_yet: 'Noch nicht',
};

export const StudentReportModal: React.FC<StudentReportModalProps> = ({
  isOpen,
  onClose,
  track,
  progress,
}) => {
  if (!progress) return null;

  const evalRes = evaluateTrackForStudent(track, progress);

  const handlePrint = () => {
    document.body.classList.add('printing-lernlog-report');
    const cleanup = () => {
      document.body.classList.remove('printing-lernlog-report');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1000);
  };

  return (
    <HbsModal
      isOpen={isOpen}
      onClose={onClose}
      title={`LernLOG-Bericht · ${progress.studentName}`}
      subtitle={`Klasse ${progress.classId} · Kürzel ${progress.studentCode}`}
      maxWidthClass="max-w-4xl"
      footer={
        <>
          <HbsButton variant="secondary" onClick={onClose}>
            Schließen
          </HbsButton>
          <HbsButton variant="primary" onClick={handlePrint}>
            <Printer className="w-4 h-4" /> Bericht drucken / als PDF speichern
          </HbsButton>
        </>
      }
    >
      {/* Datenschutz: enthält bewusst KEINE privaten Schülernotizen und KEINE internen Lehrernotizen */}
      <div id="lernlog-printable-report" className="space-y-5 text-hbs-slate-dark">
        {/* Briefkopf */}
        <div className="flex items-center justify-between gap-4 pb-4 border-b-2 border-hbs-blue/30">
          <div className="flex items-center gap-3">
            <img
              src="/Siegel_bunt.png"
              alt="HBS Siegel"
              className="w-12 h-12 object-contain"
            />
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-hbs-blue">
                Staatliche Regelschule Heimbürgeschule Kahla
              </div>
              <h3 className="text-xl font-black text-hbs-slate-dark">
                LernLOG-Lernstandsbericht
              </h3>
            </div>
          </div>
          <div className="text-right text-xs text-hbs-slate-muted">
            <div>Datum: {new Date().toLocaleDateString('de-DE')}</div>
            <div>Fach: {track.subject}</div>
          </div>
        </div>

        {/* Stammdaten & Gesamtfortschritt */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-hbs-bg border border-hbs-slate-border print-avoid-break">
          <div>
            <div className="text-[11px] font-bold uppercase text-hbs-slate-muted">
              Schüler:in
            </div>
            <div className="text-base font-black">
              {progress.studentName} ({progress.classId})
            </div>
            <div className="text-xs font-mono text-hbs-slate-muted">
              Kürzel: {progress.studentCode}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase text-hbs-slate-muted">
              Lernstrecke
            </div>
            <div className="text-sm font-extrabold">{track.title}</div>
            <div className="text-xs text-hbs-slate-muted">
              Modus: {track.mode === 'stationsarbeit' ? 'Stationsarbeiten' : 'Lerntheke'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase text-hbs-slate-muted">
              Gesamtfortschritt
            </div>
            <div className="text-2xl font-black text-hbs-teal-deep">
              {evalRes.overallPercent} %
            </div>
            <div className="text-xs text-hbs-slate-muted">
              {evalRes.completedRelevantCount} von {evalRes.totalRelevantCount} Bausteinen abgeschlossen
            </div>
          </div>
        </div>

        {/* Zielvereinbarung & Coaching-Hinweis */}
        {progress.learningPlanGoal &&
          (progress.learningPlanGoal.goalText ||
            progress.learningPlanGoal.coachingNote) && (
            <div className="p-4 rounded-xl border border-hbs-blue/25 bg-hbs-blue-soft/40 space-y-2 print-avoid-break">
              <div className="text-xs font-extrabold uppercase tracking-wider text-hbs-blue-deep">
                Persönliche Zielvereinbarung
                {progress.learningPlanGoal.targetDate &&
                  ` · Zieldatum: ${new Date(
                    progress.learningPlanGoal.targetDate
                  ).toLocaleDateString('de-DE')}`}
              </div>
              {progress.learningPlanGoal.goalText && (
                <p className="text-sm font-semibold">
                  <strong>Vorhaben:</strong> {progress.learningPlanGoal.goalText}
                </p>
              )}
              {progress.learningPlanGoal.reflection && (
                <p className="text-xs text-hbs-slate">
                  <strong>Zwischenreflexion:</strong>{' '}
                  {progress.learningPlanGoal.reflection}
                </p>
              )}
              {progress.learningPlanGoal.coachingNote && (
                <p className="text-xs text-hbs-teal-deep">
                  <strong>Coaching-Hinweis:</strong>{' '}
                  {progress.learningPlanGoal.coachingNote}
                </p>
              )}
            </div>
          )}

        {/* Baustein-Tabelle */}
        <div className="border border-hbs-slate-border rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-100 border-b border-hbs-slate-border">
                <th className="p-3 font-black">Lernbaustein</th>
                <th className="p-3 font-black">Status</th>
                <th className="p-3 font-black">Lernziel-Check</th>
                <th className="p-3 font-black">Rückmeldungen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {evalRes.relevantModules.map((entry) => {
                const modState = progress.moduleStates[entry.module.id];
                const goalCheck = modState?.goalCheck;
                const feedbacks = progress.submissions
                  .filter(
                    (s) => s.moduleId === entry.module.id && s.teacherFeedback
                  )
                  .map((s) => `${s.targetLabel}: ${s.teacherFeedback}`);

                return (
                  <tr key={entry.module.id} className="print-avoid-break">
                    <td className="p-3 align-top">
                      <div className="font-extrabold">{entry.module.title}</div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        <LevelBadge level={entry.module.levelTag} compact />
                        {entry.isChosenOption && (
                          <HbsBadge label="Gewählte Option" variant="amber" />
                        )}
                        {entry.branchSide && (
                          <HbsBadge
                            label={
                              entry.branchSide === 'below'
                                ? 'Adaptiv: Vertiefung'
                                : 'Adaptiv: Übung'
                            }
                            variant="teal"
                          />
                        )}
                      </div>
                    </td>
                    <td className="p-3 align-top whitespace-nowrap">
                      {entry.statusInfo.status === 'completed'
                        ? `Erledigt (100 %)`
                        : entry.statusInfo.awaitingTeacherConfirmation
                        ? `Wartet auf Gegenprüfung (100 %)`
                        : entry.statusInfo.status === 'in_progress'
                        ? `In Bearbeitung (${entry.statusInfo.percent} %)`
                        : 'Nicht begonnen'}
                      {entry.statusInfo.teacherConfirmed && (
                        <div className="text-[11px] font-bold text-hbs-teal-deep">
                          Geprüft ✓
                        </div>
                      )}
                    </td>
                    <td className="p-3 align-top">
                      {goalCheck ? GOAL_LABELS[goalCheck] : '–'}
                    </td>
                    <td className="p-3 align-top text-xs">
                      {feedbacks.length > 0 ? feedbacks.join(' · ') : '–'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </HbsModal>
  );
};
