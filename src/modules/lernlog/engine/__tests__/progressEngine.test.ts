import { describe, it, expect } from 'vitest';
import {
  canSwitchChoiceFreely,
  cloneTrackWithoutStudentData,
  computeClassDifficultyAverage,
  computeDifficultyIndex,
  computeModuleStatus,
  evaluateTrackForStudent,
  isMaterialSolutionVisible,
} from '../progressEngine';
import {
  LearningModule,
  LearningTrack,
  MaterialItem,
  StudentTrackProgress,
  TrackReleaseConfig,
} from '../../types/lernlog';

function makeModule(id: string, subtaskCount = 3): LearningModule {
  return {
    id,
    title: `Baustein ${id}`,
    materials: [],
    subtasks: Array.from({ length: subtaskCount }, (_, i) => ({
      id: `${id}_st_${i + 1}`,
      title: `Aufgabe ${i + 1}`,
    })),
  };
}

function makeProgress(
  overrides?: Partial<StudentTrackProgress>
): StudentTrackProgress {
  return {
    id: 'track_1__7a__AMUE',
    trackId: 'track_1',
    classId: '7a',
    studentCode: 'AMUE',
    studentName: 'Anna M.',
    moduleStates: {},
    choiceSelections: {},
    submissions: [],
    updatedAt: Date.now(),
    ...overrides,
  };
}

describe('computeModuleStatus & computeDifficultyIndex', () => {
  it('handles not_started, opened 0%, 2/3 = 67%, 3/3 = 100%, and Alles erledigt', () => {
    const mod = makeModule('m1', 3);

    expect(computeModuleStatus(mod, undefined)).toMatchObject({
      status: 'not_started',
      percent: 0,
    });

    expect(
      computeModuleStatus(mod, {
        openedAt: 1000,
        completedSubtaskIds: [],
        markedAllDone: false,
        difficultyRatings: {},
      })
    ).toMatchObject({
      status: 'in_progress',
      percent: 0,
    });

    expect(
      computeModuleStatus(mod, {
        openedAt: 1000,
        completedSubtaskIds: ['m1_st_1', 'm1_st_2'],
        markedAllDone: false,
        difficultyRatings: {},
      })
    ).toMatchObject({
      status: 'in_progress',
      percent: 67,
    });

    expect(
      computeModuleStatus(mod, {
        openedAt: 1000,
        completedSubtaskIds: ['m1_st_1', 'm1_st_2', 'm1_st_3'],
        markedAllDone: false,
        difficultyRatings: {},
      })
    ).toMatchObject({
      status: 'completed',
      percent: 100,
    });

    // "Alles erledigt" completes immediately at 100% even with 1/3 checked
    expect(
      computeModuleStatus(mod, {
        openedAt: 1000,
        completedSubtaskIds: ['m1_st_1'],
        markedAllDone: true,
        difficultyRatings: {},
      })
    ).toMatchObject({
      status: 'completed',
      percent: 100,
    });
  });

  it('handles module without subtasks via openedAt and Alles erledigt', () => {
    const mod = makeModule('m0', 0);
    expect(computeModuleStatus(mod, undefined).status).toBe('not_started');
    expect(
      computeModuleStatus(mod, {
        openedAt: 123,
        completedSubtaskIds: [],
        markedAllDone: false,
        difficultyRatings: {},
      })
    ).toMatchObject({ status: 'in_progress', percent: 0 });
    expect(
      computeModuleStatus(mod, {
        openedAt: 123,
        completedSubtaskIds: [],
        markedAllDone: true,
        difficultyRatings: {},
      })
    ).toMatchObject({ status: 'completed', percent: 100 });
  });

  it('computes difficulty index mean ignoring unrated subtasks and without affecting status', () => {
    const mod = makeModule('m1', 3);
    const state = {
      openedAt: 100,
      completedSubtaskIds: ['m1_st_1', 'm1_st_2'],
      markedAllDone: false,
      difficultyRatings: {
        m1_st_1: 2 as const,
        m1_st_2: 5 as const,
      },
    };
    expect(computeDifficultyIndex(mod, state)).toBe(3.5);
    const status = computeModuleStatus(mod, state);
    expect(status.status).toBe('in_progress');
    expect(status.percent).toBe(67);
  });
});

