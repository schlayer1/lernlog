import React, { useMemo, useState } from 'react';
import { GraduationCap, Key, UserPlus, Users } from 'lucide-react';
import { LernLogUser, StudentRecord } from '../../types/lernlog';
import {
  generateProtectedStudentCode,
  normalizeStudentCode,
} from '../../utils/studentCode';
import { HbsButton, HbsModal } from '../ui/HbsUi';

export const SCHOOL_CLASSES = [
  '5a', '5b', '5c',
  '6a', '6b', '6c',
  '7a', '7b', '7c',
  '8a', '8b', '8c',
  '9a', '9b', '9c',
  '10a', '10b', '10c',
];

interface LoginModalProps {
  isOpen: boolean;
  onClose?: () => void;
  allowClose?: boolean;
  existingStudents: StudentRecord[];
  pendingJoinCode?: string | null;
  onLoginStudent: (params: {
    studentCode: string;
    studentName: string;
    classId: string;
    isNewRegistration: boolean;
  }) => Promise<void>;
  onLoginTeacher: (passcode: string) => Promise<boolean>;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  allowClose = false,
  existingStudents,
  pendingJoinCode,
  onLoginStudent,
  onLoginTeacher,
}) => {
  const [tab, setTab] = useState<'existing_code' | 'new_code' | 'teacher'>('existing_code');
  const [codeInput, setCodeInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [classId, setClassId] = useState('7a');
  const [teacherPass, setTeacherPass] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const existingCodesInClass = useMemo(
    () =>
      existingStudents
        .filter((s) => s.classId.toLowerCase() === classId.toLowerCase())
        .map((s) => s.studentCode),
    [existingStudents, classId]
  );

  const previewCode = useMemo(
    () => generateProtectedStudentCode(nameInput, existingCodesInClass),
    [nameInput, existingCodesInClass]
  );

  const handleExistingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const norm = normalizeStudentCode(codeInput);
    if (norm.length < 3) {
      setError('Bitte gib dein gültiges Kürzel (mind. 3 Zeichen, z. B. AMUE) ein.');
      return;
    }

    const found = existingStudents.find(
      (s) => s.studentCode === norm && s.classId.toLowerCase() === classId.toLowerCase()
    );

    setSubmitting(true);
    try {
      await onLoginStudent({
        studentCode: norm,
        studentName: found?.studentName || norm,
        classId,
        isNewRegistration: !found,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleNewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!nameInput.trim() || !previewCode) {
      setError('Bitte gib deinen Vor- und Nachnamen ein.');
      return;
    }
    setSubmitting(true);
    try {
      await onLoginStudent({
        studentCode: previewCode,
        studentName: nameInput.trim(),
        classId,
        isNewRegistration: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!teacherPass.trim()) {
      setError('Bitte gib das Lehrkraft-Passwort ein.');
      return;
    }
    setSubmitting(true);
    try {
      const ok = await onLoginTeacher(teacherPass.trim());
      if (!ok) {
        setError('Das eingegebene Lehrkraft-Passwort stimmt nicht.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <HbsModal
      isOpen={isOpen}
      onClose={allowClose && onClose ? onClose : () => undefined}
      title="Anmeldung bei LernLOG"
      subtitle={
        pendingJoinCode
          ? `Beitritt zu Lernstrecke ${pendingJoinCode} – bitte kurz anmelden`
          : 'Niedrigschwellige Anmeldung mit Schülerkürzel oder Lehrkraft-Zugang'
      }
      maxWidthClass="max-w-lg"
    >
      <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1 rounded-xl">
        <button
          type="button"
          onClick={() => {
            setTab('existing_code');
            setError(null);
          }}
          className={`min-h-[44px] px-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all ${
            tab === 'existing_code'
              ? 'bg-white text-hbs-blue-deep shadow-xs'
              : 'text-hbs-slate-muted hover:text-hbs-slate-dark'
          }`}
        >
          <Key className="w-4 h-4 shrink-0" />
          <span>Mein Kürzel</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('new_code');
            setError(null);
          }}
          className={`min-h-[44px] px-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all ${
            tab === 'new_code'
              ? 'bg-white text-hbs-blue-deep shadow-xs'
              : 'text-hbs-slate-muted hover:text-hbs-slate-dark'
          }`}
        >
          <UserPlus className="w-4 h-4 shrink-0" />
          <span>Neu anlegen</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('teacher');
            setError(null);
          }}
          className={`min-h-[44px] px-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all ${
            tab === 'teacher'
              ? 'bg-white text-hbs-blue-deep shadow-xs'
              : 'text-hbs-slate-muted hover:text-hbs-slate-dark'
          }`}
        >
          <GraduationCap className="w-4 h-4 shrink-0" />
          <span>Lehrkraft</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
          {error}
        </div>
      )}

      {tab === 'existing_code' && (
        <form onSubmit={handleExistingSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1.5">
              Deine Klasse
            </label>
            <div className="relative">
              <Users className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-hbs-slate-border bg-white text-hbs-slate-dark font-semibold focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
              >
                {SCHOOL_CLASSES.map((cls) => (
                  <option key={cls} value={cls}>
                    Klasse {cls}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1.5">
              Dein 4-stelliges Kürzel
            </label>
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="z. B. AMUE"
              maxLength={12}
              className="w-full min-h-[44px] px-4 rounded-xl border border-hbs-slate-border font-mono uppercase text-base font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
            />
            <p className="text-xs text-hbs-slate-muted mt-1.5">
              Kürzel vergessen? Deine Lehrkraft sieht es direkt in der Klassenübersicht.
            </p>
          </div>

          <HbsButton type="submit" variant="primary" className="w-full" disabled={submitting}>
            Als Schüler:in anmelden
          </HbsButton>
        </form>
      )}

      {tab === 'new_code' && (
        <form onSubmit={handleNewSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1.5">
              Deine Klasse
            </label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full min-h-[44px] px-4 rounded-xl border border-hbs-slate-border bg-white text-hbs-slate-dark font-semibold focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
            >
              {SCHOOL_CLASSES.map((cls) => (
                <option key={cls} value={cls}>
                  Klasse {cls}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1.5">
              Vor- und Nachname
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="z. B. Lukas Müller"
              className="w-full min-h-[44px] px-4 rounded-xl border border-hbs-slate-border text-base focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
            />
          </div>

          {previewCode && (
            <div className="bg-hbs-amber-light border border-hbs-amber/30 text-hbs-amber-dark rounded-xl p-3 flex items-center justify-between">
              <span className="text-xs font-bold">Dein persönliches Kürzel:</span>
              <span className="font-mono font-black text-base tracking-widest">
                {previewCode}
              </span>
            </div>
          )}

          <HbsButton type="submit" variant="teal" className="w-full" disabled={submitting}>
            Kürzel anlegen & starten
          </HbsButton>
        </form>
      )}

      {tab === 'teacher' && (
        <form onSubmit={handleTeacherSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1.5">
              Lehrkraft-Passwort
            </label>
            <input
              type="password"
              value={teacherPass}
              onChange={(e) => setTeacherPass(e.target.value)}
              placeholder="Passwort eingeben"
              className="w-full min-h-[44px] px-4 rounded-xl border border-hbs-slate-border text-base focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
            />
          </div>

          <HbsButton type="submit" variant="primary" className="w-full" disabled={submitting}>
            Als Lehrkraft anmelden
          </HbsButton>
        </form>
      )}
    </HbsModal>
  );
};

export type { LernLogUser };
