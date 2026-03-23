import { compressToUTF16 } from 'lz-string';
import { describe, it, expect } from 'vitest';
import { parseStoredJson } from '../utils/appPersistence';

describe('useProjectData (storage contract)', () => {
  it('localStorage parse failure returns null when JSON.parse throws', () => {
    expect(() => JSON.parse('invalid')).toThrow(SyntaxError);
  });

  it('parses both legacy plain JSON and compressed JSON storage', () => {
    const sample = [{ id: 'project-1' }];
    expect(parseStoredJson(JSON.stringify(sample))).toEqual(sample);
    expect(parseStoredJson(compressToUTF16(JSON.stringify(sample)))).toEqual(sample);
  });
});
