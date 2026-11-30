import { AssignmentTarget } from '../types/lernlog';

/**
 * Deterministische Kürzel-Generierung nach dem verbindlichen HBS-Standard (school-student-auth).
 * Beispiel: "Lukas Müller" -> "LMUE", "Paul" -> "PAUL"
 */
export function generateStudentCode(fullName: string): string {
  if (!fullName || !fullName.trim()) return '';
  const parts = fullName.trim().split(/\s+/);
  const first = parts[0];
  const last = parts.length > 1 ? parts[parts.length - 1] : parts[0];

  const sanitize = (str: string) =>
    str
      .replace(/ä/gi, 'ae')
      .replace(/ö/gi, 'oe')
      .replace(/ü/gi, 'ue')
      .replace(/ß/gi, 'ss')
      .replace(/[^a-zA-Z0-9]/g, '');

  const cleanFirst = sanitize(first);
  const cleanLast = sanitize(last);

  if (parts.length === 1) {
    return cleanFirst.slice(0, 4).toUpperCase() || 'SCHUELER';
  }

  const code = (cleanFirst.slice(0, 1) + cleanLast.slice(0, 3)).toUpperCase();
  return code || 'SCHUELER';
}

export function normalizeStudentCode(code: string): string {
  return (code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

/**
 * Erzeugt ein geschütztes HBS-Kürzel mit 2-stelliger Zufallszahl (z. B. LMUE-47),
 * um Namenskollisionen und einfaches Erraten durch Mitschüler zu verhindern.
 */
export function generateProtectedStudentCode(
  fullName: string,
  existingCodes: string[] = []
): string {
  const base = generateStudentCode(fullName);
  if (!base) return '';
  const taken = new Set(existingCodes.map((c) => normalizeStudentCode(c)));
  for (let attempt = 0; attempt < 90; attempt++) {
    const num = Math.floor(10 + Math.random() * 90);
    const candidate = `${base}-${num}`;
    if (!taken.has(candidate)) {
      return candidate;
    }
  }
  return `${base}-${Date.now().toString().slice(-3)}`;
}

/**
 * Parst eine kopierte Klassenliste (eine Zeile pro Schüler:in; unterstützt "Nachname, Vorname").
 */
export function parseBulkStudentNames(rawText: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const rawLine of (rawText || '').split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    let formatted = trimmed;
    if (trimmed.includes(',')) {
      const [last, first] = trimmed.split(',').map((s) => s.trim());
      if (first && last) {
        formatted = `${first} ${last}`;
      }
    }
    const clean = formatted.replace(/\s+/g, ' ').trim();
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      names.push(clean);
    }
  }
  return names;
}

/**
 * Extrahiert den Jahrgang aus einem Klassennamen, z.B. "7a" -> "Jahrgang 7".
 */
export function extractGradeFromClass(classId: string): string | null {
  const match = (classId || '').trim().match(/^(\d{1,2})/);
  if (!match) return null;
  return `Jahrgang ${match[1]}`;
}

/**
 * Prüft, ob eine Klasse den zugewiesenen Zielen (Klassen oder Jahrgängen) entspricht.
 */
export function doesClassMatchTargets(classId: string, targets: AssignmentTarget[]): boolean {
  const normalizedClass = (classId || '').trim().toLowerCase();
  if (!normalizedClass) return false;
  const grade = extractGradeFromClass(classId)?.toLowerCase();

  return targets.some((t) => {
    const val = t.value.trim().toLowerCase();
    if (t.type === 'class') {
      return val === normalizedClass || val === `klasse ${normalizedClass}`;
    }
    if (t.type === 'grade' && grade) {
      return val === grade || val.replace(/\D/g, '') === grade.replace(/\D/g, '');
    }
    return false;
  });
}

/**
 * Erzeugt einen gut lesbaren 6-stelligen Beitrittscode ohne verwechselbare Zeichen (0/O, 1/I).
 */
export function generateJoinCode(seedTitle = ''): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const prefix = seedTitle
    .replace(/ä/gi, 'AE')
    .replace(/ö/gi, 'OE')
    .replace(/ü/gi, 'UE')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'L');

  let suffix = '';
  for (let i = 0; i < 3; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${prefix}${suffix}`;
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