describe('evaluateTrackForStudent: modes, choice groups & adaptive branching', () => {
  const m1 = makeModule('b1', 2);
  const mChoiceA = makeModule('choice_xy', 2);
  const mChoiceB = makeModule('choice_yz', 2);
  const mBranchBelow = makeModule('branch_deep', 1);
  const mBranchAbove = makeModule('branch_guided', 1);
  const mMerge = makeModule('merge_end', 1);

  const track: LearningTrack = {
    id: 'track_1',
    joinCode: 'BRU7A1',
    title: 'Brüche verstehen',
    subject: 'Mathematik',
    description: 'Test',
    status: 'published',
    mode: 'stationsarbeit',
    assignedTargets: [{ type: 'class', value: '7a' }],
    enableDifficultyReflection: true,
    enableAdaptiveBranching: true,
    nodes: [
      { id: 'n1', kind: 'module', module: m1 },
      {
        id: 'n2',
        kind: 'adaptive_branch',
        title: 'Weiterweg nach B1',
        sourceModuleId: 'b1',
        threshold: 3.5,
        belowLabel: 'Vertiefung',
        atOrAboveLabel: 'Angeleitete Übung',
        belowBranch: [mBranchBelow],
        atOrAboveBranch: [mBranchAbove],
      },
      {
        id: 'n3',
        kind: 'choice_group',
        title: 'Wahlbaustein',
        prompt: 'Wähle eine Option',
        options: [mChoiceA, mChoiceB],
      },
      { id: 'n4', kind: 'module', module: mMerge },
    ],
    createdBy: 'Lehrkraft',
    createdAt: 1,
    updatedAt: 1,
  };

  it('locks stations sequentially in stationsarbeit and requires rating at decision point', () => {
    const p0 = makeProgress();
    const res0 = evaluateTrackForStudent(track, p0);
    expect(res0.nodes[0].unlockState).toBe('unlocked');
    expect(res0.nodes[1].unlockState).toBe('locked');
    expect(res0.nodes[2].unlockState).toBe('locked');
    expect(res0.nodes[3].unlockState).toBe('locked');

    // Finish B1 WITHOUT difficulty rating -> branch still pending/locked!
    const pNoRating = makeProgress({
      moduleStates: {
        b1: {
          openedAt: 1,
          completedSubtaskIds: ['b1_st_1', 'b1_st_2'],
          markedAllDone: false,
          difficultyRatings: {},
        },
      },
    });
    const resNoRating = evaluateTrackForStudent(track, pNoRating);
    expect(resNoRating.nodes[0].modules[0].statusInfo.missingRequiredRating).toBe(true);
    expect(resNoRating.nodes[1].branchResolution?.state).toBe('pending');
    expect(resNoRating.nodes[1].unlockState).toBe('locked');
  });

  it('unlocks belowBranch when index < 3.5, excludes other branch, and merges at next node', () => {
    const pBelow = makeProgress({
      moduleStates: {
        b1: {
          openedAt: 1,
          completedSubtaskIds: ['b1_st_1', 'b1_st_2'],
          markedAllDone: false,
          difficultyRatings: { b1_st_1: 2, b1_st_2: 3 }, // avg = 2.5 < 3.5
        },
        branch_deep: {
          openedAt: 2,
          completedSubtaskIds: ['branch_deep_st_1'],
          markedAllDone: false,
          difficultyRatings: {},
        },
      },
      choiceSelections: {
        n3: 'choice_xy',
      },
    });

    const res = evaluateTrackForStudent(track, pBelow);
    expect(res.nodes[1].branchResolution).toEqual({
      state: 'resolved',
      chosenBranch: 'below',
      index: 2.5,
    });
    const belowEntry = res.nodes[1].modules.find((m) => m.module.id === 'branch_deep');
    const aboveEntry = res.nodes[1].modules.find((m) => m.module.id === 'branch_guided');
    expect(belowEntry?.unlockState).toBe('unlocked');
    expect(aboveEntry?.unlockState).toBe('excluded_alternative');

    // Since branch_deep is completed, n3 choice_group is unlocked!
    expect(res.nodes[2].unlockState).toBe('unlocked');
    const optA = res.nodes[2].modules.find((m) => m.module.id === 'choice_xy');
    const optB = res.nodes[2].modules.find((m) => m.module.id === 'choice_yz');
    expect(optA?.unlockState).toBe('unlocked');
    expect(optB?.unlockState).toBe('excluded_alternative');

    // Merge node n4 is locked until chosen option choice_xy is completed
    expect(res.nodes[3].unlockState).toBe('locked');

    // Complete choice_xy -> merge node unlocks!
    pBelow.moduleStates.choice_xy = {
      openedAt: 3,
      completedSubtaskIds: [],
      markedAllDone: true,
      difficultyRatings: {},
    };
    const resAfterChoice = evaluateTrackForStudent(track, pBelow);
    expect(resAfterChoice.nodes[3].unlockState).toBe('unlocked');
    expect(resAfterChoice.totalRelevantCount).toBe(4); // b1 + branch_deep + choice_xy + merge_end
    expect(resAfterChoice.completedRelevantCount).toBe(3);
    expect(resAfterChoice.overallPercent).toBe(75);
  });

  it('unlocks atOrAboveBranch when index >= 3.5', () => {
    const pAbove = makeProgress({
      moduleStates: {
        b1: {
          openedAt: 1,
          completedSubtaskIds: ['b1_st_1', 'b1_st_2'],
          markedAllDone: false,
          difficultyRatings: { b1_st_1: 3, b1_st_2: 4 }, // avg = 3.5 >= 3.5
        },
      },
    });
    const res = evaluateTrackForStudent(track, pAbove);
    expect(res.nodes[1].branchResolution?.chosenBranch).toBe('at_or_above');
    expect(
      res.nodes[1].modules.find((m) => m.module.id === 'branch_guided')?.unlockState
    ).toBe('unlocked');
    expect(
      res.nodes[1].modules.find((m) => m.module.id === 'branch_deep')?.unlockState
    ).toBe('excluded_alternative');
  });

  it('keeps normal nodes open in lerntheke mode while keeping pending adaptive branches locked', () => {
    const lernthekeTrack: LearningTrack = { ...track, mode: 'lerntheke' };
    const res = evaluateTrackForStudent(lernthekeTrack, makeProgress());
    expect(res.nodes[0].unlockState).toBe('unlocked');
    expect(res.nodes[1].unlockState).toBe('locked'); // pending decision
    expect(res.nodes[2].unlockState).toBe('unlocked'); // choice group open in lerntheke
    expect(res.nodes[3].unlockState).toBe('unlocked'); // merge open in lerntheke
  });

  it('allows free choice switch only before work starts', () => {
    const group = track.nodes[2];
    if (group.kind !== 'choice_group') throw new Error('expected choice_group');

    const pFresh = makeProgress({ choiceSelections: { n3: 'choice_xy' } });
    expect(canSwitchChoiceFreely(group, 'choice_xy', pFresh)).toBe(true);

    const pStarted = makeProgress({
      choiceSelections: { n3: 'choice_xy' },
      moduleStates: {
        choice_xy: {
          openedAt: 1,
          completedSubtaskIds: ['choice_xy_st_1'],
          markedAllDone: false,
          difficultyRatings: {},
        },
      },
    });
    expect(canSwitchChoiceFreely(group, 'choice_xy', pStarted)).toBe(false);
  });
});

