import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookCopy,
  Check,
  Edit3,
  Eye,
  GitBranch,
  GitFork,
  GripVertical,
  Layers,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AdaptiveBranchNode,
  AssignmentTarget,
  ChoiceGroupNode,
  LearningModule,
  LearningTrack,
  LernLogTemplate,
  StoredFileRef,
  StudentTrackProgress,
  TrackMode,
  TrackNode,
} from '../../types/lernlog';
import { cloneModuleWithFreshIds } from '../../engine/progressEngine';
import { createId } from '../../utils/studentCode';
import { SCHOOL_CLASSES } from '../auth/LoginModal';
import { HbsBadge, HbsButton, HbsCard, HbsModal } from '../ui/HbsUi';
import { LevelBadge } from '../ui/LevelBadge';
import { ModuleEditorModal } from './ModuleEditorModal';
import { TemplatesLibraryModal } from './TemplatesLibraryModal';
import { StudentTrackView } from '../student/StudentTrackView';

const SUBJECT_PRESETS = [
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
  'Sonstiges',
];

const GRADE_PRESETS = [
  'Jahrgang 5',
  'Jahrgang 6',
  'Jahrgang 7',
  'Jahrgang 8',
  'Jahrgang 9',
  'Jahrgang 10',
];

interface TrackEditorProps {
  track: LearningTrack;
  templates: LernLogTemplate[];
  onSave: (track: LearningTrack) => Promise<void>;
  onCancel: () => void;
  onSaveModuleTemplate: (mod: LearningModule) => Promise<void>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
  onUploadFile: (
    file: File,
    scope: 'materials' | 'solutions' | 'submissions'
  ) => Promise<StoredFileRef>;
  resolveFileUrl: (ref: StoredFileRef) => Promise<string | null>;
  onOpenAiAssistant?: () => void;
}

type EditingModuleTarget =
  | { kind: 'standard'; nodeIndex: number }
  | { kind: 'choice'; nodeIndex: number; optionIndex: number }
  | {
      kind: 'branch';
      nodeIndex: number;
      side: 'below' | 'at_or_above';
      branchIndex: number;
    };

function createEmptyModule(title = 'Neuer Lernbaustein'): LearningModule {
  return {
    id: createId('mod'),
    title,
    description: '',
    materials: [],
    subtasks: [],
    allowModuleDifficultyRating: true,
  };
}

function moveNode<T>(arr: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (target < 0 || target >= arr.length) return arr;
  const copy = [...arr];
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item);
  return copy;
}

