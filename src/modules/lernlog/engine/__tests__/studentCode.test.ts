import { describe, it, expect } from 'vitest';
import {
  doesClassMatchTargets,
  extractGradeFromClass,
  generateStudentCode,
  normalizeStudentCode,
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

  it('normalizes student codes cleanly', () => {
    expect(normalizeStudentCode(' lmue ')).toBe('LMUE');
    expect(normalizeStudentCode('a-b 12')).toBe('AB12');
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