describe('isMaterialSolutionVisible', () => {
  const baseMat: MaterialItem = {
    id: 'mat_1',
    type: 'pdf',
    title: 'Arbeitsblatt',
    allowSubmission: true,
    solution: {
      enabled: true,
      contentType: 'text',
      textContent: 'Lösungstext',
      visibilityRule: 'immediate',
    },
  };

  it('enforces all 4 visibility rules and disabled state', () => {
    expect(
      isMaterialSolutionVisible({
        material: { ...baseMat, solution: undefined },
        moduleStatus: 'completed',
        hasSubmissionForMaterial: true,
        hasWorkStarted: true,
        studentCode: 'AMUE',
      }).visible
    ).toBe(false);

    expect(
      isMaterialSolutionVisible({
        material: baseMat,
        moduleStatus: 'not_started',
        hasSubmissionForMaterial: false,
        hasWorkStarted: false,
        studentCode: 'AMUE',
      }).visible
    ).toBe(true);

    const afterSub = {
      ...baseMat,
      solution: { ...baseMat.solution!, visibilityRule: 'after_work_or_submission' as const },
    };
    expect(
      isMaterialSolutionVisible({
        material: afterSub,
        moduleStatus: 'in_progress',
        hasSubmissionForMaterial: false,
        hasWorkStarted: true,
        studentCode: 'AMUE',
      }).visible
    ).toBe(false);
    expect(
      isMaterialSolutionVisible({
        material: afterSub,
        moduleStatus: 'in_progress',
        hasSubmissionForMaterial: true,
        hasWorkStarted: true,
        studentCode: 'AMUE',
      }).visible
    ).toBe(true);

    const afterDone = {
      ...baseMat,
      solution: { ...baseMat.solution!, visibilityRule: 'after_module_done' as const },
    };
    expect(
      isMaterialSolutionVisible({
        material: afterDone,
        moduleStatus: 'in_progress',
        hasSubmissionForMaterial: true,
        hasWorkStarted: true,
        studentCode: 'AMUE',
      }).visible
    ).toBe(false);
    expect(
      isMaterialSolutionVisible({
        material: afterDone,
        moduleStatus: 'completed',
        hasSubmissionForMaterial: false,
        hasWorkStarted: true,
        studentCode: 'AMUE',
      }).visible
    ).toBe(true);

    const teacherRel = {
      ...baseMat,
      solution: { ...baseMat.solution!, visibilityRule: 'teacher_release' as const },
    };
    const releaseConfig: TrackReleaseConfig = {
      id: 't__7a',
      trackId: 't',
      classId: '7a',
      materialSolutions: {
        mat_1: { classWide: false, studentCodes: ['AMUE'] },
      },
      updatedAt: 1,
    };
    expect(
      isMaterialSolutionVisible({
        material: teacherRel,
        moduleStatus: 'completed',
        hasSubmissionForMaterial: true,
        hasWorkStarted: true,
        releaseConfig,
        studentCode: 'BKOE',
      }).visible
    ).toBe(false);
    expect(
      isMaterialSolutionVisible({
        material: teacherRel,
        moduleStatus: 'not_started',
        hasSubmissionForMaterial: false,
        hasWorkStarted: false,
        releaseConfig,
        studentCode: 'AMUE',
      }).visible
    ).toBe(true);
  });
});

