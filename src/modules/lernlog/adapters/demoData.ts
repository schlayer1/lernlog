import {
  LearningTrack,
  LernLogTemplate,
  StudentRecord,
  StudentTrackProgress,
  TrackReleaseConfig,
} from '../types/lernlog';

export const DEMO_STUDENTS: StudentRecord[] = [
  {
    id: '7a__AMUE',
    studentCode: 'AMUE',
    studentName: 'Anna M.',
    classId: '7a',
    createdAt: 1730000001000,
  },
  {
    id: '7a__BKOE',
    studentCode: 'BKOE',
    studentName: 'Ben K.',
    classId: '7a',
    createdAt: 1730000002000,
  },
  {
    id: '7b__LSCH',
    studentCode: 'LSCH',
    studentName: 'Lea S.',
    classId: '7b',
    createdAt: 1730000003000,
  },
  {
    id: '7b__TWAG',
    studentCode: 'TWAG',
    studentName: 'Tom W.',
    classId: '7b',
    createdAt: 1730000004000,
  },
];

export const DEMO_TRACKS: LearningTrack[] = [
  {
    id: 'track_brueche_7',
    joinCode: 'BRU7A1',
    title: 'Brüche verstehen',
    subject: 'Mathematik',
    description:
      'Selbstlernstrecke zu Anteilen am Ganzen, Erweitern, Kürzen und Bruchteilen im Alltag – mit Wahlbaustein und adaptivem Weiterweg.',
    status: 'published',
    mode: 'stationsarbeit',
    assignedTargets: [
      { type: 'class', value: '7a' },
      { type: 'grade', value: 'Jahrgang 7' },
    ],
    enableDifficultyReflection: true,
    enableAdaptiveBranching: true,
    nodes: [
      {
        id: 'node_b1',
        kind: 'module',
        module: {
          id: 'mod_b1_anteile',
          title: 'B1 · Brüche im Alltag & Anteile erkennen',
          description:
            'Lies die Einführung, sieh dir das Erklärbeispiel an und bearbeite die drei Teilaufgaben im Heft oder digital.',
          learningGoal:
            'Ich kann Zähler und Nenner unterscheiden und Anteile von Ganzen als Bruch notieren.',
          estimatedMinutes: 20,
          levelTag: 'standard',
          materials: [
            {
              id: 'mat_b1_text',
              type: 'text',
              title: 'Merksatz: Was zeigt ein Bruch?',
              textContent:
                'Ein Bruch besteht aus Zähler (oben), Bruchstrich und Nenner (unten).\n• Der Nenner gibt an, in wie viele gleich große Teile das Ganze zerlegt wurde.\n• Der Zähler gibt an, wie viele Teile davon gemeint sind.\n\nBeispiel: 3 von 4 Pizzastücken = 3/4.',
              allowSubmission: false,
            },
            {
              id: 'mat_b1_video',
              type: 'video',
              title: 'Kurzes Erklärvideo: Brüche anschaulich',
              url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
              allowSubmission: false,
            },
            {
              id: 'mat_b1_aufgabe',
              type: 'text',
              title: 'Übungsauftrag: Alltagsbrüche notieren',
              textContent:
                'Notiere 4 Beispiele aus deinem Alltag (z. B. Uhrzeit, Schokolade, Messbecher) als Bruch und fotografiere deine Skizze oder lade ein Dokument hoch.',
              allowSubmission: true,
              solution: {
                enabled: true,
                contentType: 'text',
                textContent:
                  'Beispiellösungen:\n1. Viertelstunde = 1/4 h (15 von 60 Minuten)\n2. Halber Liter = 1/2 l (500 ml von 1000 ml)\n3. 3 Riegel einer 12er-Tafel = 3/12 = 1/4\n4. Dreivierteltakt = 3/4',
                visibilityRule: 'after_work_or_submission',
              },
            },
          ],
          subtasks: [
            { id: 'st_b1_1', title: 'Merksatz lesen und ins Regelheft übertragen' },
            { id: 'st_b1_2', title: '4 Alltagsbrüche mit Skizze notieren', allowSubmission: true },
            { id: 'st_b1_3', title: 'Selbstkontrolle mit Musterlösung durchführen' },
          ],
          tip: {
            contentType: 'text',
            title: 'Tipp zum Bruchteil-Lesen',
            textContent:
              'Sprich den Bruch immer rückwärts: „3 Viertel“ bedeutet: In Viertel teilen (Nenner 4), davon 3 nehmen (Zähler 3).',
          },
        },
      },
      {
        id: 'node_branch_1',
        kind: 'adaptive_branch',
        title: 'Adaptiver Weiterweg nach Baustein B1',
        sourceModuleId: 'mod_b1_anteile',
        threshold: 3.5,
        belowLabel: 'Vertiefung & Transfer (Index < 3,5)',
        atOrAboveLabel: 'Angeleitete Übung (Index ≥ 3,5)',
        belowBranch: [
          {
            id: 'mod_b2a_vertiefung',
            title: 'B2a · Vertiefung: Brüche erweitern & kürzen',
            description:
              'Du hast B1 sicher gemeistert! Hier entdeckst du, warum 1/2, 2/4 und 4/8 denselben Anteil beschreiben.',
            learningGoal:
              'Ich kann Brüche geschickt kürzen und auf einen gemeinsamen Nenner erweitern.',
            estimatedMinutes: 25,
            levelTag: 'vertiefung',
            materials: [
              {
                id: 'mat_b2a_text',
                type: 'text',
                title: 'Knobel-Auftrag: Gleichwertige Brüche',
                textContent:
                  'Finde jeweils drei gleichwertige Brüche zu 2/3, 3/5 und 12/18. Begründe kurz mit einer Skizze.',
                allowSubmission: true,
                solution: {
                  enabled: true,
                  contentType: 'text',
                  textContent:
                    '• 2/3 = 4/6 = 6/9 = 8/12\n• 3/5 = 6/10 = 9/15 = 12/20\n• 12/18 = 6/9 = 2/3 = 24/36',
                  visibilityRule: 'after_module_done',
                },
              },
            ],
            subtasks: [
              { id: 'st_b2a_1', title: 'Erweiterungsregel vergleichen' },
              { id: 'st_b2a_2', title: 'Drei Bruchfamilien aufstellen' },
            ],
          },
        ],
        atOrAboveBranch: [
          {
            id: 'mod_b2b_uebung',
            title: 'B2b · Angeleitete Übung: Brüche Schritt für Schritt',
            description:
              'Kein Problem – hier üben wir Zähler und Nenner noch einmal ganz in Ruhe mit klaren Schritt-für-Schritt-Hilfen.',
            learningGoal:
              'Ich kann einfache Brüche am Rechteckmodell sicher ablesen und einzeichnen.',
            estimatedMinutes: 25,
            levelTag: 'basis',
            materials: [
              {
                id: 'mat_b2b_text',
                type: 'text',
                title: 'Schritt-für-Schritt-Anleitung',
                textContent:
                  'Schritt 1: Zähle alle gleich großen Felder (→ Nenner).\nSchritt 2: Zähle nur die angemalten Felder (→ Zähler).\nSchritt 3: Zeichne selbst Rechtecke für 1/2, 1/4 und 2/5.',
                allowSubmission: true,
                solution: {
                  enabled: true,
                  contentType: 'text',
                  textContent:
                    'Kontrolle:\n• 1/2 = 1 von 2 gleichen Feldern\n• 1/4 = 1 von 4 gleichen Feldern\n• 2/5 = 2 von 5 gleichen Feldern',
                  visibilityRule: 'immediate',
                },
              },
            ],
            subtasks: [
              { id: 'st_b2b_1', title: 'Rechteckmodelle für 1/2 und 1/4 zeichnen' },
              { id: 'st_b2b_2', title: '2/5 sauber markieren und abgleichen' },
            ],
            tip: {
              contentType: 'text',
              title: 'Hilfestellung beim Zeichnen',
              textContent:
                'Nutze die Kästchen in deinem Matheheft! Für Fünftel zeichnest du einfach ein Rechteck mit 5 Kästchen Breite.',
            },
          },
        ],
      },
      {
        id: 'node_choice_1',
        kind: 'choice_group',
        title: 'B3 · Wahlbaustein',
        prompt: 'Wähle eine Option',
        options: [
          {
            id: 'mod_choice_xy',
            title: 'Aufgabe XY · Pizzabäckerei (Anwendung)',
            description:
              'Berechne Pizzabestellungen und teile verschiedene Beläge gerecht auf.',
            learningGoal: 'Ich kann Brüche in Sachaufgaben sicher anwenden.',
            estimatedMinutes: 15,
            levelTag: 'standard',
            materials: [
              {
                id: 'mat_xy_1',
                type: 'text',
                title: 'Bestellzettel der Pizzeria',
                textContent:
                  'Eine Familie bestellt 2 große Pizzen (je 8 Stücke). Mia isst 3/8, Tom isst 1/2 einer Pizza. Wie viel bleibt insgesamt übrig?',
                allowSubmission: true,
              },
            ],
            subtasks: [
              { id: 'st_xy_1', title: 'Anteile von Mia und Tom bestimmen' },
              { id: 'st_xy_2', title: 'Reststücke als Bruch angeben' },
            ],
          },
          {
            id: 'mod_choice_yz',
            title: 'Aufgabe YZ · Bruch-Domino (Kreativ)',
            description:
              'Entwirf 6 eigene Domino-Karten mit Bild und passendem Bruch.',
            learningGoal: 'Ich kann Brüche bildlich und symbolisch zuordnen.',
            estimatedMinutes: 15,
            levelTag: 'basis',
            materials: [
              {
                id: 'mat_yz_1',
                type: 'text',
                title: 'Bauanleitung Bruch-Domino',
                textContent:
                  'Zeichne 6 Domino-Steine: Links ein Bruch (z. B. 3/4), rechts ein passendes Kreis- oder Rechteckbild für den nächsten Stein.',
                allowSubmission: true,
              },
            ],
            subtasks: [
              { id: 'st_yz_1', title: '6 Bruch-Paare überlegen' },
              { id: 'st_yz_2', title: 'Domino-Karten sauber gestalten' },
            ],
          },
        ],
      },
      {
        id: 'node_merge_end',
        kind: 'module',
        module: {
          id: 'mod_b4_abschluss',
          title: 'B4 · Gemeinsamer Lerncheck & Zusammenführung',
          description:
            'Hier kommen alle wieder zusammen: Bearbeite den kurzen Abschluss-Check zur Kontrolle.',
          learningGoal: 'Ich kann mein Wissen zu Brüchen selbstständig überprüfen.',
          estimatedMinutes: 10,
          levelTag: 'standard',
          requireTeacherConfirmation: true,
          materials: [
            {
              id: 'mat_b4_check',
              type: 'text',
              title: 'Abschluss-Aufgabe',
              textContent:
                'Ordne der Größe nach: 1/4, 3/4, 1/2. Erkläre in einem Satz, woran du erkennst, welcher Bruch der größte ist.',
              allowSubmission: true,
              solution: {
                enabled: true,
                contentType: 'text',
                textContent:
                  'Reihenfolge: 1/4 < 1/2 (= 2/4) < 3/4. Bei gleichem Nenner entscheidet der größere Zähler.',
                visibilityRule: 'teacher_release',
              },
            },
          ],
          subtasks: [],
          allowModuleDifficultyRating: true,
        },
      },
    ],
    createdBy: 'Lehrkraft',
    createdAt: 1730000100000,
    updatedAt: 1730000100000,
  },
  {
    id: 'track_mittelalter_7',
    joinCode: 'BURG7B',
    title: 'Mittelalter – Leben auf der Burg',
    subject: 'Geschichte',
    description:
      'Freie Lerntheke zum Alltag von Rittern, Burgfräulein und Handwerkern. Du wählst die Reihenfolge selbst.',
    status: 'published',
    mode: 'lerntheke',
    assignedTargets: [
      { type: 'class', value: '7a' },
      { type: 'class', value: '7b' },
    ],
    enableDifficultyReflection: true,
    enableAdaptiveBranching: false,
    nodes: [
      {
        id: 'node_ma_1',
        kind: 'module',
        module: {
          id: 'mod_ma_aufbau',
          title: 'Station 1 · Aufbau einer Höhenburg',
          description: 'Lerne Bergfried, Palas, Ringmauer und Zugbrücke kennen.',
          learningGoal: 'Ich kann mindestens 4 Bestandteile einer Burg benennen und ihre Funktion erklären.',
          estimatedMinutes: 15,
          materials: [
            {
              id: 'mat_ma_1',
              type: 'link',
              title: 'Planet Schule: Wie funktionierte eine Burg?',
              url: 'https://www.planet-schule.de',
              allowSubmission: false,
            },
          ],
          subtasks: [
            { id: 'st_ma_1', title: 'Begriffe Bergfried & Palas nachschlagen' },
            { id: 'st_ma_2', title: 'Verteidigungsmerkmale notieren' },
          ],
        },
      },
      {
        id: 'node_ma_2',
        kind: 'module',
        module: {
          id: 'mod_ma_ritter',
          title: 'Station 2 · Vom Pagen zum Ritter',
          description: 'Die drei Ausbildungsstufen bis zum Ritterschlag.',
          learningGoal: 'Ich kann den Ausbildungsweg eines Ritters beschreiben.',
          estimatedMinutes: 15,
          materials: [
            {
              id: 'mat_ma_2',
              type: 'text',
              title: 'Kurzsteckbrief erstellen',
              textContent:
                'Erstelle einen kurzen Steckbrief zu den Stationen Page (ab 7 Jahren), Knappe (ab 14 Jahren) und Ritter (ab 21 Jahren).',
              allowSubmission: true,
            },
          ],
          subtasks: [
            { id: 'st_ma_2_1', title: 'Altersstufen und Aufgaben vergleichen' },
            { id: 'st_ma_2_2', title: 'Steckbrief abgeben' },
          ],
        },
      },
    ],
    createdBy: 'Lehrkraft',
    createdAt: 1730000200000,
    updatedAt: 1730000200000,
  },
];