export const TrackEditor: React.FC<TrackEditorProps> = ({
  track,
  templates,
  onSave,
  onCancel,
  onSaveModuleTemplate,
  onDeleteTemplate,
  onUploadFile,
  resolveFileUrl,
  onOpenAiAssistant,
}) => {
  const [draft, setDraft] = useState<LearningTrack>(() =>
    JSON.parse(JSON.stringify(track))
  );
  const [editingTarget, setEditingTarget] = useState<EditingModuleTarget | null>(
    null
  );
  const [showModuleTemplates, setShowModuleTemplates] = useState(false);
  const [showStudentPreview, setShowStudentPreview] = useState(false);
  const [previewProgress, setPreviewProgress] = useState<
    StudentTrackProgress | undefined
  >(undefined);
  const [draggedNodeIdx, setDraggedNodeIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const availableSourceModules = useMemo(() => {
    const list: { id: string; title: string }[] = [];
    for (const node of draft.nodes) {
      if (node.kind === 'module') {
        list.push({ id: node.module.id, title: node.module.title });
      } else if (node.kind === 'choice_group') {
        for (const opt of node.options) {
          list.push({ id: opt.id, title: `${node.title}: ${opt.title}` });
        }
      }
    }
    return list;
  }, [draft.nodes]);

  const toggleTarget = (target: AssignmentTarget) => {
    setDraft((prev) => {
      const exists = prev.assignedTargets.some(
        (t) => t.type === target.type && t.value === target.value
      );
      return {
        ...prev,
        assignedTargets: exists
          ? prev.assignedTargets.filter(
              (t) => !(t.type === target.type && t.value === target.value)
            )
          : [...prev.assignedTargets, target],
      };
    });
  };

  const addStandardNode = (mod?: LearningModule) => {
    const newNode: TrackNode = {
      id: createId('node'),
      kind: 'module',
      module: mod || createEmptyModule(`Baustein ${draft.nodes.length + 1}`),
    };
    setDraft((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
  };

  const addChoiceGroupNode = () => {
    const newNode: ChoiceGroupNode = {
      id: createId('node'),
      kind: 'choice_group',
      title: `Wahlbaustein ${draft.nodes.length + 1}`,
      prompt: 'Wähle eine Option',
      options: [
        createEmptyModule('Option A'),
        createEmptyModule('Option B'),
      ],
    };
    setDraft((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
  };

  const addAdaptiveBranchNode = () => {
    const defaultSource = availableSourceModules[availableSourceModules.length - 1]?.id || '';
    const newNode: AdaptiveBranchNode = {
      id: createId('node'),
      kind: 'adaptive_branch',
      title: 'Adaptiver Weiterweg',
      sourceModuleId: defaultSource,
      threshold: 3.5,
      belowLabel: 'Vertiefung & Transfer (Index < 3,5)',
      atOrAboveLabel: 'Angeleitete Übung (Index ≥ 3,5)',
      belowBranch: [createEmptyModule('Vertiefungsbaustein')],
      atOrAboveBranch: [createEmptyModule('Übungsbaustein')],
    };
    setDraft((prev) => ({
      ...prev,
      enableDifficultyReflection: true,
      enableAdaptiveBranching: true,
      nodes: [...prev.nodes, newNode],
    }));
  };

  const getEditingModule = (): LearningModule | null => {
    if (!editingTarget) return null;
    const node = draft.nodes[editingTarget.nodeIndex];
    if (!node) return null;
    if (editingTarget.kind === 'standard' && node.kind === 'module') {
      return node.module;
    }
    if (editingTarget.kind === 'choice' && node.kind === 'choice_group') {
      return node.options[editingTarget.optionIndex] || null;
    }
    if (editingTarget.kind === 'branch' && node.kind === 'adaptive_branch') {
      const list =
        editingTarget.side === 'below' ? node.belowBranch : node.atOrAboveBranch;
      return list[editingTarget.branchIndex] || null;
    }
    return null;
  };

  const saveEditedModule = (updated: LearningModule) => {
    if (!editingTarget) return;
    setDraft((prev) => {
      const nodes = [...prev.nodes];
      const node = nodes[editingTarget.nodeIndex];
      if (!node) return prev;

      if (editingTarget.kind === 'standard' && node.kind === 'module') {
        nodes[editingTarget.nodeIndex] = { ...node, module: updated };
      } else if (editingTarget.kind === 'choice' && node.kind === 'choice_group') {
        const options = [...node.options];
        options[editingTarget.optionIndex] = updated;
        nodes[editingTarget.nodeIndex] = { ...node, options };
      } else if (editingTarget.kind === 'branch' && node.kind === 'adaptive_branch') {
        if (editingTarget.side === 'below') {
          const belowBranch = [...node.belowBranch];
          belowBranch[editingTarget.branchIndex] = updated;
          nodes[editingTarget.nodeIndex] = { ...node, belowBranch };
        } else {
          const atOrAboveBranch = [...node.atOrAboveBranch];
          atOrAboveBranch[editingTarget.branchIndex] = updated;
          nodes[editingTarget.nodeIndex] = { ...node, atOrAboveBranch };
        }
      }
      return { ...prev, nodes };
    });
  };

  const handlePersist = async (publish?: boolean) => {
    setSaving(true);
    try {
      await onSave({
        ...draft,
        title: draft.title.trim() || 'Unbenannte Lernstrecke',
        status: publish === undefined ? draft.status : publish ? 'published' : 'draft',
        updatedAt: Date.now(),
      });
    } finally {
      setSaving(false);
    }
  };

  const editingModule = getEditingModule();

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <HbsButton variant="secondary" onClick={onCancel}>
            <ArrowLeft className="w-4 h-4" /> Zurück
          </HbsButton>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-hbs-slate-dark">
              Lernstrecke bearbeiten
            </h2>
            <p className="text-xs sm:text-sm text-hbs-slate-muted">
              Bausteine kombinieren, Klassen zuweisen & Lernweg-Steuerung festlegen
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenAiAssistant && (
            <HbsButton variant="secondary" onClick={onOpenAiAssistant}>
              <Sparkles className="w-4 h-4 text-hbs-teal" /> KI-Assistent
            </HbsButton>
          )}
          <HbsButton
            variant="secondary"
            onClick={() => {
              setPreviewProgress(undefined);
              setShowStudentPreview(true);
            }}
          >
            <Eye className="w-4 h-4 text-hbs-blue" /> Schüler-Vorschau
          </HbsButton>
          <HbsButton
            variant="secondary"
            disabled={saving}
            onClick={() => handlePersist(false)}
          >
            <Save className="w-4 h-4" /> Als Entwurf speichern
          </HbsButton>
          <HbsButton
            variant="teal"
            disabled={saving}
            onClick={() => handlePersist(true)}
          >
            <Check className="w-4 h-4" /> Veröffentlichen &amp; speichern
          </HbsButton>
        </div>
      </div>

      {/* 2-spaltige Werkbank nach responsive-school-apps */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Linke Spalte: Metadaten, Klassen, Modus */}
        <HbsCard className="lg:col-span-5 xl:col-span-4 space-y-5">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
              Titel der Lernstrecke
            </label>
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="z. B. Brüche verstehen"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-hbs-slate-border font-bold text-hbs-slate-dark focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
              Fach
            </label>
            <select
              value={draft.subject}
              onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-hbs-slate-border bg-white font-semibold text-hbs-slate-dark"
            >
              {SUBJECT_PRESETS.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted mb-1">
              Kurzbeschreibung
            </label>
            <textarea
              rows={3}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              placeholder="Worum geht es in dieser Lernstrecke?"
              className="w-full p-3 rounded-xl border border-hbs-slate-border text-sm text-hbs-slate focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
            />
          </div>

          {/* Klassen & Jahrgänge */}
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted">
              Zuweisen an Klassen & Jahrgänge
            </label>
            <p className="text-xs text-hbs-slate-muted">
              Fortschritte und Abgaben bleiben je Klasse strikt getrennt.
            </p>

            {draft.assignedTargets.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-1">
                {draft.assignedTargets.map((t) => (
                  <button
                    key={`${t.type}_${t.value}`}
                    type="button"
                    onClick={() => toggleTarget(t)}
                    className="min-h-[34px] px-2.5 rounded-full bg-hbs-blue-light text-hbs-blue-deep border border-hbs-blue/25 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <span>
                      {t.type === 'class' ? `Klasse ${t.value}` : t.value}
                    </span>
                    <X className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <div className="text-[11px] font-bold text-hbs-slate-muted">
                Jahrgänge:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {GRADE_PRESETS.map((grade) => {
                  const active = draft.assignedTargets.some(
                    (t) => t.type === 'grade' && t.value === grade
                  );
                  return (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => toggleTarget({ type: 'grade', value: grade })}
                      className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold border transition-colors ${
                        active
                          ? 'bg-hbs-blue text-white border-hbs-blue'
                          : 'bg-slate-50 text-hbs-slate border-slate-200 hover:bg-hbs-blue-soft'
                      }`}
                    >
                      {grade}
                    </button>
                  );
                })}
              </div>

              <div className="text-[11px] font-bold text-hbs-slate-muted pt-1">
                Einzelne Klassen:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SCHOOL_CLASSES.map((cls) => {
                  const active = draft.assignedTargets.some(
                    (t) => t.type === 'class' && t.value === cls
                  );
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => toggleTarget({ type: 'class', value: cls })}
                      className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold border transition-colors ${
                        active
                          ? 'bg-hbs-teal text-white border-hbs-teal'
                          : 'bg-slate-50 text-hbs-slate border-slate-200 hover:bg-hbs-teal-light/60'
                      }`}
                    >
                      {cls}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Freischaltungsmodus */}
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <label className="block text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted">
              Freischaltungsmodus
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  {
                    mode: 'stationsarbeit' as TrackMode,
                    title: 'Stationsarbeiten',
                    desc: 'Nächster Baustein erst nach Abschluss offen.',
                  },
                  {
                    mode: 'lerntheke' as TrackMode,
                    title: 'Lerntheke',
                    desc: 'Alle Bausteine sofort offen, freie Reihenfolge.',
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.mode}
                  type="button"
                  onClick={() => setDraft({ ...draft, mode: item.mode })}
                  className={`p-3 rounded-xl border text-left transition-all min-h-[76px] ${
                    draft.mode === item.mode
                      ? 'border-hbs-blue bg-hbs-blue-soft ring-2 ring-hbs-blue/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs sm:text-sm font-black text-hbs-slate-dark">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-hbs-slate-muted mt-0.5">
                    {item.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Reflexion & Adaptive Verzweigung */}
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enableDifficultyReflection}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    enableDifficultyReflection: e.target.checked,
                  })
                }
                className="w-4 h-4 mt-0.5 rounded accent-hbs-blue"
              />
              <div>
                <span className="text-xs font-extrabold text-hbs-slate-dark block">
                  Schwierigkeitsreflexion (Skala 1–5) aktivieren
                </span>
                <span className="text-[11px] text-hbs-slate-muted">
                  Erzeugt automatischen Bausteinindex (persönliche Wahrnehmung, keine Note).
                </span>
              </div>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enableAdaptiveBranching}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    enableAdaptiveBranching: e.target.checked,
                    enableDifficultyReflection:
                      e.target.checked || draft.enableDifficultyReflection,
                  })
                }
                className="w-4 h-4 mt-0.5 rounded accent-hbs-teal"
              />
              <div>
                <span className="text-xs font-extrabold text-hbs-slate-dark block">
                  Adaptive Entweder-oder-Verzweigungen erlauben
                </span>
                <span className="text-[11px] text-hbs-slate-muted">
                  Macht die Einschätzung am Entscheidungspunkt zur Pflicht.
                </span>
              </div>
            </label>
          </div>
        </HbsCard>

        {/* Rechte Spalte: Sortierbare Lernbausteine & Pfad */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <HbsCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-black text-hbs-slate-dark">
                  Lernpfad & Bausteine ({draft.nodes.length})
                </h3>
                <p className="text-xs text-hbs-slate-muted">
                  Bausteine beliebig anordnen, Wahlgruppen („Wähle eine Option“) und adaptive Verzweigungen einbauen.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <HbsButton variant="primary" onClick={() => addStandardNode()}>
                <Plus className="w-4 h-4" /> Lernbaustein
              </HbsButton>
              <HbsButton variant="secondary" onClick={addChoiceGroupNode}>
                <GitFork className="w-4 h-4" /> Wahlbaustein-Gruppe
              </HbsButton>
              <HbsButton variant="secondary" onClick={addAdaptiveBranchNode}>
                <GitBranch className="w-4 h-4" /> Adaptive Verzweigung
              </HbsButton>
              <HbsButton
                variant="ghost"
                onClick={() => setShowModuleTemplates(true)}
              >
                <BookCopy className="w-4 h-4" /> Aus Baustein-Vorlage
              </HbsButton>
            </div>

            {draft.nodes.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-hbs-bg border border-dashed border-hbs-slate-border space-y-2">
                <Layers className="w-8 h-8 text-hbs-blue mx-auto opacity-75" />
                <p className="text-sm font-bold text-hbs-slate-dark">
                  Noch keine Lernbausteine angelegt.
                </p>
                <p className="text-xs text-hbs-slate-muted">
                  Starte oben mit „+ Lernbaustein“ oder füge eine gespeicherte Vorlage ein.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {draft.nodes.map((node, idx) => (
                  <div
                    key={node.id}
                    draggable
                    onDragStart={() => setDraggedNodeIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggedNodeIdx === null || draggedNodeIdx === idx) return;
                      setDraft((p) => {
                        const copy = [...p.nodes];
                        const [moved] = copy.splice(draggedNodeIdx, 1);
                        copy.splice(idx, 0, moved);
                        return { ...p, nodes: copy };
                      });
                      setDraggedNodeIdx(null);
                    }}
                    onDragEnd={() => setDraggedNodeIdx(null)}
                    className={`p-4 rounded-2xl border bg-hbs-bg/50 space-y-3 transition-all ${
                      draggedNodeIdx === idx
                        ? 'border-hbs-blue ring-2 ring-hbs-blue/25 opacity-75'
                        : 'border-hbs-slate-border'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          title="Zum Umsortieren ziehen"
                          className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-hbs-blue p-1"
                        >
                          <GripVertical className="w-4 h-4" />
                        </span>
                        <span className="w-7 h-7 rounded-full bg-hbs-blue text-white text-xs font-black flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        {node.kind === 'module' && (
                          <HbsBadge label="Lernbaustein" variant="blue" />
                        )}
                        {node.kind === 'choice_group' && (
                          <HbsBadge label="Wahlbausteine" variant="amber" />
                        )}
                        {node.kind === 'adaptive_branch' && (
                          <HbsBadge label="Adaptive Verzweigung" variant="teal" />
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              nodes: moveNode(p.nodes, idx, -1),
                            }))
                          }
                          disabled={idx === 0}
                          aria-label="Schritt nach oben"
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              nodes: moveNode(p.nodes, idx, 1),
                            }))
                          }
                          disabled={idx === draft.nodes.length - 1}
                          aria-label="Schritt nach unten"
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              nodes: p.nodes.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Schritt entfernen"
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Standard Module Node */}
                    {node.kind === 'module' && (
                      <div className="p-3.5 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm sm:text-base font-extrabold text-hbs-slate-dark">
                              {node.module.title}
                            </span>
                            <LevelBadge level={node.module.levelTag} compact />
                            {node.module.requireTeacherConfirmation && (
                              <HbsBadge label="Lehrkraft-Check" variant="amber" />
                            )}
                          </div>
                          <div className="text-xs text-hbs-slate-muted flex flex-wrap gap-3">
                            <span>{node.module.materials.length} Materialien</span>
                            <span>{node.module.subtasks.length} Teilaufgaben</span>
                            {node.module.tip && <span>• Tipp aktiv</span>}
                            {node.module.estimatedMinutes && (
                              <span>• ca. {node.module.estimatedMinutes} Min.</span>
                            )}
                          </div>
                        </div>
                        <HbsButton
                          variant="secondary"
                          onClick={() =>
                            setEditingTarget({ kind: 'standard', nodeIndex: idx })
                          }
                        >
                          <Edit3 className="w-4 h-4" /> Inhalt bearbeiten
                        </HbsButton>
                      </div>
                    )}

                    {/* Choice Group Node */}
                    {node.kind === 'choice_group' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            value={node.title}
                            onChange={(e) => {
                              const nodes = [...draft.nodes];
                              nodes[idx] = { ...node, title: e.target.value };
                              setDraft({ ...draft, nodes });
                            }}
                            placeholder="Gruppentitel"
                            className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold"
                          />
                          <input
                            type="text"
                            value={node.prompt}
                            onChange={(e) => {
                              const nodes = [...draft.nodes];
                              nodes[idx] = { ...node, prompt: e.target.value };
                              setDraft({ ...draft, nodes });
                            }}
                            placeholder="Hinweis, z. B. Wähle eine Option"
                            className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-sm"
                          />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {node.options.map((opt, optIdx) => (
                            <div
                              key={opt.id}
                              className="p-3 rounded-xl bg-white border border-hbs-amber/30 flex flex-col justify-between gap-2"
                            >
                              <div>
                                <div className="text-xs font-extrabold text-hbs-amber-dark uppercase">
                                  Option {optIdx + 1}
                                </div>
                                <div className="text-sm font-bold text-hbs-slate-dark">
                                  {opt.title}
                                </div>
                                <div className="text-xs text-hbs-slate-muted">
                                  {opt.materials.length} Materialien · {opt.subtasks.length} Teilaufgaben
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <HbsButton
                                  variant="secondary"
                                  onClick={() =>
                                    setEditingTarget({
                                      kind: 'choice',
                                      nodeIndex: idx,
                                      optionIndex: optIdx,
                                    })
                                  }
                                >
                                  <Edit3 className="w-3.5 h-3.5" /> Bearbeiten
                                </HbsButton>
                                {node.options.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nodes = [...draft.nodes];
                                      nodes[idx] = {
                                        ...node,
                                        options: node.options.filter(
                                          (_, i) => i !== optIdx
                                        ),
                                      };
                                      setDraft({ ...draft, nodes });
                                    }}
                                    aria-label="Option löschen"
                                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const nodes = [...draft.nodes];
                            nodes[idx] = {
                              ...node,
                              options: [
                                ...node.options,
                                createEmptyModule(`Option ${node.options.length + 1}`),
                              ],
                            };
                            setDraft({ ...draft, nodes });
                          }}
                          className="min-h-[40px] px-3 rounded-xl border border-dashed border-hbs-amber/50 text-xs font-bold text-hbs-amber-dark hover:bg-hbs-amber-light/50"
                        >
                          + Weitere Wahloption hinzufügen
                        </button>
                      </div>
                    )}

                    {/* Adaptive Branch Node */}
                    {node.kind === 'adaptive_branch' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-extrabold uppercase text-hbs-slate-muted mb-1">
                              Entscheidungspunkt (Quell-Baustein)
                            </label>
                            <select
                              value={node.sourceModuleId}
                              onChange={(e) => {
                                const nodes = [...draft.nodes];
                                nodes[idx] = {
                                  ...node,
                                  sourceModuleId: e.target.value,
                                };
                                setDraft({ ...draft, nodes });
                              }}
                              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold"
                            >
                              <option value="">-- Baustein wählen --</option>
                              {availableSourceModules.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.title}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-extrabold uppercase text-hbs-slate-muted mb-1">
                              Grenzwert (1,0 – 5,0)
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={5}
                              step={0.1}
                              value={node.threshold}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                const nodes = [...draft.nodes];
                                nodes[idx] = {
                                  ...node,
                                  threshold: Number.isFinite(val) ? val : 3.5,
                                };
                                setDraft({ ...draft, nodes });
                              }}
                              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {/* Below Threshold */}
                          <div className="p-3 rounded-xl bg-white border border-hbs-teal/30 space-y-2">
                            <input
                              type="text"
                              value={node.belowLabel}
                              onChange={(e) => {
                                const nodes = [...draft.nodes];
                                nodes[idx] = { ...node, belowLabel: e.target.value };
                                setDraft({ ...draft, nodes });
                              }}
                              className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 text-xs font-extrabold text-hbs-teal-deep"
                            />
                            {node.belowBranch.map((bMod, bIdx) => (
                              <div
                                key={bMod.id}
                                className="p-2.5 rounded-lg bg-hbs-teal-light/40 border border-hbs-teal/20 flex items-center justify-between gap-2"
                              >
                                <span className="text-xs font-bold text-hbs-slate-dark truncate">
                                  {bMod.title}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <HbsButton
                                    variant="secondary"
                                    onClick={() =>
                                      setEditingTarget({
                                        kind: 'branch',
                                        nodeIndex: idx,
                                        side: 'below',
                                        branchIndex: bIdx,
                                      })
                                    }
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </HbsButton>
                                  {node.belowBranch.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nodes = [...draft.nodes];
                                        nodes[idx] = {
                                          ...node,
                                          belowBranch: node.belowBranch.filter(
                                            (_, i) => i !== bIdx
                                          ),
                                        };
                                        setDraft({ ...draft, nodes });
                                      }}
                                      aria-label="Zweigbaustein löschen"
                                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                const nodes = [...draft.nodes];
                                nodes[idx] = {
                                  ...node,
                                  belowBranch: [
                                    ...node.belowBranch,
                                    createEmptyModule(
                                      `Vertiefung ${node.belowBranch.length + 1}`
                                    ),
                                  ],
                                };
                                setDraft({ ...draft, nodes });
                              }}
                              className="w-full min-h-[36px] rounded-lg border border-dashed border-hbs-teal/40 text-[11px] font-bold text-hbs-teal-deep hover:bg-hbs-teal-light/40"
                            >
                              + Baustein in diesem Pfad
                            </button>
                          </div>

                          {/* At or Above Threshold */}
                          <div className="p-3 rounded-xl bg-white border border-hbs-amber/30 space-y-2">
                            <input
                              type="text"
                              value={node.atOrAboveLabel}
                              onChange={(e) => {
                                const nodes = [...draft.nodes];
                                nodes[idx] = {
                                  ...node,
                                  atOrAboveLabel: e.target.value,
                                };
                                setDraft({ ...draft, nodes });
                              }}
                              className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-200 text-xs font-extrabold text-hbs-amber-dark"
                            />
                            {node.atOrAboveBranch.map((bMod, bIdx) => (
                              <div
                                key={bMod.id}
                                className="p-2.5 rounded-lg bg-hbs-amber-light/50 border border-hbs-amber/20 flex items-center justify-between gap-2"
                              >
                                <span className="text-xs font-bold text-hbs-slate-dark truncate">
                                  {bMod.title}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <HbsButton
                                    variant="secondary"
                                    onClick={() =>
                                      setEditingTarget({
                                        kind: 'branch',
                                        nodeIndex: idx,
                                        side: 'at_or_above',
                                        branchIndex: bIdx,
                                      })
                                    }
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </HbsButton>
                                  {node.atOrAboveBranch.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nodes = [...draft.nodes];
                                        nodes[idx] = {
                                          ...node,
                                          atOrAboveBranch:
                                            node.atOrAboveBranch.filter(
                                              (_, i) => i !== bIdx
                                            ),
                                        };
                                        setDraft({ ...draft, nodes });
                                      }}
                                      aria-label="Zweigbaustein löschen"
                                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                const nodes = [...draft.nodes];
                                nodes[idx] = {
                                  ...node,
                                  atOrAboveBranch: [
                                    ...node.atOrAboveBranch,
                                    createEmptyModule(
                                      `Übung ${node.atOrAboveBranch.length + 1}`
                                    ),
                                  ],
                                };
                                setDraft({ ...draft, nodes });
                              }}
                              className="w-full min-h-[36px] rounded-lg border border-dashed border-hbs-amber/50 text-[11px] font-bold text-hbs-amber-dark hover:bg-hbs-amber-light/40"
                            >
                              + Baustein in diesem Pfad
                            </button>
                          </div>
                        </div>

                        <p className="text-[11px] text-hbs-slate-muted">
                          Der nächste Knoten unterhalb dieser Verzweigung führt beide Wege automatisch wieder in einem gemeinsamen Baustein zusammen.
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </HbsCard>
        </div>
      </div>

      {editingModule && (
        <ModuleEditorModal
          isOpen
          onClose={() => setEditingTarget(null)}
          module={editingModule}
          onSave={saveEditedModule}
          onSaveAsTemplate={(mod) => onSaveModuleTemplate(mod)}
          onUploadFile={onUploadFile}
        />
      )}

      <TemplatesLibraryModal
        isOpen={showModuleTemplates}
        onClose={() => setShowModuleTemplates(false)}
        templates={templates}
        filterKind="module"
        onUseModuleTemplate={(tpl) => {
          if (tpl.moduleData) {
            addStandardNode(cloneModuleWithFreshIds(tpl.moduleData));
          }
        }}
        onDeleteTemplate={onDeleteTemplate}
      />

      {/* Live-Schülervorschau (verändert keine echten Schülerdaten) */}
      <HbsModal
        isOpen={showStudentPreview}
        onClose={() => setShowStudentPreview(false)}
        title="Live-Schülervorschau (Simulation)"
        subtitle="Interaktiver Testlauf deiner Lernstrecke – Änderungen hier werden nicht gespeichert"
        maxWidthClass="max-w-6xl"
        footer={
          <HbsButton
            variant="secondary"
            onClick={() => setShowStudentPreview(false)}
          >
            Vorschau schließen
          </HbsButton>
        }
      >
        <StudentTrackView
          track={draft}
          user={{
            role: 'student',
            id: 'preview_student',
            displayName: 'Vorschau-Schüler:in',
            classId: '7a',
            studentCode: 'PREV-00',
          }}
          progress={previewProgress}
          onBack={() => setShowStudentPreview(false)}
          onSaveProgress={async (updated) => {
            setPreviewProgress(updated);
          }}
          onUploadFile={(file, scope) => onUploadFile(file, scope)}
          onDeleteFile={async () => undefined}
          resolveFileUrl={resolveFileUrl}
        />
      </HbsModal>
    </div>
  );
};
