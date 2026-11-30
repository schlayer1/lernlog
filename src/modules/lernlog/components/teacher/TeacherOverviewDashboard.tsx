import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileCheck,
  Filter,
  GitBranch,
  GitFork,
  HandHelping,
  Key,
  Lock,
  Printer,
  Radio,
  RefreshCw,
  Search,
  Unlock,
  Users,
} from 'lucide-react';
import {
  LearningTrack,
  StoredFileRef,
  StudentRecord,
  StudentSubmission,
  StudentTrackProgress,
  TrackReleaseConfig,
  UnlockRequest,
} from '../../types/lernlog';
import {
  computeClassDifficultyAverage,
  evaluateTrackForStudent,
} from '../../engine/progressEngine';
import { doesClassMatchTargets } from '../../utils/studentCode';
import { SCHOOL_CLASSES } from '../auth/LoginModal';
import { HbsBadge, HbsButton, HbsCard } from '../ui/HbsUi';
import { LevelBadge } from '../ui/LevelBadge';
import { SolutionReleaseModal } from './SolutionReleaseModal';
import { StudentReportModal } from './StudentReportModal';
import { CompanionTab, StudentCompanionDrawer } from './StudentCompanionDrawer';

interface TeacherOverviewDashboardProps {
  tracks: LearningTrack[];
  students: StudentRecord[];
  initialTrackId?: string | null;
  loadProgressForTrack: (
    trackId: string,
    classId?: string
  ) => Promise<StudentTrackProgress[]>;
  subscribeProgressForTrack: (
    trackId: string,
    classId: string,
    onChange: (list: StudentTrackProgress[]) => void
  ) => () => void;
  saveProgress: (progress: StudentTrackProgress, immediate?: boolean) => Promise<void>;
  loadReleaseConfig: (
    trackId: string,
    classId: string
  ) => Promise<TrackReleaseConfig | null>;
  saveReleaseConfig: (config: TrackReleaseConfig) => Promise<void>;
  resolveFileUrl: (ref: StoredFileRef) => Promise<string | null>;
  onOpenClassRoster: () => void;
}

