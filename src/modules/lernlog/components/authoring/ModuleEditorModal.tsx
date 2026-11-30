import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookCopy,
  CheckSquare,
  Eye,
  FileText,
  Image as ImageIcon,
  Lightbulb,
  Link2,
  Loader2,
  Paperclip,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import {
  LearningModule,
  MaterialItem,
  MaterialSolution,
  MaterialType,
  ModuleLevelTag,
  SolutionVisibilityRule,
  StoredFileRef,
  TipItem,
} from '../../types/lernlog';
import { differentiateModuleWithAi } from '../../services/geminiLernLogService';
import { createId } from '../../utils/studentCode';
import { HbsBadge, HbsButton, HbsModal } from '../ui/HbsUi';
import { RichTextView } from '../ui/RichTextView';

interface ModuleEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  module: LearningModule;
  onSave: (updated: LearningModule) => void;
  onSaveAsTemplate: (mod: LearningModule) => void;
  onUploadFile: (
    file: File,
    scope: 'materials' | 'solutions'
  ) => Promise<StoredFileRef>;
}

const MATERIAL_TYPES: { type: MaterialType; label: string; icon: React.ReactNode }[] = [
  { type: 'text', label: 'Text', icon: <FileText className="w-4 h-4" /> },
  { type: 'pdf', label: 'PDF / Arbeitsblatt', icon: <Paperclip className="w-4 h-4" /> },
  { type: 'file', label: 'Weitere Datei', icon: <Upload className="w-4 h-4" /> },
  { type: 'link', label: 'Link', icon: <Link2 className="w-4 h-4" /> },
  { type: 'video', label: 'Video', icon: <Video className="w-4 h-4" /> },
  { type: 'image', label: 'Bild', icon: <ImageIcon className="w-4 h-4" /> },
];

const VISIBILITY_OPTIONS: { value: SolutionVisibilityRule; label: string }[] = [
  { value: 'immediate', label: 'Sofort sichtbar' },
  {
    value: 'after_work_or_submission',
    label: 'Nach eigener Bearbeitung oder Abgabe',
  },
  { value: 'after_module_done', label: 'Nach Erledigung des Bausteins' },
  { value: 'teacher_release', label: 'Nach Freigabe durch Lehrkraft' },
];

function moveItem<T>(arr: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (target < 0 || target >= arr.length) return arr;
  const copy = [...arr];
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item);
  return copy;
}

