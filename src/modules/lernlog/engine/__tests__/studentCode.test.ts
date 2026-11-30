import { describe, it, expect } from 'vitest';
import {
  doesClassMatchTargets,
  extractGradeFromClass,
  generateProtectedStudentCode,
  generateStudentCode,
  normalizeStudentCode,
  parseBulkStudentNames,
} from '../../utils/studentCode';

describe('studentCode & target matching', () => {
  it('generates deterministic HBS student codes with umlaut normalization', () => {
    expect(generateStudentCode('Lukas Müller')).toBe('LMUE');
    expect(generateStudentCode('Emma Schmidt')).toBe('ESCH');
    expect(generateStudentCode('Tim Becker')).toBe('TBEC');
    expect(generateStudentCode('Anna-Lena Weiß')).toBe('AWEI');
    expect(generateStudentCode('Paul')).toBe('PAUL');
    expect(generateStudentCode('   ')).toBe('');
  });

  it('normalizes student codes cleanly including protected hyphens', () => {
    expect(normalizeStudentCode(' lmue ')).toBe('LMUE');
    expect(normalizeStudentCode('lmue-47')).toBe('LMUE-47');
    expect(normalizeStudentCode('a-b 12')).toBe('A-B12');
  });

  it('generates protected student codes (LMUE-XX) avoiding collisions and parses bulk lists', () => {
    const code = generateProtectedStudentCode('Lukas Müller', ['LMUE-10']);
    expect(code).toMatch(/^LMUE-\d{2}$/);
    expect(code).not.toBe('LMUE-10');

    expect(
      parseBulkStudentNames('Müller, Lukas\n  Anna Schmidt \n\nMüller, Lukas\nTom Wagner')
    ).toEqual(['Lukas Müller', 'Anna Schmidt', 'Tom Wagner']);
  });

  it('extracts grade and matches class or grade targets', () => {
    expect(extractGradeFromClass('7a')).toBe('Jahrgang 7');
    expect(extractGradeFromClass('10b')).toBe('Jahrgang 10');

    expect(
      doesClassMatchTargets('7a', [{ type: 'class', value: '7a' }])
    ).toBe(true);
    expect(
      doesClassMatchTargets('7b', [{ type: 'grade', value: 'Jahrgang 7' }])
    ).toBe(true);
    expect(
      doesClassMatchTargets('8a', [{ type: 'grade', value: 'Jahrgang 7' }])
    ).toBe(false);
  });
});
