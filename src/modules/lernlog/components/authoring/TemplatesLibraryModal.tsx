import React from 'react';
import { BookCopy, Layers, Plus, Trash2 } from 'lucide-react';
import { LernLogTemplate } from '../../types/lernlog';
import { HbsBadge, HbsButton, HbsModal } from '../ui/HbsUi';

interface TemplatesLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  templates: LernLogTemplate[];
  filterKind?: 'all' | 'track' | 'module';
  onUseTrackTemplate?: (tpl: LernLogTemplate) => void;
  onUseModuleTemplate?: (tpl: LernLogTemplate) => void;
  onDeleteTemplate: (templateId: string) => void;
}

export const TemplatesLibraryModal: React.FC<TemplatesLibraryModalProps> = ({
  isOpen,
  onClose,
  templates,
  filterKind = 'all',
  onUseTrackTemplate,
  onUseModuleTemplate,
  onDeleteTemplate,
}) => {
  const visible = templates.filter((t) =>
    filterKind === 'all' ? true : t.kind === filterKind
  );

  return (
    <HbsModal
      isOpen={isOpen}
      onClose={onClose}
      title="Wiederverwendbare Vorlagen"
      subtitle="Lernstrecken- und Baustein-Vorlagen ohne persönliche Schülerstände oder Abgaben"
      maxWidthClass="max-w-3xl"
      footer={
        <HbsButton variant="secondary" onClick={onClose}>
          Schließen
        </HbsButton>
      }
    >
      {visible.length === 0 ? (
        <div className="p-8 text-center rounded-2xl bg-hbs-bg border border-dashed border-hbs-slate-border space-y-2">
          <BookCopy className="w-8 h-8 text-hbs-blue mx-auto opacity-75" />
          <p className="text-sm font-bold text-hbs-slate-dark">
            Noch keine Vorlagen dieser Art gespeichert.
          </p>
          <p className="text-xs text-hbs-slate-muted">
            Speichere eine bestehende Lernstrecke oder einen Lernbaustein über „Als Vorlage sichern“.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((tpl) => (
            <div
              key={tpl.id}
              className="p-4 rounded-xl border border-hbs-slate-border bg-white flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <HbsBadge
                    label={tpl.kind === 'track' ? 'Lernstrecke' : 'Lernbaustein'}
                    variant={tpl.kind === 'track' ? 'blue' : 'teal'}
                  />
                  {tpl.subject && (
                    <span className="text-xs font-semibold text-hbs-slate-muted">
                      {tpl.subject}
                    </span>
                  )}
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-hbs-slate-dark">
                  {tpl.title}
                </h3>
                {tpl.description && (
                  <p className="text-xs text-hbs-slate-muted line-clamp-2">
                    {tpl.description}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                {tpl.kind === 'track' && onUseTrackTemplate && (
                  <HbsButton
                    variant="primary"
                    onClick={() => {
                      onUseTrackTemplate(tpl);
                      onClose();
                    }}
                  >
                    <Plus className="w-4 h-4" /> Lernstrecke erstellen
                  </HbsButton>
                )}
                {tpl.kind === 'module' && onUseModuleTemplate && (
                  <HbsButton
                    variant="teal"
                    onClick={() => {
                      onUseModuleTemplate(tpl);
                      onClose();
                    }}
                  >
                    <Layers className="w-4 h-4" /> Baustein einfügen
                  </HbsButton>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteTemplate(tpl.id)}
                  aria-label={`Vorlage ${tpl.title} löschen`}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors ml-auto"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </HbsModal>
  );
};
