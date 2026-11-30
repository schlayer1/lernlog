import {
  AdaptiveBranchNode,
  ChoiceGroupNode,
  DifficultyRatingValue,
  LearningModule,
  LearningTrack,
  MaterialItem,
  ModuleCompletionStatus,
  ModuleStudentState,
  NodeUnlockState,
  StudentTrackProgress,
  TrackNode,
  TrackReleaseConfig,
} from '../types/lernlog';
import { createId, generateJoinCode } from '../utils/studentCode';

export interface ModuleStatusResult {
  status: ModuleCompletionStatus;
  percent: number;
  completedCount: number;
  totalCount: number;
  difficultyIndex: number | null;
  missingRequiredRating: boolean;
  teacherConfirmed: boolean;
  awaitingTeacherConfirmation: boolean;
}

export interface AdaptiveBranchResolution {
  state: 'pending' | 'resolved';
  chosenBranch: 'below' | 'at_or_above' | null;
  index: number | null;
}

export interface EvaluatedModuleEntry {
  module: LearningModule;
  nodeId: string;
  nodeKind: TrackNode['kind'];
  unlockState: NodeUnlockState;
  statusInfo: ModuleStatusResult;
  isDecisionSource: boolean;
  choiceGroupId?: string;
  isChosenOption?: boolean;
  branchSide?: 'below' | 'at_or_above';
}

export interface EvaluatedNode {
  node: TrackNode;
  unlockState: NodeUnlockState;
  isComplete: boolean;
  // For choice_group
  chosenModuleId?: string;
  canSwitchChoiceFreely?: boolean;
  // For adaptive_branch
  branchResolution?: AdaptiveBranchResolution;
  modules: EvaluatedModuleEntry[];
}

export interface TrackEvaluationResult {
  nodes: EvaluatedNode[];
  relevantModules: EvaluatedModuleEntry[];
  completedRelevantCount: number;
  totalRelevantCount: number;
  overallPercent: number;
}

/**
 * Liefert alle Baustein-IDs, die bei aktivierter Verzweigung als Entscheidungspunkt dienen.
 */
export function getDecisionSourceModuleIds(track: LearningTrack): Set<string> {
  const ids = new Set<string>();
  if (!track.enableAdaptiveBranching) return ids;
  for (const node of track.nodes) {
    if (node.kind === 'adaptive_branch' && node.sourceModuleId) {
      ids.add(node.sourceModuleId);
    }
  }
  return ids;
}

/**
 * Berechnet den persönlichen Schwierigkeitsindex (Mittelwert 1–5 auf 1 Nachkommastelle gerundet).
 * Unbewertete Teilaufgaben fließen nicht ein. Liegt keine Bewertung vor, wird null zurückgegeben.
 */
export function computeDifficultyIndex(
  module: LearningModule,
  state?: ModuleStudentState
): number | null {
  if (!state?.difficultyRatings) return null;

  if (module.subtasks.length > 0) {
    const validRatings: number[] = [];
    for (const st of module.subtasks) {
      const val = state.difficultyRatings[st.id];
      if (val >= 1 && val <= 5) {
        validRatings.push(val);
      }
    }
    if (validRatings.length === 0) return null;
    const avg = validRatings.reduce((sum, v) => sum + v, 0) / validRatings.length;
    return Math.round(avg * 10) / 10;
  }

  const wholeVal = state.difficultyRatings['__module__'];
  return wholeVal >= 1 && wholeVal <= 5 ? wholeVal : null;
}

/**
 * Berechnet Status & Prozentfortschritt eines Lernbausteins nach Kapitel 6 des Konzeptpapiers.
 * Der Schwierigkeitsindex verändert niemals Status oder Prozentfortschritt.
 */
