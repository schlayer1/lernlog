import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Layers,
  Loader2,
  LogIn,
  LogOut,
} from 'lucide-react';
import {
  createDefaultLernLogAdapter,
  LernLogBackendAdapter,
  LernLogSnapshotPayload,
} from './adapters';
import { DEMO_STUDENTS } from './adapters/demoData';
import {
  LearningModule,
  LearningTrack,
  LernLogTemplate,
  LernLogUser,
  StudentRecord,
  StudentTrackProgress,
  TrackReleaseConfig,
} from './types/lernlog';
import {
  cloneModuleWithFreshIds,
  cloneTrackWithoutStudentData,
} from './engine/progressEngine';
import { createId, generateJoinCode } from './utils/studentCode';
import { HbsBadge, HbsButton, HbsHeader } from './components/ui/HbsUi';
import { LoginModal } from './components/auth/LoginModal';
import { DemoRoleSwitcher } from './components/auth/DemoRoleSwitcher';
import { TrackListView } from './components/authoring/TrackListView';
import { TrackEditor } from './components/authoring/TrackEditor';
import { AiAssistantModal } from './components/authoring/AiAssistantModal';
import { StudentTrackList } from './components/student/StudentTrackList';
import { StudentTrackView } from './components/student/StudentTrackView';
import { TeacherOverviewDashboard } from './components/teacher/TeacherOverviewDashboard';
import { ClassRosterModal } from './components/teacher/ClassRosterModal';

const AUTH_SESSION_KEY = 'hbs_lernlog_session_user_v1';
const EXTRA_JOINED_KEY = 'hbs_lernlog_joined_tracks_v1';

const DEFAULT_TEACHER_PASSCODE =
  (import.meta.env.VITE_LERNLOG_TEACHER_PASSCODE as string | undefined) ||
  'HBS2026';

export interface LernLogModuleProps {
  adapter?: LernLogBackendAdapter;
  initialUser?: LernLogUser | null;
  embeddedInPortal?: boolean;
  showDemoSwitcher?: boolean;
}