export const DEMO_PROGRESS: StudentTrackProgress[] = [
  {
    id: 'track_brueche_7__7a__AMUE',
    trackId: 'track_brueche_7',
    classId: '7a',
    studentCode: 'AMUE',
    studentName: 'Anna M.',
    moduleStates: {
      mod_b1_anteile: {
        openedAt: 1730001000000,
        completedSubtaskIds: ['st_b1_1', 'st_b1_2', 'st_b1_3'],
        markedAllDone: false,
        difficultyRatings: { st_b1_1: 1, st_b1_2: 2, st_b1_3: 2 },
        goalCheck: 'can_do',
        personalNote: 'Nenner = unten, Zähler = oben – ist jetzt super klar.',
      },
      mod_b2a_vertiefung: {
        openedAt: 1730002000000,
        completedSubtaskIds: ['st_b2a_1'],
        markedAllDone: false,
        difficultyRatings: { st_b2a_1: 3 },
      },
    },
    choiceSelections: {},
    submissions: [
      {
        id: 'sub_demo_1',
        moduleId: 'mod_b1_anteile',
        targetType: 'material',
        targetId: 'mat_b1_aufgabe',
        targetLabel: 'Übungsauftrag: Alltagsbrüche notieren',
        fileRef: {
          id: 'demo_file_1',
          name: 'Anna_Alltagsbrueche.txt',
          mimeType: 'text/plain',
          size: 184,
          storage: 'external',
          url: 'data:text/plain;charset=utf-8,Alltagsbr%C3%BCche%20von%20Anna%20M.%0A1.%201%2F4%20Stunde%20%3D%2015%20Minuten%0A2.%203%2F8%20Pizza%20gegessen%0A3.%201%2F2%20Liter%20Wasser%0A4.%202%2F6%20Tafel%20Schokolade',
        },
        submittedAt: 1730001500000,
        seenByTeacher: true,
        teacherFeedback: 'Sehr anschauliche Beispiele, Anna! Weiter so.',
        feedbackAt: 1730001800000,
      },
      {
        id: 'sub_demo_1_text',
        moduleId: 'mod_b2a_vertiefung',
        targetType: 'material',
        targetId: 'mat_b2a_text',
        targetLabel: 'Knobel-Auftrag: Gleichwertige Brüche',
        submissionKind: 'text',
        textAnswer: '2/3 = 4/6 = 6/9 = 8/12 (Zähler und Nenner jeweils mit 2, 3 und 4 multipliziert).',
        submittedAt: 1730001950000,
        seenByTeacher: false,
      },
    ],
    teacherConfirmedModuleIds: [],
    unlockRequests: [],
    teacherPrivateNotes: {
      __track__: 'Arbeitet sehr selbstständig; kann Mitschüler:innen beim Erweitern unterstützen.',
    },
    learningPlanGoal: {
      targetDate: '2026-12-04',
      goalText: 'Bis Freitag B1, B2a und den Wahlbaustein sicher abschließen.',
      reflection: 'Brüche im Alltag klappten schon richtig gut.',
      coachingNote: 'Super Tempo! Achte bei B2a besonders aufs vollständige Kürzen.',
      updatedAt: 1730001900000,
    },
    updatedAt: 1730002000000,
  },
  {
    id: 'track_brueche_7__7a__BKOE',
    trackId: 'track_brueche_7',
    classId: '7a',
    studentCode: 'BKOE',
    studentName: 'Ben K.',
    moduleStates: {
      mod_b1_anteile: {
        openedAt: 1730001100000,
        completedSubtaskIds: ['st_b1_1', 'st_b1_2'],
        markedAllDone: false,
        difficultyRatings: { st_b1_1: 4, st_b1_2: 4 },
      },
    },
    choiceSelections: {},
    submissions: [
      {
        id: 'sub_demo_2',
        moduleId: 'mod_b1_anteile',
        targetType: 'material',
        targetId: 'mat_b1_aufgabe',
        targetLabel: 'Übungsauftrag: Alltagsbrüche notieren',
        fileRef: {
          id: 'demo_file_2',
          name: 'Ben_Skizze_Brueche.txt',
          mimeType: 'text/plain',
          size: 120,
          storage: 'external',
          url: 'data:text/plain;charset=utf-8,L%C3%B6sung%20Ben%20K.%0A1.%20Halbe%20Stunde%20%3D%201%2F2%0A2.%20Viertelpizza%20%3D%201%2F4',
        },
        submittedAt: 1730001600000,
        seenByTeacher: false,
      },
    ],
    unlockRequests: [
      {
        id: 'req_demo_ben_1',
        targetType: 'solution',
        moduleId: 'mod_b4_abschluss',
        targetId: 'mat_b4_check',
        targetLabel: 'Musterlösung: Abschluss-Aufgabe',
        requestedAt: 1730001700000,
        resolved: false,
      },
    ],
    teacherPrivateNotes: {
      __track__: 'Braucht beim Bruchteil-Lesen noch visuelle Stütze am Rechteckmodell.',
    },
    learningPlanGoal: {
      targetDate: '2026-12-05',
      goalText: 'Baustein B1 abschließen und Skizze sauber im Heft ergänzen.',
      updatedAt: 1730001650000,
    },
    helpRequest: {
      active: true,
      moduleId: 'mod_b1_anteile',
      moduleTitle: 'B1 · Brüche im Alltag & Anteile erkennen',
      message: 'Ich bin unsicher, wie ich 3/12 kürzen soll.',
      requestedAt: 1730001750000,
    },
    updatedAt: 1730001600000,
  },
  {
    id: 'track_brueche_7__7b__LSCH',
    trackId: 'track_brueche_7',
    classId: '7b',
    studentCode: 'LSCH',
    studentName: 'Lea S.',
    moduleStates: {
      mod_b1_anteile: {
        openedAt: 1730001200000,
        completedSubtaskIds: ['st_b1_1', 'st_b1_2', 'st_b1_3'],
        markedAllDone: false,
        difficultyRatings: { st_b1_1: 4, st_b1_2: 5, st_b1_3: 4 },
        goalCheck: 'partially',
      },
    },
    choiceSelections: {},
    submissions: [],
    updatedAt: 1730001900000,
  },
  {
    id: 'track_brueche_7__7b__TWAG',
    trackId: 'track_brueche_7',
    classId: '7b',
    studentCode: 'TWAG',
    studentName: 'Tom W.',
    moduleStates: {
      mod_b1_anteile: {
        openedAt: 1730001300000,
        completedSubtaskIds: ['st_b1_1', 'st_b1_2', 'st_b1_3'],
        markedAllDone: false,
        difficultyRatings: { st_b1_1: 2, st_b1_2: 1, st_b1_3: 2 },
        goalCheck: 'can_do',
      },
      mod_b2a_vertiefung: {
        openedAt: 1730002100000,
        completedSubtaskIds: ['st_b2a_1', 'st_b2a_2'],
        markedAllDone: false,
        difficultyRatings: { st_b2a_1: 2, st_b2a_2: 2 },
        goalCheck: 'can_do',
      },
      mod_choice_yz: {
        openedAt: 1730002500000,
        completedSubtaskIds: ['st_yz_1', 'st_yz_2'],
        markedAllDone: false,
        difficultyRatings: { st_yz_1: 2, st_yz_2: 1 },
      },
      mod_b4_abschluss: {
        openedAt: 1730002700000,
        completedSubtaskIds: [],
        markedAllDone: true,
        difficultyRatings: { __module__: 2 },
        goalCheck: 'can_do',
      },
    },
    choiceSelections: {
      node_choice_1: 'mod_choice_yz',
    },
    submissions: [
      {
        id: 'sub_demo_3',
        moduleId: 'mod_choice_yz',
        targetType: 'material',
        targetId: 'mat_yz_1',
        targetLabel: 'Bauanleitung Bruch-Domino',
        fileRef: {
          id: 'demo_file_3',
          name: 'Tom_Bruch_Domino.txt',
          mimeType: 'text/plain',
          size: 135,
          storage: 'external',
          url: 'data:text/plain;charset=utf-8,Bruch-Domino%20Tom%20W.%0AKarte%201%3A%203%2F4%20%7C%20Kreis%20mit%201%2F2%0AKarte%202%3A%201%2F2%20%7C%20Rechteck%202%2F5',
        },
        submittedAt: 1730002600000,
        seenByTeacher: false,
      },
    ],
    unlockRequests: [
      {
        id: 'req_demo_tom_1',
        targetType: 'module',
        moduleId: 'mod_b4_abschluss',
        targetId: 'mod_b4_abschluss',
        targetLabel: 'Gegenprüfung: B4 · Gemeinsamer Lerncheck & Zusammenführung',
        requestedAt: 1730002800000,
        resolved: false,
      },
    ],
    updatedAt: 1730002800000,
  },
];