export function computeModuleStatus(
  module: LearningModule,
  state?: ModuleStudentState,
  options?: { requireDifficultyRating?: boolean; isTeacherConfirmed?: boolean }
): ModuleStatusResult {
  const totalCount = module.subtasks.length;
  const completedSet = new Set(state?.completedSubtaskIds || []);
  const completedCount = module.subtasks.filter((st) => completedSet.has(st.id)).length;
  const difficultyIndex = computeDifficultyIndex(module, state);
  const missingRequiredRating = Boolean(
    options?.requireDifficultyRating && difficultyIndex === null
  );
  const isTeacherConfirmed = Boolean(options?.isTeacherConfirmed);
  const studentMarkedComplete =
    Boolean(state?.markedAllDone) || (totalCount > 0 && completedCount === totalCount);

  if (module.requireTeacherConfirmation) {
    if (isTeacherConfirmed) {
      return {
        status: 'completed',
        percent: 100,
        completedCount: totalCount > 0 ? totalCount : 0,
        totalCount,
        difficultyIndex,
        missingRequiredRating,
        teacherConfirmed: true,
        awaitingTeacherConfirmation: false,
      };
    }

    if (studentMarkedComplete) {
      return {
        status: 'in_progress',
        percent: 100,
        completedCount: totalCount > 0 ? totalCount : 0,
        totalCount,
        difficultyIndex,
        missingRequiredRating,
        teacherConfirmed: false,
        awaitingTeacherConfirmation: true,
      };
    }
  }

  if (state?.markedAllDone) {
    return {
      status: 'completed',
      percent: 100,
      completedCount: totalCount > 0 ? totalCount : 0,
      totalCount,
      difficultyIndex,
      missingRequiredRating,
      teacherConfirmed: isTeacherConfirmed,
      awaitingTeacherConfirmation: false,
    };
  }

  if (totalCount > 0) {
    const percent = Math.round((completedCount / totalCount) * 100);
    if (completedCount === totalCount) {
      return {
        status: 'completed',
        percent: 100,
        completedCount,
        totalCount,
        difficultyIndex,
        missingRequiredRating,
        teacherConfirmed: isTeacherConfirmed,
        awaitingTeacherConfirmation: false,
      };
    }
    if (completedCount > 0 || Boolean(state?.openedAt)) {
      return {
        status: 'in_progress',
        percent,
        completedCount,
        totalCount,
        difficultyIndex,
        missingRequiredRating,
        teacherConfirmed: isTeacherConfirmed,
        awaitingTeacherConfirmation: false,
      };
    }
    return {
      status: 'not_started',
      percent: 0,
      completedCount: 0,
      totalCount,
      difficultyIndex,
      missingRequiredRating,
      teacherConfirmed: isTeacherConfirmed,
      awaitingTeacherConfirmation: false,
    };
  }

  // Baustein ohne Teilaufgaben
  if (state?.openedAt) {
    return {
      status: 'in_progress',
      percent: 0,
      completedCount: 0,
      totalCount: 0,
      difficultyIndex,
      missingRequiredRating,
      teacherConfirmed: isTeacherConfirmed,
      awaitingTeacherConfirmation: false,
    };
  }

  return {
    status: 'not_started',
    percent: 0,
    completedCount: 0,
    totalCount: 0,
    difficultyIndex,
    missingRequiredRating,
    teacherConfirmed: isTeacherConfirmed,
    awaitingTeacherConfirmation: false,
  };
}

/**
 * Prüft, ob ein:e Schüler:in in einer Wahlgruppe die Option noch frei (ohne Bestätigung) wechseln darf.
 */
export function canSwitchChoiceFreely(
  _group: ChoiceGroupNode,
  chosenModuleId: string | undefined,
  progress?: StudentTrackProgress
): boolean {
  if (!chosenModuleId || !progress) return true;
  const modState = progress.moduleStates[chosenModuleId];
  const hasCheckedSubtasks = (modState?.completedSubtaskIds?.length || 0) > 0;
  const isMarkedDone = Boolean(modState?.markedAllDone);
  const hasSubmission = progress.submissions.some((s) => s.moduleId === chosenModuleId);
  return !hasCheckedSubtasks && !isMarkedDone && !hasSubmission;
}

/**
 * Hilfsfunktion: Findet einen Baustein anhand seiner ID in der gesamten Lernstrecke.
 */