export const ModuleEditorModal: React.FC<ModuleEditorModalProps> = ({
  isOpen,
  onClose,
  module,
  onSave,
  onSaveAsTemplate,
  onUploadFile,
}) => {
  const [draft, setDraft] = useState<LearningModule>(() =>
    JSON.parse(JSON.stringify(module))
  );
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewTextIdx, setPreviewTextIdx] = useState<number | null>(null);
  const [aiLoadingLevel, setAiLoadingLevel] = useState<ModuleLevelTag | null>(null);

  const handleAiDifferentiate = async (targetLevel: ModuleLevelTag) => {
    setUploadError(null);
    setAiLoadingLevel(targetLevel);
    try {
      const { module: adapted } = await differentiateModuleWithAi({
        module: draft,
        targetLevel,
      });
      setDraft(adapted);
    } catch (err: any) {
      setUploadError(err?.message || 'KI-Differenzierung fehlgeschlagen.');
    } finally {
      setAiLoadingLevel(null);
    }
  };

  const addMaterial = (type: MaterialType) => {
    const labelMap: Record<MaterialType, string> = {
      text: 'Erklärender Text',
      pdf: 'PDF-Arbeitsblatt',
      file: 'Materialdatei',
      link: 'Externer Link',
      video: 'Lernvideo',
      image: 'Abbildung / Bild',
    };
    const newMat: MaterialItem = {
      id: createId('mat'),
      type,
      title: labelMap[type],
      textContent: type === 'text' ? '' : undefined,
      url: type === 'link' || type === 'video' ? '' : undefined,
      allowSubmission: false,
    };
    setDraft((prev) => ({
      ...prev,
      materials: [...prev.materials, newMat],
    }));
  };

  const updateMaterial = (index: number, patch: Partial<MaterialItem>) => {
    setDraft((prev) => {
      const copy = [...prev.materials];
      copy[index] = { ...copy[index], ...patch };
      return { ...prev, materials: copy };
    });
  };

  const updateSolution = (
    index: number,
    patch: Partial<MaterialSolution>
  ) => {
    setDraft((prev) => {
      const copy = [...prev.materials];
      const existing: MaterialSolution = copy[index].solution || {
        enabled: true,
        contentType: 'text',
        textContent: '',
        visibilityRule: 'after_work_or_submission',
      };
      copy[index] = {
        ...copy[index],
        solution: { ...existing, ...patch },
      };
      return { ...prev, materials: copy };
    });
  };

  const handleMaterialFileUpload = async (index: number, file: File) => {
    setUploadError(null);
    setUploadingTarget(`mat_${index}`);
    try {
      const ref = await onUploadFile(file, 'materials');
      updateMaterial(index, {
        fileRef: ref,
        title: draft.materials[index].title || file.name,
      });
    } catch (err: any) {
      setUploadError(err?.message || 'Datei-Upload fehlgeschlagen.');
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleSolutionFileUpload = async (index: number, file: File) => {
    setUploadError(null);
    setUploadingTarget(`sol_${index}`);
    try {
      const ref = await onUploadFile(file, 'solutions');
      updateSolution(index, {
        fileRef: ref,
        contentType: file.type.startsWith('image/') ? 'image' : 'file',
      });
    } catch (err: any) {
      setUploadError(err?.message || 'Musterlösungs-Upload fehlgeschlagen.');
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleTipFileUpload = async (file: File) => {
    setUploadError(null);
    setUploadingTarget('tip');
    try {
      const ref = await onUploadFile(file, 'materials');
      setDraft((prev) => ({
        ...prev,
        tip: {
          ...(prev.tip || { contentType: 'pdf' }),
          contentType: file.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'file',
          fileRef: ref,
        },
      }));
    } catch (err: any) {
      setUploadError(err?.message || 'Tipp-Datei-Upload fehlgeschlagen.');
    } finally {
      setUploadingTarget(null);
    }
  };

  const addSubtask = () => {
    setDraft((prev) => ({
      ...prev,
      subtasks: [
        ...prev.subtasks,
        { id: createId('st'), title: '', allowSubmission: false },
      ],
    }));
  };

  const toggleTip = (enabled: boolean) => {
    setDraft((prev) => ({
      ...prev,
      tip: enabled
        ? prev.tip || { contentType: 'text', title: 'Tipp', textContent: '' }
        : undefined,
    }));
  };

  const updateTip = (patch: Partial<TipItem>) => {
    setDraft((prev) => ({
      ...prev,
      tip: prev.tip ? { ...prev.tip, ...patch } : undefined,
    }));
  };

  const handleSave = () => {
    const cleaned: LearningModule = {
      ...draft,
      title: draft.title.trim() || 'Unbenannter Lernbaustein',
      subtasks: draft.subtasks.filter((s) => s.title.trim().length > 0),
    };
    onSave(cleaned);
    onClose();
  };

  return (
    <HbsModal
      isOpen={isOpen}
      onClose={onClose}
      title="Lernbaustein bearbeiten"
      subtitle="Materialien frei kombinieren, Teilaufgaben, Tipp und Musterlösungen einrichten"
      maxWidthClass="max-w-4xl"
      footer={
        <>
          <HbsButton
            variant="secondary"
            onClick={() => onSaveAsTemplate(draft)}
            className="mr-auto"
          >
            <BookCopy className="w-4 h-4" /> Als Vorlage sichern
          </HbsButton>
          <HbsButton variant="secondary" onClick={onClose}>
            Abbrechen
          </HbsButton>
          <HbsButton variant="teal" onClick={handleSave}>
            Baustein übernehmen
          </HbsButton>
        </>
      }
    >
      {uploadError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
          {uploadError}
        </div>
      )}

      {/* Basisdaten */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
        <div className="sm:col-span-8">
          <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
            Baustein-Titel
          </label>
          <input
            type="text"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="z. B. B1 · Brüche im Alltag"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-hbs-slate-border font-bold text-hbs-slate-dark focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
          />
        </div>

        <div className="sm:col-span-4">
          <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
            Ungefähre Bearbeitungszeit (Min.)
          </label>
          <input
            type="number"
            min={1}
            max={240}
            value={draft.estimatedMinutes ?? ''}
            onChange={(e) =>
              setDraft({
                ...draft,
                estimatedMinutes: e.target.value ? Number(e.target.value) : undefined,
              })
            }
            placeholder="optional, z. B. 20"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-hbs-slate-border text-hbs-slate-dark focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
          />
        </div>

        <div className="sm:col-span-12">
          <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
            Arbeitsanweisung / Kurzbeschreibung
          </label>
          <textarea
            rows={2}
            value={draft.description ?? ''}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            placeholder="Worum geht es in diesem Arbeitsschritt?"
            className="w-full p-3 rounded-xl border border-hbs-slate-border text-sm text-hbs-slate focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
          />
        </div>

        <div className="sm:col-span-8">
          <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
            Lernziel für den Lernziel-Check (optional)
          </label>
          <input
            type="text"
            value={draft.learningGoal ?? ''}
            onChange={(e) => setDraft({ ...draft, learningGoal: e.target.value })}
            placeholder="z. B. Ich kann Zähler und Nenner sicher unterscheiden."
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-hbs-slate-border text-sm focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
          />
        </div>

        <div className="sm:col-span-4">
          <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
            Niveaustufe (optional)
          </label>
          <select
            value={draft.levelTag ?? ''}
            onChange={(e) =>
              setDraft({
                ...draft,
                levelTag: (e.target.value || undefined) as ModuleLevelTag | undefined,
              })
            }
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-hbs-slate-border bg-white text-sm font-semibold text-hbs-slate-dark"
          >
            <option value="">Ohne Niveaustufe</option>
            <option value="basis">Basis</option>
            <option value="standard">Standard</option>
            <option value="vertiefung">Vertiefung</option>
          </select>
        </div>

        <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2.5 cursor-pointer min-h-[40px] px-3.5 py-2 rounded-xl bg-hbs-blue-soft/60 border border-hbs-blue/20">
            <input
              type="checkbox"
              checked={Boolean(draft.requireTeacherConfirmation)}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  requireTeacherConfirmation: e.target.checked,
                })
              }
              className="w-4 h-4 rounded accent-hbs-blue"
            />
            <span className="text-xs sm:text-sm font-bold text-hbs-slate-dark">
              Abschluss durch Lehrkraft gegenprüfen (z. B. Heftkontrolle / mündlicher Check)
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-extrabold uppercase text-hbs-slate-muted inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-hbs-blue" /> KI-Differenzierung:
            </span>
            {(['basis', 'standard', 'vertiefung'] as ModuleLevelTag[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                disabled={aiLoadingLevel !== null}
                onClick={() => handleAiDifferentiate(lvl)}
                className="min-h-[36px] px-2.5 rounded-lg border border-hbs-blue/30 bg-white hover:bg-hbs-blue-soft text-xs font-bold text-hbs-blue-deep inline-flex items-center gap-1 disabled:opacity-50"
              >
                {aiLoadingLevel === lvl && (
                  <Loader2 className="w-3 h-3 animate-spin" />
                )}
                {lvl === 'basis'
                  ? 'Basis'
                  : lvl === 'standard'
                  ? 'Standard'
                  : 'Vertiefung'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Materialien */}
      <div className="pt-4 border-t border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-hbs-slate-dark">
              Materialelemente ({draft.materials.length})
            </h3>
            <p className="text-xs text-hbs-slate-muted">
              Frei mischbar & sortierbar – inkl. individueller Abgabe & Musterlösung je Material.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {MATERIAL_TYPES.map((mt) => (
            <button
              key={mt.type}
              type="button"
              onClick={() => addMaterial(mt.type)}
              className="min-h-[44px] px-3 rounded-xl border border-hbs-slate-border bg-hbs-blue-soft/60 hover:bg-hbs-blue-light text-hbs-blue-deep text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              {mt.icon}
              <span>+ {mt.label}</span>
            </button>
          ))}
        </div>

        {draft.materials.map((mat, idx) => (
          <div
            key={mat.id}
            className="p-4 rounded-xl border border-hbs-slate-border bg-slate-50/70 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HbsBadge label={mat.type.toUpperCase()} variant="blue" />
                <input
                  type="text"
                  value={mat.title}
                  onChange={(e) => updateMaterial(idx, { title: e.target.value })}
                  placeholder="Materialtitel"
                  className="min-h-[40px] px-3 rounded-lg border border-slate-200 bg-white text-sm font-bold text-hbs-slate-dark"
                />
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      materials: moveItem(p.materials, idx, -1),
                    }))
                  }
                  disabled={idx === 0}
                  aria-label="Material nach oben"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      materials: moveItem(p.materials, idx, 1),
                    }))
                  }
                  disabled={idx === draft.materials.length - 1}
                  aria-label="Material nach unten"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      materials: p.materials.filter((_, i) => i !== idx),
                    }))
                  }
                  aria-label="Material löschen"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {mat.type === 'text' && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { label: 'Fett', snippet: '**fetter Text**' },
                        { label: 'Kursiv', snippet: '*kursiv*' },
                        { label: 'Liste', snippet: '\n- Punkt 1\n- Punkt 2' },
                        { label: 'Merksatz', snippet: '\n> Merksatz: ...' },
                      ] as const
                    ).map((fmt) => (
                      <button
                        key={fmt.label}
                        type="button"
                        onClick={() =>
                          updateMaterial(idx, {
                            textContent: `${mat.textContent || ''}${
                              mat.textContent ? ' ' : ''
                            }${fmt.snippet}`,
                          })
                        }
                        className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-hbs-blue-soft text-[11px] font-bold text-hbs-slate"
                      >
                        + {fmt.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewTextIdx((cur) => (cur === idx ? null : idx))
                    }
                    className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold text-hbs-blue hover:bg-hbs-blue-soft inline-flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {previewTextIdx === idx ? 'Bearbeiten' : 'Vorschau'}
                  </button>
                </div>

                {previewTextIdx === idx ? (
                  <div className="p-3 rounded-xl border border-slate-200 bg-hbs-bg-paper">
                    <RichTextView content={mat.textContent ?? ''} />
                  </div>
                ) : (
                  <textarea
                    rows={4}
                    value={mat.textContent ?? ''}
                    onChange={(e) =>
                      updateMaterial(idx, { textContent: e.target.value })
                    }
                    placeholder="Erklärender Text, **fett**, - Aufzählungen oder > Merksatz …"
                    className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm"
                  />
                )}
              </div>
            )}

            {(mat.type === 'link' || mat.type === 'video' || mat.type === 'image') && (
              <input
                type="url"
                value={mat.url ?? ''}
                onChange={(e) => updateMaterial(idx, { url: e.target.value })}
                placeholder={
                  mat.type === 'video'
                    ? 'Video-URL (z. B. YouTube-Link oder MP4-URL)'
                    : mat.type === 'image'
                    ? 'Bild-URL (oder unten Datei hochladen)'
                    : 'https://...'
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
              />
            )}

            {(mat.type === 'pdf' || mat.type === 'file' || mat.type === 'image') && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[44px] px-4 rounded-xl border border-hbs-blue/30 bg-white hover:bg-hbs-blue-soft text-hbs-blue-deep text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
                  {uploadingTarget === `mat_${idx}` ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>
                    {mat.fileRef
                      ? `Datei ersetzen (${mat.fileRef.name})`
                      : 'Datei hochladen (PDF, Bild, Dokument)'}
                  </span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleMaterialFileUpload(idx, f);
                      e.target.value = '';
                    }}
                  />
                </label>
                {mat.fileRef && (
                  <span className="text-xs font-semibold text-hbs-teal-deep bg-hbs-teal-light px-2.5 py-1 rounded-lg">
                    Hochgeladen: {mat.fileRef.name}
                  </span>
                )}
              </div>
            )}

            {/* Abgabe & Musterlösung pro Material */}
            <div className="pt-2 border-t border-slate-200/80 space-y-2">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-hbs-slate cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={mat.allowSubmission}
                    onChange={(e) =>
                      updateMaterial(idx, { allowSubmission: e.target.checked })
                    }
                    className="w-4 h-4 rounded accent-hbs-blue"
                  />
                  Schülerabgabe (Datei-Upload) zu diesem Material erlauben
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-hbs-slate cursor-pointer min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={Boolean(mat.solution?.enabled)}
                    onChange={(e) =>
                      updateSolution(idx, { enabled: e.target.checked })
                    }
                    className="w-4 h-4 rounded accent-hbs-teal"
                  />
                  Musterlösung hinterlegen
                </label>
              </div>

              {mat.solution?.enabled && (
                <div className="p-3 rounded-xl bg-white border border-hbs-teal/30 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-extrabold uppercase text-hbs-slate-muted mb-1">
                        Sichtbarkeit der Musterlösung
                      </label>
                      <select
                        value={mat.solution.visibilityRule}
                        onChange={(e) =>
                          updateSolution(idx, {
                            visibilityRule: e.target.value as SolutionVisibilityRule,
                          })
                        }
                        className="w-full min-h-[40px] px-3 rounded-lg border border-slate-200 text-xs font-semibold"
                      >
                        {VISIBILITY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold uppercase text-hbs-slate-muted mb-1">
                        Format der Musterlösung
                      </label>
                      <select
                        value={mat.solution.contentType}
                        onChange={(e) =>
                          updateSolution(idx, {
                            contentType: e.target.value as MaterialSolution['contentType'],
                          })
                        }
                        className="w-full min-h-[40px] px-3 rounded-lg border border-slate-200 text-xs font-semibold"
                      >
                        <option value="text">Lösungstext</option>
                        <option value="file">Lösungsdatei (PDF/Dokument)</option>
                        <option value="image">Lösungsbild</option>
                        <option value="link">Externer Lösungslink</option>
                      </select>
                    </div>
                  </div>

                  {mat.solution.contentType === 'text' && (
                    <textarea
                      rows={2}
                      value={mat.solution.textContent ?? ''}
                      onChange={(e) =>
                        updateSolution(idx, { textContent: e.target.value })
                      }
                      placeholder="Musterlösung als Text eingeben …"
                      className="w-full p-2.5 rounded-lg border border-slate-200 text-xs sm:text-sm"
                    />
                  )}

                  {mat.solution.contentType === 'link' && (
                    <input
                      type="url"
                      value={mat.solution.url ?? ''}
                      onChange={(e) => updateSolution(idx, { url: e.target.value })}
                      placeholder="https://..."
                      className="w-full min-h-[40px] px-3 rounded-lg border border-slate-200 text-xs sm:text-sm"
                    />
                  )}

                  {(mat.solution.contentType === 'file' ||
                    mat.solution.contentType === 'image') && (
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="min-h-[40px] px-3 rounded-lg border border-hbs-teal/40 bg-hbs-teal-light/40 text-hbs-teal-deep text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                        {uploadingTarget === `sol_${idx}` ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        <span>
                          {mat.solution.fileRef
                            ? `Ersetzen (${mat.solution.fileRef.name})`
                            : 'Musterlösungs-Datei hochladen'}
                        </span>
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleSolutionFileUpload(idx, f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Teilaufgaben */}
      <div className="pt-4 border-t border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-hbs-slate-dark flex items-center gap-1.5">
              <CheckSquare className="w-4 h-4 text-hbs-teal" />
              Teilaufgaben ({draft.subtasks.length})
            </h3>
            <p className="text-xs text-hbs-slate-muted">
              Schüler:innen haken diese einzeln ab; daraus berechnet sich der Prozentfortschritt.
            </p>
          </div>
          <HbsButton variant="secondary" onClick={addSubtask}>
            <Plus className="w-4 h-4" /> Teilaufgabe
          </HbsButton>
        </div>

        {draft.subtasks.length === 0 && (
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-hbs-slate cursor-pointer">
            <input
              type="checkbox"
              checked={draft.allowModuleDifficultyRating !== false}
              onChange={(e) =>
                setDraft({ ...draft, allowModuleDifficultyRating: e.target.checked })
              }
              className="w-4 h-4 rounded accent-hbs-blue"
            />
            Bei Baustein ohne Teilaufgaben eine Gesamteinschätzung zur Schwierigkeit erlauben
          </label>
        )}

        <div className="space-y-2">
          {draft.subtasks.map((st, idx) => (
            <div
              key={st.id}
              className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
            >
              <span className="text-xs font-bold text-hbs-slate-muted w-6 text-center">
                {idx + 1}.
              </span>
              <input
                type="text"
                value={st.title}
                onChange={(e) => {
                  const copy = [...draft.subtasks];
                  copy[idx] = { ...copy[idx], title: e.target.value };
                  setDraft({ ...draft, subtasks: copy });
                }}
                placeholder="Beschreibung der Teilaufgabe …"
                className="flex-1 min-h-[40px] px-3 rounded-lg border border-slate-200 bg-white text-sm"
              />
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-hbs-slate px-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(st.allowSubmission)}
                  onChange={(e) => {
                    const copy = [...draft.subtasks];
                    copy[idx] = { ...copy[idx], allowSubmission: e.target.checked };
                    setDraft({ ...draft, subtasks: copy });
                  }}
                  className="w-4 h-4 rounded accent-hbs-blue"
                />
                Abgabe
              </label>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    subtasks: p.subtasks.filter((_, i) => i !== idx),
                  }))
                }
                aria-label="Teilaufgabe löschen"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Optionaler Tipp */}
      <div className="pt-4 border-t border-slate-200 space-y-3">
        <label className="inline-flex items-center gap-2 text-sm font-black text-hbs-slate-dark cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(draft.tip)}
            onChange={(e) => toggleTip(e.target.checked)}
            className="w-4 h-4 rounded accent-hbs-amber"
          />
          <Lightbulb className="w-4 h-4 text-hbs-amber" />
          Optionalen Tipp für Schüler:innen einrichten
        </label>
        <p className="text-xs text-hbs-slate-muted">
          Ist kein Tipp aktiviert, wird in der Schüleransicht kein Tipp-Button angezeigt.
        </p>

        {draft.tip && (
          <div className="p-4 rounded-xl bg-hbs-amber-light/50 border border-hbs-amber/30 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={draft.tip.title ?? ''}
                onChange={(e) => updateTip({ title: e.target.value })}
                placeholder="Tipp-Überschrift"
                className="min-h-[40px] px-3 rounded-lg border border-hbs-amber/30 bg-white text-sm font-semibold"
              />
              <select
                value={draft.tip.contentType}
                onChange={(e) =>
                  updateTip({ contentType: e.target.value as TipItem['contentType'] })
                }
                className="min-h-[40px] px-3 rounded-lg border border-hbs-amber/30 bg-white text-sm font-semibold"
              >
                <option value="text">Tipp als Text</option>
                <option value="pdf">Tipp als PDF / Datei</option>
                <option value="link">Tipp als Link</option>
                <option value="video">Tipp als Video</option>
              </select>
            </div>

            {draft.tip.contentType === 'text' && (
              <textarea
                rows={2}
                value={draft.tip.textContent ?? ''}
                onChange={(e) => updateTip({ textContent: e.target.value })}
                placeholder="Hilfestellung für die Bearbeitung …"
                className="w-full p-3 rounded-lg border border-hbs-amber/30 bg-white text-sm"
              />
            )}

            {(draft.tip.contentType === 'link' || draft.tip.contentType === 'video') && (
              <input
                type="url"
                value={draft.tip.url ?? ''}
                onChange={(e) => updateTip({ url: e.target.value })}
                placeholder="https://..."
                className="w-full min-h-[40px] px-3 rounded-lg border border-hbs-amber/30 bg-white text-sm"
              />
            )}

            {(draft.tip.contentType === 'pdf' || draft.tip.contentType === 'file') && (
              <div className="flex items-center gap-2">
                <label className="min-h-[40px] px-3 rounded-lg border border-hbs-amber/40 bg-white text-hbs-amber-dark text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  {uploadingTarget === 'tip' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>
                    {draft.tip.fileRef
                      ? `Ersetzen (${draft.tip.fileRef.name})`
                      : 'Tipp-Datei hochladen'}
                  </span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleTipFileUpload(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            )}
          </div>
        )}
      </div>
    </HbsModal>
  );
};