export const DEMO_RELEASES: TrackReleaseConfig[] = [
  {
    id: 'track_brueche_7__7a',
    trackId: 'track_brueche_7',
    classId: '7a',
    materialSolutions: {},
    updatedAt: 1730000100000,
  },
];

export const DEMO_TEMPLATES: LernLogTemplate[] = [
  {
    id: 'tpl_reflexion_baustein',
    kind: 'module',
    title: 'Standard-Erklärbaustein (Text + Video + Checkliste)',
    subject: 'Allgemein',
    description: 'Wiederverwendbare Baustein-Vorlage mit Merksatz, Video-Slot, Tipp und 3 Teilaufgaben.',
    moduleData: {
      id: 'tpl_mod_placeholder',
      title: 'Neuer Erklärbaustein',
      description: 'Kurze Arbeitsanweisung für die Schüler:innen …',
      learningGoal: 'Ich kann das Thema erklären und an einem Beispiel anwenden.',
      estimatedMinutes: 15,
      materials: [
        {
          id: 'tpl_mat_1',
          type: 'text',
          title: 'Einführung & Merksatz',
          textContent: 'Hier steht die zentrale Erklärung …',
          allowSubmission: false,
        },
      ],
      subtasks: [
        { id: 'tpl_st_1', title: 'Material aufmerksam durcharbeiten' },
        { id: 'tpl_st_2', title: 'Übungsaufgabe bearbeiten' },
      ],
      tip: {
        contentType: 'text',
        title: 'Hilfestellung',
        textContent: 'Nutze dein Regelheft als Unterstützung.',
      },
    },
    createdBy: 'Lehrkraft',
    createdAt: 1730000000000,
  },
];