export function findModuleInTrack(
  track: LearningTrack,
  moduleId: string
): LearningModule | undefined {
  for (const node of track.nodes) {
    if (node.kind === 'module' && node.module.id === moduleId) {
      return node.module;
    }
    if (node.kind === 'choice_group') {
      const found = node.options.find((opt) => opt.id === moduleId);
      if (found) return found;
    }
    if (node.kind === 'adaptive_branch') {
      const foundBelow = node.belowBranch.find((m) => m.id === moduleId);
      if (foundBelow) return foundBelow;
      const foundAbove = node.atOrAboveBranch.find((m) => m.id === moduleId);
      if (foundAbove) return foundAbove;
    }
  }
  return undefined;
}

/**
 * Bestimmt für einen adaptiven Verzweigungsknoten, welcher Zweig aktiv ist.
 */
export function resolveAdaptiveBranch(
  node: AdaptiveBranchNode,
  track: LearningTrack,
  progress?: StudentTrackProgress
): AdaptiveBranchResolution {
  const sourceModule = findModuleInTrack(track, node.sourceModuleId);
  if (!sourceModule) {
    return { state: 'pending', chosenBranch: null, index: null };
  }

  const sourceState = progress?.moduleStates?.[sourceModule.id];
  const isTeacherConfirmed = Boolean(
    progress?.teacherConfirmedModuleIds?.includes(sourceModule.id)
  );
  const statusInfo = computeModuleStatus(sourceModule, sourceState, {
    requireDifficultyRating: true,
    isTeacherConfirmed,
  });

  if (statusInfo.status !== 'completed' || statusInfo.difficultyIndex === null) {
    return { state: 'pending', chosenBranch: null, index: statusInfo.difficultyIndex };
  }

  const chosenBranch =
    statusInfo.difficultyIndex < node.threshold ? 'below' : 'at_or_above';

  return {
    state: 'resolved',
    chosenBranch,
    index: statusInfo.difficultyIndex,
  };
}

/**
 * Bewertet die gesamte Lernstrecke für eine:n Schüler:in inklusive Freischaltung,
 * Wahlbaustein-Ausschluss, adaptiver Verzweigung und Gesamtfortschritt.
 */
