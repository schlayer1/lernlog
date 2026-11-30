import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Key,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { LearningTrack, TrackMode } from '../../types/lernlog';
import {
  checkGeminiAvailability,
  generateTrackDraftWithAi,
  loadByokGeminiKey,
  saveByokGeminiKey,
} from '../../services/geminiLernLogService';
import { HbsBadge, HbsButton, HbsModal } from '../ui/HbsUi';

const SUBJECTS = [
  'Mathematik',
  'Deutsch',
  'Englisch',
  'Geschichte',
  'Biologie',
  'Physik',
  'Chemie',
  'Geografie',
  'Ethik / Religion',
  'Informatik',
  'Kunst / Musik',
];

const GRADES = [
  'Jahrgang 5',
  'Jahrgang 6',
  'Jahrgang 7',
  'Jahrgang 8',
  'Jahrgang 9',
  'Jahrgang 10',
];

interface AiAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'generate' | 'byok';
  createdBy: string;
  onTrackGenerated: (track: LearningTrack) => void;
}

export const AiAssistantModal: React.FC<AiAssistantModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'generate',
  createdBy,
  onTrackGenerated,
}) => {
  const [tab, setTab] = useState<'generate' | 'byok'>(initialTab);
  const [topic, setTopic] = useState('');
  const [subject, setSubject] = useState('Mathematik');
  const [grade, setGrade] = useState('Jahrgang 7');
  const [mode, setMode] = useState<TrackMode>('stationsarbeit');
  const [moduleCount, setModuleCount] = useState(3);
  const [includeChoiceAndAdaptive, setIncludeChoiceAndAdaptive] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [serverConfigured, setServerConfigured] = useState(false);
  const [byokInput, setByokInput] = useState('');
  const [byokSaved, setByokSaved] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    setError(null);
    setByokInput(loadByokGeminiKey());
    checkGeminiAvailability().then((status) => {
      setServerConfigured(status.serverConfigured);
    });
  }, [isOpen, initialTab]);

  const hasAnyKey = serverConfigured || Boolean(loadByokGeminiKey());

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!topic.trim()) {
      setError('Bitte gib ein Thema für die Lernstrecke ein.');
      return;
    }
    setGenerating(true);
    try {
      const { track } = await generateTrackDraftWithAi({
        topic: topic.trim(),
        subject,
        grade,
        mode,
        moduleCount,
        includeChoiceAndAdaptive,
        createdBy,
      });
      onTrackGenerated(track);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'KI-Generierung fehlgeschlagen.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveByok = (e: React.FormEvent) => {
    e.preventDefault();
    saveByokGeminiKey(byokInput);
    setByokSaved(true);
    setTimeout(() => setByokSaved(false), 2000);
  };

  return (
    <HbsModal
      isOpen={isOpen}
      onClose={onClose}
      title="KI-Assistent für LernLOG (Google Gemini)"
      subtitle="Lernstrecken automatisch entwerfen oder eigenen Gemini-Schlüssel (BYOK) hinterlegen"
      maxWidthClass="max-w-2xl"
      footer={
        <HbsButton variant="secondary" onClick={onClose}>
          Schließen
        </HbsButton>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex bg-slate-100 p-1 rounded-xl gap-1">
          <button
            type="button"
            onClick={() => setTab('generate')}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 ${
              tab === 'generate'
                ? 'bg-white text-hbs-blue-deep shadow-xs'
                : 'text-hbs-slate-muted'
            }`}
          >
            <Sparkles className="w-4 h-4" /> Lernstrecke entwerfen
          </button>
          <button
            type="button"
            onClick={() => setTab('byok')}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 ${
              tab === 'byok'
                ? 'bg-white text-hbs-blue-deep shadow-xs'
                : 'text-hbs-slate-muted'
            }`}
          >
            <Key className="w-4 h-4" /> Eigener Schlüssel (BYOK)
          </button>
        </div>

        <HbsBadge
          label={
            loadByokGeminiKey()
              ? 'Eigener Schlüssel aktiv'
              : serverConfigured
              ? 'Schul-KI aktiv'
              : 'Kein Schlüssel aktiv'
          }
          variant={hasAnyKey ? 'teal' : 'amber'}
        />
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold">
          {error}
        </div>
      )}

      {tab === 'generate' && (
        <form onSubmit={handleGenerate} className="space-y-4">
          {!hasAnyKey && (
            <div className="p-3.5 rounded-xl bg-hbs-amber-light border border-hbs-amber/35 text-hbs-amber-dark text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2">
              <span>
                Aktuell ist weder ein zentraler Schul-Key noch ein eigener Schlüssel hinterlegt.
              </span>
              <button
                type="button"
                onClick={() => setTab('byok')}
                className="font-extrabold underline"
              >
                Jetzt eigenen kostenlosen Key eintragen →
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
              Thema / Lerninhalt
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="z. B. Satz des Pythagoras, Weimarer Republik, Gedichtanalyse …"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-hbs-slate-border text-sm font-semibold"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
                Fach
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-hbs-slate-border bg-white text-sm font-semibold"
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
                Jahrgang
              </label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-hbs-slate-border bg-white text-sm font-semibold"
              >
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
                Basis-Bausteine
              </label>
              <select
                value={moduleCount}
                onChange={(e) => setModuleCount(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-hbs-slate-border bg-white text-sm font-semibold"
              >
                <option value={2}>2 Bausteine</option>
                <option value={3}>3 Bausteine</option>
                <option value={4}>4 Bausteine</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
                Lernmodus
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as TrackMode)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-hbs-slate-border bg-white text-sm font-semibold"
              >
                <option value="stationsarbeit">Stationsarbeiten</option>
                <option value="lerntheke">Lerntheke</option>
              </select>
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-hbs-teal-light/40 border border-hbs-teal/25 cursor-pointer self-end min-h-[44px]">
              <input
                type="checkbox"
                checked={includeChoiceAndAdaptive}
                onChange={(e) => setIncludeChoiceAndAdaptive(e.target.checked)}
                className="w-4 h-4 rounded accent-hbs-teal"
              />
              <span className="text-xs font-bold text-hbs-slate-dark">
                Wahlbaustein &amp; adaptive Verzweigung direkt mitgenerieren
              </span>
            </label>
          </div>

          <HbsButton
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            disabled={generating}
          >
            {generating ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Lernstrecke wird mit Gemini entworfen …</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                <span>Lernstrecke als Entwurf generieren</span>
              </>
            )}
          </HbsButton>
        </form>
      )}

      {tab === 'byok' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-hbs-blue-soft/60 border border-hbs-blue/25 space-y-2 text-xs sm:text-sm text-hbs-slate-dark">
            <div className="font-black text-hbs-blue-deep">
              So erstellst du in 60 Sekunden deinen eigenen kostenlosen Gemini-Schlüssel (BYOK):
            </div>
            <ol className="list-decimal pl-5 space-y-1">
              <li>
                Öffne{' '}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-hbs-blue font-extrabold underline inline-flex items-center gap-1"
                >
                  aistudio.google.com/apikey <ExternalLink className="w-3 h-3" />
                </a>{' '}
                und melde dich mit deinem Google-Konto an.
              </li>
              <li>
                Klicke auf <strong>„Create API key“</strong> (kostenloses Free-Tier-Kontingent reicht für Unterrichtsvorbereitung völlig aus).
              </li>
              <li>Kopiere den erzeugten Schlüssel (beginnt meist mit <code>AIza...</code>).</li>
              <li>Füge ihn unten ein — er bleibt ausschließlich lokal in deinem Browser gespeichert.</li>
            </ol>
          </div>

          <form onSubmit={handleSaveByok} className="space-y-3">
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
                Dein persönlicher Gemini API-Key (optional, überschreibt Schul-Key)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  value={byokInput}
                  onChange={(e) => setByokInput(e.target.value)}
                  placeholder="AIza..."
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-hbs-slate-border font-mono text-sm"
                />
                <HbsButton type="submit" variant="teal">
                  <CheckCircle2 className="w-4 h-4" /> Speichern
                </HbsButton>
                {byokInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setByokInput('');
                      saveByokGeminiKey('');
                    }}
                    aria-label="Eigenen Schlüssel löschen"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              {byokSaved && (
                <p className="text-xs font-bold text-hbs-teal-deep mt-1">
                  BYOK-Schlüssel lokal im Browser gespeichert ✓
                </p>
              )}
            </div>
          </form>
        </div>
      )}
    </HbsModal>
  );
};
