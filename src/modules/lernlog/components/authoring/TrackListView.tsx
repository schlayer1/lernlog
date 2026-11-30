import React, { useMemo, useState } from 'react';
import {
  BookCopy,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FolderPlus,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { LearningTrack, LernLogTemplate } from '../../types/lernlog';
import { HbsBadge, HbsButton, HbsCard } from '../ui/HbsUi';
import { ShareTrackModal } from './ShareTrackModal';
import { TemplatesLibraryModal } from './TemplatesLibraryModal';

interface TrackListViewProps {
  tracks: LearningTrack[];
  templates: LernLogTemplate[];
  onCreateNew: () => void;
  onEditTrack: (track: LearningTrack) => void;
  onCopyTrack: (track: LearningTrack) => Promise<void>;
  onTogglePublish: (track: LearningTrack) => Promise<void>;
  onDeleteTrack: (trackId: string) => Promise<void>;
  onSaveTrackAsTemplate: (track: LearningTrack) => Promise<void>;
  onCreateFromTemplate: (tpl: LernLogTemplate) => Promise<void>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
  onOpenOverview: (trackId: string) => void;
  onOpenAiAssistant: () => void;
  onOpenClassRoster: () => void;
}

export const TrackListView: React.FC<TrackListViewProps> = ({
  tracks,
  templates,
  onCreateNew,
  onEditTrack,
  onCopyTrack,
  onTogglePublish,
  onDeleteTrack,
  onSaveTrackAsTemplate,
  onCreateFromTemplate,
  onDeleteTemplate,
  onOpenOverview,
  onOpenAiAssistant,
  onOpenClassRoster,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [shareTrack, setShareTrack] = useState<LearningTrack | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.joinCode.toLowerCase().includes(q) ||
        t.assignedTargets.some((a) => a.value.toLowerCase().includes(q))
      );
    });
  }, [tracks, search, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Header Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-hbs-slate-dark">
            1 · Lernstrecken erstellen & verwalten
          </h2>
          <p className="text-xs sm:text-sm text-hbs-slate-muted">
            Entwürfe vorbereiten, Klassen & Jahrgängen zuweisen, kopieren oder als Vorlage sichern.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <HbsButton variant="secondary" onClick={onOpenClassRoster}>
            <Users className="w-4 h-4" /> Klassen &amp; Kürzel
          </HbsButton>
          <HbsButton variant="secondary" onClick={() => setShowTemplates(true)}>
            <BookCopy className="w-4 h-4" /> Vorlagen ({templates.length})
          </HbsButton>
          <HbsButton variant="teal" onClick={onOpenAiAssistant}>
            <Sparkles className="w-4 h-4" /> Mit KI entwerfen
          </HbsButton>
          <HbsButton variant="primary" onClick={onCreateNew}>
            <Plus className="w-4 h-4" /> Neue Lernstrecke
          </HbsButton>
        </div>
      </div>

      {/* Filter Bar */}
      <HbsCard className="p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nach Titel, Fach, Klasse oder Code suchen …"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-hbs-slate-border text-sm focus:outline-none focus:ring-2 focus:ring-hbs-blue/30"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            {(
              [
                { key: 'all', label: 'Alle' },
                { key: 'published', label: 'Veröffentlicht' },
                { key: 'draft', label: 'Entwürfe' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-bold transition-colors ${
                  statusFilter === tab.key
                    ? 'bg-white text-hbs-blue-deep shadow-xs'
                    : 'text-hbs-slate-muted hover:text-hbs-slate-dark'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </HbsCard>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <HbsCard className="text-center py-12 space-y-3">
          <FolderPlus className="w-10 h-10 text-hbs-blue mx-auto opacity-70" />
          <p className="text-base font-extrabold text-hbs-slate-dark">
            Keine passenden Lernstrecken gefunden
          </p>
          <p className="text-xs sm:text-sm text-hbs-slate-muted">
            Lege eine neue Lernstrecke an oder passe den Suchfilter an.
          </p>
        </HbsCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
          {filtered.map((track) => (
            <HbsCard
              key={track.id}
              className="flex flex-col justify-between gap-4 hover:shadow-hbs-hover"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <HbsBadge
                      label={track.status === 'published' ? 'Veröffentlicht' : 'Entwurf'}
                      variant={track.status === 'published' ? 'teal' : 'amber'}
                    />
                    <HbsBadge label={track.subject} variant="blue" />
                    <HbsBadge
                      label={
                        track.mode === 'stationsarbeit'
                          ? 'Stationsarbeiten'
                          : 'Lerntheke'
                      }
                      variant="neutral"
                    />
                  </div>
                  <span className="font-mono text-xs font-black text-hbs-blue bg-hbs-blue-soft px-2 py-0.5 rounded-md border border-hbs-blue/20">
                    {track.joinCode}
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-black text-hbs-slate-dark">
                  {track.title}
                </h3>

                {track.description && (
                  <p className="text-xs sm:text-sm text-hbs-slate-muted line-clamp-2">
                    {track.description}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {track.assignedTargets.length === 0 ? (
                    <span className="text-xs text-hbs-amber-dark font-semibold">
                      Noch keiner Klasse zugewiesen
                    </span>
                  ) : (
                    track.assignedTargets.map((t) => (
                      <span
                        key={`${t.type}_${t.value}`}
                        className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-hbs-slate"
                      >
                        {t.type === 'class' ? `Klasse ${t.value}` : t.value}
                      </span>
                    ))
                  )}
                </div>

                <div className="text-xs text-hbs-slate-muted pt-1">
                  {track.nodes.length} Schritte
                  {track.enableDifficultyReflection && ' · Schwierigkeitsreflexion'}
                  {track.enableAdaptiveBranching && ' · Adaptiv'}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                <HbsButton variant="primary" onClick={() => onEditTrack(track)}>
                  <Edit3 className="w-4 h-4" /> Bearbeiten
                </HbsButton>

                <HbsButton
                  variant="secondary"
                  onClick={() => onOpenOverview(track.id)}
                >
                  Lernstand
                </HbsButton>

                <button
                  type="button"
                  onClick={() => setShareTrack(track)}
                  aria-label="Teilen & QR-Code anzeigen"
                  title="Teilen & QR-Code"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-hbs-slate-border text-hbs-blue hover:bg-hbs-blue-soft"
                >
                  <QrCode className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onCopyTrack(track)}
                  aria-label="Lernstrecke kopieren (ohne Schülerstände)"
                  title="Kopieren (ohne Schülerstände)"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-hbs-slate-border text-hbs-slate hover:bg-slate-50"
                >
                  <Copy className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onSaveTrackAsTemplate(track)}
                  aria-label="Als Vorlage sichern"
                  title="Als Vorlage sichern"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-hbs-slate-border text-hbs-slate hover:bg-slate-50"
                >
                  <BookCopy className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onTogglePublish(track)}
                  aria-label={
                    track.status === 'published'
                      ? 'Auf Entwurf zurücksetzen'
                      : 'Lernstrecke veröffentlichen'
                  }
                  title={
                    track.status === 'published'
                      ? 'Auf Entwurf setzen'
                      : 'Veröffentlichen'
                  }
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-hbs-slate-border text-hbs-teal hover:bg-hbs-teal-light/60"
                >
                  {track.status === 'published' ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(
                        `Lernstrecke „${track.title}“ wirklich löschen?`
                      )
                    ) {
                      onDeleteTrack(track.id);
                    }
                  }}
                  aria-label="Lernstrecke löschen"
                  title="Löschen"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-hbs-slate-border text-rose-600 hover:bg-rose-50 ml-auto"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </HbsCard>
          ))}
        </div>
      )}

      <ShareTrackModal
        isOpen={Boolean(shareTrack)}
        onClose={() => setShareTrack(null)}
        track={shareTrack}
      />

      <TemplatesLibraryModal
        isOpen={showTemplates}
        onClose={() => setShowTemplates(false)}
        templates={templates}
        filterKind="all"
        onUseTrackTemplate={(tpl) => {
          onCreateFromTemplate(tpl);
        }}
        onDeleteTemplate={onDeleteTemplate}
      />
    </div>
  );
};