export function evaluateTrackForStudent(
  track: LearningTrack,
  progress?: StudentTrackProgress
): TrackEvaluationResult {
  const decisionSourceIds = getDecisionSourceModuleIds(track);
  const evaluatedNodes: EvaluatedNode[] = [];
  const relevantModules: EvaluatedModuleEntry[] = [];

  let previousNodesCompleted = true;
  let pendingSlotsCount = 0;

  for (const node of track.nodes) {
    const nodeUnlocked = track.mode === 'lerntheke' ? true : previousNodesCompleted;

    if (node.kind === 'module') {
      const isDecisionSource = decisionSourceIds.has(node.module.id);
      const statusInfo = computeModuleStatus(
        node.module,
        progress?.moduleStates?.[node.module.id],
        {
          requireDifficultyRating: isDecisionSource,
          isTeacherConfirmed: Boolean(
            progress?.teacherConfirmedModuleIds?.includes(node.module.id)
          ),
        }
      );
      const unlockState: NodeUnlockState = nodeUnlocked ? 'unlocked' : 'locked';
      const entry: EvaluatedModuleEntry = {
        module: node.module,
        nodeId: node.id,
        nodeKind: 'module',
        unlockState,
        statusInfo,
        isDecisionSource,
      };

      relevantModules.push(entry);
      evaluatedNodes.push({
        node,
        unlockState,
        isComplete:
          statusInfo.status === 'completed' &&
          (!isDecisionSource || !statusInfo.missingRequiredRating),
        modules: [entry],
      });

      if (track.mode === 'stationsarbeit') {
        const readyForNext =
          statusInfo.status === 'completed' &&
          (!isDecisionSource || !statusInfo.missingRequiredRating);
        previousNodesCompleted = previousNodesCompleted && readyForNext;
      }
      continue;
    }

    if (node.kind === 'choice_group') {
      const rawChoice = progress?.choiceSelections?.[node.id];
      const chosenOption = node.options.find((opt) => opt.id === rawChoice);
      const chosenModuleId = chosenOption?.id;
      const freeSwitch = canSwitchChoiceFreely(node, chosenModuleId, progress);

      const entries: EvaluatedModuleEntry[] = node.options.map((opt) => {
        const isDecisionSource = decisionSourceIds.has(opt.id);
        const statusInfo = computeModuleStatus(opt, progress?.moduleStates?.[opt.id], {
          requireDifficultyRating: isDecisionSource,
          isTeacherConfirmed: Boolean(
            progress?.teacherConfirmedModuleIds?.includes(opt.id)
          ),
        });

        let unlockState: NodeUnlockState = 'locked';
        if (!nodeUnlocked) {
          unlockState = 'locked';
        } else if (!chosenModuleId) {
          // Noch keine Option gewählt -> alle Alternativen zur Auswahl offen
          unlockState = 'unlocked';
        } else if (opt.id === chosenModuleId) {
          unlockState = 'unlocked';
        } else {
          // Nicht gewählte Alternativen zählen nicht als offen
          unlockState = 'excluded_alternative';
        }

        const entry: EvaluatedModuleEntry = {
          module: opt,
          nodeId: node.id,
          nodeKind: 'choice_group',
          unlockState,
          statusInfo,
          isDecisionSource,
          choiceGroupId: node.id,
          isChosenOption: opt.id === chosenModuleId,
        };

        if (opt.id === chosenModuleId) {
          relevantModules.push(entry);
        }
        return entry;
      });

      if (!chosenModuleId) {
        pendingSlotsCount += 1;
      }

      const chosenEntry = entries.find((e) => e.module.id === chosenModuleId);
      const isComplete = Boolean(
        chosenEntry &&
          chosenEntry.statusInfo.status === 'completed' &&
          (!chosenEntry.isDecisionSource || !chosenEntry.statusInfo.missingRequiredRating)
      );

      evaluatedNodes.push({
        node,
        unlockState: nodeUnlocked ? 'unlocked' : 'locked',
        isComplete,
        chosenModuleId,
        canSwitchChoiceFreely: freeSwitch,
        modules: entries,
      });

      if (track.mode === 'stationsarbeit') {
        previousNodesCompleted = previousNodesCompleted && isComplete;
      }
      continue;
    }

    // adaptive_branch
    const resolution = track.enableAdaptiveBranching
      ? resolveAdaptiveBranch(node, track, progress)
      : ({ state: 'resolved', chosenBranch: 'below', index: null } as AdaptiveBranchResolution);

    const entries: EvaluatedModuleEntry[] = [];
    let branchSequenceOpen = nodeUnlocked && resolution.state === 'resolved';
    let allActiveBranchComplete = resolution.state === 'resolved';

    const processBranchList = (
      list: LearningModule[],
      side: 'below' | 'at_or_above'
    ) => {
      for (const mod of list) {
        const isDecisionSource = decisionSourceIds.has(mod.id);
        const statusInfo = computeModuleStatus(mod, progress?.moduleStates?.[mod.id], {
          requireDifficultyRating: isDecisionSource,
          isTeacherConfirmed: Boolean(
            progress?.teacherConfirmedModuleIds?.includes(mod.id)
          ),
        });

        let unlockState: NodeUnlockState;
        if (resolution.state === 'pending') {
          // Beide Pfade bleiben gesperrt (auch im Lerntheke-Modus), bis der Entscheidungspunkt bewertet wurde
          unlockState = 'locked';
        } else if (resolution.chosenBranch !== side) {
          unlockState = 'excluded_alternative';
        } else if (!nodeUnlocked) {
          unlockState = 'locked';
        } else if (track.mode === 'lerntheke') {
          unlockState = 'unlocked';
        } else {
          unlockState = branchSequenceOpen ? 'unlocked' : 'locked';
        }

        const entry: EvaluatedModuleEntry = {
          module: mod,
          nodeId: node.id,
          nodeKind: 'adaptive_branch',
          unlockState,
          statusInfo,
          isDecisionSource,
          branchSide: side,
        };
        entries.push(entry);

        if (resolution.state === 'resolved' && resolution.chosenBranch === side) {
          relevantModules.push(entry);
          const done =
            statusInfo.status === 'completed' &&
            (!isDecisionSource || !statusInfo.missingRequiredRating);
          allActiveBranchComplete = allActiveBranchComplete && done;
          if (track.mode === 'stationsarbeit') {
            branchSequenceOpen = branchSequenceOpen && done;
          }
        }
      }
    };

    processBranchList(node.belowBranch, 'below');
    processBranchList(node.atOrAboveBranch, 'at_or_above');

    if (resolution.state === 'pending') {
      pendingSlotsCount += 1;
    }

    const nodeUnlockState: NodeUnlockState = !nodeUnlocked
      ? 'locked'
      : resolution.state === 'pending'
      ? 'locked'
      : 'unlocked';

    evaluatedNodes.push({
      node,
      unlockState: nodeUnlockState,
      isComplete: allActiveBranchComplete,
      branchResolution: resolution,
      modules: entries,
    });

    if (track.mode === 'stationsarbeit') {
      previousNodesCompleted = previousNodesCompleted && allActiveBranchComplete;
    }
  }

  const completedRelevantCount = relevantModules.filter(
    (m) => m.statusInfo.status === 'completed'
  ).length;
  const totalRelevantCount = relevantModules.length + pendingSlotsCount;
  const overallPercent =
    totalRelevantCount > 0
      ? Math.round((completedRelevantCount / totalRelevantCount) * 100)
      : 0;

  return {
    nodes: evaluatedNodes,
    relevantModules,
    completedRelevantCount,
    totalRelevantCount,
    overallPercent,
  };
}

