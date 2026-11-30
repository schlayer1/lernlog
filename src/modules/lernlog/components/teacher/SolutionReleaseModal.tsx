import React from 'react';
import { Lock, Unlock, Users } from 'lucide-react';
import {
  LearningTrack,
  MaterialItem,
  StudentRecord,
  TrackReleaseConfig,
} from '../../types/lernlog';
import { HbsBadge, HbsButton, HbsModal } from '../ui/HbsUi';

interface SolutionReleaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  track: LearningTrack;
  classId: string;
  studentsInClass: StudentRecord[];
  releaseConfig: TrackReleaseConfig;
  onUpdateRelease: (updated: TrackReleaseConfig) => Promise<void>;
}

function collectTeacherReleaseMaterials(
  track: LearningTrack
): { moduleTitle: string; material: MaterialItem }[] {
  const result: { moduleTitle: string; material: MaterialItem }[] = [];
  const collectFromMod = (title: string, mats: MaterialItem[]) => {
    for (const mat of mats) {
      if (mat.solution?.enabled && mat.solution.visibilityRule === 'teacher_release') {
        result.push({ moduleTitle: title, material: mat });
      }
    }
  };
  for (const node of track.nodes) {
    if (node.kind === 'module') {
      collectFromMod(node.module.title, node.module.materials);
    } else if (node.kind === 'choice_group') {
      node.options.forEach((opt) => collectFromMod(opt.title, opt.materials));
    } else {
      node.belowBranch.forEach((m) => collectFromMod(m.title, m.materials));
      node.atOrAboveBranch.forEach((m) => collectFromMod(m.title, m.materials));
    }
  }
  return result;
}

export const SolutionReleaseModal: React.FC<SolutionReleaseModalProps> = ({
  isOpen,
  onClose,
  track,
  classId,
  studentsInClass,
  releaseConfig,
  onUpdateRelease,
}) => {
  const items = collectTeacherReleaseMaterials(track);

  const toggleClassWide = async (materialId: string) => {
    const existing = releaseConfig.materialSolutions[materialId] || {
      classWide: false,
      studentCodes: [],
    };
    await onUpdateRelease({
      ...releaseConfig,
      materialSolutions: {
        ...releaseConfig.materialSolutions,
        [materialId]: {
          ...existing,
          classWide: !existing.classWide,
        },
      },
      updatedAt: Date.now(),
    });
  };

  const toggleStudent = async (materialId: string, studentCode: string) => {
    const existing = releaseConfig.materialSolutions[materialId] || {
      classWide: false,
      studentCodes: [],
    };
    const code = studentCode.toUpperCase();
    const has = existing.studentCodes.includes(code);
    await onUpdateRelease({
      ...releaseConfig,
      materialSolutions: {
        ...releaseConfig.materialSolutions,
        [materialId]: {
          ...existing,
          studentCodes: has
            ? existing.studentCodes.filter((c) => c !== code)
            : [...existing.studentCodes, code],
        },
      },
      updatedAt: Date.now(),
    });
  };

  return (
    <HbsModal
      isOpen={isOpen}
      onClose={onClose}
      title="Musterlösungen freigeben"
      subtitle={`Klasse ${classId} · ${track.title}`}
      maxWidthClass="max-w-3xl"
      footer={
        <HbsButton variant="secondary" onClick={onClose}>
          Fertig
        </HbsButton>
      }
    >
      {items.length === 0 ? (
        <div className="p-6 rounded-xl bg-hbs-bg border border-hbs-slate-border text-center text-sm text-hbs-slate-muted">
          In dieser Lernstrecke ist kein Material auf „Nach Freigabe durch Lehrkraft“ eingestellt.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map(({ moduleTitle, material }) => {
            const entry = releaseConfig.materialSolutions[material.id] || {
              classWide: false,
              studentCodes: [],
            };
            return (
              <div
                key={material.id}
                className="p-4 rounded-xl border border-hbs-slate-border bg-white space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-hbs-slate-muted">
                      {moduleTitle}
                    </div>
                    <div className="text-sm sm:text-base font-extrabold text-hbs-slate-dark">
                      {material.title}
                    </div>
                  </div>

                  <HbsButton
                    variant={entry.classWide ? 'teal' : 'secondary'}
                    onClick={() => toggleClassWide(material.id)}
                  >
                    {entry.classWide ? (
                      <>
                        <Unlock className="w-4 h-4" /> Für ganze Klasse {classId} frei
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" /> Für Klasse {classId} freigeben
                      </>
                    )}
                  </HbsButton>
                </div>

                {!entry.classWide && studentsInClass.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="text-xs font-bold text-hbs-slate-muted inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" /> Oder einzeln freigeben:
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {studentsInClass.map((st) => {
                        const released = entry.studentCodes.includes(
                          st.studentCode.toUpperCase()
                        );
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() =>
                              toggleStudent(material.id, st.studentCode)
                            }
                            className={`min-h-[38px] px-3 rounded-lg text-xs font-bold border transition-colors inline-flex items-center gap-1.5 ${
                              released
                                ? 'bg-hbs-teal-light text-hbs-teal-deep border-hbs-teal/35'
                                : 'bg-slate-50 text-hbs-slate border-slate-200 hover:bg-hbs-blue-soft'
                            }`}
                          >
                            <span>{st.studentName}</span>
                            <HbsBadge
                              label={released ? 'Frei' : 'Gesperrt'}
                              variant={released ? 'teal' : 'neutral'}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </HbsModal>
  );
};