export const TeacherOverviewDashboard: React.FC<TeacherOverviewDashboardProps> = ({
  tracks,
  students,
  initialTrackId,
  loadProgressForTrack,
  subscribeProgressForTrack,
  saveProgress,
  loadReleaseConfig,
  saveReleaseConfig,
  resolveFileUrl,
  onOpenClassRoster,
}) => {
  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    initialTrackId || tracks[0]?.id || ''
  );

  const selectedTrack = useMemo(
    () => tracks.find((t) => t.id === selectedTrackId) || tracks[0] || null,
    [tracks, selectedTrackId]
  );

  const availableClasses = useMemo(() => {
    if (!selectedTrack) return ['7a'];
    const matching = SCHOOL_CLASSES.filter((cls) =>
      doesClassMatchTargets(cls, selectedTrack.assignedTargets)
    );
    return matching.length > 0 ? matching : ['7a', '7b'];
  }, [selectedTrack]);

  const [selectedClassId, setSelectedClassId] = useState<string>(
    availableClasses[0] || '7a'
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyAttentionNeeded, setOnlyAttentionNeeded] = useState(false);
  const [liveMode, setLiveMode] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(Date.now());
  const [refreshing, setRefreshing] = useState(false);

  const [progressList, setProgressList] = useState<StudentTrackProgress[]>([]);
  const [releaseConfig, setReleaseConfig] = useState<TrackReleaseConfig | null>(
    null
  );
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [companionTarget, setCompanionTarget] = useState<{
    progress: StudentTrackProgress;
    moduleId?: string | null;
    tab: CompanionTab;
  } | null>(null);
  const [reportProgress, setReportProgress] =
    useState<StudentTrackProgress | null>(null);
  const [showReleaseModal, setShowReleaseModal] = useState(false);

  useEffect(() => {
    if (initialTrackId && tracks.some((t) => t.id === initialTrackId)) {
      setSelectedTrackId(initialTrackId);
    }
  }, [initialTrackId, tracks]);

  useEffect(() => {
    if (!availableClasses.includes(selectedClassId)) {
      setSelectedClassId(availableClasses[0] || '7a');
    }
  }, [availableClasses, selectedClassId]);

  const fetchClassData = useCallback(async () => {
    if (!selectedTrack) return;
    setRefreshing(true);
    try {
      const [prog, rel] = await Promise.all([
        loadProgressForTrack(selectedTrack.id, selectedClassId),
        loadReleaseConfig(selectedTrack.id, selectedClassId),
      ]);
      setProgressList(prog);
      setReleaseConfig(
        rel || {
          id: `${selectedTrack.id}__${selectedClassId}`,
          trackId: selectedTrack.id,
          classId: selectedClassId,
          materialSolutions: {},
          updatedAt: Date.now(),
        }
      );
      setLastSyncedAt(Date.now());
    } finally {
      setRefreshing(false);
    }
  }, [selectedTrack, selectedClassId, loadProgressForTrack, loadReleaseConfig]);

  useEffect(() => {
    fetchClassData();
  }, [fetchClassData]);

  useEffect(() => {
    if (!selectedTrack || !liveMode) return;
    const unsub = subscribeProgressForTrack(
      selectedTrack.id,
      selectedClassId,
      (list) => {
        setProgressList(list);
        setLastSyncedAt(Date.now());
      }
    );
    return () => unsub();
  }, [selectedTrack, selectedClassId, liveMode, subscribeProgressForTrack]);

  // Strikte Isolation auf selectedClassId + Aufbereitung des Aufmerksamkeits-Status
  const allClassRows = useMemo(() => {
    const map = new Map<
      string,
      { studentCode: string; studentName: string; progress: StudentTrackProgress }
    >();

    for (const st of students) {
      if (st.classId.toLowerCase() !== selectedClassId.toLowerCase()) continue;
      const code = st.studentCode.toUpperCase();
      map.set(code, {
        studentCode: code,
        studentName: st.studentName,
        progress: {
          id: `${selectedTrack?.id || ''}__${selectedClassId}__${code}`,
          trackId: selectedTrack?.id || '',
          classId: selectedClassId,
          studentCode: code,
          studentName: st.studentName,
          moduleStates: {},
          choiceSelections: {},
          submissions: [],
          updatedAt: 0,
        },
      });
    }

    for (const p of progressList) {
      if (p.classId.toLowerCase() !== selectedClassId.toLowerCase()) continue;
      const code = p.studentCode.toUpperCase();
      map.set(code, {
        studentCode: code,
        studentName: p.studentName,
        progress: p,
      });
    }

    return Array.from(map.values())
      .map((row) => {
        const ev = selectedTrack
          ? evaluateTrackForStudent(selectedTrack, row.progress)
          : null;
        const hasHelp = Boolean(row.progress.helpRequest?.active);
        const hasOpenUnlock = (row.progress.unlockRequests || []).some(
          (r) => !r.resolved
        );
        const hasUnseenSub = row.progress.submissions.some(
          (s) => !s.seenByTeacher
        );
        const hasAwaitingConfirm = Boolean(
          ev?.relevantModules.some((m) => m.statusInfo.awaitingTeacherConfirmation)
        );
        const hasHighDifficulty = Boolean(
          ev?.relevantModules.some(
            (m) =>
              m.statusInfo.difficultyIndex !== null &&
              m.statusInfo.difficultyIndex >= 4.0
          )
        );
        const needsAttention =
          hasHelp ||
          hasOpenUnlock ||
          hasUnseenSub ||
          hasAwaitingConfirm ||
          hasHighDifficulty;

        return { ...row, ev, needsAttention };
      })
      .sort((a, b) => a.studentName.localeCompare(b.studentName, 'de'));
  }, [students, progressList, selectedClassId, selectedTrack]);

  const classRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allClassRows.filter((row) => {
      if (onlyAttentionNeeded && !row.needsAttention) return false;
      if (!q) return true;
      return (
        row.studentName.toLowerCase().includes(q) ||
        row.studentCode.toLowerCase().includes(q)
      );
    });
  }, [allClassRows, searchTerm, onlyAttentionNeeded]);

  const attentionCount = useMemo(
    () => allClassRows.filter((r) => r.needsAttention).length,
    [allClassRows]
  );

  const classStats = useMemo(() => {
    if (!selectedTrack || allClassRows.length === 0) {
      return { avgPercent: 0, totalSubmissions: 0, unseenSubmissions: 0 };
    }
    let sumPercent = 0;
    let totalSubs = 0;
    let unseenSubs = 0;
    for (const row of allClassRows) {
      sumPercent += row.ev?.overallPercent || 0;
      totalSubs += row.progress.submissions.length;
      unseenSubs += row.progress.submissions.filter((s) => !s.seenByTeacher).length;
    }
    return {
      avgPercent: Math.round(sumPercent / allClassRows.length),
      totalSubmissions: totalSubs,
      unseenSubmissions: unseenSubs,
    };
  }, [selectedTrack, allClassRows]);

  const activeHelpRequests = useMemo(
    () =>
      allClassRows
        .filter((r) => r.progress.helpRequest?.active)
        .map((r) => ({ progress: r.progress, help: r.progress.helpRequest! }))
        .sort((a, b) => b.help.requestedAt - a.help.requestedAt),
    [allClassRows]
  );

  const openUnlockRequests = useMemo(() => {
    const list: { progress: StudentTrackProgress; request: UnlockRequest }[] = [];
    for (const row of allClassRows) {
      for (const req of row.progress.unlockRequests || []) {
        if (!req.resolved) {
          list.push({ progress: row.progress, request: req });
        }
      }
    }
    return list.sort((a, b) => b.request.requestedAt - a.request.requestedAt);
  }, [allClassRows]);

  const handleSaveFullProgress = async (updated: StudentTrackProgress) => {
    await saveProgress(updated, true);
    setProgressList((prev) => {
      const idx = prev.findIndex((p) => p.id === updated.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      }
      return [...prev, updated];
    });
    setCompanionTarget((cur) =>
      cur && cur.progress.id === updated.id ? { ...cur, progress: updated } : cur
    );
  };

  const handleUpdateSubmission = async (
    progress: StudentTrackProgress,
    submissionId: string,
    patch: Partial<StudentSubmission>
  ) => {
    const updated: StudentTrackProgress = {
      ...progress,
      submissions: progress.submissions.map((s) =>
        s.id === submissionId ? { ...s, ...patch } : s
      ),
      updatedAt: Date.now(),
    };
    await handleSaveFullProgress(updated);
  };

  const handleConfirmModule = async (
    progress: StudentTrackProgress,
    moduleId: string
  ) => {
    const confirmed = progress.teacherConfirmedModuleIds || [];
    const nextIds = confirmed.includes(moduleId)
      ? confirmed
      : [...confirmed, moduleId];
    const nextRequests = (progress.unlockRequests || []).map((r) =>
      r.targetType === 'module' && r.moduleId === moduleId
        ? { ...r, resolved: true, resolvedAt: Date.now() }
        : r
    );
    await handleSaveFullProgress({
      ...progress,
      teacherConfirmedModuleIds: nextIds,
      unlockRequests: nextRequests,
      updatedAt: Date.now(),
    });
  };

  const handleResolveUnlockRequest = async (
    progress: StudentTrackProgress,
    request: UnlockRequest
  ) => {
    if (request.targetType === 'solution' && releaseConfig) {
      const existing = releaseConfig.materialSolutions[request.targetId] || {
        classWide: false,
        studentCodes: [],
      };
      const code = progress.studentCode.toUpperCase();
      const nextCodes = existing.studentCodes.includes(code)
        ? existing.studentCodes
        : [...existing.studentCodes, code];
      const nextRelease: TrackReleaseConfig = {
        ...releaseConfig,
        materialSolutions: {
          ...releaseConfig.materialSolutions,
          [request.targetId]: { ...existing, studentCodes: nextCodes },
        },
        updatedAt: Date.now(),
      };
      await saveReleaseConfig(nextRelease);
      setReleaseConfig(nextRelease);
    }

    const nextConfirmed =
      request.targetType === 'module'
        ? Array.from(
            new Set([
              ...(progress.teacherConfirmedModuleIds || []),
              request.moduleId,
            ])
          )
        : progress.teacherConfirmedModuleIds;

    const nextRequests = (progress.unlockRequests || []).map((r) =>
      r.id === request.id ? { ...r, resolved: true, resolvedAt: Date.now() } : r
    );

    await handleSaveFullProgress({
      ...progress,
      teacherConfirmedModuleIds: nextConfirmed,
      unlockRequests: nextRequests,
      updatedAt: Date.now(),
    });
  };

  const handleExportCsv = () => {
    if (!selectedTrack) return;
    const headers = [
      'Name',
      'Klasse',
      'Kürzel',
      'Gesamt (%)',
      ...selectedTrack.nodes.map((n, i) =>
        `#${i + 1} ${n.kind === 'module' ? n.module.title : n.title}`
      ),
      'Abgaben',
    ];
    const escapeCsv = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;

    const rows = allClassRows.map((row) => {
      const ev = row.ev;
      const nodeCols =
        ev?.nodes.map((evNode) => {
          if (evNode.node.kind === 'module') {
            const m = evNode.modules[0];
            if (m.unlockState === 'locked') return 'Gesperrt';
            if (m.statusInfo.awaitingTeacherConfirmation) return 'Wartet auf Check';
            if (m.statusInfo.status === 'completed') return 'Erledigt (100%)';
            if (m.statusInfo.status === 'in_progress') {
              return `In Bearbeitung (${m.statusInfo.percent}%)`;
            }
            return 'Offen';
          }
          if (evNode.node.kind === 'choice_group') {
            const chosen = evNode.modules.find((m) => m.isChosenOption);
            return chosen
              ? `${chosen.module.title} (${chosen.statusInfo.percent}%)`
              : 'Keine Wahl';
          }
          const active = evNode.modules.find(
            (m) => m.unlockState !== 'excluded_alternative'
          );
          return active
            ? `${active.module.title} (${active.statusInfo.percent}%)`
            : 'Wartet auf Index';
        }) || [];

      return [
        row.studentName,
        selectedClassId,
        row.studentCode,
        `${ev?.overallPercent ?? 0}%`,
        ...nodeCols,
        row.progress.submissions.length,
      ]
        .map(escapeCsv)
        .join(';');
    });

    const csv = `\uFEFF${headers.map(escapeCsv).join(';')}\n${rows.join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lernlog_${selectedTrack.title.replace(/\s+/g, '_')}_${selectedClassId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintMatrix = () => {
    document.body.classList.add('printing-lernlog-matrix');
    const cleanup = () => {
      document.body.classList.remove('printing-lernlog-matrix');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1000);
  };

  if (!selectedTrack) {
    return (
      <HbsCard className="p-8 text-center">
        <p className="font-bold text-hbs-slate-dark">
          Noch keine Lernstrecke vorhanden.
        </p>
      </HbsCard>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-hbs-slate-dark">
            3 · Lernstände begleiten &amp; Live-Unterricht
          </h2>
          <p className="text-xs sm:text-sm text-hbs-slate-muted">
            Getrennte Klassenansicht mit Hilfe-Signalen, Anfragen, Abgaben &amp; Coaching.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <HbsButton variant="secondary" onClick={onOpenClassRoster}>
            <Users className="w-4 h-4" /> Klassen &amp; Kürzel
          </HbsButton>
          <HbsButton variant="secondary" onClick={handleExportCsv}>
            <Download className="w-4 h-4" /> CSV
          </HbsButton>
          <HbsButton variant="secondary" onClick={handlePrintMatrix}>
            <Printer className="w-4 h-4" /> Übersicht drucken
          </HbsButton>
          <HbsButton variant="teal" onClick={() => setShowReleaseModal(true)}>
            <Unlock className="w-4 h-4" /> Musterlösungen freigeben
          </HbsButton>
        </div>
      </div>

      {/* Filter- & Live-Steuerleiste */}
      <HbsCard className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
              Lernstrecke
            </label>
            <select
              value={selectedTrack.id}
              onChange={(e) => setSelectedTrackId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-hbs-slate-border bg-white text-sm font-bold text-hbs-slate-dark"
            >
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.subject})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
              Klasse (getrennt geführt)
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-hbs-slate-border bg-white text-sm font-bold text-hbs-slate-dark"
            >
              {availableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  Klasse {cls}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
              Schüler:in oder Kürzel
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Name oder Kürzel …"
                className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-hbs-slate-border text-sm"
              />
            </div>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyAttentionNeeded((v) => !v)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 border transition-all ${
                onlyAttentionNeeded
                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                  : 'bg-white text-hbs-slate border-hbs-slate-border hover:bg-rose-50 hover:text-rose-700'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Wer braucht mich gerade?</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] font-black ${
                  onlyAttentionNeeded
                    ? 'bg-white/20 text-white'
                    : attentionCount > 0
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {attentionCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLiveMode((v) => !v)}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors ${
                liveMode
                  ? 'bg-hbs-teal-light text-hbs-teal-deep border-hbs-teal/35'
                  : 'bg-white text-hbs-slate-muted border-slate-200'
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${liveMode ? 'animate-pulse' : ''}`} />
              <span>Live-Modus: {liveMode ? 'AN' : 'AUS'}</span>
            </button>

            <button
              type="button"
              onClick={fetchClassData}
              title="Manuell aktualisieren"
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-hbs-slate hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">
                {new Date(lastSyncedAt).toLocaleTimeString('de-DE', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <HbsBadge
              label={`Ø Klassenfortschritt: ${classStats.avgPercent} %`}
              variant="teal"
            />
            <HbsBadge
              label={`Abgaben: ${classStats.totalSubmissions} (${classStats.unseenSubmissions} ungesehen)`}
              variant={classStats.unseenSubmissions > 0 ? 'amber' : 'blue'}
            />
          </div>
        </div>
      </HbsCard>

      {/* Aktive Hilfe-Signale */}
      {activeHelpRequests.length > 0 && (
        <HbsCard className="p-4 border-rose-300 bg-rose-50/70 space-y-3">
          <div className="text-sm font-black text-rose-800 inline-flex items-center gap-2">
            <HandHelping className="w-4 h-4" />
            Stille Hilfe-Signale in Klasse {selectedClassId} ({activeHelpRequests.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {activeHelpRequests.map(({ progress, help }) => (
              <div
                key={progress.id}
                className="p-3 rounded-xl bg-white border border-rose-200 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-hbs-slate-dark">
                    {progress.studentName} ({progress.studentCode}) ·{' '}
                    <span className="text-rose-700">{help.moduleTitle}</span>
                  </div>
                  {help.message && (
                    <div className="text-xs text-hbs-slate-muted truncate">
                      „{help.message}“
                    </div>
                  )}
                </div>
                <HbsButton
                  variant="danger"
                  onClick={() =>
                    handleSaveFullProgress({
                      ...progress,
                      helpRequest: undefined,
                      updatedAt: Date.now(),
                    })
                  }
                >
                  Hilfe erledigt ✓
                </HbsButton>
              </div>
            ))}
          </div>
        </HbsCard>
      )}

      {/* Offene Freigabe- & Prüf-Anfragen */}
      {openUnlockRequests.length > 0 && (
        <HbsCard className="p-4 border-hbs-amber/50 bg-hbs-amber-light/40 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-black text-hbs-amber-dark">
              <Bell className="w-4 h-4" />
              Offene Schüler-Anfragen in Klasse {selectedClassId} ({openUnlockRequests.length})
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {openUnlockRequests.map(({ progress, request }) => (
              <div
                key={request.id}
                className="p-3 rounded-xl bg-white border border-hbs-amber/30 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-hbs-slate-dark">
                    {progress.studentName}{' '}
                    <span className="font-mono text-hbs-slate-muted">
                      ({progress.studentCode})
                    </span>
                  </div>
                  <div className="text-xs text-hbs-slate-muted truncate">
                    {request.targetLabel}
                  </div>
                </div>
                <HbsButton
                  variant="teal"
                  onClick={() => handleResolveUnlockRequest(progress, request)}
                >
                  <Unlock className="w-3.5 h-3.5" />
                  {request.targetType === 'solution'
                    ? 'Lösung freigeben'
                    : 'Bestätigen'}
                </HbsButton>
              </div>
            ))}
          </div>
        </HbsCard>
      )}

      {/* Matrix-Tabelle */}
      <HbsCard id="lernlog-printable-matrix" className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-hbs-blue-soft/60 border-b border-hbs-slate-border">
                <th className="p-3.5 text-xs font-black uppercase tracking-wider text-hbs-slate-dark sticky left-0 bg-hbs-blue-soft/95 z-10 min-w-[210px]">
                  Schüler:in · Klasse {selectedClassId}
                </th>
                <th className="p-3.5 text-xs font-black uppercase tracking-wider text-hbs-slate-dark w-28">
                  Gesamt
                </th>
                {selectedTrack.nodes.map((node, nIdx) => {
                  let classAvg: number | null = null;
                  if (
                    selectedTrack.enableDifficultyReflection &&
                    node.kind === 'module'
                  ) {
                    classAvg = computeClassDifficultyAverage(
                      allClassRows.map((r) => r.progress),
                      node.module
                    );
                  }
                  return (
                    <th
                      key={node.id}
                      className="p-3.5 text-xs font-extrabold text-hbs-slate-dark min-w-[170px]"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-hbs-blue">#{nIdx + 1}</span>
                        <span className="truncate max-w-[140px]">
                          {node.kind === 'module'
                            ? node.module.title
                            : node.title}
                        </span>
                      </div>
                      {node.kind === 'module' && node.module.levelTag && (
                        <div className="mt-1">
                          <LevelBadge level={node.module.levelTag} compact />
                        </div>
                      )}
                      {classAvg !== null && (
                        <div className="text-[11px] font-semibold text-hbs-slate-muted mt-0.5">
                          Ø Schwierigkeit: {classAvg.toFixed(1).replace('.', ',')}
                        </div>
                      )}
                    </th>
                  );
                })}
                <th className="p-3.5 text-xs font-black uppercase tracking-wider text-hbs-slate-dark text-right print:hidden">
                  Begleitung &amp; Bericht
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {classRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={selectedTrack.nodes.length + 3}
                    className="p-8 text-center text-sm text-hbs-slate-muted"
                  >
                    Keine passenden Schüler:innen in Klasse {selectedClassId}.
                  </td>
                </tr>
              ) : (
                classRows.map((row) => {
                  const ev =
                    row.ev || evaluateTrackForStudent(selectedTrack, row.progress);
                  const unseenCount = row.progress.submissions.filter(
                    (s) => !s.seenByTeacher
                  ).length;

                  return (
                    <tr key={row.studentCode} className="hover:bg-slate-50/70">
                      <td className="p-3.5 sticky left-0 bg-white z-10 border-r border-slate-100">
                        <button
                          type="button"
                          onClick={() =>
                            setCompanionTarget({
                              progress: row.progress,
                              moduleId: null,
                              tab: 'overview',
                            })
                          }
                          className="text-left font-extrabold text-sm text-hbs-slate-dark hover:text-hbs-blue flex items-center gap-1.5"
                        >
                          <span>{row.studentName}</span>
                          {row.progress.helpRequest?.active && (
                            <HandHelping className="w-4 h-4 text-rose-600 shrink-0" />
                          )}
                        </button>
                        <div className="flex items-center gap-1.5 mt-1">
                          <div className="inline-flex items-center gap-1 bg-hbs-amber-light border border-hbs-amber/30 text-hbs-amber-dark px-2 py-0.5 rounded-md font-mono text-[11px] font-bold">
                            <Key className="w-3 h-3" />
                            <span>{row.studentCode}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(row.studentCode);
                              setCopiedCode(row.studentCode);
                              setTimeout(() => setCopiedCode(null), 2000);
                            }}
                            className="print:hidden inline-flex items-center gap-1 text-[11px] font-semibold text-hbs-slate-muted hover:text-hbs-blue px-1.5 py-0.5 rounded"
                          >
                            {copiedCode === row.studentCode ? (
                              <>
                                <Check className="w-3 h-3 text-hbs-teal" />
                                <span className="text-hbs-teal-deep font-bold">
                                  Kopiert
                                </span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Kopieren</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>

                      <td className="p-3.5">
                        <div className="text-sm font-black text-hbs-teal-deep">
                          {ev.overallPercent} %
                        </div>
                        <div className="w-20 h-2 rounded-full bg-slate-100 overflow-hidden mt-1">
                          <div
                            className="h-full bg-hbs-teal rounded-full"
                            style={{ width: `${ev.overallPercent}%` }}
                          />
                        </div>
                      </td>

                      {ev.nodes.map((evNode) => {
                        if (evNode.node.kind === 'module') {
                          const mEntry = evNode.modules[0];
                          const subs = row.progress.submissions.filter(
                            (s) => s.moduleId === mEntry.module.id
                          );
                          return (
                            <td key={evNode.node.id} className="p-3.5 align-top">
                              <div className="space-y-1">
                                {mEntry.unlockState === 'locked' ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                                    <Lock className="w-3.5 h-3.5" /> Gesperrt
                                  </span>
                                ) : mEntry.statusInfo.awaitingTeacherConfirmation ? (
                                  <div className="space-y-1">
                                    <HbsBadge
                                      label="Wartet auf Check"
                                      variant="amber"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleConfirmModule(
                                          row.progress,
                                          mEntry.module.id
                                        )
                                      }
                                      className="print:hidden block text-[11px] font-extrabold text-hbs-teal-deep hover:underline"
                                    >
                                      ✓ Jetzt bestätigen
                                    </button>
                                  </div>
                                ) : mEntry.statusInfo.status === 'completed' ? (
                                  <HbsBadge label="Erledigt · 100 %" variant="teal" />
                                ) : mEntry.statusInfo.status === 'in_progress' ? (
                                  <HbsBadge
                                    label={`Bearbeitung · ${mEntry.statusInfo.percent} %`}
                                    variant="blue"
                                  />
                                ) : (
                                  <HbsBadge label="Offen" variant="neutral" />
                                )}

                                {mEntry.statusInfo.difficultyIndex !== null && (
                                  <div className="text-[11px] font-semibold text-hbs-slate-muted">
                                    Index:{' '}
                                    {mEntry.statusInfo.difficultyIndex
                                      .toFixed(1)
                                      .replace('.', ',')}
                                  </div>
                                )}

                                {subs.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCompanionTarget({
                                        progress: row.progress,
                                        moduleId: mEntry.module.id,
                                        tab: 'submissions',
                                      })
                                    }
                                    className="print:hidden text-[11px] font-bold text-hbs-blue hover:underline inline-flex items-center gap-1"
                                  >
                                    <FileCheck className="w-3.5 h-3.5" />
                                    {subs.length} Abgabe(n)
                                  </button>
                                )}
                              </div>
                            </td>
                          );
                        }

                        if (evNode.node.kind === 'choice_group') {
                          const chosen = evNode.modules.find((m) => m.isChosenOption);
                          return (
                            <td key={evNode.node.id} className="p-3.5 align-top">
                              {evNode.unlockState === 'locked' ? (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                                  <Lock className="w-3.5 h-3.5" /> Gesperrt
                                </span>
                              ) : !chosen ? (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-hbs-amber-dark">
                                  <GitFork className="w-3.5 h-3.5" /> Noch keine Wahl
                                </span>
                              ) : (
                                <div className="space-y-1">
                                  <div className="text-xs font-extrabold text-hbs-slate-dark truncate max-w-[160px]">
                                    {chosen.module.title}
                                  </div>
                                  <HbsBadge
                                    label={
                                      chosen.statusInfo.status === 'completed'
                                        ? 'Erledigt · 100 %'
                                        : `${chosen.statusInfo.percent} %`
                                    }
                                    variant={
                                      chosen.statusInfo.status === 'completed'
                                        ? 'teal'
                                        : 'blue'
                                    }
                                  />
                                </div>
                              )}
                            </td>
                          );
                        }

                        // adaptive_branch
                        const res = evNode.branchResolution;
                        const activeMods = evNode.modules.filter(
                          (m) => m.unlockState !== 'excluded_alternative'
                        );
                        const activeMod = activeMods[0];
                        return (
                          <td key={evNode.node.id} className="p-3.5 align-top">
                            {res?.state === 'pending' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                                <Lock className="w-3.5 h-3.5" /> Wartet auf Index
                              </span>
                            ) : (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-hbs-teal-deep">
                                  <GitBranch className="w-3.5 h-3.5" />
                                  {res?.chosenBranch === 'below'
                                    ? 'Pfad < Grenzwert'
                                    : 'Pfad ≥ Grenzwert'}
                                </span>
                                {activeMod && (
                                  <div className="text-xs font-bold text-hbs-slate-dark truncate max-w-[160px]">
                                    {activeMod.module.title} (
                                    {activeMod.statusInfo.status === 'completed'
                                      ? '100 %'
                                      : `${activeMod.statusInfo.percent} %`}
                                    )
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                        );
                      })}

                      <td className="p-3.5 text-right print:hidden">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <HbsButton
                            variant={unseenCount > 0 ? 'action' : 'secondary'}
                            onClick={() =>
                              setCompanionTarget({
                                progress: row.progress,
                                moduleId: null,
                                tab: 'submissions',
                              })
                            }
                          >
                            {unseenCount > 0 ? (
                              <>
                                <Eye className="w-4 h-4" /> {unseenCount} neu
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-4 h-4" />{' '}
                                {row.progress.submissions.length} Abgaben
                              </>
                            )}
                          </HbsButton>

                          <button
                            type="button"
                            onClick={() => setReportProgress(row.progress)}
                            aria-label={`Lernbericht für ${row.studentName} drucken`}
                            title="Lernbericht drucken / PDF"
                            className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl border border-hbs-slate-border bg-white text-hbs-blue hover:bg-hbs-blue-soft inline-flex items-center justify-center gap-1 text-xs font-bold"
                          >
                            <Printer className="w-4 h-4" />
                            <span className="hidden xl:inline">Bericht</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </HbsCard>

      {companionTarget && (
        <StudentCompanionDrawer
          isOpen
          onClose={() => setCompanionTarget(null)}
          track={selectedTrack}
          progress={companionTarget.progress}
          initialTab={companionTarget.tab}
          filterModuleId={companionTarget.moduleId}
          onUpdateSubmission={(subId, patch) =>
            handleUpdateSubmission(companionTarget.progress, subId, patch)
          }
          onSaveProgress={handleSaveFullProgress}
          onOpenReport={() => {
            const p = companionTarget.progress;
            setCompanionTarget(null);
            setReportProgress(p);
          }}
          resolveFileUrl={resolveFileUrl}
        />
      )}

      {reportProgress && (
        <StudentReportModal
          isOpen
          onClose={() => setReportProgress(null)}
          track={selectedTrack}
          progress={reportProgress}
        />
      )}

      {releaseConfig && (
        <SolutionReleaseModal
          isOpen={showReleaseModal}
          onClose={() => setShowReleaseModal(false)}
          track={selectedTrack}
          classId={selectedClassId}
          studentsInClass={students.filter(
            (s) => s.classId.toLowerCase() === selectedClassId.toLowerCase()
          )}
          releaseConfig={releaseConfig}
          onUpdateRelease={async (updated) => {
            await saveReleaseConfig(updated);
            setReleaseConfig(updated);
          }}
        />
      )}
    </div>
  );
};