/**
 * Prüft die Sichtbarkeitsregel einer Musterlösung für ein einzelnes Materialelement.
 */
export function isMaterialSolutionVisible(params: {
  material: MaterialItem;
  moduleStatus: ModuleCompletionStatus;
  hasSubmissionForMaterial: boolean;
  hasWorkStarted: boolean;
  releaseConfig?: TrackReleaseConfig;
  studentCode: string;
}): { visible: boolean; reasonKey: 'none' | 'visible' | 'needs_work' | 'needs_module_done' | 'needs_teacher_release' } {
  const {
    material,
    moduleStatus,
    hasSubmissionForMaterial,
    hasWorkStarted,
    releaseConfig,
    studentCode,
  } = params;

  if (!material.solution || !material.solution.enabled) {
    return { visible: false, reasonKey: 'none' };
  }

  switch (material.solution.visibilityRule) {
    case 'immediate':
      return { visible: true, reasonKey: 'visible' };

    case 'after_work_or_submission': {
      const unlocked = material.allowSubmission
        ? hasSubmissionForMaterial || moduleStatus === 'completed'
        : hasWorkStarted || hasSubmissionForMaterial || moduleStatus === 'completed';
      return unlocked
        ? { visible: true, reasonKey: 'visible' }
        : { visible: false, reasonKey: 'needs_work' };
    }

    case 'after_module_done':
      return moduleStatus === 'completed'
        ? { visible: true, reasonKey: 'visible' }
        : { visible: false, reasonKey: 'needs_module_done' };

    case 'teacher_release': {
      const entry = releaseConfig?.materialSolutions?.[material.id];
      const normalizedCode = (studentCode || '').trim().toUpperCase();
      const allowed = Boolean(
        entry?.classWide || entry?.studentCodes?.includes(normalizedCode)
      );
      return allowed
        ? { visible: true, reasonKey: 'visible' }
        : { visible: false, reasonKey: 'needs_teacher_release' };
    }

    default:
      return { visible: false, reasonKey: 'none' };
  }
}

/**
 * Berechnet den zusammengefassten Klassenwert des Schwierigkeitsindex für einen Baustein.
 */
export function computeClassDifficultyAverage(
  progressList: StudentTrackProgress[],
  module: LearningModule
): number | null {
  const indices: number[] = [];
  for (const progress of progressList) {
    const idx = computeDifficultyIndex(module, progress.moduleStates?.[module.id]);
    if (idx !== null) {
      indices.push(idx);
    }
  }
  if (indices.length === 0) return null;
  const avg = indices.reduce((s, v) => s + v, 0) / indices.length;
  return Math.round(avg * 10) / 10;
}

/**
 * Klont einen einzelnen Lernbaustein mit frischen IDs (für Vorlagen / Wiederverwendung).
 */