describe('cloneTrackWithoutStudentData & computeClassDifficultyAverage', () => {
  it('clones track with new IDs, remaps adaptive sourceModuleId, and clears assignments', () => {
    const m1 = makeModule('orig_1', 2);
    const original: LearningTrack = {
      id: 'track_orig',
      joinCode: 'ORIG01',
      title: 'Original',
      subject: 'Mathe',
      description: 'Desc',
      status: 'published',
      mode: 'stationsarbeit',
      assignedTargets: [{ type: 'class', value: '7a' }],
      enableDifficultyReflection: true,
      enableAdaptiveBranching: true,
      nodes: [
        { id: 'n1', kind: 'module', module: m1 },
        {
          id: 'n2',
          kind: 'adaptive_branch',
          title: 'Branch',
          sourceModuleId: 'orig_1',
          threshold: 3.5,
          belowLabel: 'A',
          atOrAboveLabel: 'B',
          belowBranch: [makeModule('orig_a', 1)],
          atOrAboveBranch: [makeModule('orig_b', 1)],
        },
      ],
      createdBy: 'Lehrkraft',
      createdAt: 1,
      updatedAt: 1,
    };

    const cloned = cloneTrackWithoutStudentData(original, 'Frau Müller');
    expect(cloned.id).not.toBe(original.id);
    expect(cloned.status).toBe('draft');
    expect(cloned.assignedTargets).toEqual([]);
    expect(cloned.title).toBe('Original (Kopie)');

    const clonedM1Id =
      cloned.nodes[0].kind === 'module' ? cloned.nodes[0].module.id : '';
    const clonedBranchSourceId =
      cloned.nodes[1].kind === 'adaptive_branch'
        ? cloned.nodes[1].sourceModuleId
        : '';
    expect(clonedM1Id).not.toBe('orig_1');
    expect(clonedBranchSourceId).toBe(clonedM1Id);
  });

  it('computes class average difficulty index across students', () => {
    const mod = makeModule('b1', 2);
    const p1 = makeProgress({
      studentCode: 'A',
      moduleStates: {
        b1: {
          completedSubtaskIds: [],
          markedAllDone: false,
          difficultyRatings: { b1_st_1: 2, b1_st_2: 2 }, // 2.0
        },
      },
    });
    const p2 = makeProgress({
      studentCode: 'B',
      moduleStates: {
        b1: {
          completedSubtaskIds: [],
          markedAllDone: false,
          difficultyRatings: { b1_st_1: 4, b1_st_2: 5 }, // 4.5
        },
      },
    });
    const p3 = makeProgress({ studentCode: 'C' }); // no rating -> ignored
    expect(computeClassDifficultyAverage([p1, p2, p3], mod)).toBe(3.3); // (2 + 4.5)/2 = 3.25 -> 3.3
  });
});

