import {
  LearningModule,
  LearningTrack,
  ModuleLevelTag,
  TrackMode,
  TrackNode,
} from '../types/lernlog';
import { createId, generateJoinCode } from '../utils/studentCode';

const BYOK_KEY_STORAGE = 'hbs_lernlog_byok_gemini_key_v1';

const CANDIDATE_FLASH_MODELS = [
  'gemini-4-hydrogen',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-flash-latest',
];

export function loadByokGeminiKey(): string {
  try {
    return (localStorage.getItem(BYOK_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function saveByokGeminiKey(key: string): void {
  const clean = key.trim();
  if (!clean) {
    localStorage.removeItem(BYOK_KEY_STORAGE);
  } else {
    localStorage.setItem(BYOK_KEY_STORAGE, clean);
  }
}

export async function checkGeminiAvailability(): Promise<{
  serverConfigured: boolean;
  byokConfigured: boolean;
}> {
  const byokConfigured = Boolean(loadByokGeminiKey());
  try {
    const res = await fetch('/api/gemini', { method: 'GET' });
    if (!res.ok) return { serverConfigured: false, byokConfigured };
    const data = await res.json();
    return {
      serverConfigured: Boolean(data?.serverConfigured),
      byokConfigured,
    };
  } catch {
    return { serverConfigured: false, byokConfigured };
  }
}

export async function callLernLogGemini(params: {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
}): Promise<{ text: string; model: string }> {
  const byokKey = loadByokGeminiKey();

  try {
    const res = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: byokKey || undefined,
        systemPrompt: params.systemPrompt,
        userPrompt: params.userPrompt,
        temperature: params.temperature ?? 0.35,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data?.text) return { text: data.text, model: data.model || 'gemini-4-hydrogen' };
    }

    if (res.status !== 404) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson?.error || `KI-Fehler (HTTP ${res.status})`);
    }
  } catch (err: any) {
    if (err?.message && !err.message.includes('404')) {
      throw err;
    }
  }

  // Direkt-Fallback nur falls /api/gemini nicht erreichbar (404) und BYOK vorhanden
  if (!byokKey) {
    throw new Error(
      'Kein Gemini API-Schlüssel konfiguriert. Hinterlege einen eigenen Schlüssel (BYOK) oder GEMINI_API_KEY auf Vercel.'
    );
  }

  const fullPrompt = `${params.systemPrompt}\n\n${params.userPrompt}`;
  let lastErr = '';
  for (const model of CANDIDATE_FLASH_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${byokKey}`;
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
        generationConfig: {
          temperature: params.temperature ?? 0.35,
          maxOutputTokens: 6000,
        },
      }),
    });
    if (r.ok) {
      const d = await r.json();
      const text = d.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return { text, model };
    }
    const ej = await r.json().catch(() => ({}));
    lastErr = ej.error?.message || `HTTP ${r.status}`;
  }
  throw new Error(`Kein Gemini-Modell erreichbar: ${lastErr}`);
}

function extractJsonObject(raw: string): any {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
  }
  return JSON.parse(cleaned);
}

function sanitizeGeneratedModule(raw: any, fallbackTitle: string): LearningModule {
  const materials = Array.isArray(raw?.materials)
    ? raw.materials.slice(0, 4).map((m: any) => ({
        id: createId('mat'),
        type: 'text' as const,
        title: String(m?.title || 'Arbeitsmaterial').slice(0, 120),
        textContent: String(m?.textContent || '').slice(0, 3000),
        allowSubmission: Boolean(m?.allowSubmission),
        solution: m?.solutionText
          ? {
              enabled: true,
              contentType: 'text' as const,
              textContent: String(m.solutionText).slice(0, 2000),
              visibilityRule: 'after_work_or_submission' as const,
            }
          : undefined,
      }))
    : [];

  const subtasks = Array.isArray(raw?.subtasks)
    ? raw.subtasks.slice(0, 6).map((st: any) => ({
        id: createId('st'),
        title: String(typeof st === 'string' ? st : st?.title || 'Aufgabe').slice(0, 180),
        allowSubmission: Boolean(st?.allowSubmission),
      }))
    : [];

  const levelRaw = String(raw?.levelTag || '').toLowerCase();
  const levelTag: ModuleLevelTag | undefined =
    levelRaw === 'basis' || levelRaw === 'standard' || levelRaw === 'vertiefung'
      ? levelRaw
      : undefined;

  return {
    id: createId('mod'),
    title: String(raw?.title || fallbackTitle).slice(0, 160),
    description: String(raw?.description || '').slice(0, 600),
    learningGoal: raw?.learningGoal ? String(raw.learningGoal).slice(0, 300) : undefined,
    estimatedMinutes:
      typeof raw?.estimatedMinutes === 'number' && raw.estimatedMinutes > 0
        ? Math.min(180, Math.round(raw.estimatedMinutes))
        : 15,
    levelTag,
    materials,
    subtasks,
    tip: raw?.tipText
      ? {
          contentType: 'text',
          title: 'Hilfestellung',
          textContent: String(raw.tipText).slice(0, 800),
        }
      : undefined,
    allowModuleDifficultyRating: subtasks.length === 0,
  };
}

export async function generateTrackDraftWithAi(params: {
  topic: string;
  subject: string;
  grade: string;
  mode: TrackMode;
  moduleCount: number;
  includeChoiceAndAdaptive: boolean;
  createdBy: string;
}): Promise<{ track: LearningTrack; model: string }> {
  const systemPrompt = `Du bist ein erfahrener Fachdidaktiker an einer deutschen Regelschule (Klassen 5–10).
Erstelle eine praxisnahe, schülergerechte Lernstrecke für selbstorganisiertes Lernen als REINES JSON-Objekt ohne Markdown-Erklärungstext.`;

  const userPrompt = `Erstelle eine Lernstrecke zum Thema "${params.topic}" im Fach "${params.subject}" (${params.grade}, Modus: ${params.mode}).
Anzahl normaler Lernbausteine: ${params.moduleCount}.
${
  params.includeChoiceAndAdaptive
    ? 'Baue zusätzlich nach dem ersten Baustein eine adaptive Verzweigung (Index < 3.5 = Vertiefung, >= 3.5 = angeleitete Übung) sowie eine Wahlbaustein-Gruppe mit 2 Alternativen ein.'
    : ''
}
Nutze für Materialtexte gelegentlich einfache Formatierung (**fett**, - Aufzählung, > Merksatz).

Antworte exakt in diesem JSON-Format:
{
  "title": "Prägnanter Titel",
  "description": "Kurze Beschreibung für Schüler:innen",
  "modules": [
    {
      "title": "B1 · ...",
      "description": "Arbeitsanweisung",
      "learningGoal": "Ich kann ...",
      "estimatedMinutes": 15,
      "levelTag": "basis | standard | vertiefung",
      "materials": [
        { "title": "...", "textContent": "...", "allowSubmission": false, "solutionText": "optional" }
      ],
      "subtasks": ["Teilaufgabe 1", "Teilaufgabe 2"],
      "tipText": "optionaler Tipp"
    }
  ],
  "adaptive": {
    "belowLabel": "Vertiefung & Transfer (Index < 3,5)",
    "atOrAboveLabel": "Angeleitete Übung (Index ≥ 3,5)",
    "belowModule": { ...gleiches Bausteinformat... },
    "atOrAboveModule": { ...gleiches Bausteinformat... }
  },
  "choiceGroup": {
    "title": "Wahlbaustein",
    "prompt": "Wähle eine Option",
    "options": [ { ...Baustein A... }, { ...Baustein B... } ]
  }
}`;

  const { text, model } = await callLernLogGemini({
    systemPrompt,
    userPrompt,
    temperature: 0.4,
  });

  const parsed = extractJsonObject(text);
  const nodes: TrackNode[] = [];
  const rawModules = Array.isArray(parsed?.modules) ? parsed.modules : [];

  const firstMod = sanitizeGeneratedModule(
    rawModules[0] || {},
    `B1 · Einstieg: ${params.topic}`
  );
  nodes.push({ id: createId('node'), kind: 'module', module: firstMod });

  if (params.includeChoiceAndAdaptive && parsed?.adaptive) {
    const belowMod = sanitizeGeneratedModule(
      parsed.adaptive.belowModule || {},
      'B2a · Vertiefung'
    );
    belowMod.levelTag = belowMod.levelTag || 'vertiefung';
    const aboveMod = sanitizeGeneratedModule(
      parsed.adaptive.atOrAboveModule || {},
      'B2b · Angeleitete Übung'
    );
    aboveMod.levelTag = aboveMod.levelTag || 'basis';
    nodes.push({
      id: createId('node'),
      kind: 'adaptive_branch',
      title: 'Adaptiver Weiterweg nach B1',
      sourceModuleId: firstMod.id,
      threshold: 3.5,
      belowLabel: String(parsed.adaptive.belowLabel || 'Vertiefung (Index < 3,5)'),
      atOrAboveLabel: String(
        parsed.adaptive.atOrAboveLabel || 'Angeleitete Übung (Index ≥ 3,5)'
      ),
      belowBranch: [belowMod],
      atOrAboveBranch: [aboveMod],
    });
  }

  for (let i = 1; i < rawModules.length; i++) {
    const mod = sanitizeGeneratedModule(rawModules[i], `Baustein ${i + 1}`);
    nodes.push({ id: createId('node'), kind: 'module', module: mod });
  }

  if (
    params.includeChoiceAndAdaptive &&
    parsed?.choiceGroup &&
    Array.isArray(parsed.choiceGroup.options) &&
    parsed.choiceGroup.options.length >= 2
  ) {
    nodes.push({
      id: createId('node'),
      kind: 'choice_group',
      title: String(parsed.choiceGroup.title || 'Wahlbaustein'),
      prompt: String(parsed.choiceGroup.prompt || 'Wähle eine Option'),
      options: parsed.choiceGroup.options
        .slice(0, 3)
        .map((opt: any, idx: number) =>
          sanitizeGeneratedModule(opt, `Option ${idx + 1}`)
        ),
    });
  }

  const now = Date.now();
  const title = String(parsed?.title || params.topic).slice(0, 180);
  const track: LearningTrack = {
    id: createId('track'),
    joinCode: generateJoinCode(title),
    title,
    subject: params.subject,
    description: String(parsed?.description || '').slice(0, 1000),
    status: 'draft',
    mode: params.mode,
    assignedTargets: params.grade
      ? [{ type: 'grade', value: params.grade }]
      : [{ type: 'class', value: '7a' }],
    enableDifficultyReflection: true,
    enableAdaptiveBranching: params.includeChoiceAndAdaptive,
    nodes,
    createdBy: params.createdBy,
    createdAt: now,
    updatedAt: now,
  };

  return { track, model };
}

export async function differentiateModuleWithAi(params: {
  module: LearningModule;
  targetLevel: ModuleLevelTag;
}): Promise<{ module: LearningModule; model: string }> {
  const levelDesc =
    params.targetLevel === 'basis'
      ? 'Basisniveau (einfache Sprache, kleinschrittige Hilfen, klares Beispiel)'
      : params.targetLevel === 'standard'
      ? 'Standardniveau (mittleres Regel-Anforderungsniveau)'
      : 'Vertiefungsniveau (Transfer, Begründungen, anspruchsvolle Zusatzimpulse)';

  const systemPrompt = `Du passt einen bestehenden Lernbaustein an das gewünschte Differenzierungsniveau an. Antworte ausschließlich mit validem JSON ohne umschließenden Erklärtext.`;
  const userPrompt = `Passe diesen Lernbaustein auf das Niveau "${levelDesc}" an:
Titel: ${params.module.title}
Beschreibung: ${params.module.description || ''}
Lernziel: ${params.module.learningGoal || ''}
Textmaterialien: ${params.module.materials
    .filter((m) => m.type === 'text')
    .map((m) => `${m.title}: ${m.textContent || ''}`)
    .join('\n---\n')}
Teilaufgaben: ${params.module.subtasks.map((s) => s.title).join('; ')}

JSON-Format:
{
  "title": "...",
  "description": "...",
  "learningGoal": "...",
  "materials": [ { "title": "...", "textContent": "...", "allowSubmission": true } ],
  "subtasks": ["...", "..."],
  "tipText": "..."
}`;

  const { text, model } = await callLernLogGemini({
    systemPrompt,
    userPrompt,
    temperature: 0.35,
  });

  const parsed = extractJsonObject(text);
  const adapted = sanitizeGeneratedModule(parsed, params.module.title);
  adapted.id = params.module.id;
  adapted.levelTag = params.targetLevel;
  adapted.requireTeacherConfirmation = params.module.requireTeacherConfirmation;

  // Nicht-Text-Materialien (PDF, Link, Video, Bild) beibehalten!
  const nonTextMats = params.module.materials.filter((m) => m.type !== 'text');
  adapted.materials = [...adapted.materials, ...nonTextMats];

  return { module: adapted, model };
}