export function cloneModuleWithFreshIds(mod: LearningModule): LearningModule {
  return {
    ...mod,
    id: createId('mod'),
    materials: mod.materials.map((mat) => ({
      ...mat,
      id: createId('mat'),
      fileRef: mat.fileRef ? { ...mat.fileRef } : undefined,
      solution: mat.solution
        ? {
            ...mat.solution,
            fileRef: mat.solution.fileRef ? { ...mat.solution.fileRef } : undefined,
          }
        : undefined,
    })),
    subtasks: mod.subtasks.map((st) => ({
      ...st,
      id: createId('sub'),
    })),
    tip: mod.tip
      ? {
          ...mod.tip,
          fileRef: mod.tip.fileRef ? { ...mod.tip.fileRef } : undefined,
        }
      : undefined,
  };
}

/**
 * Kopiert eine Lernstrecke vollständig ohne Schülerstände, Abgaben oder Klassenzuweisungen.
 * Remapped dabei adaptive sourceModuleId-Referenzen sauber auf die neuen Baustein-IDs.
 */
export function cloneTrackWithoutStudentData(
  track: LearningTrack,
  createdBy: string,
  options?: { titleSuffix?: string }
): LearningTrack {
  const moduleIdMap = new Map<string, string>();

  const clonedNodesPhase1: TrackNode[] = track.nodes.map((node) => {
    if (node.kind === 'module') {
      const cloned = cloneModuleWithFreshIds(node.module);
      moduleIdMap.set(node.module.id, cloned.id);
      return {
        id: createId('node'),
        kind: 'module',
        module: cloned,
      };
    }

    if (node.kind === 'choice_group') {
      const clonedOptions = node.options.map((opt) => {
        const cloned = cloneModuleWithFreshIds(opt);
        moduleIdMap.set(opt.id, cloned.id);
        return cloned;
      });
      return {
        id: createId('node'),
        kind: 'choice_group',
        title: node.title,
        prompt: node.prompt,
        options: clonedOptions,
      };
    }

    const clonedBelow = node.belowBranch.map((m) => {
      const cloned = cloneModuleWithFreshIds(m);
      moduleIdMap.set(m.id, cloned.id);
      return cloned;
    });
    const clonedAbove = node.atOrAboveBranch.map((m) => {
      const cloned = cloneModuleWithFreshIds(m);
      moduleIdMap.set(m.id, cloned.id);
      return cloned;
    });
    return {
      id: createId('node'),
      kind: 'adaptive_branch',
      title: node.title,
      sourceModuleId: node.sourceModuleId,
      threshold: node.threshold,
      belowLabel: node.belowLabel,
      atOrAboveLabel: node.atOrAboveLabel,
      belowBranch: clonedBelow,
      atOrAboveBranch: clonedAbove,
    };
  });

  const nodes = clonedNodesPhase1.map((node) => {
    if (node.kind !== 'adaptive_branch') return node;
    return {
      ...node,
      sourceModuleId: moduleIdMap.get(node.sourceModuleId) || node.sourceModuleId,
    };
  });

  const suffix = options?.titleSuffix ?? ' (Kopie)';
  const newTitle = `${track.title}${suffix}`;
  const now = Date.now();

  return {
    id: createId('track'),
    joinCode: generateJoinCode(newTitle),
    title: newTitle,
    subject: track.subject,
    description: track.description,
    status: 'draft',
    mode: track.mode,
    assignedTargets: [],
    enableDifficultyReflection: track.enableDifficultyReflection,
    enableAdaptiveBranching: track.enableAdaptiveBranching,
    nodes,
    createdBy,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Hilfsfunktion: Aktualisiert eine Bewertung (1–5) im ModuleStudentState sauber.
 */
export function setDifficultyRatingInState(
  state: ModuleStudentState | undefined,
  key: string,
  value: DifficultyRatingValue | null
): ModuleStudentState {
  const base: ModuleStudentState = state
    ? {
        ...state,
        completedSubtaskIds: [...state.completedSubtaskIds],
        difficultyRatings: { ...state.difficultyRatings },
      }
    : {
        completedSubtaskIds: [],
        markedAllDone: false,
        difficultyRatings: {},
      };

  if (value === null) {
    delete base.difficultyRatings[key];
  } else {
    base.difficultyRatings[key] = value;
  }
  return base;
}
