const SNIPPETS_KEY = 'hbs_lernlog_feedback_snippets_v1';

export const DEFAULT_FEEDBACK_SNIPPETS = [
  'Sauber gelöst – weiter so!',
  'Bitte Rechenweg oder Begründung noch ergänzen.',
  'Nutze den Tipp und prüfe die Aufgabe noch einmal.',
  'Sehr anschaulich erklärt!',
  'Bitte kurz gemeinsam im Coaching besprechen.',
];

export function loadFeedbackSnippets(): string[] {
  try {
    const raw = localStorage.getItem(SNIPPETS_KEY);
    if (!raw) return DEFAULT_FEEDBACK_SNIPPETS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      : DEFAULT_FEEDBACK_SNIPPETS;
  } catch {
    return DEFAULT_FEEDBACK_SNIPPETS;
  }
}

export function saveFeedbackSnippets(snippets: string[]): void {
  localStorage.setItem(SNIPPETS_KEY, JSON.stringify(snippets));
}
