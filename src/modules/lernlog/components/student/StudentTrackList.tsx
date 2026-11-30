import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, KeyRound, Layers } from 'lucide-react';
import {
  LearningTrack,
  LernLogUser,
  StudentTrackProgress,
} from '../../types/lernlog';
import { evaluateTrackForStudent } from '../../engine/progressEngine';
import { doesClassMatchTargets } from '../../utils/studentCode';
import { HbsBadge, HbsButton, HbsCard } from '../ui/HbsUi';

interface StudentTrackListProps {
  user: LernLogUser;
  tracks: LearningTrack[];
  progressByTrack: Record<string, StudentTrackProgress | undefined>;
  extraJoinedTrackIds: string[];
  onOpenTrack: (track: LearningTrack) => void;
  onJoinByCode: (code: string) => { ok: boolean; message?: string };
}

export const StudentTrackList: React.FC<StudentTrackListProps> = ({
  user,
  tracks,
  progressByTrack,
  extraJoinedTrackIds,
  onOpenTrack,
  onJoinByCode,
}) => {
  const [joinInput, setJoinInput] = useState('');
  const [joinMsg, setJoinMsg] = useState<string | null>(null);

  const visibleTracks = useMemo(() => {
    return tracks.filter((t) => {
      if (t.status !== 'published') return false;
      if (extraJoinedTrackIds.includes(t.id)) return true;
      if (!user.classId) return false;
      return doesClassMatchTargets(user.classId, t.assignedTargets);
    });
  }, [tracks, user.classId, extraJoinedTrackIds]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setJoinMsg(null);
    const code = joinInput.trim().toUpperCase();
    if (!code) return;
    const res = onJoinByCode(code);
    if (!res.ok) {
      setJoinMsg(res.message || 'Kein passender Lernpfad gefunden.');
    } else {
      setJoinInput('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-hbs-slate-dark">
            2 · Meine Lernstrecken
          </h2>
          <p className="text-xs sm:text-sm text-hbs-slate-muted">
            Angemeldet als <strong>{user.displayName}</strong> · Klasse{' '}
            <strong>{user.classId}</strong> · Kürzel{' '}
            <span className="font-mono font-bold">{user.studentCode}</span>
          </p>
        </div>

        <form onSubmit={handleJoin} className="flex items-center gap-2">
          <div className="relative">
            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
              placeholder="Beitrittscode (z. B. BRU7A1)"
              maxLength={12}
              className="min-h-[44px] pl-9 pr-3 rounded-xl border border-hbs-slate-border bg-white font-mono text-xs sm:text-sm font-bold uppercase focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
            />
          </div>
          <HbsButton type="submit" variant="secondary">
            Öffnen
          </HbsButton>
        </form>
      </div>

      {joinMsg && (
        <div className="p-3 rounded-xl bg-hbs-amber-light border border-hbs-amber/30 text-hbs-amber-dark text-sm font-semibold">
          {joinMsg}
        </div>
      )}

      {visibleTracks.length === 0 ? (
        <HbsCard className="text-center py-12 space-y-3">
          <BookOpen className="w-10 h-10 text-hbs-blue mx-auto opacity-75" />
          <p className="text-base font-extrabold text-hbs-slate-dark">
            Aktuell ist deiner Klasse noch keine Lernstrecke zugewiesen.
          </p>
          <p className="text-xs sm:text-sm text-hbs-slate-muted">
            Du kannst oben direkt einen Beitrittscode deiner Lehrkraft eingeben.
          </p>
        </HbsCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
          {visibleTracks.map((track) => {
            const evalRes = evaluateTrackForStudent(track, progressByTrack[track.id]);
            return (
              <HbsCard
                key={track.id}
                className="flex flex-col justify-between gap-4 hover:shadow-hbs-hover"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <HbsBadge label={track.subject} variant="blue" />
                    <HbsBadge
                      label={
                        track.mode === 'stationsarbeit'
                          ? 'Stationsarbeiten'
                          : 'Lerntheke'
                      }
                      variant="teal"
                    />
                  </div>

                  <h3 className="text-lg font-black text-hbs-slate-dark">
                    {track.title}
                  </h3>
                  {track.description && (
                    <p className="text-xs sm:text-sm text-hbs-slate-muted line-clamp-2">
                      {track.description}
                    </p>
                  )}

                  <div className="pt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-hbs-slate">
                      <span className="inline-flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-hbs-teal" />
                        {evalRes.completedRelevantCount} von{' '}
                        {evalRes.totalRelevantCount} Bausteinen
                      </span>
                      <span className="text-hbs-teal-deep">
                        {evalRes.overallPercent} %
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-hbs-teal rounded-full transition-all duration-300"
                        style={{ width: `${evalRes.overallPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                <HbsButton
                  variant="primary"
                  className="w-full"
                  onClick={() => onOpenTrack(track)}
                >
                  <span>Lernstrecke öffnen</span>
                  <ArrowRight className="w-4 h-4" />
                </HbsButton>
              </HbsCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
