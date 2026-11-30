import React, { useRef } from 'react';
import {
  Cloud,
  Database,
  Download,
  GraduationCap,
  RotateCcw,
  Upload,
  User,
} from 'lucide-react';
import { LernLogUser, StudentRecord } from '../../types/lernlog';

interface DemoRoleSwitcherProps {
  currentUser: LernLogUser | null;
  demoStudents: StudentRecord[];
  backendLabel: string;
  isCloud: boolean;
  onSelectTeacher: () => void;
  onSelectStudent: (student: StudentRecord) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onResetDemo: () => void;
}

export const DemoRoleSwitcher: React.FC<DemoRoleSwitcherProps> = ({
  currentUser,
  demoStudents,
  backendLabel,
  isCloud,
  onSelectTeacher,
  onSelectStudent,
  onExportJson,
  onImportJson,
  onResetDemo,
}) => {
  const importInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="bg-white border-b border-hbs-slate-border/70 print:hidden">
      <div className="w-full max-w-[2100px] mx-auto px-3 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none touch-pan-x py-0.5">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-hbs-slate-muted mr-1 shrink-0">
            Test-Schnellwechsel:
          </span>

          <button
            type="button"
            onClick={onSelectTeacher}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all shrink-0 border ${
              currentUser?.role === 'teacher'
                ? 'bg-hbs-blue text-white border-hbs-blue shadow-xs'
                : 'bg-hbs-blue-soft text-hbs-blue-deep border-hbs-blue/20 hover:bg-hbs-blue-light'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            Lehrkraft
          </button>

          {demoStudents.slice(0, 4).map((st) => {
            const active =
              currentUser?.role === 'student' &&
              currentUser.studentCode === st.studentCode &&
              currentUser.classId === st.classId;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStudent(st)}
                className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all shrink-0 border ${
                  active
                    ? 'bg-hbs-teal text-white border-hbs-teal shadow-xs'
                    : 'bg-slate-50 text-hbs-slate border-slate-200 hover:bg-hbs-teal-light/70'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>{st.studentName}</span>
                <span className="opacity-75 font-mono text-[10px]">
                  {st.classId} · {st.studentCode}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
              isCloud
                ? 'bg-hbs-teal-light text-hbs-teal-deep border-hbs-teal/30'
                : 'bg-hbs-amber-light text-hbs-amber-dark border-hbs-amber/30'
            }`}
          >
            {isCloud ? (
              <Cloud className="w-3.5 h-3.5" />
            ) : (
              <Database className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{backendLabel}</span>
            <span className="sm:hidden">{isCloud ? 'Cloud' : 'Lokal'}</span>
          </span>

          <button
            type="button"
            onClick={onExportJson}
            aria-label="Testdaten als JSON exportieren"
            title="JSON-Export"
            className="min-h-[36px] min-w-[36px] px-2 rounded-lg border border-slate-200 text-xs font-semibold text-hbs-slate hover:bg-slate-100 inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            aria-label="Testdaten aus JSON importieren"
            title="JSON-Import"
            className="min-h-[36px] min-w-[36px] px-2 rounded-lg border border-slate-200 text-xs font-semibold text-hbs-slate hover:bg-slate-100 inline-flex items-center gap-1"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Import</span>
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportJson(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={onResetDemo}
            aria-label="Demo-Daten zurücksetzen"
            title="Demo-Daten zurücksetzen"
            className="min-h-[36px] min-w-[36px] px-2 rounded-lg border border-slate-200 text-xs font-semibold text-hbs-slate hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Demo-Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
};