describe('requireTeacherConfirmation & levelTag (DiLer Paket B)', () => {
  it('holds stationsarbeit until teacher confirms when requireTeacherConfirmation is true', () => {
    const m1: LearningModule = {
      ...makeModule('b1', 2),
      levelTag: 'standard',
      requireTeacherConfirmation: true,
    };
    const m2 = makeModule('b2', 1);
    const track: LearningTrack = {
      id: 't_confirm',
      joinCode: 'CONF01',
      title: 'Check-Strecke',
      subject: 'Mathematik',
      description: 'Test',
      status: 'published',
      mode: 'stationsarbeit',
      assignedTargets: [{ type: 'class', value: '7a' }],
      enableDifficultyReflection: false,
      enableAdaptiveBranching: false,
      nodes: [
        { id: 'n1', kind: 'module', module: m1 },
        { id: 'n2', kind: 'module', module: m2 },
      ],
      createdBy: 'Lehrkraft',
      createdAt: 1,
      updatedAt: 1,
    };

    const pStudentDone = makeProgress({
      trackId: 't_confirm',
      moduleStates: {
        b1: {
          openedAt: 1,
          completedSubtaskIds: ['b1_st_1', 'b1_st_2'],
          markedAllDone: false,
          difficultyRatings: {},
        },
      },
    });
    const evWaiting = evaluateTrackForStudent(track, pStudentDone);
    expect(evWaiting.nodes[0].modules[0].statusInfo).toMatchObject({
      status: 'in_progress',
      percent: 100,
      teacherConfirmed: false,
      awaitingTeacherConfirmation: true,
    });
    expect(evWaiting.nodes[1].unlockState).toBe('locked');

    // Teacher confirms b1 -> b1 becomes completed and b2 unlocks
    const evConfirmed = evaluateTrackForStudent(track, {
      ...pStudentDone,
      teacherConfirmedModuleIds: ['b1'],
    });
    expect(evConfirmed.nodes[0].modules[0].statusInfo).toMatchObject({
      status: 'completed',
      percent: 100,
      teacherConfirmed: true,
      awaitingTeacherConfirmation: false,
    });
    expect(evConfirmed.nodes[1].unlockState).toBe('unlocked');
  });

  it('completes analog module directly when teacher confirms even without student clicking Alles erledigt', () => {
    const m1: LearningModule = {
      ...makeModule('b_analog', 0),
      requireTeacherConfirmation: true,
    };
    const res = computeModuleStatus(m1, undefined, { isTeacherConfirmed: true });
    expect(res.status).toBe('completed');
    expect(res.percent).toBe(100);
    expect(res.teacherConfirmed).toBe(true);
  });

  it('preserves levelTag and requireTeacherConfirmation when cloning', () => {
    const m1: LearningModule = {
      ...makeModule('orig_m', 1),
      levelTag: 'vertiefung',
      requireTeacherConfirmation: true,
    };
    const cloned = cloneTrackWithoutStudentData(
      {
        id: 't1',
        joinCode: 'ABC123',
        title: 'Test',
        subject: 'Deutsch',
        description: '',
        status: 'published',
        mode: 'lerntheke',
        assignedTargets: [{ type: 'class', value: '7a' }],
        enableDifficultyReflection: false,
        enableAdaptiveBranching: false,
        nodes: [{ id: 'n1', kind: 'module', module: m1 }],
        createdBy: 'Lehrkraft',
        createdAt: 1,
        updatedAt: 1,
      },
      'Lehrkraft'
    );
    const clonedMod =
      cloned.nodes[0].kind === 'module' ? cloned.nodes[0].module : null;
    expect(clonedMod?.levelTag).toBe('vertiefung');
    expect(clonedMod?.requireTeacherConfirmation).toBe(true);
  });
});
