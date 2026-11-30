import React, { useMemo, useState } from 'react';
import { Check, Copy, Key, Printer, UserPlus, Users } from 'lucide-react';
import { StudentRecord } from '../../types/lernlog';
import {
  generateProtectedStudentCode,
  parseBulkStudentNames,
} from '../../utils/studentCode';
import { SCHOOL_CLASSES } from '../auth/LoginModal';
import { HbsBadge, HbsButton, HbsModal } from '../ui/HbsUi';

interface ClassRosterModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: StudentRecord[];
  onUpsertStudent: (student: StudentRecord) => Promise<void>;
}

export const ClassRosterModal: React.FC<ClassRosterModalProps> = ({
  isOpen,
  onClose,
  students,
  onUpsertStudent,
}) => {
  const [classId, setClassId] = useState('7a');
  const [bulkInput, setBulkInput] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const studentsInClass = useMemo(
    () =>
      students
        .filter((s) => s.classId.toLowerCase() === classId.toLowerCase())
        .sort((a, b) => a.studentName.localeCompare(b.studentName, 'de')),
    [students, classId]
  );

  const parsedBulk = useMemo(() => parseBulkStudentNames(bulkInput), [bulkInput]);

  const handleBulkCreate = async () => {
    if (parsedBulk.length === 0) return;
    setSaving(true);
    setImportNotice(null);
    try {
      const existingCodes = studentsInClass.map((s) => s.studentCode);
      const existingNames = new Set(
        studentsInClass.map((s) => s.studentName.toLowerCase())
      );
      let created = 0;

      for (const name of parsedBulk) {
        if (existingNames.has(name.toLowerCase())) continue;
        const code = generateProtectedStudentCode(name, existingCodes);
        existingCodes.push(code);
        existingNames.add(name.toLowerCase());
        await onUpsertStudent({
          id: `${classId}__${code}`,
          studentCode: code,
          studentName: name,
          classId,
          createdAt: Date.now(),
        });
        created++;
      }

      setBulkInput('');
      setImportNotice(
        created > 0
          ? `${created} neue Schüler:innen in Klasse ${classId} mit geschütztem Kürzel angelegt.`
          : 'Alle eingegebenen Namen existieren in dieser Klasse bereits.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePrintCards = () => {
    document.body.classList.add('printing-lernlog-cards');
    const cleanup = () => {
      document.body.classList.remove('printing-lernlog-cards');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1000);
  };

  const liveUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://lernlog.vercel.app';

  return (
    <HbsModal
      isOpen={isOpen}
      onClose={onClose}
      title="Klassenliste & Kürzel-Kärtchen"
      subtitle="Namensliste per Copy-Paste importieren und geschützte Schülerkürzel (z. B. LMUE-47) auf A4 drucken"
      maxWidthClass="max-w-4xl"
      footer={
        <>
          <HbsButton
            variant="primary"
            disabled={studentsInClass.length === 0}
            onClick={handlePrintCards}
          >
            <Printer className="w-4 h-4" /> Kürzel-Kärtchen drucken (A4)
          </HbsButton>
          <HbsButton variant="secondary" onClick={onClose}>
            Schließen
          </HbsButton>
        </>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* Links: Bulk Import */}
        <div className="md:col-span-5 space-y-3">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
              Klasse auswählen
            </label>
            <select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setImportNotice(null);
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-hbs-slate-border bg-white text-sm font-bold"
            >
              {SCHOOL_CLASSES.map((c) => (
                <option key={c} value={c}>
                  Klasse {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
              Schülerliste einfügen (eine Zeile pro Name)
            </label>
            <textarea
              rows={7}
              value={bulkInput}
              onChange={(e) => setBulkInput(e.target.value)}
              placeholder={'Lukas Müller\nEmma Schmidt\nWagner, Tom'}
              className="w-full p-3 rounded-xl border border-hbs-slate-border text-sm"
            />
            <p className="text-[11px] text-hbs-slate-muted mt-1">
              Unterstützt „Vorname Nachname“ und „Nachname, Vorname“. Jedes Kürzel erhält automatisch eine 2-stellige Schutzzahl (z. B. <code>LMUE-47</code>).
            </p>
          </div>

          {importNotice && (
            <div className="p-3 rounded-xl bg-hbs-teal-light border border-hbs-teal/30 text-hbs-teal-deep text-xs font-bold">
              {importNotice}
            </div>
          )}

          <HbsButton
            variant="teal"
            className="w-full"
            disabled={parsedBulk.length === 0 || saving}
            onClick={handleBulkCreate}
          >
            <UserPlus className="w-4 h-4" />
            {parsedBulk.length > 0
              ? `${parsedBulk.length} Namen in Klasse ${classId} anlegen`
              : 'Namen oben einfügen'}
          </HbsButton>
        </div>

        {/* Rechts: Bestehende Schüler & Druckvorschau */}
        <div className="md:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-hbs-blue" />
              Klasse {classId} ({studentsInClass.length} Schüler:innen)
            </span>
            <HbsBadge label="Druckfertig auf A4" variant="blue" />
          </div>

          {studentsInClass.length === 0 ? (
            <div className="p-8 rounded-xl bg-hbs-bg border border-dashed border-hbs-slate-border text-center text-sm text-hbs-slate-muted">
              In Klasse {classId} sind noch keine Schüler:innen angelegt.
            </div>
          ) : (
            <div
              id="lernlog-printable-cards"
              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[55vh] overflow-y-auto pr-1"
            >
              {studentsInClass.map((st) => (
                <div
                  key={st.id}
                  className="p-3 rounded-xl border border-hbs-slate-border bg-white flex flex-col justify-between gap-2 print-avoid-break"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src="/Siegel_bunt.png"
                        alt="HBS"
                        className="w-5 h-5 object-contain shrink-0"
                      />
                      <span className="text-[10px] font-extrabold uppercase text-hbs-blue truncate">
                        LernLOG · Klasse {st.classId}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(st.studentCode);
                        setCopiedCode(st.studentCode);
                        setTimeout(() => setCopiedCode(null), 1500);
                      }}
                      className="print:hidden text-[11px] font-bold text-hbs-slate-muted hover:text-hbs-blue inline-flex items-center gap-1"
                    >
                      {copiedCode === st.studentCode ? (
                        <Check className="w-3.5 h-3.5 text-hbs-teal" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div>
                    <div className="text-sm font-black text-hbs-slate-dark truncate">
                      {st.studentName}
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1.5 bg-hbs-amber-light border border-hbs-amber/35 text-hbs-amber-dark px-2.5 py-1 rounded-lg font-mono text-sm font-black tracking-wider">
                      <Key className="w-3.5 h-3.5" />
                      <span>{st.studentCode}</span>
                    </div>
                  </div>

                  <div className="text-[10px] text-hbs-slate-muted truncate">
                    {liveUrl}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </HbsModal>
  );
};