export const LernLogModule: React.FC<LernLogModuleProps> = ({
  adapter: providedAdapter,
  initialUser,
  embeddedInPortal = false,
  showDemoSwitcher = true,
}) => {
  const adapter = useMemo(
    () => providedAdapter || createDefaultLernLogAdapter(),
    [providedAdapter]
  );

  const [pendingJoinCode, setPendingJoinCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('join');
    return code ? code.trim().toUpperCase() : null;
  });

  const [currentUser, setCurrentUser] = useState<LernLogUser | null>(() => {
    if (initialUser !== undefined) return initialUser;
    try {
      const raw = localStorage.getItem(AUTH_SESSION_KEY);
      if (raw) return JSON.parse(raw) as LernLogUser;
    } catch {
      // ignore
    }
    return {
      role: 'teacher',
      id: 'teacher_demo',
      displayName: 'Lehrkraft (Testmodus)',
    };
  });

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showAiAssistant, setShowAiAssistant] = useState(false);
  const [showClassRoster, setShowClassRoster] = useState(false);
  const [teacherTab, setTeacherTab] = useState<'author' | 'overview'>('author');
  const [overviewInitialTrackId, setOverviewInitialTrackId] = useState<
    string | null
  >(null);

  const [tracks, setTracks] = useState<LearningTrack[]>([]);
  const [templates, setTemplates] = useState<LernLogTemplate[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [editingTrack, setEditingTrack] = useState<LearningTrack | null>(null);

  // Student-specific state
  const [activeStudentTrack, setActiveStudentTrack] =
    useState<LearningTrack | null>(null);
  const [studentProgressByTrack, setStudentProgressByTrack] = useState<
    Record<string, StudentTrackProgress | undefined>
  >({});
  const [activeReleaseConfig, setActiveReleaseConfig] =
    useState<TrackReleaseConfig | null>(null);
  const [extraJoinedTrackIds, setExtraJoinedTrackIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(EXTRA_JOINED_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [loading, setLoading] = useState(true);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setStatusToast(msg);
    setTimeout(() => {
      setStatusToast((cur) => (cur === msg ? null : cur));
    }, 3000);
  }, []);

  const refreshCoreData = useCallback(async () => {
    setLoading(true);
    try {
      const [loadedTracks, loadedTemplates, loadedStudents] = await Promise.all([
        adapter.loadTracks(),
        adapter.loadTemplates(),
        adapter.loadStudents(),
      ]);
      setTracks(loadedTracks);
      setTemplates(loadedTemplates);
      setStudents(loadedStudents);
    } finally {
      setLoading(false);
    }
  }, [adapter]);

  useEffect(() => {
    refreshCoreData();
  }, [refreshCoreData]);

  // Persist session user
  useEffect(() => {
    if (!currentUser) {
      localStorage.removeItem(AUTH_SESSION_KEY);
    } else {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(currentUser));
    }
  }, [currentUser]);

  // Load student progress across published tracks when logged in as student
  useEffect(() => {
    if (
      currentUser?.role !== 'student' ||
      !currentUser.studentCode ||
      !currentUser.classId
    ) {
      return;
    }
    let active = true;
    const classId = currentUser.classId;
    const code = currentUser.studentCode;

    Promise.all(
      tracks.map(async (t) => ({
        trackId: t.id,
        progress: await adapter.loadProgressForStudent(t.id, classId, code),
      }))
    ).then((results) => {
      if (!active) return;
      const map: Record<string, StudentTrackProgress | undefined> = {};
      for (const r of results) {
        if (r.progress) map[r.trackId] = r.progress;
      }
      setStudentProgressByTrack(map);
    });

    return () => {
      active = false;
    };
  }, [currentUser, tracks, adapter]);

  // Load release config for active student track
  useEffect(() => {
    if (
      currentUser?.role !== 'student' ||
      !currentUser.classId ||
      !activeStudentTrack
    ) {
      setActiveReleaseConfig(null);
      return;
    }
    let active = true;
    adapter
      .loadReleaseConfig(activeStudentTrack.id, currentUser.classId)
      .then((cfg) => {
        if (active) setActiveReleaseConfig(cfg);
      });
    return () => {
      active = false;
    };
  }, [currentUser, activeStudentTrack, adapter]);

  // Handle ?join=CODE automatically once tracks are loaded
  useEffect(() => {
    if (!pendingJoinCode || tracks.length === 0) return;
    if (!currentUser) {
      setShowLoginModal(true);
      return;
    }
    if (currentUser.role === 'student') {
      const target = tracks.find(
        (t) =>
          t.joinCode.toUpperCase() === pendingJoinCode &&
          t.status === 'published'
      );
      if (target) {
        setExtraJoinedTrackIds((prev) => {
          const next = prev.includes(target.id) ? prev : [...prev, target.id];
          localStorage.setItem(EXTRA_JOINED_KEY, JSON.stringify(next));
          return next;
        });
        setActiveStudentTrack(target);
        setPendingJoinCode(null);
      }
    }
  }, [pendingJoinCode, tracks, currentUser]);

  const handleLoginStudent = async (params: {
    studentCode: string;
    studentName: string;
    classId: string;
    isNewRegistration: boolean;
  }) => {
    const id = `${params.classId}__${params.studentCode}`;
    const record: StudentRecord = {
      id,
      studentCode: params.studentCode,
      studentName: params.studentName,
      classId: params.classId,
      createdAt: Date.now(),
    };
    await adapter.upsertStudent(record);
    setStudents((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx >= 0) return prev;
      return [...prev, record];
    });
    setCurrentUser({
      role: 'student',
      id,
      displayName: params.studentName,
      classId: params.classId,
      studentCode: params.studentCode,
    });
    setActiveStudentTrack(null);
    setShowLoginModal(false);
    showToast(`Angemeldet als ${params.studentName} (${params.classId})`);
  };

  const handleLoginTeacher = async (passcode: string): Promise<boolean> => {
    if (passcode !== DEFAULT_TEACHER_PASSCODE) return false;
    setCurrentUser({
      role: 'teacher',
      id: 'teacher_hbs',
      displayName: 'Lehrkraft',
    });
    setActiveStudentTrack(null);
    setShowLoginModal(false);
    showToast('Als Lehrkraft angemeldet');
    return true;
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setActiveStudentTrack(null);
    setEditingTrack(null);
    setStudentProgressByTrack({});
    localStorage.removeItem(AUTH_SESSION_KEY);
    localStorage.removeItem(EXTRA_JOINED_KEY);
    setShowLoginModal(true);
  };

  const handleCreateNewTrack = () => {
    const now = Date.now();
    const newTrack: LearningTrack = {
      id: createId('track'),
      joinCode: generateJoinCode('LERN'),
      title: '',
      subject: 'Mathematik',
      description: '',
      status: 'draft',
      mode: 'stationsarbeit',
      assignedTargets: [{ type: 'class', value: '7a' }],
      enableDifficultyReflection: true,
      enableAdaptiveBranching: false,
      nodes: [],
      createdBy: currentUser?.displayName || 'Lehrkraft',
      createdAt: now,
      updatedAt: now,
    };
    setEditingTrack(newTrack);
  };

  const handleSaveTrack = async (track: LearningTrack) => {
    await adapter.saveTrack(track);
    setTracks((prev) => {
      const idx = prev.findIndex((t) => t.id === track.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = track;
        return copy;
      }
      return [track, ...prev];
    });
    setEditingTrack(null);
    showToast(`Lernstrecke „${track.title}“ gespeichert`);
  };

  const handleCopyTrack = async (track: LearningTrack) => {
    const copy = cloneTrackWithoutStudentData(
      track,
      currentUser?.displayName || 'Lehrkraft'
    );
    await adapter.saveTrack(copy);
    setTracks((prev) => [copy, ...prev]);
    showToast(`Kopie „${copy.title}“ ohne Schülerstände erstellt`);
  };

  const handleSaveTrackAsTemplate = async (track: LearningTrack) => {
    const cloned = cloneTrackWithoutStudentData(
      track,
      currentUser?.displayName || 'Lehrkraft',
      { titleSuffix: '' }
    );
    const tpl: LernLogTemplate = {
      id: createId('tpl'),
      kind: 'track',
      title: `${track.title} (Vorlage)`,
      subject: track.subject,
      description: track.description,
      trackData: {
        title: cloned.title,
        subject: cloned.subject,
        description: cloned.description,
        mode: cloned.mode,
        enableDifficultyReflection: cloned.enableDifficultyReflection,
        enableAdaptiveBranching: cloned.enableAdaptiveBranching,
        nodes: cloned.nodes,
        createdBy: cloned.createdBy,
      },
      createdBy: currentUser?.displayName || 'Lehrkraft',
      createdAt: Date.now(),
    };
    await adapter.saveTemplate(tpl);
    setTemplates((prev) => [tpl, ...prev]);
    showToast('Lernstrecke als Vorlage gesichert');
  };

  const handleSaveModuleTemplate = async (mod: LearningModule) => {
    const tpl: LernLogTemplate = {
      id: createId('tpl'),
      kind: 'module',
      title: mod.title || 'Baustein-Vorlage',
      description: mod.description,
      moduleData: cloneModuleWithFreshIds(mod),
      createdBy: currentUser?.displayName || 'Lehrkraft',
      createdAt: Date.now(),
    };
    await adapter.saveTemplate(tpl);
    setTemplates((prev) => [tpl, ...prev]);
    showToast(`Baustein „${tpl.title}“ als Vorlage gesichert`);
  };

  const handleCreateFromTrackTemplate = async (tpl: LernLogTemplate) => {
    if (!tpl.trackData) return;
    const now = Date.now();
    const fresh = cloneTrackWithoutStudentData(
      {
        ...tpl.trackData,
        id: 'tpl_src',
        joinCode: 'TEMP00',
        status: 'draft',
        assignedTargets: [],
        createdAt: now,
        updatedAt: now,
      },
      currentUser?.displayName || 'Lehrkraft',
      { titleSuffix: '' }
    );
    setEditingTrack(fresh);
  };

  const handleExportJson = async () => {
    const snapshot = await adapter.exportSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lernlog_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as LernLogSnapshotPayload;
      await adapter.importSnapshot(parsed);
      await refreshCoreData();
      showToast('Daten erfolgreich importiert');
    } catch {
      showToast('Import fehlgeschlagen (ungültige JSON-Datei)');
    }
  };

  const handleResetDemo = async () => {
    if (
      !window.confirm(
        'Alle Testdaten auf die Demo-Ausgangsdaten („Brüche verstehen“ & „Mittelalter“) zurücksetzen?'
      )
    ) {
      return;
    }
    await adapter.resetDemoData();
    await refreshCoreData();
    setEditingTrack(null);
    setActiveStudentTrack(null);
    showToast('Demo-Daten zurückgesetzt');
  };

  const userBadge = currentUser ? (
    <div className="flex items-center gap-2">
      <HbsBadge
        label={
          currentUser.role === 'teacher'
            ? 'Lehrkraft'
            : `${currentUser.displayName} · ${currentUser.classId} · ${currentUser.studentCode}`
        }
        variant={currentUser.role === 'teacher' ? 'blue' : 'teal'}
      />
      <button
        type="button"
        onClick={() => setShowLoginModal(true)}
        className="min-h-[40px] px-3 rounded-xl border border-hbs-slate-border text-xs font-bold text-hbs-slate hover:bg-hbs-blue-soft inline-flex items-center gap-1.5"
      >
        <LogIn className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Anmelden</span>
      </button>
      <button
        type="button"
        onClick={handleLogout}
        aria-label="Abmelden"
        title="Abmelden"
        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
      >
        <LogOut className="w-4 h-4" />
      </button>
    </div>
  ) : (
    <HbsButton variant="primary" onClick={() => setShowLoginModal(true)}>
      <LogIn className="w-4 h-4" /> Anmelden
    </HbsButton>
  );

  const demoParamActive =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('demo') === '1';
  const effectiveShowDemoSwitcher =
    showDemoSwitcher && (!adapter.isCloud || demoParamActive);

  return (
    <div className="min-h-screen flex flex-col bg-hbs-bg">
      {!embeddedInPortal && (
        <HbsHeader
          appTitle="LernLOG an der Heimbürge"
          badgeLabel="Selbstorganisiertes Lernen"
          userBadge={userBadge}
        />
      )}

      {effectiveShowDemoSwitcher && (
        <DemoRoleSwitcher
          currentUser={currentUser}
          demoStudents={DEMO_STUDENTS}
          backendLabel={adapter.modeLabel}
          isCloud={adapter.isCloud}
          onSelectTeacher={() => {
            setCurrentUser({
              role: 'teacher',
              id: 'teacher_demo',
              displayName: 'Lehrkraft (Testmodus)',
            });
            setActiveStudentTrack(null);
          }}
          onSelectStudent={(st) => {
            setCurrentUser({
              role: 'student',
              id: st.id,
              displayName: st.studentName,
              classId: st.classId,
              studentCode: st.studentCode,
            });
            setEditingTrack(null);
            setActiveStudentTrack(null);
          }}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onResetDemo={handleResetDemo}
        />
      )}

      {statusToast && (
        <div className="fixed bottom-4 right-4 z-50 px-4 py-3 rounded-xl bg-hbs-slate-dark text-white text-sm font-bold shadow-hbs-modal">
          {statusToast}
        </div>
      )}

      <main className="flex-1 w-full max-w-[2100px] mx-auto px-3 sm:px-6 lg:px-8 xl:px-10 2xl:px-12 py-5 sm:py-6 space-y-6">
        {loading ? (
          <div className="flex items-center justify-center py-20 gap-3 text-hbs-slate-muted">
            <Loader2 className="w-6 h-6 animate-spin text-hbs-blue" />
            <span className="font-bold">LernLOG wird geladen …</span>
          </div>
        ) : !currentUser ? (
          <div className="max-w-lg mx-auto py-12 text-center space-y-4">
            <BookOpen className="w-12 h-12 text-hbs-blue mx-auto" />
            <h2 className="text-2xl font-black text-hbs-slate-dark">
              Willkommen bei LernLOG
            </h2>
            <p className="text-sm text-hbs-slate-muted">
              Melde dich mit deinem 4-stelligen Schülerkürzel oder als Lehrkraft an.
            </p>
            <HbsButton variant="primary" size="lg" onClick={() => setShowLoginModal(true)}>
              <LogIn className="w-5 h-5" /> Jetzt anmelden
            </HbsButton>
          </div>
        ) : currentUser.role === 'teacher' ? (
          editingTrack ? (
            <TrackEditor
              track={editingTrack}
              templates={templates}
              onSave={handleSaveTrack}
              onCancel={() => setEditingTrack(null)}
              onSaveModuleTemplate={handleSaveModuleTemplate}
              onDeleteTemplate={async (id) => {
                await adapter.deleteTemplate(id);
                setTemplates((prev) => prev.filter((t) => t.id !== id));
              }}
              onUploadFile={(file, scope) => adapter.uploadFile(file, scope)}
              resolveFileUrl={(ref) => adapter.resolveFileUrl(ref)}
              onOpenAiAssistant={() => setShowAiAssistant(true)}
            />
          ) : (
            <div className="space-y-6">
              {/* Lehrkraft-Navigation: 1. Erstellen | 3. Begleiten */}
              <div className="flex flex-wrap items-center gap-2 border-b border-hbs-slate-border/70 pb-3">
                <button
                  type="button"
                  onClick={() => setTeacherTab('author')}
                  className={`min-h-[44px] px-4 rounded-xl text-sm font-extrabold inline-flex items-center gap-2 transition-all ${
                    teacherTab === 'author'
                      ? 'bg-hbs-blue text-white shadow-sm'
                      : 'bg-white text-hbs-slate border border-hbs-slate-border hover:bg-hbs-blue-soft'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  1 · Erstellen & Lernstrecken
                </button>
                <button
                  type="button"
                  onClick={() => setTeacherTab('overview')}
                  className={`min-h-[44px] px-4 rounded-xl text-sm font-extrabold inline-flex items-center gap-2 transition-all ${
                    teacherTab === 'overview'
                      ? 'bg-hbs-teal text-white shadow-sm'
                      : 'bg-white text-hbs-slate border border-hbs-slate-border hover:bg-hbs-teal-light/60'
                  }`}
                >
                  <BarChart3 className="w-4 h-4" />
                  3 · Begleiten & Klassenübersicht
                </button>
              </div>

              {teacherTab === 'author' ? (
                <TrackListView
                  tracks={tracks}
                  templates={templates}
                  onCreateNew={handleCreateNewTrack}
                  onEditTrack={(t) => setEditingTrack(t)}
                  onCopyTrack={handleCopyTrack}
                  onTogglePublish={async (t) => {
                    const updated: LearningTrack = {
                      ...t,
                      status: t.status === 'published' ? 'draft' : 'published',
                      updatedAt: Date.now(),
                    };
                    await adapter.saveTrack(updated);
                    setTracks((prev) =>
                      prev.map((x) => (x.id === updated.id ? updated : x))
                    );
                    showToast(
                      updated.status === 'published'
                        ? `„${updated.title}“ veröffentlicht`
                        : `„${updated.title}“ als Entwurf gespeichert`
                    );
                  }}
                  onDeleteTrack={async (id) => {
                    await adapter.deleteTrack(id);
                    setTracks((prev) => prev.filter((t) => t.id !== id));
                    showToast('Lernstrecke gelöscht');
                  }}
                  onSaveTrackAsTemplate={handleSaveTrackAsTemplate}
                  onCreateFromTemplate={handleCreateFromTrackTemplate}
                  onDeleteTemplate={async (id) => {
                    await adapter.deleteTemplate(id);
                    setTemplates((prev) => prev.filter((t) => t.id !== id));
                  }}
                  onOpenOverview={(trackId) => {
                    setOverviewInitialTrackId(trackId);
                    setTeacherTab('overview');
                  }}
                  onOpenAiAssistant={() => setShowAiAssistant(true)}
                  onOpenClassRoster={() => setShowClassRoster(true)}
                />
              ) : (
                <TeacherOverviewDashboard
                  tracks={tracks}
                  students={students}
                  initialTrackId={overviewInitialTrackId}
                  loadProgressForTrack={(trackId, cls) =>
                    adapter.loadProgressForTrack(trackId, cls)
                  }
                  subscribeProgressForTrack={(trackId, cls, onChange) =>
                    adapter.subscribeProgressForTrack(trackId, cls, onChange)
                  }
                  saveProgress={(prog, immediate) =>
                    adapter.saveProgress(prog, immediate)
                  }
                  loadReleaseConfig={(trackId, cls) =>
                    adapter.loadReleaseConfig(trackId, cls)
                  }
                  saveReleaseConfig={(cfg) => adapter.saveReleaseConfig(cfg)}
                  resolveFileUrl={(ref) => adapter.resolveFileUrl(ref)}
                  onOpenClassRoster={() => setShowClassRoster(true)}
                />
              )}
            </div>
          )
        ) : activeStudentTrack ? (
          <StudentTrackView
            track={activeStudentTrack}
            user={currentUser}
            progress={studentProgressByTrack[activeStudentTrack.id]}
            releaseConfig={activeReleaseConfig || undefined}
            onBack={() => setActiveStudentTrack(null)}
            onSaveProgress={async (updated, immediate) => {
              setStudentProgressByTrack((prev) => ({
                ...prev,
                [updated.trackId]: updated,
              }));
              await adapter.saveProgress(updated, immediate);
            }}
            onUploadFile={(file, scope) => adapter.uploadFile(file, scope)}
            onDeleteFile={(ref) => adapter.deleteFile(ref)}
            resolveFileUrl={(ref) => adapter.resolveFileUrl(ref)}
          />
        ) : (
          <StudentTrackList
            user={currentUser}
            tracks={tracks}
            progressByTrack={studentProgressByTrack}
            extraJoinedTrackIds={extraJoinedTrackIds}
            onOpenTrack={(t) => setActiveStudentTrack(t)}
            onJoinByCode={(code) => {
              const found = tracks.find(
                (t) => t.joinCode.toUpperCase() === code && t.status === 'published'
              );
              if (!found) {
                return {
                  ok: false,
                  message: `Keine veröffentlichte Lernstrecke mit Code „${code}“ gefunden.`,
                };
              }
              setExtraJoinedTrackIds((prev) => {
                const next = prev.includes(found.id) ? prev : [...prev, found.id];
                localStorage.setItem(EXTRA_JOINED_KEY, JSON.stringify(next));
                return next;
              });
              setActiveStudentTrack(found);
              return { ok: true };
            }}
          />
        )}
      </main>

      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        allowClose={Boolean(currentUser)}
        existingStudents={students}
        pendingJoinCode={pendingJoinCode}
        onLoginStudent={handleLoginStudent}
        onLoginTeacher={handleLoginTeacher}
      />

      <AiAssistantModal
        isOpen={showAiAssistant}
        onClose={() => setShowAiAssistant(false)}
        createdBy={currentUser?.displayName || 'Lehrkraft'}
        onTrackGenerated={(generatedTrack) => {
          setEditingTrack(generatedTrack);
          setTeacherTab('author');
        }}
      />

      <ClassRosterModal
        isOpen={showClassRoster}
        onClose={() => setShowClassRoster(false)}
        students={students}
        onUpsertStudent={async (student) => {
          await adapter.upsertStudent(student);
          setStudents((prev) => {
            const idx = prev.findIndex((s) => s.id === student.id);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = student;
              return copy;
            }
            return [...prev, student];
          });
        }}
      />
    </div>
  );
};
